import Select from '@/components/atoms/Select'
import FormField from '@/components/molecules/FormField'
import { modelLabel } from '@/lib/drafting/model-label'

interface AiModelSelectProps {
  value: string
  models: string[]
  disabled?: boolean
  onChange: (model: string) => void
}

/* Which AI model to try first; "Otomatis" (empty) lets the server choose. The others stay as fallbacks on the server. */
export default function AiModelSelect({ value, models, disabled, onChange }: AiModelSelectProps) {
  const options = [{ value: '', label: 'Otomatis (disarankan)' }, ...models.map((m) => ({ value: m, label: modelLabel(m) }))]
  return (
    <FormField label="Model AI" className="w-full sm:w-280">
      <Select value={value} options={options} onChange={onChange} disabled={disabled} />
    </FormField>
  )
}
