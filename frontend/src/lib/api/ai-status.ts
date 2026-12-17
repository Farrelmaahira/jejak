import type { AiStatus, ApiResult } from '@/interfaces/api'
import { apiRequest } from '@/lib/api/api-request'

/* GET /ai/status: whether the AI engine answers, and which models it can use. Asking also wakes the engine. */
export async function fetchAiStatus(): Promise<ApiResult<AiStatus>> {
  const r = await apiRequest<{ siap?: unknown; models?: unknown }>('/ai/status')
  if (!r.ok) return r
  const models = Array.isArray(r.data?.models) ? r.data.models.filter((m): m is string => typeof m === 'string' && m.includes(':')) : []
  return { ok: true, data: { siap: r.data?.siap === true, models } }
}
