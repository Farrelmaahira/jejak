import LoadingRegion from '@/components/atoms/LoadingRegion'
import Skeleton from '@/components/atoms/Skeleton'
import SkeletonPageHead from '@/components/molecules/SkeletonPageHead'
import SkeletonPanel from '@/components/molecules/SkeletonPanel'

/* The dashboard frame while the session is checked: sidebar (desktop) or bottom menu, top bar and a page, with no data in it */
export default function DashShellSkeleton() {
  return (
    <LoadingRegion label="Memuat dashboard" className="bg-soft min-h-svh lg:grid lg:grid-cols-[30rem_minmax(0,1fr)]">
      <div className="hidden bg-blue lg:flex flex-col gap-24 h-svh sticky top-0 py-24 px-16">
        <Skeleton className="h-32 w-130 bg-white/20" />
        <Skeleton className="h-90 w-full rounded-[1.6rem] bg-white/15" />
        {[0, 1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-42 w-full rounded-[3rem] bg-white/15" />
        ))}
      </div>
      <div className="flex gap-4 lg:hidden fixed bottom-12 left-1/2 -translate-x-1/2 z-30 bg-blue rounded-[3rem] p-6 md:bottom-20">
        {[0, 1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-48 w-48 rounded-[3rem] bg-white/15 md:w-130" />
        ))}
      </div>
      <div className="min-w-0">
        <div className="items-center flex gap-14 border-b-[0.1rem] border-b-line [border-bottom-style:solid] py-14 px-20 md:py-16 md:px-40 lg:px-50">
          <Skeleton className="h-40 w-40 rounded-[50%] bg-white" />
          <Skeleton className="h-12 w-180 flex-1 max-w-180" />
          <span className="flex-1" />
          <Skeleton className="h-40 w-40 rounded-[50%] bg-white" />
          <Skeleton className="h-46 w-46 rounded-[50%] bg-white md:w-200 md:rounded-[3rem]" />
        </div>
        <div className="grid gap-20 mx-auto max-w-1500 pt-12 px-20 md:gap-24 md:pt-16 md:px-40 lg:px-50">
          <SkeletonPageHead />
          <div className="grid gap-20 lg:grid-cols-2">
            <SkeletonPanel lines={4} />
            <SkeletonPanel lines={4} />
          </div>
        </div>
      </div>
    </LoadingRegion>
  )
}
