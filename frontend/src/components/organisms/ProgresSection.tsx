"use client";

import Locked from "@/components/atoms/Locked";
import Panel from "@/components/molecules/Panel";
import ProgressHistory from "@/components/molecules/ProgressHistory";
import ProgressFormPanel from "@/components/organisms/ProgressFormPanel";
import { useProgressForm } from "@/hooks/use-progress-form";
import { progressLockText } from "@/lib/dash/progress-lock-text";
import { progressOf } from "@/lib/db/progress-of";
import type { DContract } from '@/interfaces/db'
import type { Session } from '@/interfaces/auth'

interface ProgresSectionProps {
  c: DContract
  session: Session
  server: boolean
  reload: () => void
}

export default function ProgresSection({ c, session, server, reload }: ProgresSectionProps) {
  const form = useProgressForm(c, session, reload);
  const role = session.role.role;
  const running = c.status === "berjalan";
  const canReport = running && (role === "perangkat_desa" || (role === "pihak_kedua" && server));

  return (
    <div className="items-start grid gap-20 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] [&>*]:min-w-0">
      <Panel title="Riwayat progres" desc="Riwayat ini juga menjadi tonggak pekerjaan di portal warga.">
        <ProgressHistory last={progressOf(c)} entries={c.progress} />
      </Panel>
      <div className="grid content-start gap-20 [&>*]:min-w-0">
        {canReport ? <ProgressFormPanel c={c} form={form} /> : <Locked text={progressLockText(c.status, role)} />}
      </div>
    </div>
  );
}
