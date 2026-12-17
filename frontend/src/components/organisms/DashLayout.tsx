'use client'

import { useState, type ReactNode } from 'react'
import { useRequireSession } from '@/hooks/use-require-session'
import { ConfirmProvider } from '@/contexts/confirm-context'
import DashShell from './DashShell'
import DashShellSkeleton from './DashShellSkeleton'

interface DashLayoutProps {
  children: ReactNode
}

/* Gate for every /dashboard page: no data renders until there is a session, so signed-out visitors never see any. */
export default function DashLayout({ children }: DashLayoutProps) {
  const [leaving, setLeaving] = useState(false)
  const session = useRequireSession(leaving)

  // the frame's shape, never data, until the session is confirmed
  if (!session) return <DashShellSkeleton />
  return (
    <ConfirmProvider>
      <DashShell session={session} onLeaving={() => setLeaving(true)}>
        {children}
      </DashShell>
    </ConfirmProvider>
  )
}
