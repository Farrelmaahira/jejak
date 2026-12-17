import type { SealedContract, VillageRecap } from '@/interfaces/contract'

/* Per-village totals of the public registry, biggest budget first */
export function villageRecap(registry: SealedContract[]): VillageRecap[] {
  const map = new Map<string, VillageRecap & { progressSum: number }>()
  for (const c of registry) {
    let v = map.get(c.village)
    if (!v) {
      v = { name: c.village, total: 0, count: 0, sealed: 0, avgProgress: 0, progressSum: 0 }
      map.set(c.village, v)
    }
    v.total += c.value
    v.count += 1
    v.progressSum += c.progress
    if (c.hash) v.sealed += 1
  }
  return [...map.values()]
    .map(({ progressSum, ...v }) => ({ ...v, avgProgress: v.count ? Math.round(progressSum / v.count) : 0 }))
    .sort((a, b) => b.total - a.total)
}
