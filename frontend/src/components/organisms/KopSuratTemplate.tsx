'use client'

import Btn from '@/components/atoms/Btn'
import Hint from '@/components/atoms/Hint'
import FormField from '@/components/molecules/FormField'
import NotAllowed from '@/components/molecules/NotAllowed'
import PageHead from '@/components/molecules/PageHead'
import Panel from '@/components/molecules/Panel'
import LetterPreview from '@/components/organisms/LetterPreviewLazy'
import { kopFields, kopLogos } from '@/data/kop-fields'
import { useDash } from '@/hooks/use-dash'
import { useKopForm } from '@/hooks/use-kop-form'
import { useFileUpload } from '@/hooks/use-file-upload'
import { safeImageSrc } from '@/lib/files/upload-file'
import FormAlert from '@/components/atoms/FormAlert'
import PhotoDrop from '@/components/molecules/PhotoDrop'

/* /dashboard/kop-surat (village only): the letterhead of every new or revised contract, with the head as it will print.
   Moved here from the profile page so it has its own address. */
export default function KopSuratTemplate() {
  const { session } = useDash()
  const kop = useKopForm(session.role.villageId ?? '')
  // both logos upload the same way (tujuan=logo)
  const uploads = {
    logo: useFileUpload('logo', (f) => kop.setLogo('logo', f.url, f.id)),
    logoProvinsi: useFileUpload('logo', (f) => kop.setLogo('logoProvinsi', f.url, f.id)),
  }
  if (session.role.role !== 'perangkat_desa') return <NotAllowed />
  return (
    <>
      <PageHead label="Pengaturan" title="Kop surat" desc="Kepala surat yang tercetak di atas setiap surat perjanjian desa Anda." />
      <Panel title="Isi kop surat" desc="Kop dipakai untuk kontrak baru dan kontrak yang direvisi. Kontrak yang sudah ditandatangani tidak berubah, karena tanda tangan berlaku untuk surat apa adanya.">
        <div className="items-start grid gap-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] [&>*]:min-w-0">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void kop.save()
            }}
            className="grid gap-14 justify-items-start"
          >
            <div className="grid gap-14 md:grid-cols-2 w-full [&>*]:min-w-0">
              {kopLogos.map((l) => {
                const up = uploads[l.key]
                const shown = safeImageSrc(kop.form[l.key])
                return (
                  <div key={l.key} className="grid gap-10 content-start">
                    <PhotoDrop
                      photos={shown ? [shown] : []}
                      onFiles={up.add}
                      onRemove={() => {
                        up.reset()
                        kop.setLogo(l.key, '')
                      }}
                      accept={up.accept}
                      max={1}
                      label={l.label}
                      hint={up.rules.what}
                    />
                    {up.busy && <p className="text-[1.3rem] text-dim" role="status">Mengunggah…</p>}
                    {up.error && <FormAlert>{up.error}</FormAlert>}
                    <FormField label={l.link} className="w-full">
                      <input type="url" value={kop.form[l.key] ?? ''} onChange={(e) => kop.setLogo(l.key, e.target.value)} placeholder={l.placeholder} />
                    </FormField>
                  </div>
                )
              })}
            </div>
            {kopFields.map((f) => (
              <FormField key={f.key} label={f.label} className="w-full">
                <input value={kop.form[f.key]} maxLength={f.max} onChange={(e) => kop.set(f.key, e.target.value)} placeholder={f.placeholder} />
              </FormField>
            ))}
            {kop.saved && <Hint as="small">Kop surat tersimpan. Kontrak berikutnya memakai kop ini.</Hint>}
            {kop.error && <FormAlert>{kop.error}</FormAlert>}
            <Btn type="submit" disabled={kop.unchanged || kop.saving}>{kop.saving ? 'Menyimpan…' : 'Simpan kop surat'}</Btn>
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
