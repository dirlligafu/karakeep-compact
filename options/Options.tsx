import { useEffect, useState } from 'react'
import { useSettings, applyTheme } from '@/lib/settings'
import SetupPage from './SetupPage'
import SignInPage from './SignInPage'
import SettingsPage from './SettingsPage'

type Page = 'setup' | 'signin' | 'settings'

export default function OptionsApp() {
  const { settings, loaded } = useSettings()
  const [page, setPage] = useState<Page>('settings')

  // Sync thème à chaque changement de settings
  useEffect(() => {
    if (loaded) applyTheme(settings.theme)
  }, [settings.theme, loaded])

  // Auto-route selon l'état de la config
  useEffect(() => {
    if (!loaded) return
    if (!settings.serverUrl) setPage('setup')
    else if (!settings.apiKey) setPage('signin')
    else setPage('settings')
  }, [loaded, settings.serverUrl, settings.apiKey])

  if (!loaded) return null

  if (page === 'setup') {
    return <SetupPage onNext={() => setPage('signin')} />
  }

  if (page === 'signin') {
    return (
      <SignInPage
        serverUrl={settings.serverUrl}
        onSuccess={() => setPage('settings')}
        onBack={() => setPage('setup')}
      />
    )
  }

  return <SettingsPage onLogout={() => setPage('setup')} />
}
