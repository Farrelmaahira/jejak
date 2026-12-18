import { useState } from 'react'
import type { Session } from '@/interfaces/auth'
import type { DContract, Review } from '@/interfaces/db'
import { replyToReview, resolveReviewApi } from '@/lib/api/review-replies'
import { refreshContract } from '@/lib/contracts/refresh-contract'
import { replyReview } from '@/lib/db/reply-review'
import { resolveReview } from '@/lib/db/resolve-review'

export const MAX_REPLY = 2000

/* Replying to one clause comment, or marking it done. A server contract saves on the server and then reads the contract again;
   only a local demo contract is written on this device. */
export function useReviewReply(c: DContract, rv: Review, session: Session) {
  const [reply, setReply] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const run = async (call: (id: number) => Promise<{ ok: boolean; error?: string }>, local: () => void) => {
    setError('')
    if (!c.apiId) {
      local()
      return true
    }
    setBusy(true)
    const r = await call(c.apiId)
    if (r.ok) await refreshContract(c.apiId, session.role)
    setBusy(false)
    if (!r.ok) setError(`Belum tersimpan. ${r.error ?? ''}`.trim())
    return r.ok
  }

  const send = async () => {
    const text = reply.trim()
    if (!text) return setError('Tulis balasan dulu.')
    if (text.length > MAX_REPLY) return setError(`Balasan paling panjang ${MAX_REPLY} karakter.`)
    if (await run((id) => replyToReview(id, Number(rv.id), text), () => replyReview(c.code, rv.id, text, session))) setReply('')
  }

  const resolve = () => run((id) => resolveReviewApi(id, Number(rv.id)), () => resolveReview(c.code, rv.id))

  return { reply, setReply, error, busy, send, resolve }
}
