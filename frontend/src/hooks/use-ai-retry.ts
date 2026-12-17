import { useEffect, useRef, useState } from 'react'
import type { AiRetryWait, ApiResult } from '@/interfaces/api'
import { withAiRetry } from '@/lib/api/ai-retry'

/* Automatic retry of AI calls (see withAiRetry) with the countdown as state. A new run or cancel() drops the previous one; leaving the page cancels too. */
export function useAiRetry() {
  const ctl = useRef<AbortController | null>(null)
  const [wait, setWait] = useState<AiRetryWait | null>(null)
  useEffect(() => () => ctl.current?.abort(), [])

  const run = <T,>(call: () => Promise<ApiResult<T>>) => {
    ctl.current?.abort()
    ctl.current = new AbortController()
    setWait(null)
    return withAiRetry(call, ctl.current.signal, setWait)
  }
  const cancel = () => {
    ctl.current?.abort()
    setWait(null)
  }
  return { wait, run, cancel }
}
