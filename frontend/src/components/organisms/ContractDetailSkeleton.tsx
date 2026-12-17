import LoadingRegion from '@/components/atoms/LoadingRegion'
import Skeleton from '@/components/atoms/Skeleton'
import SkeletonPageHead from '@/components/molecules/SkeletonPageHead'
import SkeletonPanel from '@/components/molecules/SkeletonPanel'

/* The contract page while it loads: header, the four tabs, the next-step banner and the two fact panels */
export default function ContractDetailSkeleton() {
  return (
    <LoadingRegion label="Memuat kontrak" className="grid gap-20 md:gap-24">
      <SkeletonPageHead />
      <div className="flex gap-24 border-b-[0.15rem] border-b-line [border-bottom-style:solid] pb-12">
        {['w-90', 'w-170', 'w-140', 'w-110'].map((w) => (
          <Skeleton key={w} className={`h-16 ${w}`} />
        ))}
      </div>
      <Skeleton className="h-96 w-full rounded-[2rem] bg-white" />
      <div className="grid gap-20 lg:grid-cols-2">
        <SkeletonPanel lines={4} />
        <SkeletonPanel lines={4} />
      </div>
    </LoadingRegion>
  )
}
