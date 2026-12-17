import { useEffect, useState } from 'react'
import type { AiStatus } from '@/interfaces/api'
import { fetchAiStatus } from '@/lib/api/ai-status'

const POLL_MS = 4000
const GIVE_UP_MS = 90_000

/* Asks GET /ai/status (which also wakes the AI engine) every 4 s until it is ready, giving up after about 90 s.
   checking: still waiting for the engine; neither siap nor checking: gave up, "AI belum siap". */
export function useAiStatus(enabled = true) {
  const [status, setStatus] = useState<AiStatus>({ siap: false, models: [] })
  const [gaveUp, setGaveUp] = useState(false)

  useEffect(() => {
    if (!enabled) return
    let live = true
    let timer: ReturnType<typeof setTimeout> | undefined
    const started = Date.now()
    const poll = async () => {
      const r = await fetchAiStatus()
      if (!live) return
      if (r.ok) setStatus(r.data)
      if (r.ok && r.data.siap) return
      if (Date.now() - started >= GIVE_UP_MS) return setGaveUp(true)
      timer = setTimeout(poll, POLL_MS)
    }
    void poll()
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [enabled])

  return { ...status, checking: enabled && !status.siap && !gaveUp }
}
