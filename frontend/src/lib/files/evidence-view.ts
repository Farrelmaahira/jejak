/* Pure rules for uploads and saved evidence (no imports, so node:test loads it) */

export const NOT_READY = 'Unggah file belum tersedia di server. Untuk sementara tempel tautan.'

/* The message for a failed POST /files: a server without the endpoint yet (404/405) reads as "not available", any other answer as the server wrote it */
export const uploadError = (status: number, error: string) => (status === 404 || status === 405 ? NOT_READY : error)

/* How one saved evidence item shows: a picture (fetched with the token), a PDF to download, or a pasted https link */
export function evidenceKind(mime: string, key = ''): 'image' | 'pdf' | 'link' | 'other' {
  if (mime === 'text/uri-list') return /^https:\/\//i.test(key) ? 'link' : 'other'
  if (mime === 'application/pdf') return 'pdf'
  return ['image/jpeg', 'image/png', 'image/webp'].includes(mime) ? 'image' : 'other'
}
