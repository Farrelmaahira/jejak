import type { Kop, KopLogo } from '@/interfaces/drafting'

/* The fields of the village letterhead form, in the order they appear on the letter */
export const kopFields: { key: Exclude<keyof Kop, 'logoFileId' | 'logoProvinsiFileId'>; label: string; placeholder: string }[] = [
  { key: 'kabupaten', label: 'Kabupaten', placeholder: 'Contoh: Cianjur' },
  { key: 'kecamatan', label: 'Kecamatan', placeholder: 'Contoh: Cibeber' },
  { key: 'desa', label: 'Desa', placeholder: 'Contoh: Sukamaju' },
  { key: 'alamat', label: 'Alamat kantor desa', placeholder: 'Contoh: Jl. Raya Sukamaju No. 1, Cibeber 43262' },
  { key: 'kontak', label: 'Telepon atau email', placeholder: 'Contoh: (0263) 123456, desa.sukamaju@gmail.com' },
]

/* The two logos of the head: the regency on the left, the province on the right; each uploaded or pasted as an https link */
export const kopLogos: { key: KopLogo; label: string; link: string; placeholder: string }[] = [
  { key: 'logo', label: 'Logo daerah (kiri, boleh dikosongkan)', link: 'Atau tempel tautan logo daerah (https)', placeholder: 'Contoh: https://cianjurkab.go.id/logo.png' },
  { key: 'logoProvinsi', label: 'Logo provinsi (kanan, boleh dikosongkan)', link: 'Atau tempel tautan logo provinsi (https)', placeholder: 'Contoh: https://jabarprov.go.id/logo.png' },
]
