import type { AiRetryWait } from '@/interfaces/api'

interface RetryCountdownProps {
  wait: AiRetryWait
}

/* "AI sedang dinyalakan, mencoba lagi dalam N detik (percobaan x dari y)". Screen readers hear it once per attempt, not every second. */
export default function RetryCountdown({ wait }: RetryCountdownProps) {
  const tail = `(percobaan ${wait.attempt} dari ${wait.of})`
  return (
    <>
      <span aria-hidden>AI sedang dinyalakan, mencoba lagi dalam {wait.seconds} detik {tail}</span>
      <span className="sr-only">AI sedang dinyalakan, sebentar lagi mencoba lagi {tail}</span>
    </>
  )
}
