/* Large amounts in Indonesian short form without "Rp": "1,5 M", "250 jt" */
export function shortAmount(n: number) {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} M`
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 0 })} jt`
  return n.toLocaleString('id-ID')
}
