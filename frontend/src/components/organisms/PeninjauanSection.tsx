'use client'

import ErrorText from '@/components/atoms/ErrorText'
import ReviewCommentPanel from '@/components/organisms/ReviewCommentPanel'
import ReviewComments from '@/components/organisms/ReviewComments'
import LetterPanel from '@/components/organisms/LetterPanel'
import ReviewDecisionPanel from '@/components/organisms/ReviewDecisionPanel'
import { useReviewForm } from '@/hooks/use-review-form'
import type { DContract } from '@/interfaces/db'
import type { Session } from '@/interfaces/auth'

interface PeninjauanSectionProps {
  c: DContract
  session: Session
}

export default function PeninjauanSection({ c, session }: PeninjauanSectionProps) {
  const form = useReviewForm(c, session)
  const role = session.role.role
  const isPihak = role === 'pihak_kedua'
  const open = c.status === 'ditinjau'
  const deciding = isPihak && open && !c.reviewDecision

  return (
    <div className="items-start grid gap-20 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] [&>*]:min-w-0">
      <div className="grid gap-20 [&>*]:min-w-0">
        <ReviewComments c={c} session={session} canAnswer={open && (isPihak || role === 'perangkat_desa')} />
        {/* the letter of the latest version, read from the same contract, so it follows a new version sent after a revision */}
        {isPihak && <LetterPanel c={c} reviewing />}
      </div>
      <div className="grid gap-20 [&>*]:min-w-0">
        <ReviewDecisionPanel c={c} form={form} open={open} deciding={deciding} />
        {deciding && <ReviewCommentPanel form={form} />}
        {form.error && <ErrorText as="p">{form.error}</ErrorText>}
      </div>
    </div>
  )
}
