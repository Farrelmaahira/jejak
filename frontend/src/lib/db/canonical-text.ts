import type { DContract } from '@/interfaces/db'
import { contractText } from '@/lib/contracts/contract-text'
import { toPublic } from '@/lib/db/to-public'

/* The exact text that gets sealed on this device (demo contracts); identical to what the public portal hashes */
export const canonicalText = (c: DContract) => contractText(toPublic(c, []))

/* The text behind the last seal: the server's own sealed text for a server contract (undefined when it was not sent), else the local canonical text */
export const sealedText = (c: DContract): string | undefined => (c.apiId ? c.seals[c.seals.length - 1]?.text : canonicalText(c))
