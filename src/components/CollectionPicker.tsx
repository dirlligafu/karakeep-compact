import { useState, useRef, useEffect } from 'react'
import { ListSelector } from '@/components/ListSelector'
import { findNode } from '@/lib/karakeep'
import type { KListNode } from '@/lib/karakeep'

interface Props {
  tree: KListNode[]
  selectedId: string | null
  onSelect: (id: string | null) => void
}

export function CollectionPicker({ tree, selectedId, onSelect }: Props) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const selected = selectedId ? findNode(tree, selectedId) : null
  const label = selected ? `${selected.icon} ${selected.name}` : 'No collection'

  function handleSelect(id: string) {
    onSelect(id)
    setOpen(false)
  }

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between rounded-lg border border-input bg-background px-2.5 py-2 text-sm hover:bg-muted transition-colors"
      >
        <span className="truncate">{label}</span>
        <span className="opacity-50 shrink-0 ml-2">{open ? '▴' : '▾'}</span>
      </button>

      {open && (
        <div className="absolute z-50 w-full bottom-full mb-1 border rounded-lg bg-popover shadow-md max-h-52 overflow-y-auto">
          <ul className="space-y-0.5 p-1">
            <li>
              <button
                type="button"
                onClick={() => { onSelect(null); setOpen(false) }}
                className={`w-full text-left rounded px-2 py-1 text-sm hover:bg-muted transition-colors${selectedId === null ? ' bg-primary text-primary-foreground hover:bg-primary' : ''}`}
              >
                No collection
              </button>
            </li>
          </ul>
          <ListSelector
            nodes={tree}
            selectedId={selectedId}
            onSelect={handleSelect}
          />
        </div>
      )}
    </div>
  )
}
