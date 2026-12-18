'use client'

import { useState, type InputHTMLAttributes } from 'react'
import Icon from '@/components/atoms/Icon'
import { cn } from '@/lib/utils'

interface PasswordFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
  hint?: string
}

export default function PasswordField({ label, error, hint, id, ...input }: PasswordFieldProps) {
  const [show, setShow] = useState(false)
  const msgId = `${id}-msg`
  return (
    <div className={cn('grid gap-8 [&_label]:text-[1.3rem] [&_label]:font-[500] [&_label]:uppercase [&_input]:bg-white [&_input]:border-[0.2rem] [&_input]:border-ink [&_input]:border-solid [&_input]:rounded-[1.2rem] [&_input]:text-ink [&_input]:font-[500] [&_input]:text-[1.6rem] [&_input::placeholder]:font-[400] [&_input]:h-54 [&_input]:[outline:none] [&_input]:py-0 [&_input]:px-16 [&_input]:[transition:border-color_0.2s,_box-shadow_0.2s] [&_input]:w-full [&_input:focus]:border-blue [&_input:focus]:[box-shadow:0.3rem_0.3rem_0_var(--color-blue)] [&.has-error_input]:border-red [&.has-error_input:focus]:[box-shadow:0.3rem_0.3rem_0_var(--color-red)]', error && 'has-error')}>
      <label htmlFor={id}>{label}</label>
      <div className="relative [&_input]:pr-56 [&_button]:grid [&_button]:place-items-center [&_button]:w-40 [&_button]:h-40 [&_button]:rounded-full [&_button]:[background:none] [&_button]:border-0 [&_button]:text-ink [&_button:hover]:bg-soft [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-blue [&_button]:absolute [&_button]:right-8 [&_button]:top-[50%] [&_button]:[transform:translateY(-50%)]">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? msgId : undefined}
          {...input}
        />
        <button type="button" onClick={() => setShow((s) => !s)} aria-pressed={show} aria-label={show ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'} title={show ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}>
          <Icon name={show ? 'eye-off' : 'eye'} className="w-20 h-20" />
        </button>
      </div>
      {(error || hint) && (
        <p id={msgId} className={error ? 'text-red text-[1.4rem] leading-[1.4]' : 'text-[1.3rem] opacity-[0.6]'}>
          {error ?? hint}
        </p>
      )}
    </div>
  )
}
