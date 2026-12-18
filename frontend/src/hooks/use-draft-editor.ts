import { useState } from 'react'
import type { Session } from '@/interfaces/auth'
import type { DContract } from '@/interfaces/db'
import type { Clause, Perataan } from '@/interfaces/drafting'
import { saveClauses } from '@/lib/api/save-clauses'
import { sendContract } from '@/lib/api/send-contract'
import { clauseError } from '@/lib/drafting/clause-error'
import { latestVersion } from '@/lib/db/latest-version'
import { saveDraft } from '@/lib/db/save-draft'
import { update } from '@/lib/db/update'
import { withStatus } from '@/lib/db/with-status'
import { db } from '@/lib/db/db'
import { kopFor } from '@/lib/letter/kop'
import { cleanClauses } from '@/lib/letter/clause-parts'

/* Version being read and the edit session of a contract's clauses; `onSaved` runs after a successful save.
   A revision is saved and sent back to the second party in one step: the server puts every saved version back to draf,
   so without POST /send the second party would never see it. */
export function useDraftEditor(c: DContract, session: Session, onSaved: () => void) {
  const latest = latestVersion(c)
  const [verNo, setVerNo] = useState(latest.no)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<Clause[]>(latest.clauses)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [perataan, setPerataan] = useState<Perataan>(latest.answers.format?.perataan ?? 'justify')

  // list: start from these clauses instead (e.g. with an AI suggestion already put in)
  const start = (list: Clause[] = latest.clauses) => {
    setDraft(list)
    setVerNo(latest.no)
    setError('')
    setEditing(true)
  }

  const change = (list: Clause[]) => {
    setDraft(list)
    setError('')
  }

  const save = async () => {
    // older AI text may still start with "[P-05] JUDUL": saved without it
    const list = cleanClauses(draft)
    const err = clauseError(list)
    if (err) return setError(err)
    let serverNo: number | undefined
    // the version keeps its answers and takes the village's current letterhead (still unsigned, so it may change)
    const answers = { ...latest.answers, kop: kopFor(c.villageId, db.get().contracts), format: { perataan } }
    if (c.apiId) {
      setSaving(true)
      const r = await saveClauses(c.apiId, list, answers)
      if (!r.ok) {
        setSaving(false)
        return setError(`Perubahan belum tersimpan. ${r.error}`)
      }
      serverNo = r.data.nomorVersi
    }
    const revising = c.status === 'ditinjau' && c.reviewDecision === 'revisi'
    const no = saveDraft(c.code, list, session, note.trim() || undefined, serverNo, answers)
    if (revising && c.apiId) {
      const sent = await sendContract(c.apiId)
      // saved but not sent: show the draft as the server has it, with "Kirim ke pihak kedua" to try again
      if (!sent.ok) {
        update(c.code, (x) => withStatus(x, 'draf', session.name))
        // an open critical finding from the last AI check blocks sending: say where to fix it
        const critical = sent.code === 'CRITICAL_FINDINGS' || /kritis/i.test(sent.error)
        setError(`Perubahan tersimpan, tetapi belum terkirim ke pihak kedua. ${sent.error}${critical ? ' Buka Pemeriksaan AI, perbaiki temuan kritis, lalu kirim lagi.' : ''}`)
      }
    }
    setSaving(false)
    onSaved()
    setEditing(false)
    setNote('')
    setVerNo(no ?? latest.no)
  }

  const ver = c.versions.find((v) => v.no === verNo) ?? latest
  return { latest, ver, prev: c.versions.find((v) => v.no === ver.no - 1), setVerNo, editing, cancel: () => setEditing(false), draft, note, setNote, error, saving, start, change, save, perataan, setPerataan }
}
