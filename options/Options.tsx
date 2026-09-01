import { useEffect, useState } from 'react'
import { useSettings, applyTheme } from '@/lib/settings'
import SetupPage from './SetupPage'
import SignInPage from './SignInPage'
import SettingsPage from './SettingsPage'

type Page = 'setup' | 'signin' | 'settings'

export default function OptionsApp() {
  const { settings, loaded } = useSettings()

  // La page se déduit de l'état de la config, elle n'a pas à être stockée.
  // Seule exception : `forceSetup`, quand l'utilisateur revient volontairement
  // changer l'URL du serveur (retour depuis la connexion, ou déconnexion).
  const [forceSetup, setForceSetup] = useState(false)

  function currentPage(): Page {
    if (forceSetup || !settings.serverUrl) return 'setup'
    if (!settings.apiKey) return 'signin'
    return 'settings'
  }

  // Sync thème à chaque changement de settings
  useEffect(() => {
    if (loaded) applyTheme(settings.theme)
  }, [settings.theme, loaded])

  if (!loaded) return null

  const page = currentPage()

  if (page === 'setup') {
    return <SetupPage onNext={() => setForceSetup(false)} />
  }

  if (page === 'signin') {
    return (
      <SignInPage
        serverUrl={settings.serverUrl}
        onSuccess={() => setForceSetup(false)}
        onBack={() => setForceSetup(true)}
      />
    )
  }

  return <SettingsPage onLogout={() => setForceSetup(true)} />
}
