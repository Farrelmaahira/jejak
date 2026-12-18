import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addItem, boldRuns, clauseParts, markBold, plainText, tidyMarks, toHtml } from './clause-parts.ts'

test('numbered items in one line become a list, money and dates do not', () => {
  const p = clauseParts('Nilai kontrak: 1. Total Rp 29.999.999 termasuk pajak. 2. Sumber dana APBDes.')
  assert.equal(p.lead, 'Nilai kontrak:')
  assert.deepEqual(p.items, ['Total Rp 29.999.999 termasuk pajak.', 'Sumber dana APBDes.'])
  assert.deepEqual(clauseParts('Selesai paling lambat 27 Februari 2027.').items, [])
  assert.deepEqual(clauseParts('1. Satu saja.').items, [])
})

test('items on their own lines, out-of-order numbers stay text', () => {
  assert.deepEqual(clauseParts('1. a\n2. b 5. c\n3. d').items, ['a', 'b 5. c', 'd'])
})

test('bold marks', () => {
  assert.deepEqual(boldRuns('a **b** c'), [{ text: 'a ', bold: false }, { text: 'b', bold: true }, { text: ' c', bold: false }])
  assert.deepEqual(boldRuns('a ** b'), [{ text: 'a ** b', bold: false }])
  assert.equal(plainText('**PIHAK KEDUA** wajib'), 'PIHAK KEDUA wajib')
})

test('editing tools', () => {
  assert.equal(toHtml('a **b<c>** d\n2. e'), 'a <b>b&lt;c&gt;</b> d<br>2. e')
  assert.equal(toHtml('a\n'), 'a<br><br>')
  assert.equal(markBold(' Rp 2 juta \nlagi'), ' **Rp 2 juta** \n**lagi**')
  assert.equal(markBold('  '), '  ')
  assert.equal(tidyMarks('**a****b**\u00a0c'), '**ab** c')
  assert.deepEqual(addItem('Isi', 3), { text: 'Isi\n1. ', cursor: 7 })
  assert.deepEqual(addItem('1. a', 4), { text: '1. a\n2. ', cursor: 8 })
})

test('a heading the AI copied into the clause text is taken off', async () => {
  const { stripClauseHead } = await import('./clause-parts.ts')
  assert.equal(stripClauseHead('[P-05] HAK DAN KEWAJIBAN 1. Pihak pertama wajib membayar.', 'Hak dan Kewajiban'), '1. Pihak pertama wajib membayar.')
  assert.equal(stripClauseHead('[p-02] Nilai kontrak: Rp 10.000.000', 'Sanksi'), 'Nilai kontrak: Rp 10.000.000')
  assert.equal(stripClauseHead('HAK DAN KEWAJIBAN\nIsi pasal.', 'Hak dan Kewajiban'), 'Isi pasal.')
  // a title word that simply starts the sentence stays
  assert.equal(stripClauseHead('Hak dan kewajiban para pihak diatur di sini.', 'Hak dan Kewajiban'), 'Hak dan kewajiban para pihak diatur di sini.')
  assert.equal(stripClauseHead('Isi biasa.', 'Judul'), 'Isi biasa.')
})
