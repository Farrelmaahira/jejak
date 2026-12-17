import AiModelSelect from '@/components/molecules/AiModelSelect'
import AiStatusBadge from '@/components/molecules/AiStatusBadge'
import type { AiStatus } from '@/interfaces/api'

interface AiControlsProps {
  ai: AiStatus & { checking: boolean }
  model: string
  onModel: (model: string) => void
}

/* The AI status and the model picker, shown next to every action that asks the AI */
export default function AiControls({ ai, model, onModel }: AiControlsProps) {
  return (
    <div className="flex flex-wrap gap-x-20 gap-y-10 items-end justify-between">
      <AiModelSelect value={model} models={ai.models} disabled={!ai.siap} onChange={onModel} />
      <AiStatusBadge siap={ai.siap} checking={ai.checking} />
    </div>
  )
}
