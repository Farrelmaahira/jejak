import { useState } from 'react'
import { checkFile, fileRules, type FileTujuan } from '@/lib/files/check-file'
import { fileUrl, uploadFile } from '@/lib/files/upload-file'

export interface UploadItem {
  name: string
  /* blob: preview of an image; '' for a PDF (shown by name) */
  preview: string
  id?: string
  url?: string
}

/* Files picked or dropped in PhotoDrop, each sent to POST /files at once. The browser check is only for a quick message;
   a file the server refuses is taken off the list and its message shown as it is. */
export function useFileUpload(tujuan: FileTujuan, onUploaded?: (item: Required<UploadItem>) => void) {
  const [items, setItems] = useState<UploadItem[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const rules = fileRules[tujuan]

  const add = async (list: FileList | null) => {
    setError('')
    const files = Array.from(list ?? []).slice(0, Math.max(0, rules.max - items.length))
    if (list && list.length > files.length) setError(`Paling banyak ${rules.max} file.`)
    for (const file of files) {
      const problem = checkFile(file, tujuan)
      if (problem) {
        setError(problem)
        continue
      }
      const preview = file.type.startsWith('image/') ? URL.createObjectURL(file) : ''
      setItems((all) => [...all, { name: file.name, preview }])
      setBusy(true)
      const r = await uploadFile(file, tujuan)
      setBusy(false)
      if (!r.ok) {
        setError(r.error)
        setItems((all) => all.filter((x) => x.preview !== preview || x.name !== file.name))
        continue
      }
      const done = { name: file.name, preview, id: String(r.data.id), url: fileUrl(r.data.url) }
      setItems((all) => all.map((x) => (x.name === file.name && x.preview === preview ? done : x)))
      onUploaded?.(done)
    }
  }

  const remove = (i: number) => {
    const x = items[i]
    if (x?.preview) URL.revokeObjectURL(x.preview)
    setItems((all) => all.filter((_, j) => j !== i))
  }

  return { items, error, busy, add, remove, ids: items.filter((x) => x.id).map((x) => Number(x.id)), reset: () => setItems([]), accept: rules.types.join(','), rules }
}
