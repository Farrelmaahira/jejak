import type { Metadata } from 'next'
import { Suspense } from 'react'
import AuditSegelTemplate from '@/components/organisms/AuditSegelTemplate'

export const metadata: Metadata = { title: 'Audit & segel' }

// The dashboard renders after a browser-side session check, so there is no static shell to validate.
export const instant = false

export default function AuditSegelPage() {
  return (
    <Suspense>
      <AuditSegelTemplate />
    </Suspense>
  )
}
