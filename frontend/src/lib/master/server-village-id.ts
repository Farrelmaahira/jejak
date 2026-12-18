import { numericVillageMap } from '@/lib/master/village-by-id'

/* The server's numeric village id behind a local village id ('sukamaju' -> 1); undefined when it is not known. */
export function serverVillageId(villageId?: string): number | undefined {
  if (!villageId) return undefined
  if (/^\d+$/.test(villageId)) return Number(villageId)
  const hit = Object.entries(numericVillageMap).find(([, v]) => v === villageId)
  return hit ? Number(hit[0]) : undefined
}
