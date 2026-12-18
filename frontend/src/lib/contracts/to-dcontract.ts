import type { ContractAudit } from '@/interfaces/api'
import type { UserRole } from '@/interfaces/auth'
import type { DContract, Review, Seal, Version } from '@/interfaces/db'
import type { Answers, Audit, Clause, TemplateKey } from '@/interfaces/drafting'
import type { ContractLifecycleResponse, ContractVersionItem, DocumentSealItem } from '@/lib/api/contracts'
import { clausesFromText } from '@/lib/api/clauses-from-text'
import { serverSignatures } from '@/lib/contracts/server-signatures'
import { backendJenis } from '@/data/drafting'
import { toContractStatus } from '@/lib/contracts/to-contract-status'
import { villageById } from '@/lib/master/village-by-id'

const DECISIONS: Record<string, 'setuju' | 'revisi'> = { setuju: 'setuju', minta_revisi: 'revisi' }

const asClauses = (v: ContractVersionItem): Clause[] => {
  const saved = v.jawabanForm?.clauses
  if (Array.isArray(saved)) return saved.map((c, i) => ({ key: String(c.key ?? `P-${i + 1}`), title: String(c.title ?? ''), text: String(c.text ?? ''), plain: '', legal: '' }))
  return clausesFromText(v.isi).map((c, i) => ({ key: `P-${i + 1}`, title: c.title, text: c.text, plain: '', legal: '' }))
}

/* The answers the server kept for this version, with the contract's own fields as the floor. */
const asAnswers = (l: ContractLifecycleResponse, v: ContractVersionItem): Answers => {
  const k = l.contract
  const f = (v.jawabanForm ?? {}) as Partial<Answers>
  return {
    work: f.work ?? k.judul,
    value: f.value ?? k.nilai,
    deadline: f.deadline ?? k.tenggat,
    scheme: f.scheme ?? (k.skemaPembayaran === 'termin' ? 'Termin' : 'Sekaligus'),
    terms: f.terms ?? 2,
    method: f.method ?? 'Pengadaan langsung',
    ...(f.kop && { kop: f.kop }),
    ...(f.format && { format: f.format }),
  }
}

/* A contract the server returned (lifecycle + latest audit) in the shape the dashboard works with.
   `code` is the contract number the user followed to get here, so the route finds the contract again. The server already scoped it to this user, so the parties are tied to the signed-in role instead of ids the browser may not know. */
export function toDContract(l: ContractLifecycleResponse, audit: ContractAudit | null, role: UserRole, code?: string): DContract {
  const k = l.contract
  const template = (Object.keys(backendJenis) as TemplateKey[]).find((t) => backendJenis[t] === k.jenis) ?? 'pengadaan'
  const latest = l.currentVersion.nomorVersi
  const auditOf = (v: ContractVersionItem): Audit => ({
    at: v.createdAt,
    score: v.nomorVersi === latest && audit ? audit.skor : k.integrityScore,
    findings: v.nomorVersi === latest && audit ? audit.findings.map((f, i) => ({ id: `${f.kodePasal}-${i}`, severity: f.tingkat, title: f.kodePasal, text: f.pesan, clauseKey: f.kodePasal, fixable: false })) : [],
  })
  const versions: Version[] = l.versions.map((v) => ({ no: v.nomorVersi, at: v.createdAt, answers: asAnswers(l, v), clauses: asClauses(v), audit: auditOf(v), source: v.sumber === 'ai' ? 'ai' : 'manual' }))
  const reviews: Review[] = l.reviews.map((r) => ({
    id: String(r.id),
    versionNo: l.versions.find((v) => v.id === r.versionId)?.nomorVersi ?? latest,
    clauseKey: r.kodePasal ?? '',
    author: r.penulis || k.counterpartyNama || 'Pihak kedua',
    role: 'pihak_kedua',
    text: r.komentar,
    at: r.waktu,
    resolved: r.resolved ?? r.status === 'selesai',
    replies: (r.replies ?? []).map((x) => ({ author: x.authorName, role: x.authorRole === 'desa' ? 'perangkat_desa' : 'pihak_kedua', text: x.isi, at: x.waktu })),
  }))
  // only a decision on the latest version counts: a new version sent after a revision request starts a new review
  const decision = l.reviews.filter((r) => r.versionId === l.currentVersion.id && DECISIONS[r.status]).sort((a, b) => a.id - b.id).at(-1)
  // A signature only counts for the version it was made on, the same rule the server seals by.
  const signatures = serverSignatures(
    l.signatures.filter((s) => s.versionId === l.currentVersion.id),
    k.counterpartyNama ?? 'Pihak kedua',
  )
  return {
    code: code || `PRK-2026-${String(k.id).padStart(3, '0')}`,
    apiId: k.id,
    villageId: k.villageId ? villageById(k.villageId)!.id : (role.villageId ?? ''),
    template,
    title: k.judul,
    counterpartyId: role.role === 'pihak_kedua' && role.counterpartyId ? role.counterpartyId : String(k.counterpartyId ?? ''),
    status: toContractStatus(k.status),
    createdAt: k.createdAt.slice(0, 10),
    versions,
    reviews,
    ...(decision && { reviewDecision: DECISIONS[decision.status], reviewNote: decision.komentar || undefined }),
    signatures,
    seals: l.seal ? [sealOf(l.seal, l.versions.find((v) => v.id === l.seal!.versionId), latest)] : [],
    terms: [],
    progress: [],
    // the server's own status history; an older server without it leaves one row with the creation date (by 'Server')
    history: l.statusHistory?.length
      ? l.statusHistory.map((h) => ({ status: toContractStatus(h.statusKe), at: h.waktu, by: h.aktorNama || 'Sistem', ...(h.statusDari && { from: toContractStatus(h.statusDari) }) }))
      : [{ status: toContractStatus(k.status), at: k.createdAt, by: 'Server' }],
  }
}

/* The server hashes the raw isi of the version it sealed; keep that text as is (no trim, no newline changes) to check it later */
function sealOf(seal: DocumentSealItem, sealed: ContractVersionItem | undefined, latest: number): Seal {
  return { hash: seal.sha256, at: seal.waktuSegel, prev: null, versionNo: sealed?.nomorVersi ?? latest, text: sealed?.isi }
}
