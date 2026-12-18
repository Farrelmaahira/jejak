import Select from '@/components/atoms/Select'
import FormField from '@/components/molecules/FormField'
import type { Version } from '@/interfaces/db'

interface VersionSelectProps {
  versions: Version[]
  value: number
  latestNo: number
  onChange: (no: number) => void
}

/* Dropdown to read an older version of a contract; shaped like the small buttons beside it */
export default function VersionSelect({ versions, value, latestNo, onChange }: VersionSelectProps) {
  return (
    <FormField label="Pilih isi yang dibaca" hideLabel className="w-auto">
      <Select
        value={value}
        options={versions.map((v) => ({ value: v.no, label: v.no === latestNo ? 'Isi terbaru' : `Isi sebelumnya (${v.no})` }))}
        onChange={(no) => onChange(Number(no))}
        className="w-auto min-w-170"
        triggerClassName="min-h-36 py-4 px-15 rounded-[3rem] border-ink text-[1.3rem] hover:border-ink"
        popoverClassName="min-w-full"
      />
    </FormField>
  )
}
