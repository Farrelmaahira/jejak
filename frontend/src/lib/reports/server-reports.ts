import type { ApiResult } from '@/interfaces/api'
import { listReports } from '@/lib/api/list-reports'
import type { CreatedReportResponse } from '@/lib/api/reports'

interface State {
  owner: string
  key: string
  result: ApiResult<CreatedReportResponse[]> | null
}

const initial: State = { owner: '', key: '', result: null }
let state = initial
const listeners = new Set<() => void>()

/* GET /reports shared by the sidebar badge, the bell, the homes and the report list, so one page loads it once. */
export const serverReports = {
  get: () => state,
  getServer: () => initial,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  /* loads once per account and key (the page path); force reloads after an action */
  async load(owner: string, key: string, force = false) {
    if (!force && state.owner === owner && state.key === key) return
    // another account must not see the previous one's list while its own loads
    state = { owner, key, result: state.owner === owner ? state.result : null }
    listeners.forEach((l) => l())
    const result = await listReports()
    if (state.owner !== owner || state.key !== key) return
    state = { ...state, result }
    listeners.forEach((l) => l())
  },
}
