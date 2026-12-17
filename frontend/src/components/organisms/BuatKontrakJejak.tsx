import Badge from '@/components/atoms/Badge'
import StepTitle from '@/components/atoms/StepTitle'
import SummaryList from '@/components/molecules/SummaryList'
import BuatKontrakSurat from '@/components/organisms/BuatKontrakSurat'
import type { Answers, Audit, Clause, TemplateInfo, TemplateKey } from '@/interfaces/drafting'
import { fmtDate } from '@/lib/dates/fmt-date'
import { formatRp } from '@/lib/contracts/format-rp'

interface BuatKontrakJejakProps {
  info: TemplateInfo
  template: TemplateKey
  partyName?: string
  partyId: string
  villageId: string
  answers: Answers
  clauses: Clause[]
  audit: Audit
  /* AI suggestions not followed; sending still works (after one question) */
  critical: number
  letterDate: string
}

/* Wizard step 5: summary of the answers, the AI suggestions left and the letter preview */
export default function BuatKontrakJejak({ info, template, partyName, partyId, villageId, answers, clauses, audit, critical, letterDate }: BuatKontrakJejakProps) {
  return (
    <div>
      <StepTitle>Periksa lalu simpan</StepTitle>
      <SummaryList
        rows={[
          ['Jenis', info.label],
          ['Pihak kedua', partyName],
          ['Pekerjaan', answers.work],
          ['Nilai', formatRp(answers.value)],
          ['Tenggat', fmtDate(answers.deadline)],
          ['Pembayaran', answers.scheme === 'Termin' ? `${answers.terms} termin` : 'Sekaligus'],
          ['Saran AI', <>{critical > 0 ? <Badge tone="tint">{critical} saran belum diikuti</Badge> : 'Semua saran sudah ditinjau'} <small className="text-dim">(kelengkapan {audit.score} dari 100)</small></>],
          ['Jumlah pasal', clauses.length],
        ]}
      />
      <BuatKontrakSurat template={template} answers={answers} clauses={clauses} villageId={villageId} partyId={partyId} date={letterDate} />
    </div>
  )
}
