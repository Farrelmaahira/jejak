import { useRef } from 'react'
import { addItem, wrapBold } from '@/lib/letter/clause-parts'

/* "Tebal" and "Daftar bernomor" for one clause textarea: they change the text at the cursor (or the selection) and put the cursor back */
export function useTextTools(text: string, onChange: (t: string) => void) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const apply = (r: { text: string; cursor: number }) => {
    onChange(r.text)
    requestAnimationFrame(() => {
      ref.current?.focus()
      ref.current?.setSelectionRange(r.cursor, r.cursor)
    })
  }
  // the selection survives the click on the button (the textarea keeps it while blurred)
  const at = () => [ref.current?.selectionStart ?? text.length, ref.current?.selectionEnd ?? text.length]
  return {
    ref,
    bold: () => apply(wrapBold(text, at()[0], at()[1])),
    item: () => apply(addItem(text, at()[0])),
  }
}
