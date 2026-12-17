import Skeleton from '@/components/atoms/Skeleton'

/* A card (report, contract) still loading: badges, a title and two lines */
export default function SkeletonCard() {
  return (
    <div className="bg-white border-[0.15rem] border-soft border-solid rounded-[2rem] grid gap-12 p-20">
      <div className="flex gap-8">
        <Skeleton className="h-24 w-90 rounded-[3rem]" />
        <Skeleton className="h-24 w-70 rounded-[3rem]" />
      </div>
      <Skeleton className="h-22 w-1/2" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-3/4" />
    </div>
  )
}
