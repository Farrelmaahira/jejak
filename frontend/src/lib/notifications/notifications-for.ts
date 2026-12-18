import type { Session } from '@/interfaces/auth'
import type { Db } from '@/interfaces/db'
import type { Notif } from '@/interfaces/notifications'
import { scopeContracts } from '@/lib/db/scope-contracts'
import { reportsInScope } from '@/lib/dash/reports-in-scope'
import type { CreatedReportResponse } from '@/lib/api/reports'
import { nextStep } from '@/lib/db/next-step'
import { isClosed } from '@/lib/db/is-closed'
import { desaAnswered } from '@/lib/db/desa-answered'
import { isActive } from '@/lib/db/is-active'
import { daysUntil } from '@/lib/dates/days-until'
import { fmtDate } from '@/lib/dates/fmt-date'
import { contractHref } from '@/lib/dash/contract-href'

/* To-dos derived from the contracts on this device and the server's citizen reports ("Perlu tindakan"). Activity comes from GET /notifications (notif-store). */
export function notificationsFor(s: Session, d: Db, server?: CreatedReportResponse[]): Notif[] {
  const r = s.role
  if (r.role === 'warga') return []
  const contracts = scopeContracts(d, r)
  const reports = reportsInScope(d, r, server)
  const list: Notif[] = []
  const lastAt = (code: string) => contracts.find((c) => c.code === code)?.history.at(-1)?.at ?? new Date().toISOString()

  for (const c of contracts) {
    const step = nextStep(c)
    if (!step || step.who !== r.role || (r.role === 'perangkat_desa' && (step.tab === 'progres' || step.tab === 'termin'))) continue
    list.push({ id: `step:${c.code}:${c.status}:${step.tab}:${c.versions.length}`, kind: 'tindakan', title: step.text, text: `${c.code}, ${c.title}`, to: contractHref(c, step.tab), at: lastAt(c.code), tone: 'blue' })
  }

  const needsMe = reports.filter((x) =>
    r.role === 'perangkat_desa' ? !isClosed(x) && !desaAnswered(x) : r.role === 'bpd' ? x.flow === 'baru' : r.role === 'inspektorat' ? x.flow === 'diteruskan' : false,
  )
  for (const x of needsMe) {
    const title = r.role === 'perangkat_desa' ? 'Laporan warga perlu ditanggapi' : r.role === 'bpd' ? 'Laporan warga baru perlu diverifikasi' : 'Laporan diteruskan BPD'
    list.push({ id: `rep:${x.id}:${x.flow}:${x.actions.length}`, kind: 'tindakan', title, text: `${x.id}, ${x.category}`, to: contractHref({ code: x.contractCode }, 'laporan'), at: x.actions.at(-1)?.at ?? (/^\d{4}-/.test(x.date) ? x.date : lastAt(x.contractCode)), tone: 'red' })
  }

  if (r.role === 'perangkat_desa' || r.role === 'pihak_kedua') {
    const horizon = r.role === 'perangkat_desa' ? 7 : 14
    for (const c of contracts.filter(isActive))
      for (const t of c.terms.filter((t) => !t.paidDate && daysUntil(t.planDate) <= horizon)) {
        const late = daysUntil(t.planDate) < 0
        list.push({
          id: `term:${c.code}:${t.no}`,
          kind: 'tindakan',
          title: `${t.label} ${late ? 'lewat jatuh tempo' : `jatuh tempo ${fmtDate(t.planDate)}`}`,
          text: `${c.code}, ${c.title}`,
          to: contractHref(c, 'termin'),
          at: t.planDate,
          tone: late ? 'red' : 'ink',
        })
      }
  }

  return list.sort((a, b) => (a.kind === b.kind ? b.at.localeCompare(a.at) : a.kind === 'tindakan' ? -1 : 1))
}
