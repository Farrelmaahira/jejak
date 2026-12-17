'use client'

import PageSection from '@/components/molecules/PageSection'
import Panel from '@/components/molecules/Panel'
import StageTimeline from '@/components/molecules/StageTimeline'
import ContractDataPanel from '@/components/organisms/ContractDataPanel'
import ExecutionPanel from '@/components/organisms/ExecutionPanel'
import PublikasiSection from '@/components/organisms/PublikasiSection'
import RiwayatSection from '@/components/organisms/RiwayatSection'
import SegelSection from '@/components/organisms/SegelSection'
import { signedOrLater } from '@/lib/dash/signed-or-later'
import type { DContract } from '@/interfaces/db'
import type { Session } from '@/interfaces/auth'

interface RingkasanTabProps {
  c: DContract
  session: Session
  go: (tab: string) => void
  section: string | null
  can: (section: string) => boolean
}

/* The stages and main facts. Parts that only matter later (execution, publishing) appear once the contract is signed;
   the seal proof and the history stay folded at the bottom unless a link asks for them. */
export default function RingkasanTab(p: RingkasanTabProps) {
  const { c, section, can } = p
  const signed = signedOrLater(c.status)
  const sealed = c.seals.length > 0
  const proof = (can('segel') && signed) || can('riwayat')

  return (
    <>
      <div className="grid gap-20 [&>*]:min-w-0">
        <Panel title="Tahapan kontrak">
          <StageTimeline c={c} />
        </Panel>
        <div className="items-stretch grid gap-20 lg:grid-cols-[repeat(2,minmax(0,1fr))] [&>*]:min-w-0">
          <ContractDataPanel c={c} />
          {signed && <ExecutionPanel c={c} />}
        </div>
      </div>
      {can('publikasi') && sealed && (
        <PageSection id="sec-publikasi" title="Tampil di portal warga">
          <PublikasiSection {...p} />
        </PageSection>
      )}
      {proof && (
        <details open={section === 'segel' || section === 'riwayat'} className="grid gap-32 [&>summary]:cursor-pointer [&>summary]:text-[1.5rem] [&>summary]:text-dim [&>summary:hover]:text-ink">
          <summary>Bukti keaslian dan riwayat kontrak</summary>
          <div className="grid gap-32 pt-20">
            {can('segel') && signed && (
              <PageSection id="sec-segel" title="Segel dokumen">
                <SegelSection {...p} />
              </PageSection>
            )}
            {can('riwayat') && (
              <PageSection id="sec-riwayat" title="Riwayat">
                <RiwayatSection {...p} />
              </PageSection>
            )}
          </div>
        </details>
      )}
    </>
  )
}
