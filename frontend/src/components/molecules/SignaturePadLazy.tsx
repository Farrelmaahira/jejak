'use client'

import dynamic from 'next/dynamic'
import LoadingRegion from '@/components/atoms/LoadingRegion'
import Skeleton from '@/components/atoms/Skeleton'
import type { SignaturePadProps } from '@/components/molecules/SignaturePad'

// The drawing pad is only needed on the signing step.
const SignaturePad = dynamic(() => import('@/components/molecules/SignaturePad'), {
  ssr: false,
  loading: () => (
    <LoadingRegion label="Memuat kotak tanda tangan">
      <Skeleton className="h-[240px] w-full rounded-[1.6rem]" />
    </LoadingRegion>
  ),
})

/* SignaturePad, loaded only when it is first shown */
export default function SignaturePadLazy(props: SignaturePadProps) {
  return <SignaturePad {...props} />
}
