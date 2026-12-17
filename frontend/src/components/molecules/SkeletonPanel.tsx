import Skeleton from '@/components/atoms/Skeleton'
import SkeletonLines from '@/components/molecules/SkeletonLines'

interface SkeletonPanelProps {
  /* leave out when a parent already announces the loading */
  label?: string
  lines?: number
}

/* A whole Panel still loading, when even its title depends on the data */
export default function SkeletonPanel({ label, lines = 3 }: SkeletonPanelProps) {
  return (
    <section className="bg-white rounded-[2rem] grid gap-16 p-20 md:p-24">
      <Skeleton className="h-22 w-2/5" />
      <SkeletonLines label={label} lines={lines} />
    </section>
  )
}
