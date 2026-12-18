import Icon from '@/components/atoms/Icon'
import { stageLabels, statusOrder } from '@/data/db'
import type { DContract } from '@/interfaces/db'
import { fmtDate } from '@/lib/dates/fmt-date'
import { cancelInfo, stageSeen } from '@/lib/dash/stage-seen'
import { stageSection, stageStates } from '@/lib/dash/stage-states'
import { cn } from '@/lib/utils'

interface StageTimelineProps {
  c: DContract
  /* the stage whose part is on screen (see openStage) */
  open?: string | null
  /* makes each reached stage a link to its part of the page (a section name for go()) */
  onPick?: (section: string) => void
}

const TONE = {
  done: 'text-ink [&_span]:bg-ink [&_span]:border-ink! [&_span]:text-white',
  now: 'text-blue [&_span]:bg-blue [&_span]:border-blue! [&_span]:[box-shadow:0.2rem_0.2rem_0_var(--color-ink)] [&_span]:text-white',
  cancelled: 'text-red [&_span]:bg-red [&_span]:border-red! [&_span]:text-white',
  todo: 'text-dim',
}

/* The seven stages of a contract, also the way around its page: a reached stage opens its part, a later one is grey and inert.
   Done stages show a check and their date, the current one a blue number, the stage a cancelled contract stopped at a red one. */
export default function StageTimeline({ c, open, onPick }: StageTimelineProps) {
  const states = stageStates(statusOrder, c.status, stageSeen(c), cancelInfo(c))
  return (
    <nav aria-label="Tahapan kontrak">
      <ol className="grid gap-6 grid-cols-[repeat(7,minmax(9rem,1fr))] list-none list-outside overflow-x-auto pb-4 [&>li]:relative [&>li::after]:bg-line [&>li::after]:content-[''] [&>li::after]:h-1.5 [&>li::after]:left-36 [&>li::after]:absolute [&>li::after]:right-6 [&>li::after]:top-15 [&>li:last-child::after]:hidden [&_.stage]:grid [&_.stage]:gap-4 [&_.stage]:justify-items-start [&_.stage]:text-left [&_.stage]:w-full [&_span]:items-center [&_span]:border-[0.15rem] [&_span]:border-current [&_span]:border-solid [&_span]:rounded-[50%] [&_span]:flex! [&_span]:text-[1.2rem] [&_span]:h-30 [&_span]:justify-center [&_span]:w-30 [&_strong]:text-[1.35rem]! [&_strong]:font-[420] [&_small]:text-[1.15rem]! max-md:gap-0 max-md:grid-cols-[1fr] max-md:overflow-visible max-md:pb-0 max-md:[&_.stage]:items-center max-md:[&_.stage]:gap-x-12 max-md:[&_.stage]:grid-cols-[3rem_minmax(0,1fr)_auto] max-md:[&_.stage]:py-6 max-md:[&>li::after]:bottom-0 max-md:[&>li::after]:h-auto max-md:[&>li::after]:left-14.25 max-md:[&>li::after]:right-auto max-md:[&>li::after]:top-36 max-md:[&>li::after]:w-1.5">
        {statusOrder.map((s, i) => {
          const { state, at } = states[i]
          const here = open === s
          const inner = (
            <>
              <span>{state === 'done' ? <Icon name="check" /> : i + 1}</span>
              <strong className={cn(here && 'underline underline-offset-4 decoration-2')}>{stageLabels[s]}</strong>
              {/* a done stage without a known date shows only its check; a stage not reached yet shows nothing under its name */}
              <small>{state === 'cancelled' ? `Batal${at ? ` ${fmtDate(at)}` : ''}` : at && state !== 'todo' ? fmtDate(at) : ''}</small>
            </>
          )
          return (
            <li key={s} className={TONE[state]}>
              {onPick && state !== 'todo' ? (
                <button type="button" className="stage cursor-pointer rounded-[1rem] [&:hover_strong]:underline focus-visible:[outline:0.2rem_solid_var(--color-ink)] focus-visible:[outline-offset:0.2rem]" aria-current={here ? 'step' : undefined} onClick={() => onPick(stageSection[s])}>
                  {inner}
                </button>
              ) : (
                <div className="stage" aria-disabled={state === 'todo' || undefined}>{inner}</div>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
