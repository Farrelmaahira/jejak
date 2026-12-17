/* The colours of an AI check, shared by the wizard (AuditPanel, ClauseList) and the contract page (AuditResult).
   A finding card is red (kritis) or blue (saran); its Badge and Btn turn white on it (see their .d-findings rules), so the list needs class d-findings. */
export const SEV: Record<'kritis' | 'saran', string> = {
  kritis: 'sev-kritis [.d-findings_&]:bg-red [.d-findings_&]:text-white',
  saran: 'sev-saran [.d-findings_&]:bg-blue [.d-findings_&]:text-white',
}

export const sevBadge = (sev: 'kritis' | 'saran') => (sev === 'kritis' ? { tone: 'red', label: 'Kritis' } : { tone: 'tint', label: 'Saran' })

// the big score: green from 85, blue from 65, red below
export const scoreTone = (score: number) => (score >= 85 ? 'text-green' : score >= 65 ? 'text-blue' : 'text-red')

export const SCORE_NUM = 'text-[5.6rem] font-[300] tracking-[-0.04em] leading-[1]'

// the proposed text stays on white so it reads on a red or blue card
export const USULAN = 'bg-white text-ink rounded-[1rem] py-8 px-12'

// the cards of the wizard's right column (score, document preview): one look
export const SIDE_CARD = 'bg-white border-[0.15rem] border-ink border-solid rounded-[2rem] [box-shadow:0.6rem_0.6rem_0_var(--color-ink)] grid gap-14 p-20'

export const CARD = 'rounded-[1.4rem] grid gap-6 justify-items-start p-14 [&_strong]:font-[450] [&>p]:text-[1.35rem] [&>p]:leading-[1.5]'
