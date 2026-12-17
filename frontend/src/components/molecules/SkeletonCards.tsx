import LoadingRegion from '@/components/atoms/LoadingRegion'
import SkeletonCard from '@/components/molecules/SkeletonCard'

interface SkeletonCardsProps {
  label: string
  count?: number
}

/* A stack of cards still loading, e.g. citizen reports */
export default function SkeletonCards({ label, count = 3 }: SkeletonCardsProps) {
  return (
    <LoadingRegion label={label} className="grid gap-14">
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} />
      ))}
    </LoadingRegion>
  )
}
