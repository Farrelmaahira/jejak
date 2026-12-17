import type { DContract } from '@/interfaces/db'
import { createContractAPI } from '@/lib/api/contracts'
import { latestVersion } from '@/lib/db/latest-version'
import { update } from '@/lib/db/update'
import { createPayload } from '@/lib/drafting/create-payload'
import { PARTY_NOT_ON_SERVER, partyApiId } from '@/lib/drafting/party-api-id'

/* A draft that only this browser has (the server was unreachable when the wizard saved it) is created on the server now,
   so it can be checked and sent. Returns the error message, or '' once the server has it. */
export async function pushLocalContract(c: DContract): Promise<string> {
  const party = partyApiId(c.counterpartyId)
  if (party === null) return PARTY_NOT_ON_SERVER
  const v = latestVersion(c)
  const saved = await createContractAPI(createPayload(c.template, v.answers, party, v.clauses, v.source ?? 'manual'))
  if (!saved?.id) return 'Server belum bisa dihubungi. Tunggu sebentar lalu coba lagi.'
  update(c.code, (x) => ({ ...x, apiId: saved.id, versions: x.versions.map((ver) => (ver.no === v.no ? { ...ver, no: Number(saved.nomorVersi) || ver.no } : ver)) }))
  return ''
}
