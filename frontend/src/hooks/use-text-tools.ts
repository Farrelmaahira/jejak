import { useLayoutEffect, useRef, type ClipboardEvent } from 'react'
import { addItem, markBold, tidyMarks, toHtml } from '@/lib/letter/clause-parts'

/* The clause text inside an editable element, back in the stored form: <b>/<strong> (or bold styling) as **…**, line breaks and blocks as new lines */
function fromDom(root: Node): string {
  let out = ''
  root.childNodes.forEach((n) => {
    if (n.nodeType === Node.TEXT_NODE) out += n.textContent ?? ''
    else if (n.nodeName === 'BR') out += '\n'
    else if (n instanceof HTMLElement) {
      // browsers wrap a new line typed with Enter in a <div> (or <p>)
      if ((n.nodeName === 'DIV' || n.nodeName === 'P') && out && !out.endsWith('\n')) out += '\n'
      const inner = fromDom(n)
      const bold = n.nodeName === 'B' || n.nodeName === 'STRONG' || Number(n.style.fontWeight) >= 600 || n.style.fontWeight === 'bold'
      out += bold ? markBold(inner) : inner
    }
  })
  return out
}

/* One clause editor that shows bold as bold (as in a word processor): "Tebal" (or Ctrl/Cmd+B) bolds the selection and, pressed again, takes it off;
   "Daftar bernomor" starts the next numbered item on a new line. The text stays stored with **tebal** marks.
   The element's content is ours: it is rewritten only when the text changes from outside (e.g. an AI suggestion applied), so the cursor never jumps. */
export function useTextTools(text: string, onChange: (t: string) => void) {
  const ref = useRef<HTMLDivElement>(null)
  const shown = useRef<{ el: HTMLElement | null; text: string | null }>({ el: null, text: null })
  // the selection before a toolbar button took the focus
  const saved = useRef<Range | null>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el || (el === shown.current.el && text === shown.current.text)) return
    el.innerHTML = toHtml(text)
    shown.current = { el, text }
  })

  const emit = () => {
    const el = ref.current
    if (!el) return
    const t = tidyMarks(fromDom(el))
    shown.current = { el, text: t }
    onChange(t)
  }
  // put the focus and the selection back before a command
  const restore = () => {
    const el = ref.current
    if (!el) return null
    el.focus()
    const sel = window.getSelection()
    if (saved.current && sel) {
      sel.removeAllRanges()
      sel.addRange(saved.current)
    }
    return el
  }

  return {
    ref,
    field: {
      contentEditable: true,
      suppressContentEditableWarning: true,
      role: 'textbox',
      'aria-multiline': true,
      onInput: emit,
      onBlur: () => {
        const sel = window.getSelection()
        saved.current = sel && sel.rangeCount && ref.current?.contains(sel.anchorNode) ? sel.getRangeAt(0).cloneRange() : null
      },
      // pasted text comes in plain, so no outside fonts or colours
      onPaste: (e: ClipboardEvent) => {
        e.preventDefault()
        document.execCommand('insertText', false, e.clipboardData.getData('text/plain'))
      },
    },
    bold: () => {
      if (restore()) document.execCommand('bold')
    },
    item: () => {
      const el = restore()
      const sel = window.getSelection()
      if (!el || !sel?.rangeCount) return
      // the text before the cursor decides the number and whether a new line is needed
      const head = document.createRange()
      head.setStart(el, 0)
      head.setEnd(sel.getRangeAt(0).startContainer, sel.getRangeAt(0).startOffset)
      const box = document.createElement('div')
      box.append(head.cloneContents())
      const before = fromDom(box)
      const line = addItem(before, before.length).text.slice(before.length)
      document.execCommand('insertHTML', false, line.replace('\n', '<br>'))
    },
  }
}
