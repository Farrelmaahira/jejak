'use client'

import PageSection from '@/components/molecules/PageSection'
import TerminState from '@/components/molecules/TerminState'
import ProgresSection from '@/components/organisms/ProgresSection'
import TerminSection from '@/components/organisms/TerminSection'
import { useContractTermin } from '@/hooks/use-contract-termin'
import type { DContract } from '@/interfaces/db'
import type { Session } from '@/interfaces/auth'

interface ProgresTerminTabProps {
  c: DContract
  session: Session
  can: (section: string) => boolean
}

/* Physical progress and payments side by side in one place, from one server read */
export default function ProgresTerminTab({ c: local, session, can }: ProgresTerminTabProps) {
  const t = useContractTermin(local)

  if (t.server && !t.result?.ok) return <TerminState result={t.result} />
  const props = { c: t.c, session, server: t.server, reload: t.reload }
  return (
    <>
      {can('progres') && (
        <PageSection id="sec-progres" title="Progres fisik">
          <ProgresSection {...props} />
        </PageSection>
      )}
      {can('termin') && (
        <PageSection id="sec-termin" title="Termin & realisasi pembayaran">
          <TerminSection {...props} />
        </PageSection>
      )}
    </>
  )
}
