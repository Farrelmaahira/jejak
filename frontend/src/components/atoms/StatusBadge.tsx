import Badge from '@/components/atoms/Badge'
import type { ContractStatus } from '@/interfaces/db'
import { statusTone } from '@/data/dash'
import { statusLabels } from '@/data/db'

interface Props { status: ContractStatus }

/* The status of a contract as one of five labels (Draft, Review, Berjalan, Selesai, Batal), one colour each */
export default function StatusBadge({ status }: Props) {
  return <Badge tone={statusTone[statusLabels[status]]}>{statusLabels[status]}</Badge>
}
