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

/**
 * Le stockage est coupé en deux :
 *  - les préférences vont dans chrome.storage.sync — elles suivent l'utilisateur
 *    d'un poste à l'autre via son compte Chrome ;
 *  - la clé API va dans chrome.storage.local — un secret n'a rien à faire sur les
 *    serveurs de Google, il reste sur la machine.
 *
 * getSettings() recolle les deux : les appelants ne voient qu'un seul objet Settings
 * et n'ont pas à savoir où chaque champ est rangé.
 */
type Prefs = Omit<Settings, 'apiKey' | 'apiKeyId'>
type Secrets = Pick<Settings, 'apiKey' | 'apiKeyId'>

const DEFAULT_PREFS: Prefs = {
  serverUrl: '',
  theme: 'system',
  showCountBadge: true,
  useBadgeCache: true,
  badgeCacheExpireMs: 3_600_000,
}

const DEFAULT_SECRETS: Secrets = { apiKey: '' }

const DEFAULTS: Settings = { ...DEFAULT_PREFS, ...DEFAULT_SECRETS }

function parsePrefs(raw: unknown): Prefs {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PREFS }
  const r = raw as Record<string, unknown>
  return {
    serverUrl: typeof r.serverUrl === 'string' ? r.serverUrl : DEFAULT_PREFS.serverUrl,
    theme: (['light', 'dark', 'system'] as const).includes(r.theme as Settings['theme'])
      ? (r.theme as Settings['theme'])
      : DEFAULT_PREFS.theme,
    showCountBadge:
      typeof r.showCountBadge === 'boolean' ? r.showCountBadge : DEFAULT_PREFS.showCountBadge,
    useBadgeCache:
      typeof r.useBadgeCache === 'boolean' ? r.useBadgeCache : DEFAULT_PREFS.useBadgeCache,
    badgeCacheExpireMs:
      typeof r.badgeCacheExpireMs === 'number'
        ? r.badgeCacheExpireMs
        : DEFAULT_PREFS.badgeCacheExpireMs,
  }
}

function parseSecrets(raw: unknown): Secrets {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SECRETS }
  const r = raw as Record<string, unknown>
  return {
    apiKey: typeof r.apiKey === 'string' ? r.apiKey : DEFAULT_SECRETS.apiKey,
    apiKeyId: typeof r.apiKeyId === 'string' ? r.apiKeyId : undefined,
  }
}

/**
 * Lit les settings, en migrant au passage les deux anciens formats de stockage :
 *  A. serverUrl + apiKey posés à la racine de storage.sync ;
 *  B. apiKey + apiKeyId rangés dans l'objet `settings` de storage.sync.
 * Dans les deux cas la clé API est rapatriée en local et retirée de sync.
 */
export async function getSettings(): Promise<Settings> {
  const [sync, local] = await Promise.all([
    chrome.storage.sync.get(['settings', 'serverUrl', 'apiKey']),
    chrome.storage.local.get('secrets'),
  ])

  // Migration A
  if (!sync.settings && (sync.serverUrl || sync.apiKey)) {
    const prefs = parsePrefs({ ...DEFAULT_PREFS, serverUrl: sync.serverUrl })
    const secrets = parseSecrets({ apiKey: sync.apiKey })
    await chrome.storage.sync.set({ settings: prefs })
    await chrome.storage.local.set({ secrets })
    await chrome.storage.sync.remove(['serverUrl', 'apiKey'])
    return { ...prefs, ...secrets }
  }

  const prefs = parsePrefs(sync.settings)
  const stored = sync.settings as Record<string, unknown> | undefined

  // Migration B
  if (stored && ('apiKey' in stored || 'apiKeyId' in stored)) {
    const legacy = parseSecrets(stored)
    await chrome.storage.sync.set({ settings: prefs }) // prefs ne contient plus les secrets
    if (legacy.apiKey) {
      await chrome.storage.local.set({ secrets: legacy })
      return { ...prefs, ...legacy }
    }
  }

  return { ...prefs, ...parseSecrets(local.secrets) }
}

/** Met à jour les settings (merge avec les valeurs existantes). */
export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  const current = await getSettings()
  const { apiKey, apiKeyId, ...prefs } = { ...current, ...patch }
  await Promise.all([
    chrome.storage.sync.set({ settings: prefs }),
    chrome.storage.local.set({ secrets: { apiKey, apiKeyId } }),
  ])
}

/** Applique le thème en ajoutant/retirant la classe `dark` sur <html>. */
export function applyTheme(theme: Settings['theme']): void {
  const dark =
    theme === 'dark' ||
    (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
}

/** Hook React réactif — se met à jour automatiquement si les settings changent. */
export function useSettings() {
  const [settings, setSettings] = useState<Settings>(DEFAULTS)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let alive = true

    function refresh() {
      getSettings()
        .then((s) => {
          if (!alive) return
          setSettings(s)
          setLoaded(true)
        })
        .catch((e) => {
          // Sans ça, `loaded` resterait false et les pages qui rendent `null` en
          // attendant afficheraient une page blanche sans le moindre indice.
          console.error('Karakeep Compact — settings unreadable:', e)
          if (!alive) return
          setSettings(DEFAULTS)
          setLoaded(true)
        })
    }

    refresh()

    // Les settings sont éclatés sur deux zones de stockage : on écoute les deux.
    function onChange(
      changes: Record<string, chrome.storage.StorageChange>,
      area: chrome.storage.AreaName
    ) {
      if ((area === 'sync' && changes.settings) || (area === 'local' && changes.secrets)) refresh()
    }

    chrome.storage.onChanged.addListener(onChange)
    return () => {
      alive = false
      chrome.storage.onChanged.removeListener(onChange)
    }
  }, [])

  return { settings, loaded }
}
