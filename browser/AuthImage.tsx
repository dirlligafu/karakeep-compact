import { useEffect, useState } from 'react'

export function AuthImage({ src, apiKey, className }: { src: string; apiKey: string; className?: string }) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null)

  useEffect(() => {
    // Le fetch peut se terminer après le démontage : sans le drapeau, on créerait
    // un objectURL que le cleanup, déjà passé, ne révoquerait jamais.
    let cancelled = false
    let objectUrl: string | null = null

    fetch(src, { headers: { Authorization: `Bearer ${apiKey}` } })
      .then((res) => res.blob())
      .then((blob) => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(blob)
        setBlobUrl(objectUrl)
      })
      .catch(() => {})

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [src, apiKey])

  if (!blobUrl) return null
  return <img src={blobUrl} alt="" className={className} />
}
