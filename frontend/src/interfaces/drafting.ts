import type { IllustrationName } from '@/data/illustrations'
import type { Counterparty, CounterpartyType, Village } from '@/interfaces/master'

export type TemplateKey = 'pengadaan' | 'hibah' | 'bumdes' | 'sewa'

/* How a contract type is shown and asked about in the wizard. */
export interface TemplateInfo {
  label: string
  desc: string
  art: IllustrationName
  partyTypes: CounterpartyType[]
  workLabel: string
  workPlaceholder: string
}

/* The letterhead of a village, copied into each contract version so a signed letter keeps the head it was signed with */
export interface Kop {
  kabupaten: string
  kecamatan: string
  desa: string
  alamat: string
  kontak: string
  /* left: the regency logo, an https address or the API's /files/<id>; logoFileId when it was uploaded (names kept for older jawabanForm.kop) */
  logo: string
  logoFileId?: string
  /* right: the province logo, the same way */
  logoProvinsi?: string
  logoProvinsiFileId?: string
}

export type KopLogo = 'logo' | 'logoProvinsi'

export type Perataan = 'justify' | 'left' | 'center' | 'right'

export interface Answers {
  work: string
  value: number
  deadline: string
  scheme: 'Sekaligus' | 'Termin'
  terms: number
  method: string
  /* kept in jawabanForm with the other answers */
  kop?: Kop
  format?: { perataan: Perataan }
}

export interface Clause { key: string; title: string; text: string; plain: string; legal: string; legalReferenceId?: number }

export type ClauseSource = 'ai' | 'manual'

export interface Finding {
  id: string
  severity: 'kritis' | 'saran'
  title: string
  text: string
  clauseKey?: string
  fixable: boolean
  applied?: boolean
  /* the clause text the AI proposes instead; "Terapkan" puts it in the clause */
  usulan?: string
}

export interface Audit { at: string; score: number; findings: Finding[] }

export interface Ctx { village: Village; head: string; party: Counterparty }
