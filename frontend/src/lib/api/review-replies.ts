import type { ApiResult } from '@/interfaces/api'
import { apiRequest } from '@/lib/api/api-request'

/* POST /contracts/{id}/reviews/{reviewId}/replies: the village or the second party answers a clause comment. */
export const replyToReview = (id: number, reviewId: number, isi: string): Promise<ApiResult<unknown>> =>
  apiRequest(`/contracts/${id}/reviews/${reviewId}/replies`, { method: 'POST', body: { isi } })

/* POST /contracts/{id}/reviews/{reviewId}/resolve: marks a clause comment as settled. */
export const resolveReviewApi = (id: number, reviewId: number): Promise<ApiResult<unknown>> =>
  apiRequest(`/contracts/${id}/reviews/${reviewId}/resolve`, { method: 'POST' })
