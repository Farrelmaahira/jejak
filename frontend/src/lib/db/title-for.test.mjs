import assert from 'node:assert/strict'
import { test } from 'node:test'
import { titleFor } from './title-for.ts'

test('the type first, an ordinary first word in lower case', () => {
  assert.equal(titleFor('pengadaan', 'Semen 4 ton.'), 'Pengadaan semen 4 ton')
  assert.equal(titleFor('pengadaan', 'Pengadaan pipa'), 'Pengadaan pipa')
})

test('acronyms and words in capitals keep their case', () => {
  assert.equal(titleFor('sewa', 'UJI QA kios pasar'), 'Sewa UJI QA kios pasar')
  assert.equal(titleFor('pengadaan', 'PVC 3 inci'), 'Pengadaan PVC 3 inci')
  assert.equal(titleFor('bumdes', 'BUMDes Maju'), 'Kerja sama BUMDes Maju')
  assert.equal(titleFor('hibah', 'A'), 'Hibah A')
})
