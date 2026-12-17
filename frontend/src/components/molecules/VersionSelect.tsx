import FormField from '@/components/molecules/FormField'
import type { Version } from '@/interfaces/db'

interface VersionSelectProps {
  versions: Version[]
  value: number
  latestNo: number
  onChange: (no: number) => void
}

/* Dropdown to read an older version of a contract; each option says who wrote it (AI or manual) */
export default function VersionSelect({ versions, value, latestNo, onChange }: VersionSelectProps) {
  return (
    <FormField label="Pilih isi yang dibaca" hideLabel>
      <select value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {versions.map((v) => (
          <option key={v.no} value={v.no}>
            {v.no === latestNo ? 'Isi terbaru' : `Isi sebelumnya (${v.no})`}
          </option>
        ))}
      </select>
    </FormField>
  )
}
