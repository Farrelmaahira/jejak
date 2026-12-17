import type { Perataan } from '@/interfaces/drafting'

/* The alignment choices of the letter body, as the Segmented switch shows them */
export const perataanLabels: Record<Perataan, string> = { justify: 'Rata kiri-kanan', left: 'Rata kiri' }
export const perataanOf = (label: string): Perataan => (label === perataanLabels.left ? 'left' : 'justify')
