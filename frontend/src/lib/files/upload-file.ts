import type { ApiResult } from '@/interfaces/api'
import { apiRequest } from '@/lib/api/api-request'
import type { FileTujuan } from '@/lib/files/check-file'
import { uploadError } from '@/lib/files/evidence-view'
import { getAuthToken } from '@/lib/api/reports'
import { DUMMY } from '@/lib/api/mock'

export interface UploadedFile {
  id: number
  mime: string
  ukuran: number
  /* "/api/v1/files/<id>", see fileUrl */
  url: string
}

/* POST /files?tujuan=progres|logo (multipart field "file"). Until the server has the endpoint (404/405) the person is told to paste a link;
   400/403/429 bring the server's own message. */
export async function uploadFile(file: File, tujuan: FileTujuan): Promise<ApiResult<UploadedFile>> {
  const body = new FormData()
  body.append('file', file)
  const r = await apiRequest<UploadedFile>(`/files?tujuan=${tujuan}`, { method: 'POST', body })
  return r.ok ? r : { ...r, error: uploadError(r.status, r.error) }
}

const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1').replace(/\/api\/v1\/?$/, '')

/* The address an <img> can load: the server's "/api/v1/files/<id>" on the API host */
export const fileUrl = (url: string) => (url.startsWith('/') ? `${API_ORIGIN}${url}` : url)

/* Only an https address, the API's own files or a local preview may become an image source (never javascript: or data: html) */
export const safeImageSrc = (src?: string) => (src && (/^https:\/\//i.test(src) || src.startsWith(API_ORIGIN) || src.startsWith('blob:')) ? src : undefined)

/* GET /files/{id} with the token (progress evidence is not public): a blob, or null when the server refuses */
export async function fetchFileBlob(id: number): Promise<Blob | null> {
  if (DUMMY) return null
  try {
    const res = await fetch(`${API_ORIGIN}/api/v1/files/${id}`, { headers: { Authorization: `Bearer ${getAuthToken()}` } })
    return res.ok ? await res.blob() : null
  } catch {
    return null
  }
}
