import type { Counterparty } from '@/interfaces/master'

/* How a second party is named wherever it is picked or a contract goes to it: the person (when the server names one) and the business,
   then the account email, which is what tells apart two accounts of the same business. */
export const partyLabel = (p: Counterparty) => (p.contact && p.contact !== p.name ? `${p.contact}, ${p.name}` : p.name)

export const partyWithEmail = (p: Counterparty) => (p.email ? `${partyLabel(p)} (${p.email})` : partyLabel(p))
