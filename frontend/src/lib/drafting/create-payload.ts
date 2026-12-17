import type { Answers, Clause, ClauseSource, TemplateKey } from '@/interfaces/drafting'
import type { CreateContractPayload } from '@/lib/api/contracts'
import { toApiClauses } from '@/lib/api/to-api-clauses'
import { wizardPayload } from '@/lib/drafting/wizard-payload'

/* POST /contracts body for a draft: the wizard answers plus the clauses as written (also as override text for older backends) */
export const createPayload = (template: TemplateKey, answers: Answers, party: number, clauses: Clause[], source: ClauseSource): CreateContractPayload => ({
  ...wizardPayload(template, answers, party),
  jawabanForm: { ...answers, clauses: clauses.map((c) => ({ key: c.key, title: c.title, text: c.text })) },
  drafTeksOverride: clauses.map((c) => `[${c.title}]\n${c.text}`).join('\n\n'),
  sumber: source,
  clauses: toApiClauses(clauses),
})
