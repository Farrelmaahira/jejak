export interface PublicContractSummary {
  id: number
  nomor: string
  judul: string
  jenis: string
  nilai: number
  tenggat: string
  status: string
  villageId: number
  villageName: string
  counterpartyNama: string
}

export interface PublicContractDetail extends PublicContractSummary {
  isiTeks: string
  klausulList: string[]
  integrityScore: number
  sha256Hash?: string
  /* the village letterhead (newer servers); logo and logoProvinsi are https or "/api/v1/files/<id>" */
  kop?: { kabupaten?: string; kecamatan?: string; desa?: string; alamat?: string; kontak?: string; logo?: string; logoProvinsi?: string } | null
  /* alignment of the letter body (newer servers) */
  perataan?: 'justify' | 'left' | 'center' | 'right' | null
  /* signatures of the latest version, without signer identity */
  tandaTangan?: { id: number; peranPihak: 'pertama' | 'kedua'; waktu: string }[]
  /* plan section 7.10: work and payment summary without notes or reporter names */
  progres?: {
    persenTerakhir: number
    terakhirDilaporkan: string | null
    spkMulai: string | null
    spkSelesai: string | null
    persenDibayar: number
    termin: { urutan: number; persen: number; status: string; jatuhTempo: string }[] | null
  } | null
}

export interface ReportAttachmentResponse {
  fileId: number
  kunciPenyimpanan: string
  mime: string
  ukuran: number
  diunggahPada: string
}

export interface ReportActionResponse {
  id: number
  reportId: number
  aktorUserId: number
  aktorNama?: string
  aktorPeran?: 'perangkat_desa' | 'bpd' | 'inspektorat' | 'sistem'
  tindakan: string
  catatan?: string
  diteruskanKeRole?: string
  waktu: string
}

export interface CreatedReportResponse {
  id: number
  contractId: number
  contractTitle?: string
  pelaporUserId: number
  pelaporNama?: string
  kodePelacakan: string
  kategori: string
  deskripsi: string
  lokasiLat?: number
  lokasiLng?: number
  status: string
  dibuatPada: string
  attachments?: ReportAttachmentResponse[]
  actions?: ReportActionResponse[]
}

export function getAuthToken(): string {
  if (typeof window === 'undefined') return ''
  return localStorage.getItem('jejak:token') || ''
}

export function setAuthToken(token: string) {
  if (typeof window === 'undefined') return
  localStorage.setItem('jejak:token', token)
}
