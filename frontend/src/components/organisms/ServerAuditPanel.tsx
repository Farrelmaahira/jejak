import Btn from '@/components/atoms/Btn'
import FormAlert from '@/components/atoms/FormAlert'
import Hint from '@/components/atoms/Hint'
import AuditResult from '@/components/molecules/AuditResult'
import Panel from '@/components/molecules/Panel'
import type { useServerAudit } from '@/hooks/use-server-audit'
import type { Clause } from '@/interfaces/drafting'
import type { ApiFinding } from '@/interfaces/api'
import SkeletonLines from '@/components/molecules/SkeletonLines'
import AuditSkeleton from '@/components/molecules/AuditSkeleton'
import LoadingRegion from '@/components/atoms/LoadingRegion'
import RetryCountdown from '@/components/atoms/RetryCountdown'
import AiControls from '@/components/molecules/AiControls'

interface ServerAuditPanelProps {
  linked: boolean
  clauses: Clause[]
  server: ReturnType<typeof useServerAudit>
  onApply?: (f: ApiFinding) => void
  onEdit?: () => void
}

/* Runs and shows the server's audit of the latest version */
export default function ServerAuditPanel({ linked, clauses, server, onApply, onEdit }: ServerAuditPanelProps) {
  const { audit, auditing, run, wait } = server
  return (
    <Panel
      title="Pemeriksaan AI"
      desc={linked ? 'AI memeriksa isi terbaru: pasal wajib, nilai, dan tenggat. Diperiksa otomatis setiap kali pasal disimpan.' : 'Kontrak ini hanya tersimpan di perangkat ini, jadi belum bisa diperiksa server.'}
      action={<Btn small icon="refresh" onClick={run} disabled={!linked || auditing}>{auditing ? 'Memeriksa...' : 'Periksa ulang'}</Btn>}
    >
      {linked && <AiControls ai={server.ai} model={server.model} onModel={server.setModel} />}
      {auditing && (
        <LoadingRegion label="Server sedang memeriksa pasal" className="grid gap-16">
          <p className="text-[1.4rem] text-dim">{wait ? <RetryCountdown wait={wait} /> : 'Server sedang memeriksa pasal…'}</p>
          <AuditSkeleton />
        </LoadingRegion>
      )}
      {!auditing && audit && !audit.ok && (
        <div className="grid gap-12 justify-items-start">
          <FormAlert>{audit.code === 'AI_UNAVAILABLE' ? audit.error : `Pemeriksaan gagal. ${audit.error}`}</FormAlert>
          <Btn small icon="refresh" onClick={server.retry}>Coba lagi</Btn>
        </div>
      )}
      {!auditing && linked && !audit && <SkeletonLines label="Memuat audit terakhir" />}
      {!auditing && audit?.ok && !audit.data && <Hint>Isi terbaru belum diperiksa. Tekan Periksa ulang.</Hint>}
      {!auditing && audit?.ok && audit.data && <AuditResult audit={audit.data} clauses={clauses} onApply={onApply} onEdit={onEdit} />}
    </Panel>
  )
}
