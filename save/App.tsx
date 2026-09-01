import { useEffect, useState, useRef } from 'react'
import { BookmarkCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { CollectionPicker } from '@/components/CollectionPicker'
import { TagInput } from '@/components/TagInput'
import { fetchLists, fetchTags, buildTree } from '@/lib/karakeep'
import type { KListNode, KTag } from '@/lib/karakeep'
import { getSettings } from '@/lib/settings'

type Status = 'idle' | 'loading' | 'success' | 'partial' | 'error'

// La popup est ouverte avec l'URL et le titre en query string (menu contextuel), ou
// sans rien (bouton « Add »). Ces paramètres ne changent jamais pendant la vie de la
// fenêtre : on les lit une fois, au chargement du module.
const params = new URLSearchParams(window.location.search)

export default function App() {
  const [url, setUrl] = useState(params.get('url') ?? '')
  const [title, setTitle] = useState(params.get('title') ?? '')
  const [note, setNote] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [tagSuggestions, setTagSuggestions] = useState<KTag[]>([])
  const [tree, setTree] = useState<KListNode[]>([])
  const [selectedListId, setSelectedListId] = useState<string | null>(null)
  const titleRef = useRef<HTMLTextAreaElement>(null)
  const noteRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (titleRef.current) {
      titleRef.current.style.height = 'auto'
      titleRef.current.style.height = `${titleRef.current.scrollHeight}px`
    }
  }, [title])
  const [status, setStatus] = useState<Status>('idle')
  const [errorMsg, setErrorMsg] = useState('')
  const [configured, setConfigured] = useState<boolean | null>(null)
  const [alreadyBookmarked, setAlreadyBookmarked] = useState(false)

  useEffect(() => {
    // Pas de paramètre : on se rabat sur l'onglet actif.
    if (!params.get('url')) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const tab = tabs[0]
        if (tab?.url) setUrl(tab.url)
        if (tab?.title) setTitle(tab.title)
      })
    }
    setTimeout(() => noteRef.current?.focus(), 100)

    getSettings().then(async (cfg) => {
      if (!cfg.serverUrl || !cfg.apiKey) {
        setConfigured(false)
        return
      }
      setConfigured(true)
      try {
        const [lists, fetchedTags] = await Promise.all([
          fetchLists(cfg.serverUrl, cfg.apiKey),
          fetchTags(cfg.serverUrl, cfg.apiKey),
        ])
        setTree(buildTree(lists))
        setTagSuggestions(fetchedTags)
      } catch {
        // silently ignore — user will see error on save
      }
    })
  }, [])

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') window.close()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    if (!url || (!url.startsWith('http://') && !url.startsWith('https://'))) return
    getSettings().then((cfg) => {
      if (!cfg.serverUrl || !cfg.apiKey) return
      fetch(`${cfg.serverUrl}/api/v1/bookmarks/check-url?url=${encodeURIComponent(url)}`, {
        headers: { Authorization: `Bearer ${cfg.apiKey}` },
      })
        .then((res) => res.ok ? res.json() as Promise<{ bookmarkId: string | null }> : null)
        .then((data) => { if (data?.bookmarkId != null) setAlreadyBookmarked(true) })
        .catch(() => {})
    })
  }, [url])

  async function handleSave() {
    setStatus('loading')
    setErrorMsg('')

    const cfg = await getSettings()
    if (!cfg.serverUrl || !cfg.apiKey) {
      setErrorMsg('Not configured — open Settings to sign in.')
      setStatus('error')
      return
    }

    try {
      const res = await fetch(`${cfg.serverUrl}/api/v1/bookmarks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: JSON.stringify({
          type: 'link',
          url,
          title,
          note: note || undefined,
        }),
      })

      if (!res.ok) {
        const text = await res.text()
        throw new Error(`${res.status} — ${text}`)
      }

      const bookmark = await res.json() as { id: string }

      const listPromise = selectedListId
        ? fetch(`${cfg.serverUrl}/api/v1/lists/${selectedListId}/bookmarks/${bookmark.id}`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${cfg.apiKey}` },
          })
            .then((res) => { if (!res.ok) throw new Error(`Status ${res.status}`) })
            .catch((e: Error) => new Error(`List: ${e.message}`))
        : Promise.resolve()

      const tagsPromise = tags.length > 0
        ? fetch(`${cfg.serverUrl}/api/v1/bookmarks/${bookmark.id}/tags`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${cfg.apiKey}`,
            },
            body: JSON.stringify({ tags: tags.map((tagName) => ({ tagName })) }),
          })
            .then((res) => { if (!res.ok) throw new Error(`Status ${res.status}`) })
            .catch((e: Error) => new Error(`Tags: ${e.message}`))
        : Promise.resolve()

      const results = await Promise.all([listPromise, tagsPromise])
      const errors = results.filter((r): r is Error => r instanceof Error)

      if (errors.length > 0) {
        setErrorMsg(`Saved, but: ${errors.map((e) => e.message).join(', ')}`)
        setStatus('partial')
      } else {
        setStatus('success')
        setTimeout(() => window.close(), 1200)
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err))
      setStatus('error')
    }
  }

  if (configured === false) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 h-screen text-sm p-6">
        <p className="text-muted-foreground text-center">Karakeep Compact is not configured.</p>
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
    <div className="h-screen flex flex-col">

      {/* Champs scrollables */}
      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4 min-h-0">

        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">Define the title of the bookmark</p>
          <Textarea
            ref={titleRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            rows={1}
            className="font-medium resize-none overflow-hidden min-h-0 max-h-24"
          />
        </div>

        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">URL of the bookmark</p>
          <p className="text-xs truncate text-foreground" title={url}>{url || '—'}</p>
        </div>

        <div className="flex-1 flex flex-col gap-1 min-h-0">
          <p className="text-xs text-muted-foreground">Personal note</p>
          <Textarea
            ref={noteRef}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add a note…"
            className="resize-none text-sm flex-1"
          />
        </div>

      </div>

      {/* Tags hors du scroll */}
      <div className="px-4 py-2 border-t space-y-1">
        <p className="text-xs text-muted-foreground">Add existing or new tags (press Enter to validate)</p>
        <TagInput
          selected={tags}
          onChange={setTags}
          suggestions={tagSuggestions}
        />
      </div>

      {/* Collection picker hors du scroll */}
      <div className="px-4 py-2 border-t space-y-1">
        <p className="text-xs text-muted-foreground">Define where to save the bookmark</p>
        <CollectionPicker
          tree={tree}
          selectedId={selectedListId}
          onSelect={setSelectedListId}
        />
      </div>

      {/* Bouton épinglé en bas */}
      <div className="p-4 pt-2 border-t space-y-2">
        {alreadyBookmarked && (
          <div className="flex items-center justify-center gap-2 text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-md px-3 py-2">
            <BookmarkCheck size={13} className="shrink-0" />
            <span>This page is already present in your Karakeep</span>
          </div>
        )}
        <Button onClick={handleSave} disabled={status === 'loading' || !title.trim()} className="w-full">
          {status === 'loading' ? 'Saving…' : 'Save to Karakeep'}
        </Button>
        {status === 'success' && (
          <p className="text-xs text-green-600">Saved ✓</p>
        )}
        {status === 'partial' && (
          <p className="text-xs text-amber-500">{errorMsg}</p>
        )}
        {status === 'error' && (
          <p className="text-xs text-destructive">{errorMsg}</p>
        )}
      </div>

    </div>
  )
}
