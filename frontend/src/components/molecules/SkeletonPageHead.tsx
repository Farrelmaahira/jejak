import Skeleton from '@/components/atoms/Skeleton'

/* PageHead still loading: the small label, the big title, one line under it */
export default function SkeletonPageHead() {
  return (
    <div className="grid gap-10 pt-16 pb-4">
      <Skeleton className="h-12 w-140" />
      <Skeleton className="h-40 w-[min(52rem,80%)] md:h-48" />
      <Skeleton className="h-16 w-[min(40rem,60%)]" />
    </div>
  )
}
