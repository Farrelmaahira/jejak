import type { Kop } from '@/interfaces/drafting'

/* The fields of the village letterhead form, in the order they appear on the letter */
export const kopFields: { key: keyof Kop; label: string; placeholder: string }[] = [
  { key: 'kabupaten', label: 'Kabupaten', placeholder: 'Contoh: Cianjur' },
  { key: 'kecamatan', label: 'Kecamatan', placeholder: 'Contoh: Cibeber' },
  { key: 'desa', label: 'Desa', placeholder: 'Contoh: Sukamaju' },
  { key: 'alamat', label: 'Alamat kantor desa', placeholder: 'Contoh: Jl. Raya Sukamaju No. 1, Cibeber 43262' },
  { key: 'kontak', label: 'Telepon atau email', placeholder: 'Contoh: (0263) 123456, desa.sukamaju@gmail.com' },
  { key: 'logo', label: 'Tautan logo (boleh dikosongkan)', placeholder: 'Contoh: https://cianjurkab.go.id/logo.png' },
]
