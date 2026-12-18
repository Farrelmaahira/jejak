import LoadingRegion from '@/components/atoms/LoadingRegion'
import SkeletonRow from '@/components/molecules/SkeletonRow'

interface SkeletonListProps {
  label: string
  rows?: number
}

export default function SkeletonList({ label, rows = 4 }: SkeletonListProps) {
  return (
    <LoadingRegion label={label}>
      <ul className="grid list-none">
        {Array.from({ length: rows }, (_, i) => (
          <SkeletonRow key={i} />
        ))}
      </ul>
    </LoadingRegion>
  )
}
