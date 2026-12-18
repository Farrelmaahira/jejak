import Link from 'next/link'
import FormAlert from '@/components/atoms/FormAlert'
import PillButton from '@/components/atoms/PillButton'
import DemoAccounts from '@/components/molecules/DemoAccounts'
import PasswordField from '@/components/molecules/PasswordField'
import TextField from '@/components/molecules/TextField'
import type { AuthError } from '@/interfaces/auth'
import { rememberEmail } from '@/lib/auth/remember-email'

interface LoginCredentialsStepProps {
  email: string
  password: string
  error: AuthError | null
  busy: boolean
  onEmail: (v: string) => void
  onPassword: (v: string) => void
  onPickDemo: (email: string, password: string) => void
}

export default function LoginCredentialsStep({ email, password, error, busy, onEmail, onPassword, onPickDemo }: LoginCredentialsStepProps) {
  const fieldError = (f: string) => (error?.field === f ? error.error : undefined)

  return (
    <div className="[animation:pop_0.35s_ease-out] grid gap-20" key="credentials">
      {error?.code === 'locked' && (
        <FormAlert>
          {error.error}{' '}
          <Link className="[background:none] border-0 border-none border-b-[0.1rem] border-b-current [border-bottom-style:solid] [color:inherit] font-[500] p-0" href="/lupa-sandi" onClick={() => rememberEmail(email)}>
            Atur ulang kata sandi
          </Link>
        </FormAlert>
      )}
      <DemoAccounts value={email} onPick={onPickDemo} />
      <TextField
        id="login-email"
        label="Email"
        type="email"
        autoComplete="email"
        placeholder="Contoh: budi@desa.id"
        autoFocus
        value={email}
        onChange={(e) => onEmail(e.target.value)}
        error={fieldError('email')}
      />
      <div>
        <PasswordField
          id="login-password"
          label="Kata sandi"
          autoComplete="current-password"
          value={password}
          onChange={(e) => onPassword(e.target.value)}
          error={fieldError('password')}
        />
        <Link className="border-b-[0.1rem] border-b-current [border-bottom-style:solid] text-blue table text-[1.3rem] mt-12 mr-0 mb-0 ml-auto [&:hover]:text-ink" href="/lupa-sandi" onClick={() => rememberEmail(email)}>
          Lupa kata sandi?
        </Link>
      </div>
      <PillButton type="submit" tone="blue" disabled={busy}>
        {busy ? 'Memeriksa…' : 'Masuk'}
      </PillButton>
    </div>
  )
}
