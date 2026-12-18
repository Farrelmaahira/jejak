import type { ApiResult } from '@/interfaces/api'
import type { Kop } from '@/interfaces/drafting'
import { apiRequest } from '@/lib/api/api-request'

interface VillageKop {
  villageId: number
  /* null until the village saves its head once */
  kop: Kop | null
}

/* GET /villages/{id}/kop: the village letterhead kept on the server. */
export const getVillageKop = (id: number): Promise<ApiResult<VillageKop>> => apiRequest<VillageKop>(`/villages/${id}/kop`)

/* PUT /villages/{id}/kop: village staff only; the server checks lengths and logo links. */
export const putVillageKop = (id: number, kop: Kop): Promise<ApiResult<VillageKop>> =>
  apiRequest<VillageKop>(`/villages/${id}/kop`, { method: 'PUT', body: kop })
