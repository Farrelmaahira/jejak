import type { RegisterInput, RegisterResult } from '@/interfaces/auth'
import { apiRequest } from '@/lib/api/api-request'
import { acceptSession } from './login'
import { checkAccount } from './check-account'
import { checkBusiness } from './check-business'
import { checkPassword } from './check-password'
import { normalizeEmail } from './normalize-email'

/* Jalur A: only pihak kedua can register themselves. POST /auth/register makes the account active at once and answers with a session. */
export async function registerCounterparty(input: RegisterInput): Promise<RegisterResult> {
  for (const check of [checkAccount(input.name, input.email), checkBusiness(input.business, input.type, input.npwp, input.address), checkPassword(input.password, input.confirm)]) {
    if (!check.ok) return check
  }
  const email = normalizeEmail(input.email)
  const r = await apiRequest<Record<string, unknown>>('/auth/register', {
    method: 'POST',
    body: {
      nama: input.name.trim(),
      email,
      password: input.password,
      role: 'penyedia',
      companyName: input.business.trim(),
      // "Penerima hibah" -> penerima_hibah, the server's counterparty kind
      companyType: (input.type ?? 'Penyedia').toLowerCase().replace(/\s+/g, '_'),
      npwp: input.npwp.trim(),
      address: input.address.trim(),
    },
  })
  if (!r.ok) return { ok: false, ...(r.status === 409 && { field: 'email' }), error: r.status === 409 ? 'Email ini sudah terdaftar. Silakan masuk.' : `Pendaftaran belum berhasil. ${r.error}` }
  return acceptSession(r.data, email)
}
