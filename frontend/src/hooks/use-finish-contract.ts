import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Session } from '@/interfaces/auth'
import type { Answers, Audit, Clause, ClauseSource, Kop, TemplateKey } from '@/interfaces/drafting'
import { PARTY_NOT_ON_SERVER, partyApiId } from '@/lib/drafting/party-api-id'
import { saveWizardContract } from '@/lib/drafting/save-wizard-contract'
import { sendForReview } from '@/lib/db/send-for-review'
import { contractHref } from '@/lib/dash/contract-href'

interface Input {
  template: TemplateKey | null
  answers: Answers
  partyId: string
  clauses: Clause[]
  audit: Audit | null
  source: ClauseSource
  session: Session
  /* the village letterhead from the server, shown in the preview and saved with the version */
  kop?: Kop
}

/* Saves the wizard contract and, when asked, sends it to the second party. If the send fails the draft stays saved and `failed` says why. */
export function useFinishContract(i: Input) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<{ code: string; message: string } | null>(null)

  // confirm: the person chose to send without following the AI's open suggestions
  const finish = async (send: boolean, confirm = false) => {
    const party = partyApiId(i.partyId)
    if (!i.template || !i.audit || busy) return
    if (party === null) return setFailed({ code: '', message: PARTY_NOT_ON_SERVER })
    setBusy(true)
    const saved = await saveWizardContract({ template: i.template, answers: i.answers, partyId: i.partyId, party, clauses: i.clauses, audit: i.audit, source: i.source, kop: i.kop }, i.session)
    if (saved.error) {
      setBusy(false)
      return setFailed({ code: '', message: saved.error })
    }
    // sent only on the server's word
    const error = send ? await sendForReview(saved, i.session, confirm) : ''
    setBusy(false)
    if (error) return setFailed({ code: saved.code, message: `Draf ${saved.number ?? saved.code} tersimpan, tetapi belum terkirim. ${error}` })
    router.push(contractHref(saved))
  }

  return { busy, failed, finish }
}
