import Btn from '@/components/atoms/Btn'
import NextStepBanner from '@/components/molecules/NextStepBanner'
import Tabs from '@/components/molecules/Tabs'
import ContractHeader from '@/components/organisms/ContractHeader'
import { whoLabel } from '@/data/dash'
import { useContractTabs } from '@/hooks/use-contract-tabs'
import type { Session } from '@/interfaces/auth'
import type { DContract } from '@/interfaces/db'
import { nextStep } from '@/lib/db/next-step'

interface ContractViewProps {
  c: DContract
  session: Session
}

/* A found contract: its header, the one next step (above every tab, so its button is always the main action), the tab strip and the tab picked in the address */
export default function ContractView({ c, session }: ContractViewProps) {
  const { tab, section, can, items, go, Active } = useContractTabs(c, session)
  const step = nextStep(c)
  const mine = step?.who === session.role.role
  // the two parties of the contract are notified when the other one acts
  const party = session.role.role === 'perangkat_desa' || session.role.role === 'pihak_kedua'
  return (
    <>
      <ContractHeader c={c} session={session} />
      {step ? (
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
      {items.length > 1 && <Tabs items={items} value={tab} onChange={go} />}
      <div className="[animation:pop_0.3s_ease-out] grid gap-32" role="tabpanel">
        <Active c={c} session={session} go={go} section={section} can={can} />
      </div>
    </>
  )
}
