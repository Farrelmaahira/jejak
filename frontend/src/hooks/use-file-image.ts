import { useEffect, useState } from 'react'
import { fetchFileBlob } from '@/lib/files/upload-file'

/* A picture stored as a server file (GET /files/{id} needs the token, so a plain <img> would be refused): a blob address while
   shown, freed on unmount. Undefined while loading, without an id, or when the server does not give it to this viewer. */
export function useFileImage(fileId?: number): string | undefined {
  const [shown, setShown] = useState<{ id: number; url: string } | null>(null)
  useEffect(() => {
    if (!fileId) return
    let live = true
    let made = ''
    fetchFileBlob(fileId).then((b) => {
      if (!b || !live) return
      made = URL.createObjectURL(b)
      setShown({ id: fileId, url: made })
    })
    return () => {
      live = false
      if (made) URL.revokeObjectURL(made)
    }
  }, [fileId])
  return shown && shown.id === fileId ? shown.url : undefined
}
