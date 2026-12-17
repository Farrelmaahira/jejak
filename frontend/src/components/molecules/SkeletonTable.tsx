import LoadingRegion from '@/components/atoms/LoadingRegion'
import Skeleton from '@/components/atoms/Skeleton'

interface SkeletonTableProps {
  label: string
  rows?: number
  cols?: number
}

/* A DataTable-shaped placeholder: a header line and evenly spaced rows */
export default function SkeletonTable({ label, rows = 5, cols = 4 }: SkeletonTableProps) {
  const grid = { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }
  return (
    <LoadingRegion label={label} className="grid">
      <div className="grid gap-16 pb-12 border-b-[0.15rem] border-b-line [border-bottom-style:solid]" style={grid}>
        {Array.from({ length: cols }, (_, c) => (
          <Skeleton key={c} className="h-10 w-1/2" />
        ))}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="grid gap-16 py-14 border-b-[0.1rem] border-b-[#ececea] [border-bottom-style:solid]" style={grid}>
          {Array.from({ length: cols }, (_, c) => (
            <Skeleton key={c} className={`h-14 ${c ? 'w-2/3' : 'w-5/6'}`} />
          ))}
        </div>
      ))}
    </LoadingRegion>
  )
}
