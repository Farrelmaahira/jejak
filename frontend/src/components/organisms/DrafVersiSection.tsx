"use client";

import Btn from "@/components/atoms/Btn";
import Callout from "@/components/atoms/Callout";
import FormAlert from "@/components/atoms/FormAlert";
import Locked from "@/components/atoms/Locked";
import DraftVersionPanel from "@/components/organisms/DraftVersionPanel";
import ReviewComments from "@/components/organisms/ReviewComments";
import SendReviewPanel from "@/components/organisms/SendReviewPanel";
import ServerAuditPanel from "@/components/organisms/ServerAuditPanel";
import { useDraftEditor } from "@/hooks/use-draft-editor";
import { useServerAudit } from "@/hooks/use-server-audit";
import type { ApiFinding } from "@/interfaces/api";
import { canReadAudit } from "@/lib/auth/can-read-audit";
import { isEditable } from "@/lib/db/is-editable";
import { openCritical } from "@/lib/db/open-critical";
import type { DContract } from "@/interfaces/db";
import type { Session } from "@/interfaces/auth";
import { stripClauseHead } from "@/lib/letter/clause-parts";

interface DrafVersiSectionProps {
  c: DContract;
  session: Session;
}

/* The contract text for the village, in one line of steps: the clauses (edit, save), the AI's suggestions, then send.
   During a revision the second party's request and comments come first and saving sends the new text back. */
export default function DrafVersiSection({ c, session }: DrafVersiSectionProps) {
  const isDesa = session.role.role === "perangkat_desa";
  const draft = c.status === "draf" || c.status === "diaudit";
  const revising = c.status === "ditinjau" && c.reviewDecision === "revisi";
  const server = useServerAudit(c.apiId, canReadAudit(session.role.role));
  // a saved draft is checked again right away; a revision is sent back on save, so the second party checks it instead
  const editor = useDraftEditor(c, session, () => c.apiId && (revising ? server.clear() : void server.run()));
  const canEdit = isDesa && isEditable(c);
  const working = isDesa && !editor.editing && (draft || revising);
  const audit = server.audit?.ok ? server.audit.data : null;
  // the one count behind "Kirim tanpa mengikuti N saran?": the server's latest check, else the local one
  const suggestions = audit ? audit.findings.filter((f) => f.tingkat === "kritis").length : openCritical(c);
  const applyTip = (f: ApiFinding) => editor.start(editor.latest.clauses.map((cl) => (cl.key === f.kodePasal ? { ...cl, text: stripClauseHead(f.usulan!, cl.title) } : cl)));

  return (
    <div className="grid gap-20 [&>*]:min-w-0">
      {revising && isDesa && (
        <>
          <Callout tone="red" icon="alert">
            Pihak kedua meminta perubahan{c.reviewNote ? `: “${c.reviewNote}”` : ""}.
            Baca komentarnya, ubah pasal yang dimaksud, lalu kirim ulang.
          </Callout>
          <ReviewComments c={c} session={session} canAnswer />
          {canEdit && !editor.editing && (
            <div>
              <Btn icon="sign" onClick={() => editor.start()}>Ubah pasal</Btn>
            </div>
          )}
        </>
      )}
      {canEdit && (c.signatures.desa || c.signatures.pihak) && (
        <Callout tone="red" icon="alert">
          Kontrak ini sudah ditandatangani. Menyimpan perubahan menghapus tanda tangan tersebut, karena tanda tangan hanya berlaku
          untuk teks yang ditandatangani. Semua pihak perlu menandatangani ulang.
        </Callout>
      )}
      {!editor.editing && editor.error && <FormAlert>{editor.error}</FormAlert>}
      <DraftVersionPanel c={c} editor={editor} canEdit={canEdit} revising={revising} />
      {working && <ServerAuditPanel linked={Boolean(c.apiId)} clauses={editor.latest.clauses} server={server} onApply={applyTip} onEdit={() => editor.start()} />}
      {working && draft && <SendReviewPanel c={c} session={session} suggestions={suggestions} />}
      {isDesa && !canEdit && c.status === "ditinjau" && (
        <Locked text="Isi kontrak dikunci karena sudah dikirim. Perubahan hanya bisa dilakukan bila pihak kedua meminta perubahan." />
      )}
    </div>
  );
}
