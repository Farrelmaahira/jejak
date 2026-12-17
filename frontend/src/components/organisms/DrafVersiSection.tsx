"use client";

import Callout from "@/components/atoms/Callout";
import Locked from "@/components/atoms/Locked";
import DraftVersionPanel from "@/components/organisms/DraftVersionPanel";
import SendReviewPanel from "@/components/organisms/SendReviewPanel";
import ServerAuditPanel from "@/components/organisms/ServerAuditPanel";
import { useDraftEditor } from "@/hooks/use-draft-editor";
import { useServerAudit } from "@/hooks/use-server-audit";
import { canReadAudit } from "@/lib/auth/can-read-audit";
import { isEditable } from "@/lib/db/is-editable";
import { openCritical } from "@/lib/db/open-critical";
import type { DContract } from '@/interfaces/db'
import type { Session } from '@/interfaces/auth'

interface DrafVersiSectionProps {
  c: DContract
  session: Session
  go: (tab: string) => void
}

export default function DrafVersiSection({ c, session, go }: DrafVersiSectionProps) {
  const server = useServerAudit(c.apiId, canReadAudit(session.role.role));
  const editor = useDraftEditor(c, session, () => c.apiId && server.clear());
  const isDesa = session.role.role === "perangkat_desa";
  const canEdit = isDesa && isEditable(c);
  const revising = c.status === "ditinjau" && c.reviewDecision === "revisi";
  const idle = isDesa && !editor.editing;
  const serverAudit = server.audit?.ok ? server.audit.data : null;
  const serverCritical = serverAudit
    ? serverAudit.findings.filter((f) => f.tingkat === "kritis").length
    : 0;

  return (
    <div className="grid gap-20 [&>*]:min-w-0">
      {revising && isDesa && (
        <Callout tone="red" icon="alert">
          Pihak kedua meminta revisi{c.reviewNote ? `: “${c.reviewNote}”` : ""}.
          Ubah pasal lalu kirim versi baru.
        </Callout>
      )}
      {canEdit && (c.signatures.desa || c.signatures.pihak) && (
        <Callout tone="red" icon="alert">
          Kontrak ini sudah ditandatangani. Menyimpan versi baru atau menerapkan saran AI menghapus tanda tangan
          tersebut, karena tanda tangan hanya berlaku untuk teks yang ditandatangani. Semua pihak perlu
          menandatangani ulang.
        </Callout>
      )}
      <DraftVersionPanel
        c={c}
        editor={editor}
        canEdit={canEdit}
        revising={revising}
      />
      {idle && (
        <ServerAuditPanel
          linked={Boolean(c.apiId)}
          clauses={editor.latest.clauses}
          server={server}
        />
      )}
      {idle && (c.status === "draf" || c.status === "diaudit") && (
        <SendReviewPanel
          c={c}
          session={session}
          critical={serverAudit ? serverCritical : openCritical(c)}
          onFix={serverCritical ? editor.start : () => go("audit")}
          fixLabel={serverCritical ? "Ubah pasal" : undefined}
        />
      )}
      {!canEdit && idle && c.status !== "draf" && (
        <Locked text="Isi kontrak dikunci karena sudah dikirim. Perubahan hanya bisa dilakukan bila pihak kedua meminta revisi." />
      )}
    </div>
  );
}
