'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import Icon from '@/components/atoms/Icon'

interface DocumentDialogProps {
  title: string
  onClose: () => void
  /* Buttons next to the close button, for example print */
  actions?: ReactNode
  children: ReactNode
}

/* A wide dialog for reading a document. Mount it only while open. Printing prints only the document (see .print-doc in globals.css). */
export default function DocumentDialog({ title, onClose, actions, children }: DocumentDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (!d.open) d.showModal()
    // Fixed root size while open (see html.doc-open in globals.css), so the A4 preview matches the printout.
    document.documentElement.classList.add('doc-open')
    // Chrome prints a modal dialog (top layer) as one clipped page, so while printing it becomes a plain open dialog that flows over pages
    const toFlow = () => {
      d.close()
      d.show()
    }
    const toModal = () => {
      d.close()
      d.showModal()
    }
    window.addEventListener('beforeprint', toFlow)
    window.addEventListener('afterprint', toModal)
    return () => {
      window.removeEventListener('beforeprint', toFlow)
      window.removeEventListener('afterprint', toModal)
      document.documentElement.classList.remove('doc-open')
    }
  }, [])

  // Portal to <body> so the print rule can hide every other child of <body>.
  return createPortal(
    <dialog
      ref={ref}
      aria-label={title}
      className="print-doc bg-soft border-0 rounded-[2.4rem] text-ink inset-0 m-auto max-h-[calc(100svh_-_3.2rem)] max-w-860 overflow-auto p-16 md:p-24 w-[calc(100%_-_3.2rem)] backdrop:bg-[rgba(15,_15,_23,_0.6)] print:static print:m-0 print:rounded-none print:max-h-none print:max-w-none print:w-full print:overflow-visible print:bg-white print:p-0 print:backdrop:bg-transparent"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="items-center flex flex-wrap gap-12 justify-between mb-16 print:hidden">
        <h2 className="text-[1.8rem] font-[450]">{title}</h2>
        <div className="items-center flex gap-10">
          {actions}
          <button
            type="button"
            className="items-center bg-white border-0 rounded-[50%] text-ink cursor-pointer flex h-36 justify-center p-0 w-36 [transition:background_0.2s,_color_0.2s] hover:bg-ink hover:text-white"
            aria-label="Tutup"
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
        </div>
      </div>
      <div className="flex [justify-content:safe_center] print:block">{children}</div>
    </dialog>,
    document.body,
  )
}
