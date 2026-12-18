import { withFrom } from '@/lib/auth/with-from'

/* The sign-in page, coming back to the report form (#lapor) of this contract afterwards. */
export const loginToReport = (code: string) => withFrom('/masuk', `/lacak${code ? `/${encodeURIComponent(code)}` : ''}#lapor`)
