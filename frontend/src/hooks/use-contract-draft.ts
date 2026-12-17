import { useState } from 'react'
import { useAiRetry } from '@/hooks/use-ai-retry'
import type { ContractAudit } from '@/interfaces/api'
import type { Answers, Audit, Clause, ClauseSource, TemplateKey } from '@/interfaces/drafting'
import { backendJenis } from '@/data/drafting'
import { fetchDraftOptions } from '@/lib/api/fetch-draft-options'
import { previewDraft } from '@/lib/api/preview-draft'
import { draftContext } from '@/lib/db/draft-context'
import { applyFinding } from '@/lib/drafting/apply-finding'
import { auditDraft } from '@/lib/drafting/audit-draft'
import { nowIso } from '@/lib/dates/now-iso'
import { fromServerAudit } from '@/lib/drafting/from-server-audit'
import { draftClauses } from '@/lib/drafting/draft-clauses'
import { reaudit } from '@/lib/drafting/reaudit'
import { PARTY_NOT_ON_SERVER, partyApiId } from '@/lib/drafting/party-api-id'
import { wizardPayload } from '@/lib/drafting/wizard-payload'
import { toApiClauses } from '@/lib/api/to-api-clauses'
import { stripClauseHead } from '@/lib/letter/clause-parts'

interface Options {
  template: TemplateKey | null
  answers: Answers
  partyId: string
  regionId: string
  villageId?: string
  /* "provider:model" to try first; empty = the server chooses */
  aiModel: string
  onAnswers: (a: Answers) => void
}

/* The clauses of the wizard: drafting (AI or manual), editing and the live audit. */
export function useContractDraft({ template, answers, partyId, regionId, villageId, aiModel, onAnswers }: Options) {
  const retry = useAiRetry()
  const [clauses, setClauses] = useState<Clause[]>([])
  const [localAudit, setAudit] = useState<Audit | null>(null)
  // the AI's own audit of its draft, with the clauses as the AI wrote them; edits change what counts as fixed
  const [ai, setAi] = useState<{ audit: ContractAudit; original: Clause[]; at: string } | null>(null)
  const [mode, setMode] = useState<ClauseSource>('ai')
  const [edited, setEdited] = useState(false)
  const [thinking, setThinking] = useState(false)
  // checking edited clauses again: they stay on screen meanwhile
  const [checking, setChecking] = useState(false)
  // ids of the AI suggestions the person chose to ignore
  const [dismissed, setDismissed] = useState<string[]>([])
  const [loadingTemplate, setLoadingTemplate] = useState(false)
  const [error, setError] = useState('')
  const [model, setModel] = useState<string | null>(null)
  // why the AI could not audit its draft; the local rule check stands in meanwhile
  const [auditNotice, setAuditNotice] = useState<string | null>(null)

  const apply = (list: Clause[], source: ClauseSource) => {
    setClauses(list)
    setAudit(auditDraft(template!, answers, list, regionId))
    setMode(source)
    setEdited(false)
  }

  const partyOrError = () => {
    const party = partyApiId(partyId)
    if (party === null) setError(PARTY_NOT_ON_SERVER)
    return party
  }
  // one call for both a first draft (no clauses) and a new check of edited clauses (the server then only audits them), retried while the AI starts
  const preview = (party: number, edited?: Clause[]) =>
    retry.run(() => previewDraft({ ...wizardPayload(template!, answers, party), ...(aiModel && { model: aiModel }), ...(edited && { clauses: toApiClauses(edited) }) }))

  // AI mode: the backend drafts. On failure we show the error, never a local stand-in; manual mode stays open.
  const draftWithAI = async () => {
    const party = partyOrError()
    if (!template || party === null) return
    setThinking(true)
    setError('')
    setAudit(null)
    setAi(null)
    setAuditNotice(null)
    setDismissed([])
    const r = await preview(party)
    // null: the user went back meanwhile, cancel() already reset the state
    if (!r) return
    setThinking(false)
    if (!r.ok) return setError(r.code === 'AI_UNAVAILABLE' ? r.error : `Draf AI belum bisa dibuat. ${r.error}`)
    setModel(r.data.model)
    apply(r.data.clauses, 'ai')
    setAuditNotice(r.data.auditNotice)
    if (r.data.audit) setAi({ audit: r.data.audit, original: r.data.clauses, at: nowIso() })
  }

  // "Periksa ulang dengan AI": the edited clauses are checked again and stay exactly as they are (an older server may answer with a new draft: it is ignored)
  const recheck = async () => {
    const party = partyOrError()
    if (!template || party === null) return
    setChecking(true)
    setError('')
    const r = await preview(party, clauses)
    if (!r) return
    setChecking(false)
    if (!r.ok) return setError(`Pemeriksaan AI belum bisa dijalankan. ${r.error}`)
    setAuditNotice(r.data.auditNotice)
    setDismissed([])
    if (r.data.audit) setAi({ audit: r.data.audit, original: clauses, at: nowIso() })
  }

  // Manual mode: start from the mandatory clause template (clause_library) of this contract type
  const writeManual = async () => {
    if (!template) return
    setLoadingTemplate(true)
    // counterpartyId is not part of the options query, so 0 stands in for it
    const { judul, nilai, tenggat, skemaPembayaran } = wizardPayload(template, answers, 0)
    const r = await fetchDraftOptions(backendJenis[template], { judul, nilai, tenggat, skemaPembayaran })
    setLoadingTemplate(false)
    // shortcut: an older backend sends no clauseTemplate (or cannot be reached), so the local template keeps manual mode usable; drop draftClauses here once every backend serves clauseTemplate
    const list = r.ok && r.data.clauseTemplate?.length ? r.data.clauseTemplate : draftClauses(template, answers, draftContext(villageId!, partyId))
    setError('')
    setModel(null)
    setAi(null)
    setAuditNotice(null)
    apply(list, 'manual')
  }

  const edit = (list: Clause[]) => {
    setClauses(list)
    setEdited(true)
    if (template && !ai) setAudit(reaudit(template, answers, list, regionId, localAudit ?? undefined))
  }

  const applySuggestion = (id: string) => {
    if (!template || !localAudit) return
    const out = applyFinding(template, answers, clauses, id)
    onAnswers(out.answers)
    setClauses(out.clauses)
    setEdited(true)
    setAudit(reaudit(template, out.answers, out.clauses, regionId, localAudit))
  }

  // AI suggestion with a proposed text: "Terapkan" puts it in its clause; it then counts as fixed (the text differs from what the AI checked)
  const applyUsulan = (id: string) => {
    const f = audit?.findings.find((x) => x.id === id)
    if (f?.usulan && f.clauseKey) edit(clauses.map((c) => (c.key === f.clauseKey ? { ...c, text: stripClauseHead(f.usulan!, c.title) } : c)))
  }

  const full = ai ? fromServerAudit(ai.audit, clauses, ai.original, ai.at) : localAudit
  const audit = full && { ...full, findings: full.findings.filter((f) => !dismissed.includes(f.id)) }

  return {
    clauses,
    audit,
    mode,
    thinking,
    checking,
    wait: retry.wait,
    loadingTemplate,
    error,
    model,
    auditNotice,
    fromServer: ai !== null,
    critical: audit?.findings.filter((f) => f.severity === 'kritis' && !f.applied).length ?? 0,
    // an AI draft a person changed is recorded as a manual version
    source: (mode === 'ai' && !edited ? 'ai' : 'manual') as ClauseSource,
    draftWithAI,
    recheck,
    applyUsulan,
    dismiss: (id: string) => setDismissed((d) => [...d, id]),
    cancel: () => {
      retry.cancel()
      setThinking(false)
      setChecking(false)
    },
    writeManual,
    edit,
    applySuggestion,
  }
}
