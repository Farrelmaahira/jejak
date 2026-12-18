import type { Session } from '@/interfaces/auth'
import type { Answers, Audit, Clause, ClauseSource, TemplateKey } from '@/interfaces/drafting'
import { createContractAPI } from '@/lib/api/contracts'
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
}

/* Saves the wizard contract as a draft locally (instant UI) and on the backend; returns the local code and the server id (absent when the server did not take it). */
export async function saveWizardContract(input: Input, session: Session): Promise<{ code: string; apiId?: number; number?: string }> {
  // an AI heading copied into a clause ("[P-05] JUDUL") never reaches the saved contract
  const i = { ...input, clauses: cleanClauses(input.clauses) }
  // the letterhead goes with the version (jawabanForm.kop), so a later change of kop never alters this letter
  const answers = { ...i.answers, kop: kopFor(session.role.villageId ?? '', db.get().contracts) }
  const code = createContract({ template: i.template, answers, counterpartyId: i.partyId, clauses: i.clauses, audit: i.audit, send: false, source: i.source }, session)
  const saved = await createContractAPI(createPayload(i.template, answers, i.party, i.clauses, i.source))
  // the server numbers versions; keep the local copy on the same number
  // and on the server's number at once, so the page address and header never show the local code
  const number = saved?.id ? serverNumber(saved) : undefined
  if (saved?.id) update(code, (x) => ({ ...x, apiId: saved.id, ...(number ? { number } : {}), versions: x.versions.map((v) => ({ ...v, no: Number(saved.nomorVersi) || v.no })) }))
  return { code, apiId: saved?.id, number }
}
