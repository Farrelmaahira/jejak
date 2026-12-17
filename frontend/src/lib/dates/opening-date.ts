/* "Pada hari ini Rabu tanggal 17 bulan Desember tahun 2026": the parts of a date as an agreement opens with them */
export function openingDate(iso: string) {
  const d = new Date(iso)
  const part = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('id-ID', o)
  return { hari: part({ weekday: 'long' }), tanggal: part({ day: 'numeric' }), bulan: part({ month: 'long' }), tahun: part({ year: 'numeric' }) }
}
