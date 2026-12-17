import LoadingRegion from '@/components/atoms/LoadingRegion'
import Skeleton from '@/components/atoms/Skeleton'

interface SkeletonLinesProps {
  /* leave out when a parent already announces the loading */
  label?: string
  lines?: number
}

const WIDTHS = ['w-3/4', 'w-full', 'w-5/6', 'w-2/3']
const BOX = 'grid gap-10 py-6'

/* A few lines of text still loading */
export default function SkeletonLines({ label, lines = 3 }: SkeletonLinesProps) {
  const shapes = Array.from({ length: lines }, (_, i) => <Skeleton key={i} className={`${i ? 'h-14' : 'h-16'} ${WIDTHS[i % WIDTHS.length]}`} />)
  return label ? <LoadingRegion label={label} className={BOX}>{shapes}</LoadingRegion> : <div className={BOX}>{shapes}</div>
}
