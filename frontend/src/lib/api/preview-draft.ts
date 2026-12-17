import type { ApiResult, ContractAudit } from '@/interfaces/api'
import type { Clause } from '@/interfaces/drafting'
import type { WizardPreviewPayload } from '@/lib/api/contracts'
import { apiRequest } from '@/lib/api/api-request'
import { fromApiClauses } from '@/lib/api/from-api-clauses'
import { toContractAudit } from '@/lib/api/to-contract-audit'

/* POST /contracts/wizard/preview: AI draft. 503 AI_UNAVAILABLE (no draft) comes back as an error with code.
   A draft whose audit failed comes back 200 with auditTersedia false: then audit is null and auditNotice says why. */
export async function previewDraft(payload: WizardPreviewPayload): Promise<ApiResult<{ clauses: Clause[]; model: string; audit: ContractAudit | null; auditNotice: string | null }>> {
  const r = await apiRequest<{ clauses?: unknown; model?: unknown; integrityScore?: unknown; findings?: unknown; auditTersedia?: unknown; auditPesan?: unknown }>('/contracts/wizard/preview', { method: 'POST', body: payload })
  if (!r.ok) return r
  const clauses = Array.isArray(r.data?.clauses) ? fromApiClauses(r.data.clauses) : []
  if (!clauses.length) return { ok: false, status: 200, error: 'Server belum mengirim pasal draf. Coba lagi, atau tulis pasal secara manual.' }
  const model = String(r.data.model ?? '')
  // score 0 with no findings is the server's "audit failed" placeholder, never a real score
  if (r.data.auditTersedia === false) {
    const notice = typeof r.data.auditPesan === 'string' && r.data.auditPesan.trim() ? r.data.auditPesan : 'Audit AI sedang tidak tersedia.'
    return { ok: true, data: { clauses, model, audit: null, auditNotice: notice } }
  }
  // the AI's own audit of the draft (integrityScore + findings); null when an older backend does not send it
  const audit = toContractAudit({ skor: r.data.integrityScore, model: r.data.model, findings: r.data.findings })
  return { ok: true, data: { clauses, model, audit, auditNotice: null } }
}
