'use client'

import PillButton from '@/components/atoms/PillButton'
import { scrollToTarget } from '@/lib/dom/scroll-to'

/* Smooth scroll back to the top of the page */
export default function ScrollTopButton() {
  return <PillButton onClick={() => scrollToTarget(0)}>Kembali ke atas</PillButton>
}
