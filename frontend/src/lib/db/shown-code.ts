import type { DContract } from '@/interfaces/db'

/* The number people see: the server's contract number once known, else the local code */
export const shownCode = (c: DContract) => c.number || c.code
