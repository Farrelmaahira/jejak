'use client'

import Btn from '@/components/atoms/Btn'
import LoadingRegion from '@/components/atoms/LoadingRegion'
import Skeleton from '@/components/atoms/Skeleton'
import Hint from '@/components/atoms/Hint'
import Panel from '@/components/molecules/Panel'
import SummaryList from '@/components/molecules/SummaryList'
import TerminState from '@/components/molecules/TerminState'
import SpkForm from '@/components/organisms/SpkForm'
import { useContractTermin } from '@/hooks/use-contract-termin'
import { useSpkForm } from '@/hooks/use-spk-form'
import { fmtDate } from '@/lib/dates/fmt-date'
import type { DContract } from '@/interfaces/db'
import type { Session } from '@/interfaces/auth'

interface SpkSectionProps {
  c: DContract
  session: Session
}

export default function SpkSection({ c: local, session }: SpkSectionProps) {
  const t = useContractTermin(local)
  const c = t.c
  const spk = useSpkForm(c, session, t.reload)
  const isDesa = session.role.role === 'perangkat_desa'

  const title = 'Surat Perintah Kerja'
  const desc = 'SPK menandai pekerjaan resmi dimulai. Setelah kontrak dipublikasikan dan SPK terbit, status menjadi Berjalan.'
  // while the server answers, the same panel with placeholder values, so nothing below moves when it arrives
  if (t.server && !t.result)
    return (
      <Panel title={title} desc={desc}>
        <LoadingRegion label="Memuat SPK dari server">
          <SummaryList rows={['Nomor', 'Tanggal', 'Mulai', 'Selesai'].map((l) => [l, <Skeleton key={l} className="h-16 my-3 w-2/5" />])} />
        </LoadingRegion>
        {isDesa && <Skeleton className="h-36 rounded-[3rem] w-110" />}
      </Panel>
    )
  if (t.server && !t.result?.ok) return <TerminState result={t.result} />

  return (
    <Panel title={title} desc={desc}>
      {isDesa && (spk.editing || !c.spk) ? (
        <SpkForm c={c} spk={spk} />
      ) : c.spk ? (
        <>
          <SummaryList rows={[['Nomor', c.spk.number], ['Tanggal', fmtDate(c.spk.date)], ['Mulai', fmtDate(c.spk.start)], ['Selesai', fmtDate(c.spk.end)]]} />
          {isDesa && c.status !== 'selesai' && <Btn small variant="ghost" onClick={spk.edit}>Ubah SPK</Btn>}
        </>
      ) : (
        <Hint>SPK belum diterbitkan desa.</Hint>
      )}
    </Panel>
  )
}
