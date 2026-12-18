import { villages } from '@/data/master'
import type { DContract } from '@/interfaces/db'
import type { Kop } from '@/interfaces/drafting'
import { regionById } from '@/lib/master/region-by-id'
import { villageById } from '@/lib/master/village-by-id'

/* The head built from the village master data: "Kabupaten Cianjur" -> "Cianjur", "Kec. Cibeber" -> "Cibeber" */
export function defaultKop(villageId: string, villageName?: string): Kop {
  const v = villageById(villageId) ?? (villageName ? undefined : villages[0])
  return {
    kabupaten: (regionById(v?.regionId)?.name ?? '').replace(/^Kabupaten\s+/i, ''),
    kecamatan: (v?.district ?? '').replace(/^Kec(amatan|\.)\s*/i, ''),
    desa: (v?.name ?? villageName ?? '').replace(/^Desa\s+/i, ''),
    alamat: v?.alamat ?? '',
    kontak: v?.telepon ?? '',
    logo: '',
    logoProvinsi: '',
  }
}

/* The head to use now: the one the village saved on the server, else the one its newest contract carries, else the master data */
export function kopFor(villageId: string, contracts: DContract[], saved: Kop | null = null): Kop {
  const base = defaultKop(villageId)
  const latest = contracts
    .filter((c) => c.villageId === villageId)
    .flatMap((c) => c.versions)
    .filter((v) => v.answers?.kop)
    .sort((a, b) => b.at.localeCompare(a.at))[0]
  const kop = saved ?? latest?.answers.kop ?? base
  // shortcut: alamat/telepon kosong diisi contoh dari data desa (demo); hapus bila kop sudah punya tabel sendiri di server
  return { ...kop, alamat: kop.alamat || base.alamat, kontak: kop.kontak || base.kontak }
}

