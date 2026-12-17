import type { AiRetryWait, ApiResult } from '@/interfaces/api'

export const AI_TRIES = 3
export const AI_RETRY_SECONDS = 10

/* Failures that mean "the AI is still starting", worth trying again: an asleep engine, an unreachable or cold server */
export const aiRetryable = (r: ApiResult<unknown>) =>
  !r.ok && (r.code === 'AI_UNAVAILABLE' || r.code === 'NETWORK' || [502, 503, 504].includes(r.status))

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((done) => {
    const t = setTimeout(done, ms)
    signal.addEventListener('abort', () => { clearTimeout(t); done() }, { once: true })
  })

/* Runs an AI call, and while it fails with aiRetryable tries again after a countdown, up to AI_TRIES calls in all.
   onWait gets every second of the countdown, then null. Resolves null once the signal is aborted (the user left). */
export async function withAiRetry<T>(call: () => Promise<ApiResult<T>>, signal: AbortSignal, onWait: (w: AiRetryWait | null) => void): Promise<ApiResult<T> | null> {
  let r = await call()
  for (let attempt = 2; attempt <= AI_TRIES && aiRetryable(r); attempt++) {
    for (let seconds = AI_RETRY_SECONDS; seconds > 0; seconds--) {
      if (signal.aborted) return null
      onWait({ seconds, attempt, of: AI_TRIES })
      await sleep(1000, signal)
    }
    if (signal.aborted) return null
    onWait(null)
    r = await call()
  }
  return signal.aborted ? null : r
}
