import type { ApiResult } from '@/interfaces/api'
import { apiRequest } from '@/lib/api/api-request'
import type { ContractReviewItem } from '@/lib/api/contracts'

export interface ReviewInput {
  status: 'setuju' | 'minta_revisi' | 'komentar'
  komentar: string
  /* the clause a comment is about (contract_clauses.kode_pasal of the latest version); the server resolves its clause_id */
  kodePasal?: string
}

/* POST /contracts/{id}/reviews: the second party's decision on the latest version, or a comment on one clause. */
export const submitReview = (id: number, body: ReviewInput): Promise<ApiResult<ContractReviewItem>> =>
  apiRequest<ContractReviewItem>(`/contracts/${id}/reviews`, { method: 'POST', body })
