import type { Kop, KopLogo } from '@/interfaces/drafting'

/* The fields of the village letterhead form, in the order they appear on the letter */
/* max: the server's limit per field (PUT /villages/{id}/kop) */
export const kopFields: { key: Exclude<keyof Kop, 'logo' | 'logoProvinsi' | 'logoFileId' | 'logoProvinsiFileId'>; label: string; placeholder: string; max: number }[] = [
  { key: 'kabupaten', label: 'Kabupaten', placeholder: 'Contoh: Cianjur', max: 100 },
  { key: 'kecamatan', label: 'Kecamatan', placeholder: 'Contoh: Cibeber', max: 100 },
  { key: 'desa', label: 'Desa', placeholder: 'Contoh: Sukamaju', max: 100 },
  { key: 'alamat', label: 'Alamat kantor desa', placeholder: 'Contoh: Jl. Raya Sukamaju No. 1, Cibeber 43262', max: 300 },
  { key: 'kontak', label: 'Telepon atau email', placeholder: 'Contoh: (0263) 123456, desa.sukamaju@gmail.com', max: 200 },
]

/* The two logos of the head: the regency on the left, the province on the right; each uploaded or pasted as an https link */
export const kopLogos: { key: KopLogo; label: string; link: string; placeholder: string }[] = [
  { key: 'logo', label: 'Logo daerah (kiri, boleh dikosongkan)', link: 'Atau tempel tautan logo daerah (https)', placeholder: 'Contoh: https://cianjurkab.go.id/logo.png' },
  { key: 'logoProvinsi', label: 'Logo provinsi (kanan, boleh dikosongkan)', link: 'Atau tempel tautan logo provinsi (https)', placeholder: 'Contoh: https://jabarprov.go.id/logo.png' },
]
