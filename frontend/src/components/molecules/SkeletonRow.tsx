import Skeleton from '@/components/atoms/Skeleton'

/* One row of a divided list still loading: title and meta on the left, a badge on the right */
export default function SkeletonRow() {
  return (
    <li className="items-center border-t-[0.1rem] border-t-[#ececea] [border-top-style:solid] flex gap-14 justify-between py-12 first:border-t-0 first:pt-0">
      <div className="grid gap-8 flex-1 min-w-0">
        <Skeleton className="h-16 w-1/2" />
        <Skeleton className="h-12 w-1/3" />
      </div>
      <Skeleton className="h-24 w-80 rounded-[3rem]" />
    </li>
  )
}
