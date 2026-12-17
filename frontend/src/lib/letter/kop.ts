import { villages } from '@/data/master'
import type { DContract } from '@/interfaces/db'
import type { Kop } from '@/interfaces/drafting'
import { regionById } from '@/lib/master/region-by-id'
import { villageById } from '@/lib/master/village-by-id'
import { createStore } from '@/lib/store/create-store'

/* Letterhead edits not yet used by a contract, per village id (this device only) */
// shortcut: kop desa tidak punya tabel sendiri; tambah endpoint /villages/{id}/kop bila perlu dipakai tanpa kontrak
export const kopStore = createStore<Record<string, Kop>>('jejak:kop-v1', () => ({}))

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

/* The head to use now: this device's edit, else the one the village's newest contract carries (so it follows the account
   across devices), else the master data */
export function kopFor(villageId: string, contracts: DContract[], edits: Record<string, Kop> = kopStore.get()): Kop {
  const base = defaultKop(villageId)
  const latest = contracts
    .filter((c) => c.villageId === villageId)
    .flatMap((c) => c.versions)
    .filter((v) => v.answers?.kop)
    .sort((a, b) => b.at.localeCompare(a.at))[0]
  const kop = edits[villageId] ?? latest?.answers.kop ?? base
  // shortcut: alamat/telepon kosong diisi contoh dari data desa (demo); hapus bila kop sudah punya tabel sendiri di server
  return { ...kop, alamat: kop.alamat || base.alamat, kontak: kop.kontak || base.kontak }
}

export const saveKop = (villageId: string, kop: Kop) => kopStore.set((all) => ({ ...all, [villageId]: kop }))
