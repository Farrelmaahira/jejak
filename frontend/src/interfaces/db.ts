import type { Answers, Audit, Clause, ClauseSource, TemplateKey } from '@/interfaces/drafting'
import type { RoleKey } from '@/interfaces/auth'
import { pubFields } from '@/data/db'
import type { ProgressEvidence } from '@/interfaces/api'

export type ContractStatus = 'draf' | 'diaudit' | 'ditinjau' | 'ditandatangani' | 'dipublikasikan' | 'berjalan' | 'selesai' | 'dibatalkan'

/* Surat Perintah Kerja: the number and dates that start the work. */
export interface Spk { number: string; date: string; start: string; end: string }

export interface Version { no: number; at: string; answers: Answers; clauses: Clause[]; audit: Audit; note?: string; source?: ClauseSource }

export interface ReviewReply { author: string; role: RoleKey; text: string; at: string }

export interface Review { id: string; versionNo: number; clauseKey: string; author: string; role: RoleKey; text: string; at: string; resolved?: boolean; replies: ReviewReply[] }

/* image: the handwritten signature as a PNG data URL (absent on seeded contracts) */
/* image: a drawing made on this device (data URL); fileId: the drawing the server keeps (GET /files/{id}) */
export interface Signature { by: string; at: string; image?: string; fileId?: number }

export interface Meterai { serial: string; at: string }

export interface ContractSignatures { desa?: Signature; pihak?: Signature; meterai?: Meterai }

/* text: for a server seal, the exact contract_versions.isi the server hashed (the sealed version, byte for byte) */
export interface Seal { hash: string; at: string; prev: string | null; versionNo: number; text?: string }

/* apiId: payment_terms.id when the term comes from the server (needed to pay it) */
export interface Term { no: number; label: string; percent: number; amount: number; planDate: string; paidDate?: string; apiId?: number; submitted?: boolean }

/* bukti: the server's evidence of a report (files and pasted links), see hooks/use-evidence */
export interface ProgressEntry { id: string; percent: number; note: string; at: string; by: string; role: RoleKey; photos: number; bukti?: ProgressEvidence[] }

export type PubField = (typeof pubFields)[number]

export interface DContract {
  code: string
  /* backend contracts.id, set once POST /contracts succeeded; absent = local-only prototype contract */
  apiId?: number
  /* the server's contract number (contracts.nomor), shown on screen; code stays the key of the URL and the local store */
  number?: string
  /* the latest progress percent the server lists for it (GET /contracts), for lists that never load the reports themselves */
  serverProgress?: number
  villageId: string
  template: TemplateKey
  title: string
  counterpartyId: string
  status: ContractStatus
  createdAt: string
  versions: Version[]
  reviewDecision?: 'setuju' | 'revisi'
  reviewNote?: string
  reviews: Review[]
  signatures: ContractSignatures
  seals: Seal[]
  spk?: Spk
  terms: Term[]
  progress: ProgressEntry[]
  publication?: { at: string; fields: PubField[] }
  /* status changes, oldest first; from: the status before (the server's statusDari) */
  history: { status: ContractStatus; at: string; by: string; from?: ContractStatus }[]
}

export type ReportFlow = 'baru' | 'diverifikasi' | 'diteruskan' | 'ditindaklanjuti' | 'ditutup'

export type ActionKind = 'diterima' | 'tanggapan' | 'klarifikasi' | 'verifikasi' | 'eskalasi' | 'selesai' | 'tindak_lanjut' | 'tutup'

export interface ReportAction { id: string; at: string; by: string; role?: RoleKey; kind: ActionKind; text: string }

export interface DReport {
  id: string
  /* citizen_reports.id when the report comes from the API */
  apiId?: number
  contractCode: string
  category: string
  clause: string
  text: string
  location?: string
  date: string
  reporter: string
  /* Account email of the citizen who sent it, and their real name (hidden from the village government) */
  owner?: string
  photos: number
  /* the photos themselves when the report comes from the API (fetched with the token to show) */
  bukti?: ProgressEvidence[]
  flow: ReportFlow
  actions: ReportAction[]
}

export interface Db { contracts: DContract[]; reports: DReport[] }
