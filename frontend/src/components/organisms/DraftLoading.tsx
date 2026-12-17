import AuditSkeleton from '@/components/molecules/AuditSkeleton'
import ClauseListSkeleton from '@/components/molecules/ClauseListSkeleton'
import RetryCountdown from '@/components/atoms/RetryCountdown'
import Skeleton from '@/components/atoms/Skeleton'
import type { AiRetryWait } from '@/interfaces/api'

interface DraftLoadingProps {
  /* set while a failed draft waits to be tried again */
  wait?: AiRetryWait | null
}

/* Shown while the AI drafts the clauses and checks them: the status line, then the shape of the draft and its audit, laid out like BuatKontrakDraf so nothing jumps when the result arrives */
export default function DraftLoading({ wait }: DraftLoadingProps) {
  return (
    <div className="[align-items:start] grid gap-24 lg:grid-cols-[minmax(0,1.5fr)_minmax(32rem,1fr)]">
      <div className="grid gap-16">
        <p role="status" aria-live="polite" className="items-center flex gap-12 [&_span]:grid [&_strong]:text-[1.6rem] [&_strong]:font-[450] [&_small]:text-[1.3rem] [&_small]:text-dim">
          <span aria-hidden className="[animation:d-spin_0.9s_linear_infinite] motion-reduce:animate-none border-[0.3rem] border-line border-solid rounded-[50%] border-t-blue h-24 shrink-0 w-24" />
          <span>
            <strong>{wait ? <RetryCountdown wait={wait} /> : 'AI sedang menyusun draf dan memeriksa pasal…'}</strong>
            <small>Mencocokkan dengan aturan pengadaan desa dan contoh pasal. Biasanya 10 sampai 25 detik.</small>
          </span>
        </p>
        <Skeleton className="h-14 w-1/2" />
        <ClauseListSkeleton />
      </div>
      <aside aria-hidden className="bg-white border-[0.15rem] border-ink border-solid rounded-[2rem] [box-shadow:0.6rem_0.6rem_0_var(--color-ink)] p-20">
        <AuditSkeleton />
      </aside>
    </div>
  )
}
