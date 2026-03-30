import { useState } from 'react'
import { Star, StarOff, PackagePlus, PackageX, ArrowBigLeft } from 'lucide-react'
import { AuthImage } from './AuthImage'
import { patchBookmark, deleteBookmark } from '@/lib/karakeep'
import type { KBookmark } from '@/lib/karakeep'
import { cn } from '@/lib/utils'

interface Props {
  bookmark: KBookmark
  serverUrl: string
  apiKey: string
  onBack: () => void
  onUpdate: (updated: KBookmark) => void
  onDelete: (id: string) => void
}

export function BookmarkDetail({ bookmark, serverUrl, apiKey, onBack, onUpdate, onDelete }: Props) {
  const { content } = bookmark
  const screenshotUrl = content.screenshotAssetId
    ? `${serverUrl}/api/v1/assets/${content.screenshotAssetId}`
    : content.imageUrl ?? null

  const [title, setTitle] = useState(bookmark.title ?? content.title ?? '')
  const [url, setUrl] = useState(content.url ?? '')
  const [note, setNote] = useState(bookmark.note ?? '')
  const [saving, setSaving] = useState<string | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [error, setError] = useState('')

  async function handleSave() {
    const patch: Parameters<typeof patchBookmark>[3] = {}
    if (title.trim() !== (bookmark.title ?? content.title ?? '').trim()) patch.title = title.trim()
    if (url.trim() !== (content.url ?? '').trim()) patch.url = url.trim()
    if (note !== (bookmark.note ?? '')) patch.note = note
    if (Object.keys(patch).length === 0) { onBack(); return }

    setSaving('save')
    setError('')
    try {
      const updated = await patchBookmark(serverUrl, apiKey, bookmark.id, patch)
      onUpdate(updated)
      onBack()
    } catch { setError('Failed to save.') }
    finally { setSaving(null) }
  }

  async function toggleFav() {
    setSaving('fav')
    setError('')
    try {
      const updated = await patchBookmark(serverUrl, apiKey, bookmark.id, { favourited: !bookmark.favourited })
      onUpdate(updated)
    } catch { setError('Failed.') }
    finally { setSaving(null) }
  }

  async function toggleArchive() {
    setSaving('archive')
    setError('')
    try {
      const updated = await patchBookmark(serverUrl, apiKey, bookmark.id, { archived: !bookmark.archived })
      onUpdate(updated)
    } catch { setError('Failed.') }
    finally { setSaving(null) }
  }

  async function confirmDelete() {
    setSaving('delete')
    setError('')
    try {
      await deleteBookmark(serverUrl, apiKey, bookmark.id)
      onDelete(bookmark.id)
    } catch {
      setError('Failed to delete.')
      setSaving(null)
    }
  }

  const inputClass = 'w-full text-sm border rounded px-2 py-1.5 bg-background outline-none focus:ring-1 focus:ring-primary'
  const actionBtnClass = (active: boolean) => cn(
    'flex items-center gap-1.5 px-3 py-1.5 rounded text-xs border transition-colors',
    active ? 'bg-primary text-primary-foreground border-primary' : 'hover:bg-muted border-input'
  )

  return (
    <div className="flex flex-col h-full">

      {/* Header */}
      <div className="px-4 py-3 border-b shrink-0 flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="text-xs text-muted-foreground hover:text-foreground transition-colors shrink-0"
        >
          <ArrowBigLeft size={16} />
        </button>
        <p className="text-sm font-semibold truncate">
          {bookmark.title || content.title || content.url || 'Bookmark'}
        </p>
      </div>

      {/* Contenu scrollable */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">

        {/* Miniature */}
        {screenshotUrl && (
          <div className="w-full h-36 rounded bg-muted overflow-hidden">
            <AuthImage src={screenshotUrl} apiKey={apiKey} className="w-full h-full object-cover" />
          </div>
        )}

        {/* Titre */}
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">Title</p>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
        </div>

        {/* URL */}
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">URL</p>
          <input value={url} onChange={(e) => setUrl(e.target.value)} className={inputClass} />
        </div>

        {/* Note */}
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">Note</p>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            className={cn(inputClass, 'resize-none')}
          />
        </div>

        {/* Tags */}
        {bookmark.tags.length > 0 && (
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Tags</p>
            <div className="flex flex-wrap gap-1">
              {bookmark.tags.map((t) => (
                <span key={t.id} className="text-xs bg-muted px-1.5 py-0.5 rounded-full">{t.name}</span>
              ))}
            </div>
          </div>
        )}

        {/* Toggles favori / archivé */}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={toggleFav} disabled={saving === 'fav'} title={bookmark.favourited ? 'Remove from favourites' : 'Add to favourites'} className={actionBtnClass(!!bookmark.favourited)}>
            {bookmark.favourited ? <StarOff size={14} /> : <Star size={14} />}
            <span>{bookmark.favourited ? 'Favourited' : 'Favourite'}</span>
          </button>
          <button type="button" onClick={toggleArchive} disabled={saving === 'archive'} title={bookmark.archived ? 'Unarchive' : 'Archive'} className={actionBtnClass(!!bookmark.archived)}>
            {bookmark.archived ? <PackageX size={14} /> : <PackagePlus size={14} />}
            <span>{bookmark.archived ? 'Archived' : 'Archive'}</span>
          </button>
        </div>

        {/* Erreur */}
        {error && <p className="text-xs text-destructive">{error}</p>}

      </div>

      {/* Footer — Save + Delete */}
      <div className="px-4 py-3 border-t shrink-0 flex items-center gap-2">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving === 'save'}
          className="flex-1 py-1.5 rounded bg-primary text-primary-foreground text-sm hover:bg-primary/90 transition-colors disabled:opacity-50"
        >
          {saving === 'save' ? 'Saving…' : 'Save'}
        </button>

        {!deleteConfirm ? (
          <button
            type="button"
            onClick={() => setDeleteConfirm(true)}
            className="px-3 py-1.5 rounded border border-destructive text-destructive text-sm hover:bg-destructive/10 transition-colors"
          >
            Delete
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={confirmDelete}
              disabled={saving === 'delete'}
              className="px-3 py-1.5 rounded bg-destructive text-destructive-foreground text-sm hover:bg-destructive/90 transition-colors disabled:opacity-50"
            >
              {saving === 'delete' ? 'Deleting…' : 'Confirm'}
            </button>
            <button
              type="button"
              onClick={() => setDeleteConfirm(false)}
              className="px-3 py-1.5 rounded border text-sm hover:bg-muted transition-colors"
            >
              Cancel
            </button>
          </>
        )}
      </div>

    </div>
  )
}
