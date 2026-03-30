import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { apiKeyExchange, apiKeyValidate } from '@/lib/auth'
import { saveSettings } from '@/lib/settings'

type Tab = 'password' | 'apikey'

export default function SignInPage({
  serverUrl,
  onSuccess,
  onBack,
}: {
  serverUrl: string
  onSuccess: () => void
  onBack: () => void
}) {
  const [tab, setTab] = useState<Tab>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  function switchTab(t: Tab) {
    setTab(t)
    setError('')
  }

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const { key, id } = await apiKeyExchange(serverUrl, email, password)
      await saveSettings({ apiKey: key, apiKeyId: id })
      onSuccess()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Wrong username or password')
    } finally {
      setLoading(false)
    }
  }

  async function handleApiKeyLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      await apiKeyValidate(serverUrl, apiKey.trim())
      await saveSettings({ apiKey: apiKey.trim() })
      onSuccess()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid API key')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-md mx-auto mt-8 p-6 space-y-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Sign in</h1>
        <p className="text-sm text-muted-foreground">{serverUrl}</p>
      </div>

      {/* Onglets */}
      <div className="flex rounded-lg border p-0.5 gap-0.5 bg-muted">
        {(['password', 'apikey'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => switchTab(t)}
            className={cn(
              'flex-1 rounded py-1.5 text-sm font-medium transition-colors',
              tab === t
                ? 'bg-background shadow-sm text-foreground'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {t === 'password' ? 'Email & password' : 'API key'}
          </button>
        ))}
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {tab === 'password' ? (
        <form onSubmit={handlePasswordLogin} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <Button
            type="submit"
            className="w-full"
            disabled={loading || !email || !password}
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleApiKeyLogin} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="apikey">API key</Label>
            <Input
              id="apikey"
              type="password"
              placeholder="ak2_…"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              autoFocus
            />
            <p className="text-xs text-muted-foreground">
              Find it in Karakeep → Settings → API keys
            </p>
          </div>
          <Button
            type="submit"
            className="w-full"
            disabled={loading || !apiKey.trim()}
          >
            {loading ? 'Validating…' : 'Sign in with API key'}
          </Button>
        </form>
      )}

      <button
        type="button"
        onClick={onBack}
        className="text-xs text-muted-foreground hover:underline block mx-auto"
      >
        ← Change server URL
      </button>
    </div>
  )
}
