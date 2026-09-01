import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { saveSettings } from '@/lib/settings'
import { requestServerPermission } from '@/lib/permissions'

export default function SetupPage({ onNext }: { onNext: () => void }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const clean = url.trim().replace(/\/+$/, '')
    if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
      setError('URL must start with http:// or https://')
      return
    }

    // Chrome n'autorise les requêtes vers ce serveur que si l'utilisateur accorde
    // la permission. La demande doit partir du clic, sans await avant elle.
    setLoading(true)
    const granted = await requestServerPermission(clean)
    setLoading(false)
    if (!granted) {
      setError('Access to this server was denied. Karakeep Compact cannot reach it without it.')
      return
    }

    await saveSettings({ serverUrl: clean })
    onNext()
  }

  return (
    <div className="max-w-md mx-auto mt-8 p-6 space-y-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Karakeep Compact</h1>
        <p className="text-sm text-muted-foreground">
          Enter your Karakeep server URL to get started.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="url">Server URL</Label>
          <Input
            id="url"
            type="url"
            placeholder="https://karakeep.example.com"
            value={url}
            onChange={(e) => { setUrl(e.target.value); setError('') }}
            autoFocus
          />
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>
        <Button type="submit" className="w-full" disabled={loading || !url.trim()}>
          {loading ? 'Waiting for permission…' : 'Continue'}
        </Button>
      </form>

      <p className="text-xs text-center text-muted-foreground">
        Don&apos;t have a server?{' '}
        <a
          href="https://karakeep.app"
          target="_blank"
          rel="noreferrer"
          className="underline hover:text-foreground"
        >
          Try Karakeep cloud
        </a>
      </p>
    </div>
  )
}
