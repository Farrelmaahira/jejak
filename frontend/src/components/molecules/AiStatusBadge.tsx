import { cn } from '@/lib/utils'

interface AiStatusBadgeProps {
  siap: boolean
  checking: boolean
}

const STATES = {
  ready: { dot: 'bg-green', text: 'AI siap' },
  starting: { dot: 'bg-blue animate-pulse motion-reduce:animate-none', text: 'AI sedang dinyalakan… (±20 detik)' },
  down: { dot: 'bg-red', text: 'AI belum siap, coba lagi nanti' },
}

/* Whether the AI engine answers (see useAiStatus): a coloured dot and a short line, announced politely */
export default function AiStatusBadge({ siap, checking }: AiStatusBadgeProps) {
  const s = STATES[siap ? 'ready' : checking ? 'starting' : 'down']
  return (
    <p role="status" aria-live="polite" className="items-center inline-flex gap-8 text-[1.35rem] text-dim">
      <span aria-hidden className={cn('rounded-[50%] h-8 shrink-0 w-8', s.dot)} />
      {s.text}
    </p>
  )
}
