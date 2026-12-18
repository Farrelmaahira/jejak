import Btn from '@/components/atoms/Btn'
import Select from '@/components/atoms/Select'
import type { useClauseEditor } from '@/hooks/use-clause-editor'
import type { Clause } from '@/interfaces/drafting'
import { useTextTools } from '@/hooks/use-text-tools'

interface ClauseEditorItemProps {
  c: Clause
  /* zero-based position and how many clauses there are */
  i: number
  count: number
  editor: ReturnType<typeof useClauseEditor>
}

const FIELD =
  'bg-white border-[0.15rem] border-[#d6d6d2] border-solid rounded-[1.2rem] text-ink text-[1.5rem] min-h-48 [outline:none] py-10 px-14 [transition:border-color_0.2s,_box-shadow_0.2s] w-full focus:border-blue focus:[box-shadow:0.3rem_0.3rem_0_var(--color-blue)] disabled:bg-soft disabled:text-dim'
const LABEL = 'text-[1.25rem] tracking-[0.04em] text-dim uppercase'

/* One clause: title, text, legal basis, and the buttons to move or delete it */
export default function ClauseEditorItem({ c, i, count, editor }: ClauseEditorItemProps) {
  const known = editor.refs?.ok && editor.refs.data.some((r) => r.id === c.legalReferenceId)
  const { ref: textRef, field, bold, item } = useTextTools(c.text, (text) => editor.set(c.key, { text }))
  return (
    <li>
          <label>
            <span className={LABEL}>Judul pasal {i + 1}</span>
            <input id={`judul-${c.key}`} className={FIELD} value={c.title} onChange={(e) => editor.set(c.key, { title: e.target.value })} placeholder="Contoh: Sanksi Keterlambatan" />
          </label>
          {/* the visible title of the text field; the field itself carries its name (aria-label), after the writing tools */}
          <span className={LABEL} aria-hidden="true">Isi pasal {i + 1}</span>
          <div className="flex flex-wrap gap-6 items-center" role="toolbar" aria-label={`Alat tulis pasal ${i + 1}`}>
            <Btn small variant="ghost" icon="bold" label="Tebalkan teks yang dipilih" onClick={bold} />
            <Btn small variant="ghost" icon="list-ordered" label="Tambah butir bernomor" onClick={item} />
          </div>
          <div
            ref={textRef}
            {...field}
            aria-label={`Isi pasal ${i + 1}`}
            className={`${FIELD} leading-[1.5] min-h-[8.4rem] whitespace-pre-wrap break-words [&_b]:font-[600]`}
            aria-describedby={c.plain ? `hint-${c.key}` : undefined}
          />
          {c.plain && (
            <small id={`hint-${c.key}`} className="text-[1.3rem] leading-[1.5] text-dim">
              {c.plain}
            </small>
          )}
          <label className="grid gap-6">
            <span className={LABEL}>Dasar hukum pasal {i + 1}</span>
            <Select
              id={`dasar-hukum-${c.key}`}
              value={c.legalReferenceId ?? 0}
              disabled={!editor.refs?.ok}
              options={[
                { value: 0, label: editor.refs === null ? 'Memuat daftar…' : editor.refs.ok ? 'Tanpa dasar hukum' : c.legal || 'Daftar belum tersedia' },
                ...(c.legalReferenceId && !known ? [{ value: c.legalReferenceId, label: c.legal || `Referensi #${c.legalReferenceId}` }] : []),
                ...(editor.refs?.ok ? editor.refs.data.map((r) => ({ value: r.id, label: `${r.peraturan}, ${r.nomorPasal}` })) : []),
              ]}
              onChange={(v) => editor.pickLegal(c.key, Number(v))}
            />
          </label>
          <div className="items-center flex flex-wrap gap-8">
            <Btn small variant="ghost" id={`naik-${c.key}`} label={`Naikkan pasal ${i + 1}`} disabled={i === 0} onClick={() => editor.move(i, i - 1)}>
              Naik
            </Btn>
            <Btn small variant="ghost" id={`turun-${c.key}`} label={`Turunkan pasal ${i + 1}`} disabled={i === count - 1} onClick={() => editor.move(i, i + 1)}>
              Turun
            </Btn>
            <Btn small variant="ghost" label={`Hapus pasal ${i + 1}`} onClick={() => editor.remove(i)}>
              Hapus
            </Btn>
          </div>
        </li>
  )
}
