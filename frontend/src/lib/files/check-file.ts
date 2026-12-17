/* What each upload accepts, checked in the browser for a quick message only: the server decides (type, size, rights). Never svg or html. */
export type FileTujuan = 'progres' | 'logo'

const IMAGES = ['image/jpeg', 'image/png', 'image/webp']

export const fileRules: Record<FileTujuan, { types: string[]; maxBytes: number; max: number; what: string }> = {
  progres: { types: [...IMAGES, 'application/pdf'], maxBytes: 5 * 1024 * 1024, max: 4, what: 'Foto (JPG, PNG, WEBP) atau PDF, paling besar 5 MB' },
  logo: { types: IMAGES, maxBytes: 1024 * 1024, max: 1, what: 'Gambar JPG, PNG, atau WEBP, paling besar 1 MB' },
}

/* '' when the file may be sent, else a plain message */
export function checkFile(f: { name: string; type: string; size: number }, tujuan: FileTujuan): string {
  const r = fileRules[tujuan]
  if (!r.types.includes(f.type)) return `${f.name} tidak bisa dipakai. ${r.what}.`
  if (f.size > r.maxBytes) return `${f.name} terlalu besar. ${r.what}.`
  return ''
}
