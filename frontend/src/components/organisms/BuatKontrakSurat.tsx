import Hint from '@/components/atoms/Hint'
import StepTitle from '@/components/atoms/StepTitle'
import LetterPreview from '@/components/organisms/LetterPreviewLazy'
import type { Answers, Clause, TemplateKey } from '@/interfaces/drafting'
import { draftContext } from '@/lib/db/draft-context'
import { titleFor } from '@/lib/db/title-for'

interface BuatKontrakSuratProps {
  template: TemplateKey
  answers: Answers
  clauses: Clause[]
  villageId: string
  partyId: string
  date: string
}

/* The letter as the second party will receive it; it is signed later, once they approve */
export default function BuatKontrakSurat({ template, answers, clauses, villageId, partyId, date }: BuatKontrakSuratProps) {
  const ctx = draftContext(villageId, partyId)
  return (
    <section className="grid gap-16 pt-30" aria-labelledby="pratinjau-surat">
      <div>
        <StepTitle id="pratinjau-surat">Pratinjau surat</StepTitle>
        <Hint>Tanda tangan Kepala Desa dan e-meterai dibubuhkan di tab Dokumen &amp; Tanda Tangan setelah pihak kedua menyetujui draf, supaya tercatat di server dan kontrak bisa disegel.</Hint>
      </div>
      <LetterPreview
        title={titleFor(template, answers.work)}
        village={ctx.village.name}
        head={ctx.head}
        second={ctx.party.name}
        date={date}
        clauses={clauses}
        signatures={{}}
      />
    </section>
  )
}
