import { useState, useEffect } from 'react'

export interface Settings {
  serverUrl: string
  apiKey: string
  apiKeyId?: string
  theme: 'light' | 'dark' | 'system'
  showCountBadge: boolean
  useBadgeCache: boolean
  badgeCacheExpireMs: number
}

const DEFAULTS: Settings = {
  serverUrl: '',
  apiKey: '',
  theme: 'system',
  showCountBadge: true,
  useBadgeCache: true,
  badgeCacheExpireMs: 3_600_000,
}

function parse(raw: unknown): Settings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULTS }
  const r = raw as Record<string, unknown>
  return {
    serverUrl: typeof r.serverUrl === 'string' ? r.serverUrl : DEFAULTS.serverUrl,
    apiKey: typeof r.apiKey === 'string' ? r.apiKey : DEFAULTS.apiKey,
    apiKeyId: typeof r.apiKeyId === 'string' ? r.apiKeyId : undefined,
    theme: (['light', 'dark', 'system'] as const).includes(r.theme as Settings['theme'])
      ? (r.theme as Settings['theme'])
      : DEFAULTS.theme,
    showCountBadge: typeof r.showCountBadge === 'boolean' ? r.showCountBadge : DEFAULTS.showCountBadge,
    useBadgeCache: typeof r.useBadgeCache === 'boolean' ? r.useBadgeCache : DEFAULTS.useBadgeCache,
    badgeCacheExpireMs:
      typeof r.badgeCacheExpireMs === 'number' ? r.badgeCacheExpireMs : DEFAULTS.badgeCacheExpireMs,
  }
}

/** Lit les settings depuis chrome.storage.sync, avec migration de l'ancien format. */
export async function getSettings(): Promise<Settings> {
  const stored = await chrome.storage.sync.get(['settings', 'serverUrl', 'apiKey'])

  // Migration depuis l'ancien format (serverUrl + apiKey au niveau racine)
  if (!stored.settings && (stored.serverUrl || stored.apiKey)) {
    const migrated: Settings = {
      ...DEFAULTS,
      serverUrl: (stored.serverUrl as string) ?? '',
      apiKey: (stored.apiKey as string) ?? '',
    }
    await chrome.storage.sync.set({ settings: migrated })
    await chrome.storage.sync.remove(['serverUrl', 'apiKey'])
    return migrated
  }

  return parse(stored.settings)
}

/** Met à jour les settings (merge avec les valeurs existantes). */
export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  const current = await getSettings()
  await chrome.storage.sync.set({ settings: { ...current, ...patch } })
}

/** Applique le thème en ajoutant/retirant la classe `dark` sur <html>. */
export function applyTheme(theme: Settings['theme']): void {
  const dark =
    theme === 'dark' ||
    (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
  chrome.action.setIcon({
    path: {
      '16': chrome.runtime.getURL('icons/icon16-dark.png'),
      '48': chrome.runtime.getURL('icons/icon48-dark.png'),
      '128': chrome.runtime.getURL('icons/icon128-dark.png'),
    },
  })
}

/** Hook React réactif — se met à jour automatiquement si les settings changent. */
export function useSettings() {
  const [settings, setSettings] = useState<Settings>(DEFAULTS)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    getSettings().then((s) => {
      setSettings(s)
      setLoaded(true)
    })

    function onChange(changes: Record<string, chrome.storage.StorageChange>) {
      if (changes.settings) setSettings(parse(changes.settings.newValue))
    }
    chrome.storage.sync.onChanged.addListener(onChange)
    return () => chrome.storage.sync.onChanged.removeListener(onChange)
  }, [])

  return { settings, loaded }
}
