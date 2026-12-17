'use client'

import Btn from '@/components/atoms/Btn'
import NextStepBanner from '@/components/molecules/NextStepBanner'
import PageSection from '@/components/molecules/PageSection'
import Panel from '@/components/molecules/Panel'
import StageTimeline from '@/components/molecules/StageTimeline'
import ContractDataPanel from '@/components/organisms/ContractDataPanel'
import ExecutionPanel from '@/components/organisms/ExecutionPanel'
import PublikasiSection from '@/components/organisms/PublikasiSection'
import RiwayatSection from '@/components/organisms/RiwayatSection'
import SegelSection from '@/components/organisms/SegelSection'
import { whoLabel } from '@/data/dash'
import { nextStep } from '@/lib/db/next-step'
import type { DContract } from '@/interfaces/db'
import type { Session } from '@/interfaces/auth'

interface RingkasanTabProps {
  c: DContract
  session: Session
  go: (tab: string) => void
  can: (section: string) => boolean
}

/* Main facts and status, publishing, then the seal and history at the bottom */
export default function RingkasanTab(p: RingkasanTabProps) {
  const { c, session, go, can } = p
  const step = nextStep(c)
  const mine = step?.who === session.role.role

  return (
    <>
      <div className="grid gap-20 [&>*]:min-w-0">
        {step ? (
          <NextStepBanner
            tone={mine ? 'mine' : 'waiting'}
            icon={mine ? 'arrow' : 'clock'}
            title={mine ? 'Langkah berikutnya untuk Anda' : `Menunggu ${whoLabel[step.who].toLowerCase()}`}
            action={<Btn variant={mine ? 'light' : 'ghost'} onClick={() => go(step.tab)}>{mine ? 'Kerjakan' : 'Lihat'}</Btn>}
          >
            {step.text}
          </NextStepBanner>
        ) : (
          <NextStepBanner tone="done" icon="check" title="Kontrak selesai">
            Semua tahap sudah dilalui. Dokumen tetap bisa diperiksa warga.
          </NextStepBanner>
        )}
        <Panel title="Tahapan kontrak">
          <StageTimeline c={c} />
        </Panel>
        <div className="items-stretch grid gap-20 lg:grid-cols-[repeat(2,minmax(0,1fr))] [&>*]:min-w-0">
          <ContractDataPanel c={c} />
          <ExecutionPanel c={c} />
        </div>
      </div>
      {can('publikasi') && (
        <PageSection id="sec-publikasi" title="Publikasi">
          <PublikasiSection {...p} />
        </PageSection>
      )}
      {can('segel') && (
        <PageSection id="sec-segel" title="Segel dokumen">
          <SegelSection {...p} />
        </PageSection>
      )}
      {can('riwayat') && (
        <PageSection id="sec-riwayat" title="Riwayat">
          <RiwayatSection {...p} />
        </PageSection>
      )}
    </>
  )
}
