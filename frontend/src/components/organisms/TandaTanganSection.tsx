'use client'

import LetterPanel from '@/components/organisms/LetterPanel'
import SignStepsPanel from '@/components/organisms/SignStepsPanel'
import type { DContract } from '@/interfaces/db'
import type { Session } from '@/interfaces/auth'

interface TandaTanganSectionProps {
  c: DContract
  session: Session
}

export default function TandaTanganSection({ c, session }: TandaTanganSectionProps) {
  return (
    <>
      <SignStepsPanel c={c} session={session} />
      <LetterPanel c={c} />
    </>
  )
}
