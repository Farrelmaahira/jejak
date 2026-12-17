'use client'

import dynamic from 'next/dynamic'
import LoadingRegion from '@/components/atoms/LoadingRegion'
import Skeleton from '@/components/atoms/Skeleton'
import type { LetterPreviewProps } from '@/components/organisms/LetterPreview'

// The letter preview is only needed on the review and signing steps.
const LetterPreview = dynamic(() => import('@/components/organisms/LetterPreview'), {
  ssr: false,
  loading: () => (
    <LoadingRegion label="Memuat pratinjau surat">
      <Skeleton className="h-[300px] w-full rounded-[1.6rem]" />
    </LoadingRegion>
  ),
})

/* LetterPreview, loaded only when it is first shown */
export default function LetterPreviewLazy(props: LetterPreviewProps) {
  return <LetterPreview {...props} />
}
