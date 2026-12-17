'use client'

import SignStepsPanel from '@/components/organisms/SignStepsPanel'
import type { DContract } from '@/interfaces/db'
import type { Session } from '@/interfaces/auth'

interface TandaTanganSectionProps {
  c: DContract
  session: Session
}

/* The signing steps; the letter itself is read from the clauses before signing and from the document card after (LetterPanel) */
export default function TandaTanganSection({ c, session }: TandaTanganSectionProps) {
  return <SignStepsPanel c={c} session={session} />
}
