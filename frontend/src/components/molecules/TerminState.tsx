import type { ApiResult } from '@/interfaces/api'
import FormAlert from '@/components/atoms/FormAlert'
import SkeletonPanel from '@/components/molecules/SkeletonPanel'

interface TerminStateProps { result?: ApiResult<unknown> }

/* Loading or error line for a tab that reads GET /contracts/{id}/termin. Renders nothing once loaded. */
export default function TerminState({ result }: TerminStateProps) {
  if (!result) return <SkeletonPanel label="Memuat data termin dari server" lines={4} />
  return result.ok ? null : <FormAlert>{result.error}</FormAlert>
}
