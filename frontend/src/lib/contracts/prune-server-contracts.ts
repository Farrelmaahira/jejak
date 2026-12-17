interface Local {
  code: string
  title: string
  apiId?: number
}

interface Listed {
  id: number
  contractNumber?: string
  title?: string
}

/* After a successful GET /contracts the server is the truth for contracts that carry an apiId: those it no longer lists are dropped,
   and of the local copies of one apiId (mock data left several) only the one that is really that contract stays: its code is the
   server's contract number, else its title is the server's title. When no copy matches, all are dropped so the sync loads the real one.
   Contracts without an apiId (local samples) are kept. Never call it with a list that failed to load. */
export function pruneServerContracts<C extends Local>(local: C[], server: Listed[]): C[] {
  const byId = new Map(server.map((s) => [s.id, s]))
  const keep = new Map<number, C>()
  for (const s of server) {
    const copies = local.filter((c) => c.apiId === s.id)
    const real = copies.find((c) => s.contractNumber && c.code === s.contractNumber) ?? copies.find((c) => s.title && c.title === s.title)
    if (real) keep.set(s.id, real)
  }
  return local.filter((c) => !c.apiId || (byId.has(c.apiId) && keep.get(c.apiId) === c))
}
