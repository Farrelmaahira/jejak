import { useEffect, useState } from 'react'
import type { ProgressEvidence } from '@/interfaces/api'
import { evidenceKind } from '@/lib/files/evidence-view'
import { fetchFileBlob } from '@/lib/files/upload-file'

export interface EvidenceView {
  kind: 'image' | 'pdf' | 'link' | 'other'
  /* blob: address of a picture (loaded with the token), or the https link */
  src?: string
  /* a PDF: fetched with the token and saved on click */
  download?: () => void
  /* a picture the server would not give this viewer (no token, not a party) */
  denied?: boolean
}

/* Saved progress evidence, ready to show: pictures are fetched with the token (a plain <img> would be refused) and freed on unmount,
   PDFs download on click, pasted links stay links. Keyed by fileId. */
export function useEvidence(list: ProgressEvidence[]) {
  const [blobs, setBlobs] = useState<Record<number, string>>({})
  const ids = list.filter((e) => evidenceKind(e.mime) === 'image').map((e) => e.fileId)
  const key = ids.join(',')

  useEffect(() => {
    let live = true
    const made: string[] = []
    for (const id of key ? key.split(',').map(Number) : []) {
      fetchFileBlob(id).then((b) => {
        // '' marks a picture this viewer may not see
        if (!b) {
          if (live) setBlobs((all) => ({ ...all, [id]: '' }))
          return
        }
        const url = URL.createObjectURL(b)
        made.push(url)
        if (live) setBlobs((all) => ({ ...all, [id]: url }))
        else URL.revokeObjectURL(url)
      })
    }
    return () => {
      live = false
      made.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [key])

  const save = async (e: ProgressEvidence) => {
    const b = await fetchFileBlob(e.fileId)
    if (!b) return
    const url = URL.createObjectURL(b)
    const a = Object.assign(document.createElement('a'), { href: url, download: `bukti-${e.fileId}.pdf` })
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const view = (e: ProgressEvidence): EvidenceView => {
    const kind = evidenceKind(e.mime, e.kunciPenyimpanan)
    if (kind === 'image') return { kind, src: blobs[e.fileId] || undefined, denied: blobs[e.fileId] === '' }
    if (kind === 'link') return { kind, src: e.kunciPenyimpanan }
    if (kind === 'pdf') return { kind, download: () => void save(e) }
    return { kind }
  }
  return view
}
