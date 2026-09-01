import { getSettings } from './lib/settings'

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'karakeep-save',
      title: 'Save to Karakeep',
      contexts: ['page', 'link'],
    })
  })
})

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== 'karakeep-save') return

  const url = info.linkUrl ?? tab?.url ?? ''
  const title = tab?.title ?? ''
  openSavePopup(url, title)
})

const badgeCache = new Map<string, { bookmarked: boolean; timestamp: number }>()

async function checkIfBookmarked(url: string): Promise<boolean> {
  const cfg = await getSettings()
  if (!cfg.serverUrl || !cfg.apiKey || !url || (!url.startsWith('http://') && !url.startsWith('https://'))) return false

  if (cfg.useBadgeCache) {
    const cached = badgeCache.get(url)
    if (cached && Date.now() - cached.timestamp < cfg.badgeCacheExpireMs) {
      return cached.bookmarked
    }
  }

  try {
    const res = await fetch(
      `${cfg.serverUrl}/api/v1/bookmarks/check-url?url=${encodeURIComponent(url)}`,
      { headers: { Authorization: `Bearer ${cfg.apiKey}` } }
    )
    if (!res.ok) return false
    const data = await res.json() as { bookmarkId: string | null }
    const bookmarked = data.bookmarkId !== null
    if (cfg.useBadgeCache) badgeCache.set(url, { bookmarked, timestamp: Date.now() })
    return bookmarked
  } catch {
    return false
  }
}

async function updateBadge(tabId: number, url?: string) {
  if (!url || (!url.startsWith('http://') && !url.startsWith('https://'))) {
    chrome.action.setBadgeText({ text: '', tabId })
    return
  }

  const cfg = await getSettings()
  if (!cfg.showCountBadge) {
    chrome.action.setBadgeText({ text: '', tabId })
    return
  }

  const bookmarked = await checkIfBookmarked(url)
  if (bookmarked) {
    chrome.action.setBadgeText({ text: ' ', tabId })
    chrome.action.setBadgeBackgroundColor({ color: '#22c55e', tabId })
  } else {
    chrome.action.setBadgeText({ text: '', tabId })
  }
}

chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== 'sync' || !changes.settings) return
  const newSettings = changes.settings.newValue as { showCountBadge?: boolean } | undefined
  if (newSettings && !newSettings.showCountBadge) {
    const tabs = await chrome.tabs.query({})
    for (const tab of tabs) {
      if (tab.id) chrome.action.setBadgeText({ text: '', tabId: tab.id })
    }
  }
})

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  const tab = await chrome.tabs.get(tabId)
  updateBadge(tabId, tab.url)
})

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete') {
    updateBadge(tabId, tab.url)
  }
})

let savePopupWindowId: number | null = null

chrome.windows.onRemoved.addListener((windowId) => {
  if (windowId === savePopupWindowId) savePopupWindowId = null
})

function openSavePopup(url: string, title: string) {
  const popupUrl = chrome.runtime.getURL(
    `save/index.html?url=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}`
  )

  const width = 400
  const height = 610

  const createWindow = (win: chrome.windows.Window) => {
    const left = Math.round((win.left ?? 0) + ((win.width ?? screen.width) - width) / 2)
    const top = Math.round((win.top ?? 0) + ((win.height ?? screen.height) - height) / 2)
    chrome.windows.create({ url: popupUrl, type: 'popup', width, height, left, top }, (created) => {
      savePopupWindowId = created?.id ?? null
    })
  }

  if (savePopupWindowId !== null) {
    chrome.windows.remove(savePopupWindowId, () => {
      savePopupWindowId = null
      chrome.windows.getCurrent({ populate: false }, createWindow)
    })
  } else {
    chrome.windows.getCurrent({ populate: false }, createWindow)
  }
}
