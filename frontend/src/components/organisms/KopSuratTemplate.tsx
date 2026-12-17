'use client'

import Btn from '@/components/atoms/Btn'
import Hint from '@/components/atoms/Hint'
import FormField from '@/components/molecules/FormField'
import NotAllowed from '@/components/molecules/NotAllowed'
import PageHead from '@/components/molecules/PageHead'
import Panel from '@/components/molecules/Panel'
import LetterPreview from '@/components/organisms/LetterPreviewLazy'
import { kopFields } from '@/data/kop-fields'
import { useDash } from '@/hooks/use-dash'
import { useKopForm } from '@/hooks/use-kop-form'

/* /dashboard/kop-surat (village only): the letterhead of every new or revised contract, with the head as it will print.
   Moved here from the profile page so it has its own address. */
export default function KopSuratTemplate() {
  const { session } = useDash()
  const kop = useKopForm(session.role.villageId ?? '')
  if (session.role.role !== 'perangkat_desa') return <NotAllowed />
  return (
    <>
      <PageHead label="Pengaturan" title="Kop surat" desc="Kepala surat yang tercetak di atas setiap surat perjanjian desa Anda." />
      <Panel title="Isi kop surat" desc="Kop dipakai untuk kontrak baru dan kontrak yang direvisi. Kontrak yang sudah ditandatangani tidak berubah, karena tanda tangan berlaku untuk surat apa adanya.">
        <div className="grid gap-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] [&>*]:min-w-0">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              kop.save()
            }}
            className="grid gap-14 justify-items-start"
          >
            {kopFields.map((f) => (
              <FormField key={f.key} label={f.label} className="w-full">
                <input value={kop.form[f.key]} onChange={(e) => kop.set(f.key, e.target.value)} placeholder={f.placeholder} type={f.key === 'logo' ? 'url' : 'text'} />
              </FormField>
            ))}
            {kop.saved && <Hint as="small">Kop surat tersimpan. Kontrak berikutnya memakai kop ini.</Hint>}
            <Btn type="submit" disabled={kop.unchanged}>Simpan kop surat</Btn>
          </form>
          {/* the top of the real letter, so the head reads exactly as it will be printed */}
          <div className="bg-soft rounded-[1.4rem] max-h-[30rem] overflow-hidden p-14" aria-label="Pratinjau kop surat">
            <div className="[zoom:0.7] pointer-events-none">
              <LetterPreview kop={kop.form} head={session.name} title="Contoh paket pekerjaan" village={kop.form.desa} second="Pihak kedua" clauses={[]} signatures={{}} />
            </div>
          </div>
        </div>
      </Panel>
    </>
  )
}
