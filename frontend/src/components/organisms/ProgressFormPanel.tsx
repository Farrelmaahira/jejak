import Btn from '@/components/atoms/Btn'
import ErrorText from '@/components/atoms/ErrorText'
import FormAlert from '@/components/atoms/FormAlert'
import FormField from '@/components/molecules/FormField'
import Panel from '@/components/molecules/Panel'
import PhotoDrop from '@/components/molecules/PhotoDrop'
import RangeField from '@/components/molecules/RangeField'
import type { useProgressForm } from '@/hooks/use-progress-form'
import type { DContract } from '@/interfaces/db'

interface ProgressFormPanelProps {
  c: DContract
  form: ReturnType<typeof useProgressForm>
}

/* "Catat progres": server contracts ask for a term and evidence (uploaded files, or links), local ones for a percentage and a photo count */
export default function ProgressFormPanel({ c, form: f }: ProgressFormPanelProps) {
  return (
    <Panel title="Catat progres">
      {c.apiId ? (
        <>
          <FormField label="Termin yang diajukan (opsional)">
            <select value={f.termId} onChange={(e) => f.setTermId(e.target.value)}>
              <option value="">Tidak mengajukan termin</option>
              {c.terms
                .filter((x) => !x.paidDate && x.apiId)
                .map((x) => (
                  <option key={x.apiId} value={x.apiId}>
                    {x.label} ({x.percent}%)
                  </option>
                ))}
            </select>
          </FormField>
          <PhotoDrop
            photos={f.files.items.map((x) => x.preview)}
            names={f.files.items.map((x) => x.name)}
            onFiles={f.files.add}
            onRemove={f.files.remove}
            accept={f.files.accept}
            max={f.files.rules.max}
            label={`Bukti pekerjaan (opsional, paling banyak ${f.files.rules.max})`}
            hint={f.files.rules.what}
          />
          {f.files.busy && <p className="text-[1.3rem] text-dim" role="status">Mengunggah…</p>}
          {f.files.error && <FormAlert>{f.files.error}</FormAlert>}
          <FormField label="Atau tempel tautan foto (https, satu per baris)">
            <textarea rows={2} value={f.links} onChange={(e) => f.setLinks(e.target.value)} placeholder="Contoh: https://drive.google.com/foto-pondasi" />
          </FormField>
        </>
      ) : (
        <RangeField label={`Persentase selesai: ${f.pct}%`} value={f.pct} onChange={f.setPct} />
      )}
      <FormField label="Catatan">
        <textarea rows={3} value={f.note} onChange={(e) => f.setNote(e.target.value)} placeholder="Contoh: Pemasangan pipa ruas 2 selesai, tinggal uji aliran." />
      </FormField>
      <FormField label="Jumlah foto bukti (simulasi)">
        <input type="number" min={0} max={20} value={f.photos} onChange={(e) => f.setPhotos(Number(e.target.value))} />
      </FormField>
      {f.error && <ErrorText as="p">{f.error}</ErrorText>}
      {f.serverError && <FormAlert>{f.serverError}</FormAlert>}
      <Btn onClick={f.save} disabled={f.busy}>{f.busy ? 'Menyimpan…' : 'Simpan progres'}</Btn>
    </Panel>
  )
}
