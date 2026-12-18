import StepTitle from '@/components/atoms/StepTitle'
import Select from '@/components/atoms/Select'
import DatePicker from '@/components/atoms/DatePicker'
import FormField from '@/components/molecules/FormField'
import Hint from '@/components/atoms/Hint'
import Segmented from '@/components/molecules/Segmented'
import type { Answers, TemplateKey, TemplateInfo } from '@/interfaces/drafting'
import { methods } from '@/data/drafting'
import { regionRules } from '@/data/master'
import { daysFromNow } from '@/lib/dates/days-from-now'
import { formatRp } from '@/lib/contracts/format-rp'

// 2 to 5 payments (the usual range), as validate-answers allows
const terminCounts = ['2', '3', '4', '5'] as const

interface BuatKontrakJawabanProps {
  info: TemplateInfo
  template: TemplateKey
  answers: Answers
  valueText: string
  errors: Record<string, string>
  regionId: string
  onChange: (patch: Partial<Answers>) => void
  onValue: (raw: string) => void
}

/* Wizard step 3: the few questions the draft is written from, how it is paid first */
export default function BuatKontrakJawaban({ info, template, answers, valueText, errors, regionId, onChange, onValue }: BuatKontrakJawabanProps) {
  const rule = regionRules[regionId]
  return (
    <div>
      <StepTitle>Beberapa pertanyaan</StepTitle>
      <div className="grid gap-16 md:grid-cols-[repeat(2,minmax(0,1fr))]">
        {/* one per row: payment, the procurement method, then how many payments when paid in terms */}
        <FormField group label="Cara pembayaran" className="md:[grid-column:span_2]">
          <Segmented
            options={['Sekaligus', 'Termin'] as const}
            value={answers.scheme}
            onChange={(scheme) => onChange({ scheme, ...(scheme === 'Termin' && (answers.terms < 2 || answers.terms > 5) ? { terms: 2 } : {}) })}
          />
        </FormField>
        {template === 'pengadaan' && (
          <FormField label="Metode pengadaan" className="md:[grid-column:span_2]">
            <Select
              value={answers.method}
              options={methods}
              onChange={(val: string) => onChange({ method: val })}
            />
            {rule && <Hint as="small">Batas pengadaan langsung di wilayah ini {formatRp(rule.directMax)}.</Hint>}
          </FormField>
        )}
        {answers.scheme === 'Termin' && (
          <FormField group label="Dibayar berapa kali?" error={errors.terms} className="md:[grid-column:span_2]">
            <Segmented options={terminCounts} value={String(answers.terms) as (typeof terminCounts)[number]} onChange={(n) => onChange({ terms: Number(n) })} render={(n) => `${n} kali`} />
          </FormField>
        )}
        <FormField label={info.workLabel} error={errors.work} className="md:[grid-column:span_2]">
          <textarea rows={2} value={answers.work} onChange={(e) => onChange({ work: e.target.value })} placeholder={info.workPlaceholder} />
        </FormField>
        <FormField label={`Nilai kontrak${template === 'sewa' ? ' per tahun' : ''}`} error={errors.value}>
          <div className="items-center flex relative [&_b]:text-[1.4rem] [&_b]:font-[400] [&_b]:left-14 [&_b]:text-dim [&_b]:absolute [&_input]:pl-42!">
            <b>Rp</b>
            <input inputMode="numeric" value={valueText} onChange={(e) => onValue(e.target.value)} placeholder="Contoh: 150.000.000" />
          </div>
        </FormField>
        <FormField label="Tenggat selesai" error={errors.deadline}>
          <DatePicker
            value={answers.deadline}
            min={daysFromNow(1)}
            onChange={(val: string) => onChange({ deadline: val })}
          />
        </FormField>
      </div>
    </div>
  )
}
