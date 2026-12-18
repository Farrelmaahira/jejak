'use client'

import PageSection from '@/components/molecules/PageSection'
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

/* The overview: the contract's main facts; execution once it is signed. */
export default function RingkasanTab({ c }: RingkasanTabProps) {
  return (
    <>
      <div className="items-start grid gap-20 lg:grid-cols-[repeat(2,minmax(0,1fr))] [&>*]:min-w-0">
        <ContractDataPanel c={c} />
        {signedOrLater(c.status) && <ExecutionPanel c={c} />}
      </div>
    </>
  )
}

/* Its own part so the overview stays short: the seal and showing on the citizen portal (Dipublikasikan), or the history (Selesai). */
export function RiwayatTab(p: RingkasanTabProps) {
  const { c, can, section } = p
  const signed = signedOrLater(c.status)
  // the Dipublikasikan stage opens the seal and the portal; Selesai (or no stage) the history
  const publishing = section === 'publikasi' || section === 'segel'
  return (
    <>
      {publishing && can('publikasi') && c.seals.length > 0 && (
        <PageSection id="sec-publikasi" title="Tampil di portal warga">
          <PublikasiSection {...p} />
        </PageSection>
      )}
      {publishing && can('segel') && signed && (
        <PageSection id="sec-segel" title="Segel dokumen">
          <SegelSection {...p} />
        </PageSection>
      )}
      {!publishing && can('riwayat') && (
        <PageSection id="sec-riwayat" title="Riwayat">
          <RiwayatSection {...p} />
        </PageSection>
      )}
    </>
  )
}
