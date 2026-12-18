import Btn from '@/components/atoms/Btn'
import NextStepBanner from '@/components/molecules/NextStepBanner'
import Panel from '@/components/molecules/Panel'
import StageTimeline from '@/components/molecules/StageTimeline'
import CancelContractButton from '@/components/organisms/CancelContractButton'
import ContractHeader from '@/components/organisms/ContractHeader'
import { whoLabel } from '@/data/dash'
import { statusOrder } from '@/data/db'
import { useContractTabs } from '@/hooks/use-contract-tabs'
import type { Session } from '@/interfaces/auth'
import type { DContract } from '@/interfaces/db'
import { fmtDate } from '@/lib/dates/fmt-date'
import { cancelInfo, stageSeen } from '@/lib/dash/stage-seen'
import { openStage, stageStates } from '@/lib/dash/stage-states'
import { nextStep } from '@/lib/db/next-step'

interface ContractViewProps {
  c: DContract
  session: Session
}

/* A found contract: its header, the one next step, then the stages as the page's navigation: a reached stage shows only its own part (/dashboard/kontrak/<number>/<bagian>), so the page stays short. */
export default function ContractView({ c, session }: ContractViewProps) {
  const { tab, section, can, items, go, Active } = useContractTabs(c, session)
  const step = nextStep(c)
  const mine = step?.who === session.role.role
  // the two parties of the contract are notified when the other one acts
  const party = session.role.role === 'perangkat_desa' || session.role.role === 'pihak_kedua'
  const stopped = cancelInfo(c).at
  const states = stageStates(statusOrder, c.status, stageSeen(c), cancelInfo(c))
  const open = openStage(statusOrder, states, section ?? (tab === 'pekerjaan' ? 'progres' : tab === 'riwayat' ? 'riwayat' : null))
  const reports = items.find((t) => t.key === 'laporan')
  return (
    <>
      <ContractHeader c={c} session={session} />
      {c.status === 'dibatalkan' ? (
        <NextStepBanner tone="cancelled" icon="close" title="Kontrak dibatalkan">
          {stopped ? `Dibatalkan pada ${fmtDate(stopped)}. ` : ''}Kontrak ini tidak berlaku.
        </NextStepBanner>
      ) : step ? (
        <NextStepBanner
          tone={mine ? 'mine' : 'waiting'}
          icon={mine ? 'arrow' : 'clock'}
          title={mine ? 'Langkah berikutnya untuk Anda' : `Giliran ${whoLabel[step.who].toLowerCase()}`}
          action={mine && <Btn variant="light" onClick={() => go(step.tab)}>Kerjakan sekarang</Btn>}
        >
          {mine ? step.text : step.wait}
          {!mine && party && c.status === 'ditinjau' && '. Anda akan diberi tahu bila sudah ada jawaban.'}
        </NextStepBanner>
      ) : (
        <NextStepBanner tone="done" icon="check" title="Kontrak selesai">
          Semua tahap sudah dilalui. Dokumen tetap bisa diperiksa warga.
        </NextStepBanner>
      )}
      <Panel
        title="Tahapan kontrak"
        desc="Pilih tahap untuk membuka bagiannya."
        action={
          <div className="flex flex-wrap gap-8">
            <Btn small variant={tab === 'ringkasan' ? 'dark' : 'ghost'} onClick={() => go('ringkasan')}>Ringkasan</Btn>
            {reports && <Btn small variant={tab === 'laporan' ? 'dark' : 'ghost'} onClick={() => go('laporan')}>{`Laporan warga${reports.badge ? ` (${reports.badge})` : ''}`}</Btn>}
            {/* shows itself only for the village, before signing */}
            <CancelContractButton c={c} session={session} />
          </div>
        }
      >
        <StageTimeline c={c} open={open} onPick={go} />
      </Panel>
      <div className="[animation:pop_0.3s_ease-out] grid gap-32">
        <Active c={c} session={session} go={go} section={section} can={can} />
      </div>
    </>
  )
}
