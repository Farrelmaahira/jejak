import Skeleton from '@/components/atoms/Skeleton'

interface ClauseListSkeletonProps {
  count?: number
}

const WIDTHS = ['w-1/2', 'w-2/5', 'w-3/5', 'w-1/3', 'w-1/2']

/* The shape of a clause list still on its way: numbered cards with a title and a few lines (see ClauseList) */
export default function ClauseListSkeleton({ count = 5 }: ClauseListSkeletonProps) {
  return (
    <ol className="grid gap-8 list-none" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="border-[0.15rem] border-[#ececea] border-solid rounded-[1.4rem] grid gap-8 py-14 px-16">
          <div className="items-center flex gap-10">
            <Skeleton className="h-12 w-60" />
            <Skeleton className={`h-18 ${WIDTHS[i % WIDTHS.length]}`} />
          </div>
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-5/6" />
          {i % 2 === 0 && <Skeleton className="h-14 w-2/3" />}
        </li>
      ))}
    </ol>
  )
}
