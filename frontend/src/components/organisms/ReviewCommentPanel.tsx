import Select from '@/components/atoms/Select'
import Btn from '@/components/atoms/Btn'
import FormField from '@/components/molecules/FormField'
import Panel from '@/components/molecules/Panel'
import type { useReviewForm } from '@/hooks/use-review-form'
import { plainText } from '@/lib/letter/clause-parts'

interface ReviewCommentPanelProps {
  form: ReturnType<typeof useReviewForm>
}

/* The second party picks a clause, reads it, and writes a comment on it */
export default function ReviewCommentPanel({ form }: ReviewCommentPanelProps) {
  return (
    <Panel title="Tambah komentar">
      <FormField label="Pasal">
        <Select value={form.clauseKey} options={form.ver.clauses.map((cl, i) => ({ value: cl.key, label: `Pasal ${i + 1}, ${cl.title}` }))} onChange={(v) => form.setClauseKey(v)} />
      </FormField>
      <p className="bg-soft border-l-[0.3rem] border-l-blue [border-left-style:solid] rounded-[0_1rem_1rem_0] text-[1.4rem] leading-[1.5] py-10 px-14">{plainText(form.ver.clauses.find((x) => x.key === form.clauseKey)?.text ?? '')}</p>
      <FormField label="Komentar">
        <textarea rows={3} maxLength={2000} value={form.text} onChange={(e) => form.setText(e.target.value)} placeholder="Contoh: Mohon tenggat diperpanjang 7 hari karena musim hujan." />
      </FormField>
      <Btn onClick={form.comment} disabled={form.sending}>{form.sending ? 'Mengirim…' : 'Kirim komentar'}</Btn>
    </Panel>
  )
}
