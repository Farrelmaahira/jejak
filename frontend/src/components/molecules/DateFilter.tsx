import DatePicker from '@/components/atoms/DatePicker'

interface DateFilterProps {
  label: string
  value: string
  onChange: (value: string) => void
  min?: string
  max?: string
}

/* A date filter shaped like the search pill, with its label in front; the calendar is the app's own DatePicker */
export default function DateFilter({ label, value, onChange, min, max }: DateFilterProps) {
  return (
    <div className="items-center bg-white border-[0.15rem] border-[#dcdcd8] border-solid rounded-[3rem] flex flex-[0_1_20rem] gap-6 max-w-240 min-h-42 py-0 pl-14 pr-4 [transition:border-color_0.2s,_box-shadow_0.2s] focus-within:border-blue focus-within:[box-shadow:0.3rem_0.3rem_0_var(--color-blue)]">
      <span className="text-[1.2rem] text-dim">{label}</span>
      <DatePicker
        value={value}
        min={min}
        max={max}
        onChange={onChange}
        placeholder="Pilih tanggal"
        className="flex-1 min-w-0"
        triggerClassName="min-h-38 py-0 px-6 border-0 bg-transparent text-[1.4rem] focus:ring-0 hover:border-0 ring-0"
      />
    </div>
  )
}
