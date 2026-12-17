import Btn from '@/components/atoms/Btn'
import DatePicker from '@/components/atoms/DatePicker'
import FormAlert from '@/components/atoms/FormAlert'
import FormField from '@/components/molecules/FormField'
import type { useRegionRules } from '@/hooks/use-region-rules'
import { onlyDigits } from '@/lib/dash/only-digits'

interface RegionRuleFormProps {
  rules: ReturnType<typeof useRegionRules>
}

/* Form for a new procurement threshold rule */
export default function RegionRuleForm({ rules: r }: RegionRuleFormProps) {
  return (
    <form className="grid gap-12 md:grid-cols-2" noValidate onSubmit={(e) => { e.preventDefault(); r.save() }}>
      <FormField label="Ambang pembelian langsung (Rp)">
        <input inputMode="numeric" value={r.form.langsung} onChange={(e) => r.set({ langsung: onlyDigits(e.target.value) })} />
      </FormField>
      <FormField label="Ambang penawaran (Rp)">
        <input inputMode="numeric" value={r.form.penawaran} onChange={(e) => r.set({ penawaran: onlyDigits(e.target.value) })} />
      </FormField>
      <FormField label="Dasar hukum">
        <input value={r.form.dasar} onChange={(e) => r.set({ dasar: e.target.value })} placeholder="Contoh: Perbup Nomor 12 Tahun 2026" />
      </FormField>
      <FormField label="Berlaku sejak">
        <DatePicker value={r.form.sejak} onChange={(val: string) => r.set({ sejak: val })} />
      </FormField>
      {r.error && <div className="md:col-span-2"><FormAlert>{r.error}</FormAlert></div>}
      <div>
        <Btn type="submit" disabled={r.busy}>{r.busy ? 'Menyimpan…' : 'Tetapkan aturan baru'}</Btn>
      </div>
    </form>
  )
}
