import Panel from '@/components/molecules/Panel'
import SummaryList from '@/components/molecules/SummaryList'
import { templates } from '@/data/drafting'
import { villageHeads } from '@/data/master'
import type { DContract } from '@/interfaces/db'
import { formatRp } from '@/lib/contracts/format-rp'
import { deadlineText } from '@/lib/db/deadline-text'
import { isLate } from '@/lib/db/is-late'
import { latestVersion } from '@/lib/db/latest-version'
import { valueOf } from '@/lib/db/value-of'
import { counterpartyById } from '@/lib/master/counterparty-by-id'
import { villageById } from '@/lib/master/village-by-id'
import { partyWithEmail } from '@/lib/master/party-label'

/* The deadline with how late it is, or how many days are left */

interface ContractDataPanelProps {
  c: DContract
}

/* The basics of the contract: type, both parties, value, method, deadline and how complete the check found the text */
export default function ContractDataPanel({ c }: ContractDataPanelProps) {
  const cp = counterpartyById(c.counterpartyId)
  const ver = latestVersion(c)
  return (
    <Panel title="Data kontrak">
      <SummaryList
        rows={[
          ['Jenis', templates[c.template].label],
          ['Pihak pertama', `Pemerintah ${villageById(c.villageId)?.name}, Kepala Desa ${villageHeads[c.villageId]}`],
          ['Pihak kedua', cp ? partyWithEmail(cp) : '-'],
          ['Nilai', `${formatRp(valueOf(c))}${c.template === 'sewa' ? ' per tahun' : ''}`],
          ['Metode', ver.answers.method],
          ['Tenggat', isLate(c) ? <span key="d" className="text-red">{deadlineText(c)}</span> : deadlineText(c)],
          ['Pemeriksaan isi', ver.audit.score >= 100 ? 'Lengkap' : `${ver.audit.score} dari 100`],
        ]}
      />
    </Panel>
  )
}
