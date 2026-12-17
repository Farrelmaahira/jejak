import Skeleton from '@/components/atoms/Skeleton'

interface AuditSkeletonProps {
  findings?: number
}

/* The shape of an audit result still on its way: the score, then the finding cards (see AuditResult, AuditPanel) */
export default function AuditSkeleton({ findings = 2 }: AuditSkeletonProps) {
  return (
    <div className="grid gap-16" aria-hidden>
      <div className="items-center flex gap-14">
        <Skeleton className="h-56 w-80" />
        <div className="grid flex-1 gap-8">
          <Skeleton className="h-16 w-1/2" />
          <Skeleton className="h-12 w-1/3" />
        </div>
      </div>
      {Array.from({ length: findings }, (_, i) => (
        <div key={i} className="border-[0.15rem] border-[#ececea] border-solid rounded-[1.4rem] grid gap-8 p-14">
          <Skeleton className="h-20 w-60 rounded-[10rem]" />
          <Skeleton className="h-16 w-2/3" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-4/5" />
        </div>
      ))}
    </div>
  )
}
