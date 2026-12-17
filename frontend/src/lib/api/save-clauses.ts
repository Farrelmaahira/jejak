import type { ApiResult } from '@/interfaces/api'
import type { Answers, Clause } from '@/interfaces/drafting'
import { apiRequest } from '@/lib/api/api-request'
import { toApiClauses } from '@/lib/api/to-api-clauses'

/* PUT /contracts/{id}: the backend stores a new version with sumber "manual" and returns its nomorVersi; 409 once signed.
   answers go in jawabanForm like on create (the server keeps them per version), with the clauses as written. */
export async function saveClauses(id: number, clauses: Clause[], answers?: Answers): Promise<ApiResult<{ nomorVersi?: number }>> {
  const jawabanForm = answers && { ...answers, clauses: clauses.map((c) => ({ key: c.key, title: c.title, text: c.text })) }
  const r = await apiRequest<{ nomorVersi?: unknown }>(`/contracts/${id}`, { method: 'PUT', body: { sumber: 'manual', clauses: toApiClauses(clauses), ...(jawabanForm && { jawabanForm }) } })
  if (!r.ok) return r
  return { ok: true, data: { nomorVersi: Number(r.data?.nomorVersi) || undefined } }
}
