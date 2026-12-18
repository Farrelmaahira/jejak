import Select from '@/components/atoms/Select'
import Btn from '@/components/atoms/Btn'
import FormAlert from '@/components/atoms/FormAlert'
import FormField from '@/components/molecules/FormField'
import type { useAdminOversight } from '@/hooks/use-admin-oversight'
import { jenisLabel } from '@/lib/admin/jenis-label'

interface AssignPengawasFormProps {
  admin: ReturnType<typeof useAdminOversight>
}

/* Pick a contract and a pengawas, then assign them */
export default function AssignPengawasForm({ admin }: AssignPengawasFormProps) {
  const { form, setForm, contracts, people } = admin
  return (
    <form className="grid gap-12 md:grid-cols-2" noValidate onSubmit={(e) => { e.preventDefault(); admin.save() }}>
      <FormField label="Kontrak">
        <Select value={form.contractId} placeholder={contracts.length ? 'Pilih kontrak' : 'Belum ada kontrak terbit'} disabled={!contracts.length} options={contracts.map((c) => ({ value: c.id, label: `${c.nomor}, ${c.judul}` }))} onChange={(v) => setForm({ ...form, contractId: v })} />
      </FormField>
      <FormField label="Pengawas">
        <Select value={form.userId} placeholder="Pilih pengawas" options={people.map((p) => ({ value: p.userId, label: `${p.nama} (${jenisLabel(p.jenis)})` }))} onChange={(v) => setForm({ ...form, userId: v })} />
      </FormField>
      {admin.error && <div className="md:col-span-2"><FormAlert>{admin.error}</FormAlert></div>}
      <div>
        <Btn type="submit" disabled={admin.busy}>{admin.busy ? 'Menyimpan…' : 'Tugaskan'}</Btn>
      </div>
    </form>
  )
}
