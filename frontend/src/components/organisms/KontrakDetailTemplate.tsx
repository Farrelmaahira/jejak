'use client'

import Btn from '@/components/atoms/Btn'
import Empty from '@/components/molecules/Empty'
import ContractView from '@/components/organisms/ContractView'
import { useContractLookup } from '@/hooks/use-contract-lookup'
import ContractDetailSkeleton from '@/components/organisms/ContractDetailSkeleton'

export default function KontrakDetailTemplate() {
  const { code, c, loading, session } = useContractLookup()

  if (c) return <ContractView c={c} session={session} />
  if (loading) return <ContractDetailSkeleton />
  return (
    <Empty
      art="document-warning_2es6"
      title={session.role.role === 'pihak_kedua' ? `Kontrak ${code} belum bisa dibuka.` : `Kontrak ${code} tidak ditemukan.`}
      text={
        session.role.role === 'pihak_kedua'
          ? 'Desa mungkin sedang merevisi kontrak ini. Kontrak muncul lagi di sini setelah desa mengirim ulang.'
          : 'Kontrak mungkin bukan bagian dari wilayah atau usaha Anda, atau belum dikirim desa.'
      }
      action={<Btn to="/dashboard/kontrak">Ke daftar kontrak</Btn>}
    />
  )
}
