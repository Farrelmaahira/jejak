import type { Session } from '@/interfaces/auth'
import type { Answers, Audit, Clause, ClauseSource, Kop, TemplateKey } from '@/interfaces/drafting'
import type { ApiResult } from '@/interfaces/api'
import { apiRequest } from '@/lib/api/api-request'
import { createContractAPI, type ContractDetailResponse } from '@/lib/api/contracts'
import { DUMMY } from '@/lib/api/mock'
import { createContract } from '@/lib/db/create-contract'
import { update } from '@/lib/db/update'
import { createPayload } from '@/lib/drafting/create-payload'
import { db } from '@/lib/db/db'
import { kopFor } from '@/lib/letter/kop'
import { cleanClauses } from '@/lib/letter/clause-parts'
import { serverNumber } from '@/lib/dash/contract-href'

interface Input {
  template: TemplateKey
  answers: Answers
  partyId: string
  /* backend counterparty id */
  party: number
  clauses: Clause[]
  audit: Audit
  source: ClauseSource
  /* the village letterhead as the server has it (GET /villages/{id}/kop) */
  kop?: Kop
}

/* Saves the wizard contract as a draft on the server first; only what the server took is put in the dashboard store.
   Returns the local code, the server id and number, or the error when the server did not take it (nothing is kept then). */
export async function saveWizardContract(input: Input, session: Session): Promise<{ code: string; apiId?: number; number?: string; error?: string }> {
  // an AI heading copied into a clause ("[P-05] JUDUL") never reaches the saved contract
  const i = { ...input, clauses: cleanClauses(input.clauses) }
  // the letterhead goes with the version (jawabanForm.kop), so a later change of kop never alters this letter
  const answers = { ...i.answers, kop: i.kop ?? kopFor(session.role.villageId ?? '', db.get().contracts) }
  const payload = createPayload(i.template, answers, i.party, i.clauses, i.source)
  const res: ApiResult<ContractDetailResponse | null> = DUMMY
    ? { ok: true, data: await createContractAPI(payload) }
    : await apiRequest<ContractDetailResponse>('/contracts', { method: 'POST', body: payload })
  if (!res.ok || !res.data?.id) return { code: '', error: `Kontrak belum tersimpan di server. ${res.ok ? 'Coba lagi sebentar lagi.' : res.error}` }
  const saved = res.data
  const code = createContract({ template: i.template, answers, counterpartyId: i.partyId, clauses: i.clauses, audit: i.audit, send: false, source: i.source }, session)
  // the server numbers versions and the contract; the page address and header never show a local code
  const number = serverNumber(saved)
  update(code, (x) => ({ ...x, apiId: saved.id, ...(number ? { number } : {}), versions: x.versions.map((v) => ({ ...v, no: Number(saved.nomorVersi) || v.no })) }))
  return { code, apiId: saved.id, number }
}
