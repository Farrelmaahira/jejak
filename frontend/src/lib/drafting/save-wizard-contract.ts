import type { Session } from '@/interfaces/auth'
import type { Answers, Audit, Clause, ClauseSource, TemplateKey } from '@/interfaces/drafting'
import { createContractAPI } from '@/lib/api/contracts'
import { createContract } from '@/lib/db/create-contract'
import { update } from '@/lib/db/update'
import { createPayload } from '@/lib/drafting/create-payload'

interface Input {
  template: TemplateKey
  answers: Answers
  partyId: string
  /* backend counterparty id */
  party: number
  clauses: Clause[]
  audit: Audit
  source: ClauseSource
}

/* Saves the wizard contract as a draft locally (instant UI) and on the backend; returns the local code and the server id (absent when the server did not take it). */
export async function saveWizardContract(i: Input, session: Session): Promise<{ code: string; apiId?: number }> {
  const code = createContract({ template: i.template, answers: i.answers, counterpartyId: i.partyId, clauses: i.clauses, audit: i.audit, send: false, source: i.source }, session)
  const saved = await createContractAPI(createPayload(i.template, i.answers, i.party, i.clauses, i.source))
  // the server numbers versions; keep the local copy on the same number
  if (saved?.id) update(code, (x) => ({ ...x, apiId: saved.id, versions: x.versions.map((v) => ({ ...v, no: Number(saved.nomorVersi) || v.no })) }))
  return { code, apiId: saved?.id }
}
