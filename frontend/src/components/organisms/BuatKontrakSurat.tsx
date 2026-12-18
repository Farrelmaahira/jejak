"use client";

import { useState } from "react";
import Btn from "@/components/atoms/Btn";
import Hint from "@/components/atoms/Hint";
import StepTitle from "@/components/atoms/StepTitle";
import DocumentDialog from "@/components/molecules/DocumentDialog";
import LetterPreview from "@/components/organisms/LetterPreviewLazy";
import Segmented from "@/components/molecules/Segmented";
import type {
  Answers,
  Clause,
  Perataan,
  TemplateKey,
} from "@/interfaces/drafting";
import Icon from "@/components/atoms/Icon";
import {
  perataanIcons,
  perataanLabels,
  perataanOptions,
} from "@/data/letter-format";
import { draftContext } from "@/lib/db/draft-context";
import { titleFor } from "@/lib/db/title-for";
import { SIDE_CARD } from "@/data/audit-tone";
import { letterKind } from "@/data/drafting";
import { useKop } from "@/hooks/use-kop";

interface BuatKontrakSuratProps {
  template: TemplateKey;
  answers: Answers;
  clauses: Clause[];
  villageId: string;
  partyId: string;
  date: string;
  /* a small live page next to the clauses (step 4): it follows every edit; the full letter opens in a dialog */
  compact?: boolean;
  /* the alignment switch of the compact card (kept in answers.format) */
  onAlign?: (p: Perataan) => void;
}

/* The letter as the second party will receive it; it is signed later, once they approve */
export default function BuatKontrakSurat({
  template,
  answers,
  clauses,
  villageId,
  partyId,
  date,
  compact,
  onAlign,
}: BuatKontrakSuratProps) {
  const [open, setOpen] = useState(false);
  const ctx = draftContext(villageId, partyId);
  const { kop } = useKop(villageId);
  const letter = (paper?: boolean) => (
    <LetterPreview
      title={titleFor(template, answers.work)}
      village={ctx.village.name}
      head={ctx.head}
      second={ctx.party.name}
      date={date}
      clauses={clauses}
      signatures={{}}
      paper={paper}
      kop={kop}
      kind={letterKind[template]}
      party={{
        name: ctx.party.name,
        contact: ctx.party.contact,
        address: ctx.party.address,
        npwp: ctx.party.npwp,
        type: ctx.party.type,
      }}
      align={answers.format?.perataan}
    />
  );
  if (compact)
    return (
      <section className={SIDE_CARD} aria-labelledby="pratinjau-mini">
        <div className="items-center flex flex-wrap gap-10 justify-between">
          <span className="grid gap-2">
            <strong id="pratinjau-mini" className="text-[2rem] font-[450]">
              Review dokumen
            </strong>
            <small className="text-[1.2rem] text-dim">
              Ikut berubah setiap kali pasal diubah.{" "}
              <a
                href="/dashboard/kop-surat"
                target="_blank"
                rel="noopener"
                className="text-blue underline underline-offset-2"
              >
                Ubah kop surat
              </a>
            </small>
          </span>
          <Btn small variant="ghost" icon="eye" onClick={() => setOpen(true)}>
            Lihat dokumen
          </Btn>
        </div>
        {onAlign && (
          <div className="flex">
            <Segmented
              options={perataanOptions}
              value={answers.format?.perataan ?? "justify"}
              onChange={onAlign}
              render={(p) => <Icon name={perataanIcons[p]} />}
              nameOf={(p) => perataanLabels[p]}
            />
          </div>
        )}
        {/* the top of the page, scaled down; it changes as soon as a clause changes. Not a scroll area: the rest is in the dialog */}
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Lihat dokumen penuh"
          className="bg-soft block cursor-zoom-in max-h-[44rem] overflow-hidden relative rounded-[1.4rem] pt-14 px-14 text-left w-full [transition:box-shadow_0.2s] hover:[box-shadow:inset_0_0_0_0.15rem_var(--color-blue)] focus-visible:[outline:0.2rem_solid_var(--color-ink)] focus-visible:[outline-offset:0.2rem] after:absolute after:inset-x-0 after:bottom-0 after:h-90 after:bg-linear-to-t after:from-soft after:content-['']"
        >
          {/* a sheet on a grey desk, like a file thumbnail */}
          <div className="[zoom:0.5] pointer-events-none [box-shadow:0_0.4rem_1.6rem_rgba(0,0,0,0.08)] rounded-[1.2rem]">
            {letter()}
          </div>
        </button>
        {open && (
          <DocumentDialog
            title="Pratinjau dokumen"
            onClose={() => setOpen(false)}
          >
            {letter(true)}
          </DocumentDialog>
        )}
      </section>
    );
  return (
    <section className="grid gap-16 pt-30" aria-labelledby="pratinjau-surat">
      <div>
        <StepTitle id="pratinjau-surat">Pratinjau surat</StepTitle>
        <Hint>
          Tanda tangan Kepala Desa dan e-meterai dibubuhkan di tab Dokumen &amp;
          Tanda Tangan setelah pihak kedua menyetujui draf, supaya tercatat di
          server dan kontrak bisa disegel.
        </Hint>
      </div>
      {letter()}
    </section>
  );
}
