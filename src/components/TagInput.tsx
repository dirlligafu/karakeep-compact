import { useState, useRef, useEffect } from 'react'
import type { KTag } from '@/lib/karakeep'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'

interface Props {
  selected: string[]
  onChange: (tags: string[]) => void
  suggestions: KTag[]
}

export function TagInput({ selected, onChange, suggestions }: Props) {
  const [input, setInput] = useState('')
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const filtered = input.trim()
    ? suggestions.filter(
        (t) =>
          t.name.toLowerCase().includes(input.toLowerCase()) &&
          !selected.includes(t.name)
      )
    : []

  function addTag(name: string) {
    const trimmed = name.trim()
    if (trimmed && !selected.includes(trimmed)) {
      onChange([...selected, trimmed])
    }
    setInput('')
    setOpen(false)
  }

  function removeTag(name: string) {
    onChange(selected.filter((t) => t !== name))
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if ((e.key === 'Enter' || e.key === ',') && input.trim()) {
      e.preventDefault()
      addTag(input)
    }
    if (e.key === 'Backspace' && !input && selected.length > 0) {
      removeTag(selected[selected.length - 1])
    }
  }

  // Ferme le dropdown si clic en dehors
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
      <div className="flex flex-wrap gap-1 p-1.5 border rounded-md min-h-9 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
        {selected.map((tag) => (
          <Badge key={tag} variant="secondary" className="gap-1">
            {tag}
            <button
              type="button"
              onClick={() => removeTag(tag)}
              className="opacity-60 hover:opacity-100"
            >
              ×
            </button>
          </Badge>
        ))}
        <Input
          value={input}
          onChange={(e) => { setInput(e.target.value); setOpen(true) }}
          onKeyDown={handleKeyDown}
          onFocus={() => setOpen(true)}
          placeholder={selected.length === 0 ? 'Add tags…' : ''}
          className="border-0 ring-0 focus-visible:border-0 focus-visible:ring-0 h-auto p-0 min-w-20 flex-1 shadow-none text-sm"
        />
      </div>

      {open && filtered.length > 0 && (
        <ul className="absolute z-10 w-full mt-1 border rounded-md bg-popover shadow-md max-h-32 overflow-y-auto">
          {filtered.map((t) => (
            <li
              key={t.id}
              className="px-3 py-1.5 text-sm cursor-pointer hover:bg-muted"
              onMouseDown={(e) => { e.preventDefault(); addTag(t.name) }}
            >
              {t.name}
              <span className="ml-2 text-xs text-muted-foreground">{t.numBookmarks}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
