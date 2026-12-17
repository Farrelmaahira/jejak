import type { ReactNode } from 'react'

interface LoadingRegionProps {
  /* what is loading, read out by screen readers instead of the grey shapes */
  label: string
  className?: string
  children: ReactNode
}

/* Wraps skeleton shapes so assistive tech hears "Memuat …" once */
export default function LoadingRegion({ label, className, children }: LoadingRegionProps) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className={className}>
      {children}
    </div>
  )
}
