import { useEffect, useState } from 'react'

export function AuthImage({ src, apiKey, className }: { src: string; apiKey: string; className?: string }) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null)

  useEffect(() => {
    let objectUrl: string
    fetch(src, { headers: { Authorization: `Bearer ${apiKey}` } })
      .then((res) => res.blob())
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob)
        setBlobUrl(objectUrl)
      })
      .catch(() => {})
    return () => { if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [src, apiKey])

  if (!blobUrl) return null
  return <img src={blobUrl} alt="" className={className} />
}
