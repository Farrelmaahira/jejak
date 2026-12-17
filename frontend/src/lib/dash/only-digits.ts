/* Keeps the digits of a typed amount, e.g. "Rp 1.000" -> "1000" */
export const onlyDigits = (v: string) => v.replace(/\D/g, '')
