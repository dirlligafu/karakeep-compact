import { useState, useEffect, useRef } from 'react'
import Picker from '@emoji-mart/react'
import data from '@emoji-mart/data'
import { findNode } from '@/lib/karakeep'
import type { KListNode } from '@/lib/karakeep'
import { cn } from '@/lib/utils'

// Variable module-level : id de la liste en cours de drag
// (getData n'est pas accessible dans dragover pour des raisons de sécurité)
let currentDragId: string | null = null

export interface CollectionActions {
  onOpenInKarakeep: (node: KListNode) => void
  onCreateNested: (node: KListNode, name: string, icon: string) => Promise<void>
  onRename: (node: KListNode, newName: string) => Promise<void>
  onChangeIcon: (node: KListNode, newIcon: string) => Promise<void>
  onDelete: (node: KListNode) => Promise<void>
  onMove?: (nodeId: string, newParentId: string | null) => Promise<void>
  onBookmarkDrop?: (bookmarkId: string, targetListId: string) => void
}

interface Props {
  nodes: KListNode[]
  selectedId: string | null
  onSelect: (id: string) => void
  stats?: Map<string, number>
  actions?: CollectionActions
  depth?: number
  rootNodes?: KListNode[]
}

export function ListSelector({ nodes, selectedId, onSelect, stats, actions, depth = 0, rootNodes }: Props) {
  const effectiveRoot = rootNodes ?? nodes
  return (
    <ul className="space-y-0.5">
      {nodes.map((node) => (
        <ListItem
          key={node.id}
          node={node}
          selectedId={selectedId}
          onSelect={onSelect}
          stats={stats}
          actions={actions}
          depth={depth}
          rootNodes={effectiveRoot}
        />
      ))}
    </ul>
  )
}

// ─── Menu contextuel ───────────────────────────────────────────────────────────

function CollectionMenu({
  onOpenInKarakeep,
  onCreateNested,
  onRename,
  onChangeIcon,
  onDelete,
  onClose,
}: {
  onOpenInKarakeep: () => void
  onCreateNested: () => void
  onRename: () => void
  onChangeIcon: () => void
  onDelete: () => void
  onClose: () => void
}) {
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      const target = e.target as HTMLElement
      if (!target.closest('[data-collection-menu]')) onClose()
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [onClose])

  const items = [
    { label: 'Open in Karakeep', action: onOpenInKarakeep },
    null,
    { label: 'Create nested collection', action: onCreateNested },
    { label: 'Rename', action: onRename },
    { label: 'Change icon', action: onChangeIcon },
    null,
    { label: 'Delete', action: onDelete, danger: true },
  ]

  return (
    <div
      data-collection-menu
      className="absolute right-0 top-full mt-0.5 z-50 w-48 rounded-lg border bg-popover shadow-md py-1"
    >
      {items.map((item, i) =>
        item === null ? (
          <div key={i} className="my-1 border-t" />
        ) : (
          <button
            key={item.label}
            type="button"
            onClick={(e) => { e.stopPropagation(); item.action(); onClose() }}
            className={cn(
              'w-full text-left px-3 py-1.5 text-sm hover:bg-muted transition-colors',
              item.danger && 'text-destructive hover:text-destructive'
            )}
          >
            {item.label}
          </button>
        )
      )}
    </div>
  )
}

// ─── Item de collection ────────────────────────────────────────────────────────

type EditMode = 'idle' | 'renaming' | 'deleting' | 'creating' | 'picking-icon'

function ListItem({ node, selectedId, onSelect, stats, actions, depth, rootNodes }: {
  node: KListNode
  selectedId: string | null
  onSelect: (id: string) => void
  stats?: Map<string, number>
  actions?: CollectionActions
  depth: number
  rootNodes: KListNode[]
}) {
  const [treeOpen, setTreeOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [mode, setMode] = useState<EditMode>('idle')
  const [inputValue, setInputValue] = useState('')
  const [iconValue, setIconValue] = useState('')
  const [saving, setSaving] = useState(false)
  const [localError, setLocalError] = useState('')
  const [pickerPos, setPickerPos] = useState({ top: 0, left: 0 })

  const rowRef = useRef<HTMLDivElement>(null)

  const hasChildren = node.children.length > 0
  const count = stats?.get(node.id)
  const indentPx = 4 + depth * 16

  // Fermer le picker sur clic extérieur
  useEffect(() => {
    if (mode !== 'picking-icon') return
    function handleClick(e: MouseEvent) {
      const target = e.target as HTMLElement
      if (!target.closest('[data-emoji-picker]')) setMode('idle')
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [mode])

  function openMenu() { setMenuOpen(true) }
  function closeMenu() { setMenuOpen(false); setHovered(false) }

  function startRename() {
    setInputValue(node.name)
    setLocalError('')
    setMode('renaming')
  }

  function startPickIcon() {
    setLocalError('')
    // Calculer la position du picker pour rester dans la fenêtre 800×600
    if (rowRef.current) {
      const rect = rowRef.current.getBoundingClientRect()
      const pickerH = 380
      const pickerW = 300
      const top = rect.bottom + pickerH > window.innerHeight
        ? Math.max(0, rect.top - pickerH)
        : rect.bottom
      const left = Math.min(rect.left, window.innerWidth - pickerW)
      setPickerPos({ top, left })
    }
    setMode('picking-icon')
  }

  function startCreate() {
    setInputValue('')
    setIconValue('')
    setLocalError('')
    setTreeOpen(true)
    setMode('creating')
  }

  function startDelete() {
    setLocalError('')
    setMode('deleting')
  }

  function cancel() {
    setMode('idle')
    setLocalError('')
  }

  async function confirmRename(e: React.FormEvent) {
    e.preventDefault()
    const name = inputValue.trim()
    if (!name || !actions) return
    setSaving(true)
    setLocalError('')
    try {
      await actions.onRename(node, name)
      setMode('idle')
    } catch {
      setLocalError('Failed to rename.')
    } finally {
      setSaving(false)
    }
  }

  async function handleEmojiPick(data: { native: string }) {
    if (!actions) return
    setSaving(true)
    setLocalError('')
    try {
      await actions.onChangeIcon(node, data.native)
      setMode('idle')
    } catch {
      setLocalError('Failed to change icon.')
    } finally {
      setSaving(false)
    }
  }

  async function confirmCreate(e: React.FormEvent) {
    e.preventDefault()
    const name = inputValue.trim()
    if (!name || !actions) return
    setSaving(true)
    setLocalError('')
    try {
      await actions.onCreateNested(node, name, iconValue.trim() || '📁')
      setInputValue('')
      setIconValue('')
      setMode('idle')
    } catch {
      setLocalError('Failed to create.')
    } finally {
      setSaving(false)
    }
  }

  async function confirmDelete() {
    if (!actions) return
    setSaving(true)
    setLocalError('')
    try {
      await actions.onDelete(node)
      setMode('idle')
    } catch {
      setLocalError('Failed to delete.')
      setSaving(false)
    }
  }

  function handleDragStart(e: React.DragEvent) {
    currentDragId = node.id
    e.dataTransfer.setData('collectionId', node.id)
    e.dataTransfer.effectAllowed = 'move'
  }

  function handleDragEnd() {
    currentDragId = null
  }

  function isValidDropTarget(e: React.DragEvent): boolean {
    // Drop de bookmark
    if (e.dataTransfer.types.includes('bookmarkid')) {
      return node.id !== selectedId // interdit si c'est la liste source
    }
    // Drop de collection
    if (!currentDragId) return false
    if (currentDragId === node.id) return false
    const draggedNode = findNode(rootNodes, currentDragId)
    if (!draggedNode) return false
    if (findNode(draggedNode.children, node.id)) return false // cycle
    if (draggedNode.parentId === node.id) return false // déjà enfant
    return true
  }

  function handleDragOver(e: React.DragEvent) {
    if (!isValidDropTarget(e)) return // pas de preventDefault → curseur interdit
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setDragOver(true)
  }

  async function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragOver(false)

    // Drop de bookmark
    const bookmarkId = e.dataTransfer.getData('bookmarkId')
    if (bookmarkId) {
      if (node.id === selectedId) return
      actions?.onBookmarkDrop?.(bookmarkId, node.id)
      return
    }

    // Drop de collection
    const draggedId = e.dataTransfer.getData('collectionId')
    if (!draggedId || !actions?.onMove) return
    if (draggedId === node.id) return
    const draggedNode = findNode(rootNodes, draggedId)
    if (!draggedNode) return
    if (findNode(draggedNode.children, node.id)) return // évite les cycles
    if (draggedNode.parentId === node.id) return // déjà enfant de cette liste
    await actions.onMove(draggedId, node.id)
  }

  const inputClass = 'flex-1 min-w-0 text-sm border rounded px-1 py-0.5 bg-background outline-none focus:ring-1 focus:ring-primary'
  const iconInputClass = 'w-10 text-center text-sm border rounded px-1 py-0.5 bg-background outline-none focus:ring-1 focus:ring-primary'
  const confirmBtnClass = 'text-xs text-primary hover:underline shrink-0 px-0.5 disabled:opacity-40'
  const cancelBtnClass = 'text-xs text-muted-foreground hover:underline shrink-0 px-0.5'

  return (
    <li>
      <div
        ref={rowRef}
        className="relative"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => { if (!menuOpen) setHovered(false) }}
      >
        {/* ── Mode: renaming — modale ── */}
        {mode === 'renaming' && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <form
              onSubmit={confirmRename}
              className="bg-popover border rounded-xl shadow-lg p-5 w-72 space-y-3"
            >
              <p className="text-sm font-medium">Rename collection</p>
              <input
                autoFocus
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && cancel()}
                className="w-full text-sm border rounded px-2 py-1.5 bg-background outline-none focus:ring-1 focus:ring-primary"
              />
              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  disabled={saving || !inputValue.trim()}
                  className="flex-1 py-1.5 text-sm rounded bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
                >
                  {saving ? '…' : 'Rename'}
                </button>
                <button
                  type="button"
                  onClick={cancel}
                  className="px-3 py-1.5 text-sm rounded border hover:bg-muted transition-colors text-muted-foreground"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ── Mode: deleting — modale ── */}
        {mode === 'deleting' && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <div className="bg-popover border rounded-xl shadow-lg p-5 w-72 space-y-3">
              <p className="text-sm font-medium">Delete this collection?</p>
              <p className="text-xs text-muted-foreground truncate">{node.name}</p>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={confirmDelete}
                  disabled={saving}
                  className="flex-1 py-1.5 text-sm rounded border border-destructive/40 text-destructive hover:bg-destructive/10 disabled:opacity-50 transition-colors"
                >
                  {saving ? '…' : 'Delete'}
                </button>
                <button
                  type="button"
                  onClick={cancel}
                  className="px-3 py-1.5 text-sm rounded border hover:bg-muted transition-colors text-muted-foreground"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Mode: idle ou picking-icon (ligne normale toujours visible) ── */}
        {(mode === 'idle' || mode === 'picking-icon') && (
          <button
            type="button"
            draggable={mode === 'idle'}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDragOver={handleDragOver}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            className={cn(
              'w-full flex items-center gap-1.5 rounded px-2 py-1 text-sm hover:bg-muted transition-colors',
              selectedId === node.id && 'bg-primary text-primary-foreground hover:bg-primary',
              mode === 'picking-icon' && 'ring-1 ring-primary',
              dragOver && 'ring-1 ring-primary bg-primary/10'
            )}
            style={{ paddingLeft: `${indentPx}px` }}
            onClick={() => mode === 'idle' && onSelect(node.id)}
          >
            {hasChildren ? (
              <span
                className="w-3 shrink-0 flex items-center justify-center text-muted-foreground/60"
                style={{ fontSize: '12px' }}
                onClick={(e) => { e.stopPropagation(); if (mode === 'idle') setTreeOpen((o) => !o) }}
              >
                {treeOpen ? '▼' : '▶'}
              </span>
            ) : (
              <span className="w-3 shrink-0" />
            )}
            <span className="shrink-0">{node.icon}</span>
            <span className="truncate flex-1 text-left">{node.name}</span>

            {actions && hovered && mode === 'idle' ? (
              <span
                className={cn(
                  'text-xs shrink-0 px-1 rounded hover:bg-black/10 opacity-60',
                  selectedId === node.id && 'opacity-80'
                )}
                onClick={(e) => { e.stopPropagation(); openMenu() }}
              >
                •••
              </span>
            ) : count != null && count > 0 && mode === 'idle' ? (
              <span className={cn('text-xs shrink-0 opacity-60', selectedId === node.id && 'opacity-80')}>
                {count}
              </span>
            ) : null}
          </button>
        )}

        {/* Error inline */}
        {localError && (
          <p className="text-xs text-destructive px-2 pb-1">{localError}</p>
        )}

        {/* Menu contextuel */}
        {menuOpen && actions && mode === 'idle' && (
          <CollectionMenu
            onOpenInKarakeep={() => actions.onOpenInKarakeep(node)}
            onCreateNested={startCreate}
            onRename={startRename}
            onChangeIcon={startPickIcon}
            onDelete={startDelete}
            onClose={closeMenu}
          />
        )}
      </div>

      {/* Emoji picker — overlay fixe, positionné pour rester dans 800×600 */}
      {mode === 'picking-icon' && (
        <div
          data-emoji-picker
          style={{ position: 'fixed', top: pickerPos.top, left: pickerPos.left, zIndex: 200 }}
        >
          <Picker
            data={data}
            onEmojiSelect={handleEmojiPick}
            set="native"
            skinTonePosition="none"
            previewPosition="none"
            width={300}
            height={380}
          />
        </div>
      )}

      {/* Formulaire création collection imbriquée */}
      {mode === 'creating' && (
        <form
          onSubmit={confirmCreate}
          className="flex items-center gap-1 py-1 pr-2"
          style={{ paddingLeft: `${4 + (depth + 1) * 16}px` }}
        >
          <input
            value={iconValue}
            onChange={(e) => setIconValue(e.target.value)}
            className={iconInputClass}
            placeholder="📁"
          />
          <input
            autoFocus
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && cancel()}
            className={inputClass}
            placeholder="Collection name"
          />
          <button type="submit" disabled={saving || !inputValue.trim()} className={confirmBtnClass}>✓</button>
          <button type="button" onClick={cancel} className={cancelBtnClass}>✗</button>
        </form>
      )}

      {hasChildren && treeOpen && (
        <ListSelector
          nodes={node.children}
          selectedId={selectedId}
          onSelect={onSelect}
          stats={stats}
          actions={actions}
          depth={depth + 1}
          rootNodes={rootNodes}
        />
      )}
    </li>
  )
}
