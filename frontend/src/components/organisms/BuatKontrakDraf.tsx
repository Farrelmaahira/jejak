import AuditUnavailableNotice from "@/components/molecules/AuditUnavailableNotice";
import Badge from "@/components/atoms/Badge";
import FormAlert from "@/components/atoms/FormAlert";
import Hint from "@/components/atoms/Hint";
import StepTitle from "@/components/atoms/StepTitle";
import AuditPanel from "@/components/organisms/AuditPanel";
import DraftError from "@/components/organisms/DraftError";
import DraftLoading from "@/components/organisms/DraftLoading";
import ClauseEditor from "@/components/organisms/ClauseEditorLazy";
import ClauseList from "@/components/organisms/ClauseList";
import type { ReactNode } from "react";
import type { TemplateInfo, TemplateKey } from "@/interfaces/drafting";
import type { useContractDraft } from "@/hooks/use-contract-draft";
import { backendJenis } from "@/data/drafting";

interface BuatKontrakDrafProps {
  info: TemplateInfo;
  template: TemplateKey;
  draft: ReturnType<typeof useContractDraft>;
  onRetry: () => void;
  onManual: () => void;
  /* the live document preview under the score */
  preview?: ReactNode;
}

export default function BuatKontrakDraf({
  info,
  template,
  draft,
  onRetry,
  onManual,
  preview,
}: BuatKontrakDrafProps) {
  const {
    clauses,
    audit,
    mode,
    thinking,
    loadingTemplate,
    error,
    model,
    edit,
    applySuggestion,
  } = draft;
  // a failed first draft replaces the step; a failed new check keeps the edited clauses on screen
  if (error && !thinking && !clauses.length)
    return (
      <DraftError
        error={error}
        loadingTemplate={loadingTemplate}
        onRetry={onRetry}
        onManual={onManual}
      />
    );
  if (thinking || !audit) return <DraftLoading wait={draft.wait} />;
  return (
    <div className="[align-items:start] grid gap-24 lg:grid-cols-[minmax(0,1.5fr)_minmax(32rem,1fr)] d-draft">
      <div>
        <StepTitle>Draf kontrak</StepTitle>
        {mode === "manual" ? (
          <>
            <Hint className="mb-16">
              Mulai dari pasal wajib untuk {info.label.toLowerCase()}. Tambah,
              hapus, urutkan, dan sunting pasal. Hasil audit diperbarui
              otomatis.
            </Hint>
            <ClauseEditor
              clauses={clauses}
              onChange={edit}
              jenis={backendJenis[template]}
            />
          </>
        ) : (
          <>
            <Hint>
              Tekan Ubah pada pasal mana pun untuk menyunting isinya. Saran AI ada di bawah pasalnya.
            </Hint>
            {model !== null && (
              // the model id is technical: kept as a tooltip, the line itself stays plain
              <p title={model ? `Model: ${model}` : undefined} className="items-center flex flex-wrap gap-8 text-[1.3rem] text-dim mt-10 mb-20">
                <Badge tone="blue">AI</Badge>
                Disusun oleh AI
              </p>
            )}
            <ClauseList
              clauses={clauses}
              audit={audit}
              onEdit={(key, text) =>
                edit(clauses.map((c) => (c.key === key ? { ...c, text } : c)))
              }
              onApply={draft.applyUsulan}
              onDismiss={draft.dismiss}
            />
          </>
        )}
      </div>
      <div className="grid gap-16">
        {draft.auditNotice && <AuditUnavailableNotice message={draft.auditNotice} />}
        {error && <FormAlert>{error}</FormAlert>}
        <AuditPanel
          audit={audit}
          onApply={applySuggestion}
          onDismiss={draft.dismiss}
          fromServer={draft.fromServer}
          inline={mode === "ai"}
          onRecheck={mode === "ai" ? draft.recheck : undefined}
          checking={draft.checking}
        />
        {preview}
      </div>
    </div>
  );
}
