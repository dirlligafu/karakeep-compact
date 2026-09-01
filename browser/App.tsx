import { useEffect, useState, useCallback } from 'react'
import { Layers, Star, StarOff, Package, PackagePlus, PackageX, Inbox, Search, CirclePlus, Pencil, X, BookmarkX } from 'lucide-react'
import { ListSelector } from '@/components/ListSelector'
import { fetchLists, fetchBookmarks, fetchListStats, fetchTags, buildTree, findNode, patchList, deleteList, createList, addBookmarkToList, removeBookmarkFromList, patchBookmark, deleteBookmark, UnauthorizedError } from '@/lib/karakeep'
import type { KListNode, KBookmark } from '@/lib/karakeep'
import type { CollectionActions } from '@/components/ListSelector'
import { getSettings, saveSettings } from '@/lib/settings'
import { cn } from '@/lib/utils'
import { AuthImage } from './AuthImage'
import { BookmarkDetail } from './BookmarkDetail'

type Config = { serverUrl: string; apiKey: string }

function BookmarkCard({ bookmark, serverUrl, apiKey, onEdit, onUpdate, onDelete, onDragStart }: {
  bookmark: KBookmark
  serverUrl: string
  apiKey: string
  onEdit: (b: KBookmark) => void
  onUpdate: (updated: KBookmark) => void
  onDelete: (id: string) => void
  onDragStart?: () => void
}) {
  const { content } = bookmark
  const url = content.url ?? '#'
  const domain = content.url
    ? (() => { try { return new URL(content.url).hostname } catch { return '' } })()
    : ''
  const screenshotUrl = content.screenshotAssetId
    ? `${serverUrl}/api/v1/assets/${content.screenshotAssetId}`
    : content.imageUrl ?? null

  const [saving, setSaving] = useState<string | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [actionError, setActionError] = useState('')

  async function toggleFav(e: React.MouseEvent) {
    e.preventDefault()
    setSaving('fav')
    setActionError('')
    try {
      const updated = await patchBookmark(serverUrl, apiKey, bookmark.id, { favourited: !bookmark.favourited })
      onUpdate(updated)
    } catch {
      setActionError('Failed to update favourite.')
    }
    finally { setSaving(null) }
  }

  async function toggleArchive(e: React.MouseEvent) {
    e.preventDefault()
    setSaving('archive')
    setActionError('')
    try {
      const updated = await patchBookmark(serverUrl, apiKey, bookmark.id, { archived: !bookmark.archived })
      onUpdate(updated)
    } catch {
      setActionError('Failed to archive.')
    }
    finally { setSaving(null) }
  }

  async function handleDelete(e: React.MouseEvent) {
    e.preventDefault()
    setSaving('delete')
    try {
      await deleteBookmark(serverUrl, apiKey, bookmark.id)
      onDelete(bookmark.id)
    } catch { setSaving(null) }
  }

  return (
    <div
      className="relative group border-b"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('bookmarkId', bookmark.id)
        e.dataTransfer.effectAllowed = 'move'
        onDragStart?.()
      }}
    >
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="flex gap-3 px-4 py-3 hover:bg-muted transition-colors"
      >
        {/* Miniature */}
        <div className="shrink-0 w-24 h-16 rounded bg-muted overflow-hidden flex items-center justify-center">
          {screenshotUrl ? (
            <AuthImage src={screenshotUrl} apiKey={apiKey} className="w-full h-full object-cover" />
          ) : content.favicon ? (
            <img src={content.favicon} alt="" className="w-6 h-6" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }} />
          ) : null}
        </div>

        {/* Contenu */}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium line-clamp-2 group-hover:underline">
            {bookmark.title || content.title || url}
          </p>
          {domain && (
            <p className="text-xs text-muted-foreground truncate mt-0.5">{domain}</p>
          )}
          {content.description && (
            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{content.description}</p>
          )}
          {bookmark.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {bookmark.tags.map((t) => (
                <span key={t.id} className="text-xs bg-muted px-1.5 py-0.5 rounded-full">{t.name}</span>
              ))}
            </div>
          )}
        </div>
      </a>

      {actionError && (
        <p className="text-xs text-destructive px-4 pb-2">{actionError}</p>
      )}

      {/* Barre d'actions au survol */}
      <div className="absolute top-2 right-2 hidden group-hover:flex items-center gap-0.5 bg-background border rounded shadow-sm px-1 py-0.5">
        <button
          type="button"
          title="Edit"
          onClick={(e) => { e.preventDefault(); setDeleteConfirm(false); onEdit(bookmark) }}
          className="p-1 rounded hover:bg-muted transition-colors"
        ><Pencil size={16} /></button>
        <button
          type="button"
          title={bookmark.favourited ? 'Remove from favourites' : 'Add to favourites'}
          onClick={toggleFav}
          disabled={saving === 'fav'}
          className={cn('p-1 rounded hover:bg-muted transition-colors', bookmark.favourited && 'opacity-100', !bookmark.favourited && 'opacity-50 hover:opacity-100')}
        >{bookmark.favourited ? <StarOff size={16} /> : <Star size={16} />}</button>
        <button
          type="button"
          title={bookmark.archived ? 'Unarchive' : 'Archive'}
          onClick={toggleArchive}
          disabled={saving === 'archive'}
          className={cn('p-1 rounded hover:bg-muted transition-colors', bookmark.archived && 'opacity-100', !bookmark.archived && 'opacity-50 hover:opacity-100')}
        >{bookmark.archived ? <PackageX size={16} /> : <PackagePlus size={16} />}</button>

          <button
            type="button"
            title="Delete"
            onClick={(e) => { e.preventDefault(); setDeleteConfirm(true) }}
            className="p-1 rounded hover:bg-muted transition-colors opacity-50 hover:opacity-100"
          ><X size={16} /></button>
      </div>

      {/* Modale confirmation suppression */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-popover border rounded-xl shadow-lg p-5 w-72 space-y-3">
            <p className="text-sm font-medium">Delete this bookmark?</p>
            <p className="text-xs text-muted-foreground truncate">{bookmark.title || bookmark.content.url}</p>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={handleDelete}
                disabled={saving === 'delete'}
                className="flex-1 py-1.5 text-sm rounded border border-destructive/40 text-destructive hover:bg-destructive/10 disabled:opacity-50 transition-colors"
              >
                {saving === 'delete' ? '…' : 'Delete'}
              </button>
              <button
                type="button"
                onClick={(e) => { e.preventDefault(); setDeleteConfirm(false) }}
                className="px-3 py-1.5 text-sm rounded border hover:bg-muted transition-colors text-muted-foreground"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function App() {
  const [cfg, setCfg] = useState<Config | null>(null)
  const [tree, setTree] = useState<KListNode[]>([])
  const [stats, setStats] = useState<Map<string, number>>(new Map())
  const [tags, setTags] = useState<{ id: string; name: string; numBookmarks: number }[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedBookmark, setSelectedBookmark] = useState<KBookmark | null>(null)
  const [bookmarks, setBookmarks] = useState<KBookmark[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loadingBookmarks, setLoadingBookmarks] = useState(false)
  const [error, setError] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [pendingDrop, setPendingDrop] = useState<{ bookmarkId: string; targetListId: string } | null>(null)
  const [pendingRemove, setPendingRemove] = useState<{ bookmarkId: string; sourceListId: string } | null>(null)
  const [dropActionLoading, setDropActionLoading] = useState(false)
  const [dropError, setDropError] = useState('')

  const reloadCollections = useCallback(async (config: Config) => {
    try {
      const [lists, listStats, tagList] = await Promise.all([
        fetchLists(config.serverUrl, config.apiKey),
        fetchListStats(config.serverUrl, config.apiKey),
        fetchTags(config.serverUrl, config.apiKey),
      ])
      setTree(buildTree(lists))
      setStats(listStats)
      setTags(tagList.sort((a, b) => a.name.localeCompare(b.name)))
    } catch (e) {
      if (e instanceof UnauthorizedError) {
        await saveSettings({ apiKey: '' })
        setCfg(null)
        setError('not-configured')
        return
      }
      setError('Failed to load collections.')
    }
  }, [])

  // Charger config + collections au démarrage
  useEffect(() => {
    getSettings().then(async (settings) => {
      if (!settings.serverUrl || !settings.apiKey) {
        setError('not-configured')
        return
      }
      const config = { serverUrl: settings.serverUrl, apiKey: settings.apiKey }
      setCfg(config)
      await reloadCollections(config)
    })
  }, [reloadCollections])

  // Charger les bookmarks quand la collection change
  const loadBookmarks = useCallback(async (config: Config, listId: string | null, cursor?: string, query?: string) => {
    setLoadingBookmarks(true)
    setError('')
    try {
      const result = await fetchBookmarks(config.serverUrl, config.apiKey, listId, cursor, query)
      if (cursor) {
        setBookmarks((prev) => [...prev, ...result.bookmarks])
      } else {
        setBookmarks(result.bookmarks)
      }
      setNextCursor(result.nextCursor)
    } catch (e) {
      if (e instanceof UnauthorizedError) {
        await saveSettings({ apiKey: '' })
        setCfg(null)
        setError('not-configured')
        return
      }
      setError('Failed to load bookmarks.')
    } finally {
      setLoadingBookmarks(false)
    }
  }, [])

  // Debounce 400ms
  useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(searchInput.trim()), 400)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Chargement des bookmarks quand la config, la collection ou la requête change.
  // loadBookmarks pose son état « loading » de façon synchrone : c'est justement ce
  // qu'on veut ici, mais la règle ne sait pas distinguer ce cas d'un setState en
  // cascade — d'où la désactivation ciblée.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!cfg) return
    if (searchQuery) {
      loadBookmarks(cfg, null, undefined, searchQuery)
    } else if (selectedId === '__unsorted__') {
      loadBookmarks(cfg, null, undefined, '-is:inlist')
    } else {
      loadBookmarks(cfg, selectedId)
    }
  }, [cfg, selectedId, searchQuery, loadBookmarks])
  /* eslint-enable react-hooks/set-state-in-effect */

  function handleBookmarkUpdate(updated: KBookmark) {
    setBookmarks((prev) => {
      if (selectedId === '__favourites__' && !updated.favourited) return prev.filter((x) => x.id !== updated.id)
      if (selectedId === '__archived__' && !updated.archived) return prev.filter((x) => x.id !== updated.id)
      return prev.map((x) => x.id === updated.id ? updated : x)
    })
  }

  function handleSelect(id: string | null) {
    setSelectedId(id)
    setSelectedBookmark(null)
  }

  // Saisie dans la recherche : on vide la liste tout de suite et on ferme le détail,
  // la requête elle-même part après le debounce.
  function handleSearchInput(value: string) {
    setSearchInput(value)
    setSelectedBookmark(null)
    if (value.trim()) setBookmarks([])
  }

  function handleOpenAddPopup() {
    const popupUrl = chrome.runtime.getURL('save/index.html')
    const width = 400, height = 560
    chrome.windows.getCurrent({ populate: false }, (win) => {
      const left = Math.round((win.left ?? 0) + ((win.width ?? screen.width) - width) / 2)
      const top = Math.round((win.top ?? 0) + ((win.height ?? screen.height) - height) / 2)
      chrome.windows.create({ url: popupUrl, type: 'popup', width, height, left, top })
    })
  }

  const [leftWidth, setLeftWidth] = useState(250)
  const [creatingRoot, setCreatingRoot] = useState(false)
  const [rootName, setRootName] = useState('')
  const [rootIcon, setRootIcon] = useState('')
  const [rootSaving, setRootSaving] = useState(false)
  const [rootError, setRootError] = useState('')

  function handleResizeStart(e: React.MouseEvent) {
    e.preventDefault()
    const startX = e.clientX
    const startWidth = leftWidth

    function onMove(ev: MouseEvent) {
      const next = Math.max(150, Math.min(400, startWidth + ev.clientX - startX))
      setLeftWidth(next)
    }
    function onUp() {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }

  const collectionActions: CollectionActions = {
    onOpenInKarakeep: (node) => {
      if (cfg) window.open(`${cfg.serverUrl}/dashboard/lists/${node.id}`, '_blank')
    },
    onRename: async (node, newName) => {
      if (!cfg) return
      await patchList(cfg.serverUrl, cfg.apiKey, node.id, { name: newName })
      await reloadCollections(cfg)
    },
    onChangeIcon: async (node, newIcon) => {
      if (!cfg) return
      await patchList(cfg.serverUrl, cfg.apiKey, node.id, { icon: newIcon })
      await reloadCollections(cfg)
    },
    onDelete: async (node) => {
      if (!cfg) return
      await deleteList(cfg.serverUrl, cfg.apiKey, node.id)
      if (selectedId === node.id) handleSelect(null)
      await reloadCollections(cfg)
    },
    onCreateNested: async (node, name, icon) => {
      if (!cfg) return
      await createList(cfg.serverUrl, cfg.apiKey, name, icon, node.id)
      await reloadCollections(cfg)
    },
    onMove: async (nodeId, newParentId) => {
      if (!cfg) return
      await patchList(cfg.serverUrl, cfg.apiKey, nodeId, { parentId: newParentId })
      await reloadCollections(cfg)
      await loadBookmarks(cfg, selectedId)
    },
    onBookmarkDrop: (bookmarkId, targetListId) => {
      setDropError('')
      setPendingDrop({ bookmarkId, targetListId })
    },
  }

  async function handleDropAction(action: 'move' | 'copy') {
    if (!cfg || !pendingDrop) return
    const { bookmarkId, targetListId } = pendingDrop
    setDropActionLoading(true)
    setDropError('')
    try {
      await addBookmarkToList(cfg.serverUrl, cfg.apiKey, targetListId, bookmarkId)
      if (selectedId === '__unsorted__') {
        // Move ou copy : le bookmark est maintenant dans une liste, il quitte "Not sorted"
        setBookmarks((prev) => prev.filter((b) => b.id !== bookmarkId))
      } else if (action === 'move' && selectedId && !selectedId.startsWith('__')) {
        await removeBookmarkFromList(cfg.serverUrl, cfg.apiKey, selectedId, bookmarkId)
        setBookmarks((prev) => prev.filter((b) => b.id !== bookmarkId))
      }
      setPendingDrop(null)
      await reloadCollections(cfg)
    } catch {
      setDropError('Action failed. Please try again.')
    } finally {
      setDropActionLoading(false)
    }
  }

  async function handleConfirmRemove() {
    if (!cfg || !pendingRemove) return
    setDropActionLoading(true)
    setDropError('')
    try {
      await removeBookmarkFromList(cfg.serverUrl, cfg.apiKey, pendingRemove.sourceListId, pendingRemove.bookmarkId)
      setBookmarks((prev) => prev.filter((b) => b.id !== pendingRemove.bookmarkId))
      setPendingRemove(null)
      await reloadCollections(cfg)
    } catch {
      setDropError('Action failed. Please try again.')
    } finally {
      setDropActionLoading(false)
    }
  }

  const selectedNode = selectedId ? findNode(tree, selectedId) : null
  const dropTargetNode = pendingDrop ? findNode(tree, pendingDrop.targetListId) : null
  const panelTitle = searchQuery
    ? `${bookmarks.length} result${bookmarks.length !== 1 ? 's' : ''}${nextCursor ? '+' : ''} for "${searchQuery}"`
    : selectedNode
      ? `${selectedNode.icon} ${selectedNode.name}`
      : 'All bookmarks'

  if (error === 'not-configured') {
    return (
      <div className="flex flex-col items-center justify-center gap-3 text-sm w-full h-screen">
        <p className="text-muted-foreground">Karakeep Compact is not configured.</p>
        <button
          type="button"
          onClick={() => chrome.runtime.openOptionsPage()}
          className="px-4 py-2 rounded bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          Open Settings
        </button>
      </div>
    )
  }

  return (
    <>
    <div className="flex overflow-hidden text-sm w-full h-screen">

      {/* Panneau gauche — collections */}
      <div className="shrink-0 flex flex-col overflow-hidden bg-muted" style={{ width: leftWidth }}>
        <div className="p-3 border-b">
          <p className="font-semibold text-base truncate text-muted-foreground">Karakeep Compact</p>
        </div>

        <div className="overflow-y-auto flex-1 p-1 space-y-0.5">
          {/* All bookmarks */}
          <button
            type="button"
            onClick={() => handleSelect(null)}
            className={cn(
              'w-full flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted transition-colors',
              selectedId === null && 'bg-primary text-primary-foreground hover:bg-primary'
            )}
          >
            <Layers size={15} className="shrink-0" />
            <span className="truncate">All bookmarks</span>
          </button>

          {/* Favourites */}
          <button
            type="button"
            onClick={() => handleSelect('__favourites__')}
            className={cn(
              'w-full flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted transition-colors',
              selectedId === '__favourites__' && 'bg-primary text-primary-foreground hover:bg-primary'
            )}
          >
            <Star size={15} className="shrink-0" />
            <span className="truncate">Favourites</span>
          </button>

          {/* Archived */}
          <button
            type="button"
            onClick={() => handleSelect('__archived__')}
            className={cn(
              'w-full flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted transition-colors',
              selectedId === '__archived__' && 'bg-primary text-primary-foreground hover:bg-primary'
            )}
          >
            <Package size={15} className="shrink-0" />
            <span className="truncate">Archived</span>
          </button>

          {/* Not sorted */}
          <button
            type="button"
            onClick={() => handleSelect('__unsorted__')}
            className={cn(
              'w-full flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted transition-colors',
              selectedId === '__unsorted__' && 'bg-primary text-primary-foreground hover:bg-primary'
            )}
          >
            <Inbox size={15} className="shrink-0" />
            <span className="truncate">Unsorted</span>
          </button>

          {/* Séparateur + label collections — zone de drop pour passer à la racine */}
          <div
            className="pt-2 pb-1 px-2 flex items-center justify-between"
            onDragOver={(e) => {
              const isBookmark = e.dataTransfer.types.includes('bookmarkid')
              const isCollection = e.dataTransfer.types.includes('collectionid')
              if (isCollection) { e.preventDefault(); return }
              if (isBookmark && selectedId && !selectedId.startsWith('__')) e.preventDefault()
            }}
            onDrop={async (e) => {
              e.preventDefault()
              const collectionId = e.dataTransfer.getData('collectionId')
              if (collectionId) { await collectionActions.onMove?.(collectionId, null); return }
              const bookmarkId = e.dataTransfer.getData('bookmarkId')
              if (bookmarkId && selectedId && !selectedId.startsWith('__')) {
                setPendingRemove({ bookmarkId, sourceListId: selectedId })
              }
            }}
          >
            <p className="text-xs text-muted-foreground/60 font-medium uppercase tracking-wide">My collections</p>
            <button
              type="button"
              title="New collection"
              onClick={() => setCreatingRoot(true)}
              className="text-muted-foreground/60 hover:text-foreground transition-colors"
            ><CirclePlus size={14} /></button>
          </div>

          {/* Formulaire création collection racine */}
          {creatingRoot && (
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!cfg || !rootName.trim()) return
                setRootSaving(true)
                setRootError('')
                try {
                  await createList(cfg.serverUrl, cfg.apiKey, rootName.trim(), rootIcon.trim() || '📁')
                  await reloadCollections(cfg)
                  setCreatingRoot(false)
                  setRootName('')
                  setRootIcon('')
                } catch {
                  setRootError('Failed to create.')
                }
                finally { setRootSaving(false) }
              }}
              className="flex items-center gap-1 py-1 px-2"
            >
              <input
                value={rootIcon}
                onChange={(e) => setRootIcon(e.target.value)}
                className="w-10 text-center text-sm border rounded px-1 py-0.5 bg-background outline-none focus:ring-1 focus:ring-primary"
                placeholder="📁"
              />
              <input
                autoFocus
                value={rootName}
                onChange={(e) => setRootName(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && setCreatingRoot(false)}
                className="flex-1 min-w-0 text-sm border rounded px-1 py-0.5 bg-background outline-none focus:ring-1 focus:ring-primary"
                placeholder="Collection name"
              />
              <button type="submit" disabled={rootSaving || !rootName.trim()} className="text-xs text-primary hover:underline shrink-0 px-0.5 disabled:opacity-40">✓</button>
              <button type="button" onClick={() => setCreatingRoot(false)} className="text-xs text-muted-foreground hover:underline shrink-0 px-0.5">✗</button>
            </form>
          )}
          {creatingRoot && rootError && (
            <p className="text-xs text-destructive px-2 pb-1">{rootError}</p>
          )}

          {/* Arborescence */}
          <ListSelector
            nodes={tree}
            selectedId={selectedId}
            onSelect={handleSelect}
            stats={stats}
            actions={collectionActions}
          />

          {/* Tags utilisés */}
          {tags.filter(t => t.numBookmarks > 0).length > 0 && (
            <>
              <div className="pt-2 pb-1 px-2">
                <p className="text-xs text-muted-foreground/60 font-medium uppercase tracking-wide">Tags</p>
              </div>
              {tags.filter(t => t.numBookmarks > 0).map(tag => (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => handleSelect(`__tag__${tag.id}`)}
                  className={cn(
                    'w-full flex items-center gap-2 rounded px-2 py-1 text-sm hover:bg-muted transition-colors',
                    selectedId === `__tag__${tag.id}` && 'bg-primary text-primary-foreground hover:bg-primary'
                  )}
                >
                  <span className="text-xs text-muted-foreground shrink-0">#</span>
                  <span className="truncate flex-1 text-left">{tag.name}</span>
                  <span className={cn('text-xs shrink-0 opacity-60', selectedId === `__tag__${tag.id}` && 'opacity-80')}>
                    {tag.numBookmarks}
                  </span>
                </button>
              ))}
            </>
          )}

          {/* Tags inutilisés */}
          {tags.filter(t => t.numBookmarks === 0).length > 0 && (
            <>
              <div className="pt-2 pb-1 px-2">
                <p className="text-xs text-muted-foreground/60 font-medium uppercase tracking-wide">Unused tags</p>
              </div>
              {tags.filter(t => t.numBookmarks === 0).map(tag => (
                <div
                  key={tag.id}
                  className="flex items-center gap-2 rounded px-2 py-1 text-sm text-muted-foreground/50"
                >
                  <span className="text-xs shrink-0">#</span>
                  <span className="truncate flex-1 text-left">{tag.name}</span>
                </div>
              ))}
            </>
          )}
        </div>
      </div>

      {/* Poignée de redimensionnement */}
      <div
        onMouseDown={handleResizeStart}
        className="w-1 shrink-0 bg-border hover:bg-primary/40 cursor-col-resize transition-colors"
      />

      {/* Panneau droite — bookmarks ou détail */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {selectedBookmark && cfg ? (
          <BookmarkDetail
            bookmark={selectedBookmark}
            serverUrl={cfg.serverUrl}
            apiKey={cfg.apiKey}
            onBack={() => setSelectedBookmark(null)}
            onUpdate={(updated) => {
              handleBookmarkUpdate(updated)
              setSelectedBookmark(updated)
            }}
            onDelete={(id) => {
              setBookmarks((prev) => prev.filter((b) => b.id !== id))
              setSelectedBookmark(null)
            }}
          />
        ) : (
          <>
            {/* Barre de recherche — fixe */}
            <div className="px-3 py-2 border-b shrink-0">
              <div className="relative flex items-center">
                <Search size={15} className="absolute left-2 text-muted-foreground pointer-events-none" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => handleSearchInput(e.target.value)}
                  placeholder="Search all bookmarks…"
                  className="w-full pl-7 pr-7 py-1.5 text-sm rounded-md border bg-background outline-none focus:ring-1 focus:ring-primary"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => handleSearchInput('')}
                    className="absolute right-1.5 flex items-center justify-center w-5 h-5 rounded text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                  ><X size={12} /></button>
                )}
              </div>
            </div>

            {/* Header — titre collection ou résultats */}
            <div className="px-4 py-3 border-b shrink-0 flex items-center justify-between">
              <p className="font-semibold truncate">{panelTitle}</p>
              <button
                type="button"
                onClick={handleOpenAddPopup}
                title="Add a bookmark manually"
                className="shrink-0 flex items-center gap-1.5 text-xs px-2 py-1 rounded bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                <CirclePlus size={13} />Add bookmark
              </button>
            </div>

            {/* Liste */}
            <div className="flex-1 overflow-y-auto">
              {error && (
                <p className="text-xs text-destructive p-4">{error}</p>
              )}
              {!error && bookmarks.length === 0 && !loadingBookmarks && (
                <div className="flex flex-col items-center justify-center h-full gap-2 text-muted-foreground">
                  <BookmarkX size={36} />
                  <p className="font-medium">No bookmarks here</p>
                  <p className="text-xs">Save pages with a right-click to get started</p>
                </div>
              )}
              {bookmarks.map((b) => (
                <BookmarkCard
                  key={b.id}
                  bookmark={b}
                  serverUrl={cfg?.serverUrl ?? ''}
                  apiKey={cfg?.apiKey ?? ''}
                  onEdit={setSelectedBookmark}
                  onUpdate={handleBookmarkUpdate}
                  onDelete={(id) => setBookmarks((prev) => prev.filter((x) => x.id !== id))}
                  onDragStart={() => setPendingDrop(null)}
                />
              ))}
              {nextCursor && !loadingBookmarks && cfg && (
                <button
                  type="button"
                  onClick={() => loadBookmarks(cfg, searchQuery ? null : selectedId, nextCursor, searchQuery || undefined)}
                  className="w-full py-3 text-xs text-muted-foreground hover:bg-muted transition-colors"
                >
                  Load more…
                </button>
              )}
              {loadingBookmarks && (
                <p className="text-xs text-muted-foreground p-4">Loading…</p>
              )}
            </div>

            {/* Footer — décompte */}
            <div className="px-4 py-2 border-t shrink-0">
              <p className="text-xs text-muted-foreground text-center">
                {bookmarks.length} bookmark{bookmarks.length !== 1 ? 's' : ''}
                {nextCursor ? '+' : ''}
              </p>
            </div>
          </>
        )}
      </div>

    </div>

    {/* Modale Move / Copy */}

    {pendingDrop && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
        <div className="bg-popover border rounded-xl shadow-lg p-5 w-72 space-y-3">
          <p className="font-semibold text-sm">Move or copy?</p>
          <p className="text-xs text-muted-foreground">
            Destination: <span className="font-medium text-foreground">{dropTargetNode ? `${dropTargetNode.icon} ${dropTargetNode.name}` : '…'}</span>
          </p>
          {dropError && <p className="text-xs text-destructive">{dropError}</p>}
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => handleDropAction('move')}
              disabled={dropActionLoading}
              className="flex-1 py-1.5 text-sm rounded bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              {dropActionLoading ? '…' : 'Move'}
            </button>
            <button
              type="button"
              onClick={() => handleDropAction('copy')}
              disabled={dropActionLoading}
              className="flex-1 py-1.5 text-sm rounded border hover:bg-muted disabled:opacity-50 transition-colors"
            >
              Copy
            </button>
            <button
              type="button"
              onClick={() => setPendingDrop(null)}
              disabled={dropActionLoading}
              className="px-3 py-1.5 text-sm rounded border hover:bg-muted disabled:opacity-50 transition-colors text-muted-foreground"
            >
              ✗
            </button>
          </div>
        </div>
      </div>
    )}
    {/* Modale Remove from list */}
    {pendingRemove && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
        <div className="bg-popover border rounded-xl shadow-lg p-5 w-72 space-y-3">
          <p className="font-semibold text-sm">Remove from list?</p>
          <p className="text-xs text-muted-foreground">
            The bookmark will only be accessible from <span className="font-medium text-foreground">All bookmarks</span>.
          </p>
          {dropError && <p className="text-xs text-destructive">{dropError}</p>}
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={handleConfirmRemove}
              disabled={dropActionLoading}
              className="flex-1 py-1.5 text-sm rounded border border-destructive/40 text-destructive hover:bg-destructive/10 disabled:opacity-50 transition-colors"
            >
              {dropActionLoading ? '…' : 'Remove'}
            </button>
            <button
              type="button"
              onClick={() => { setPendingRemove(null); setDropError('') }}
              disabled={dropActionLoading}
              className="px-3 py-1.5 text-sm rounded border hover:bg-muted disabled:opacity-50 transition-colors text-muted-foreground"
            >
              ✗
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  )
}
