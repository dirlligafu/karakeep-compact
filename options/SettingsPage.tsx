import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useSettings, saveSettings, applyTheme } from '@/lib/settings'
import type { Settings } from '@/lib/settings'
import { apiKeyRevoke, whoami } from '@/lib/auth'
import { hasServerPermission, requestServerPermission } from '@/lib/permissions'

export default function SettingsPage({ onLogout }: { onLogout: () => void }) {
  const { settings } = useSettings()
  const [email, setEmail] = useState<string | null>(null)
  const [emailLoading, setEmailLoading] = useState(true)
  const [logoutLoading, setLogoutLoading] = useState(false)
  const [hasAccess, setHasAccess] = useState(true)

  // Rattrapage : une config créée avant l'introduction des permissions d'hôte
  // n'a jamais accordé l'accès au serveur. On propose de le faire ici.
  useEffect(() => {
    if (!settings.serverUrl) return
    hasServerPermission(settings.serverUrl).then(setHasAccess)
  }, [settings.serverUrl])

  async function handleGrantAccess() {
    setHasAccess(await requestServerPermission(settings.serverUrl))
  }

  useEffect(() => {
    if (!settings.serverUrl || !settings.apiKey) return
    whoami(settings.serverUrl, settings.apiKey)
      .then((data) => setEmail(data.email))
      .catch(() => setEmail(null))
      .finally(() => setEmailLoading(false))
  }, [settings.serverUrl, settings.apiKey])

  async function handleLogout() {
    setLogoutLoading(true)
    try {
      if (settings.apiKeyId) {
        await apiKeyRevoke(settings.serverUrl, settings.apiKey, settings.apiKeyId)
      }
    } catch {
      // On ignore les erreurs de révocation — on efface toujours le state local
    }
    await saveSettings({ apiKey: '', apiKeyId: undefined })
    onLogout()
  }

  async function handleTheme(theme: Settings['theme']) {
    await saveSettings({ theme })
    applyTheme(theme)
  }

  return (
    <div className="max-w-md mx-auto mt-2 p-4 space-y-3">
      <h1 className="text-xl font-semibold">Karakeep Compact — Settings</h1>

      {/* Infos connexion */}
      <div className="rounded-lg border divide-y">
        <div className="flex justify-between items-center px-4 py-3">
          <span className="text-sm text-muted-foreground">Server</span>
          <span className="text-sm font-medium truncate max-w-56">{settings.serverUrl}</span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
          <span className="text-sm text-muted-foreground">Logged in as</span>
          <span className="text-sm font-medium">
            {emailLoading ? '…' : (email ?? 'Unknown')}
          </span>
        </div>
      </div>

      {/* Accès au serveur — visible seulement si la permission manque */}
      {!hasAccess && (
        <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 space-y-2">
          <p className="text-sm font-medium">Server access not granted</p>
          <p className="text-xs text-muted-foreground">
            Chrome has not been told that this extension may contact {settings.serverUrl}.
            It currently works only because your server allows it; grant the permission to
            make it explicit.
          </p>
          <Button onClick={handleGrantAccess} variant="outline" className="w-full">
            Grant access to this server
          </Button>
        </div>
      )}

      {/* Thème */}
      <div className="rounded-lg border px-4 py-3 space-y-3">
        <p className="text-sm font-medium">Theme</p>
        <div className="flex gap-2">
          {(['system', 'light', 'dark'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => handleTheme(t)}
              className={cn(
                'flex-1 rounded border py-1.5 text-sm capitalize transition-colors',
                settings.theme === t
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'hover:bg-muted'
              )}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Badge tracker */}
      <div className="rounded-lg border px-4 py-3 space-y-2">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium">Bookmark badge</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Shows a green badge on the extension icon when the current page is already bookmarked.
              Requires sending every visited URL to your Karakeep server.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.showCountBadge}
            onClick={() => saveSettings({ showCountBadge: !settings.showCountBadge })}
            className={cn(
              'shrink-0 w-10 h-6 rounded-full border-2 transition-colors relative',
              settings.showCountBadge ? 'bg-primary border-primary' : 'bg-muted border-input'
            )}
          >
            <span className={cn(
              'block w-4 h-4 rounded-full bg-white shadow transition-transform absolute top-0.5',
              settings.showCountBadge ? 'translate-x-4' : 'translate-x-0.5'
            )} />
          </button>
        </div>
      </div>

      <Button
        onClick={handleLogout}
        disabled={logoutLoading}
        variant="outline"
        className="w-full text-destructive border-destructive/30 hover:bg-destructive/5 hover:text-destructive"
      >
        {logoutLoading ? 'Signing out…' : 'Sign out'}
      </Button>
    </div>
  )
}
