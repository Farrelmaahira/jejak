import { redirect } from 'next/navigation'

// Merged into "Audit & Segel"; kept so old links and bookmarks still land
export default function VerifikasiSegelPage() {
  redirect('/dashboard/audit-segel?tab=segel')
}
