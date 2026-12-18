import { useState } from 'react'
import type { Session } from '@/interfaces/auth'
import type { DContract } from '@/interfaces/db'
import { submitReview, type ReviewInput } from '@/lib/api/submit-review'
import { refreshContract } from '@/lib/contracts/refresh-contract'
import { addReview } from '@/lib/db/add-review'
import { decideReview } from '@/lib/db/decide-review'
import { latestVersion } from '@/lib/db/latest-version'

const MIN_TEXT = 5
const MAX_TEXT = 2000

/* What the second party types while reviewing: a comment on a clause, or the decision with its note.
   A server contract goes to POST /contracts/{id}/reviews first, so the village sees it; only a local demo contract is written here alone. */
export function useReviewForm(c: DContract, session: Session) {
  const ver = latestVersion(c)
  const [clauseKey, setClauseKey] = useState(ver.clauses[0]?.key ?? '')
  const [text, setText] = useState('')
  const [decisionNote, setDecisionNote] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  // true when it was saved; the local copy follows the server, or the local store when there is no server
  const send = async (body: ReviewInput, local: () => void) => {
    setError('')
    if (!c.apiId) {
      local()
      return true
    }
    setSending(true)
    const r = await submitReview(c.apiId, body)
    if (!r.ok) {
      setSending(false)
      setError(`Tinjauan belum terkirim. ${r.error}`)
      return false
    }
    if (!(await refreshContract(c.apiId, session.role))) local()
    setSending(false)
    return true
  }

  const comment = async () => {
    if (text.trim().length < MIN_TEXT) return setError('Tulis komentar minimal 5 karakter.')
    if (text.trim().length > MAX_TEXT) return setError(`Komentar paling panjang ${MAX_TEXT} karakter.`)
    const t = text.trim()
    if (await send({ status: 'komentar', kodePasal: clauseKey, komentar: t }, () => addReview(c.code, clauseKey, t, session))) setText('')
  }

  const decide = async (d: 'setuju' | 'revisi') => {
    if (d === 'revisi' && decisionNote.trim().length < MIN_TEXT) return setError('Jelaskan apa yang perlu direvisi.')
    if (decisionNote.trim().length > MAX_TEXT) return setError(`Catatan paling panjang ${MAX_TEXT} karakter.`)
    const note = decisionNote.trim()
    if (await send({ status: d === 'setuju' ? 'setuju' : 'minta_revisi', komentar: note }, () => decideReview(c.code, d, note))) setDecisionNote('')
  }

  return { ver, clauseKey, setClauseKey, text, setText, decisionNote, setDecisionNote, error, sending, comment, decide }
}
