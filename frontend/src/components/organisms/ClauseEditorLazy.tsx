'use client'

import dynamic from 'next/dynamic'
import SkeletonCards from '@/components/molecules/SkeletonCards'
import type { ClauseEditorProps } from '@/components/organisms/ClauseEditor'

// The clause editor is only needed once a draft is open for editing.
const ClauseEditor = dynamic(() => import('@/components/organisms/ClauseEditor'), {
  ssr: false,
  loading: () => <SkeletonCards label="Memuat editor pasal" />,
})

/* ClauseEditor, loaded only when it is first shown */
export default function ClauseEditorLazy(props: ClauseEditorProps) {
  return <ClauseEditor {...props} />
}
