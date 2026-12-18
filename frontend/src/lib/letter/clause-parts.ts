/* The small writing marks a clause may carry: **tebal** and numbered items "1. … 2. …", on their own lines or in one line. */

export interface Run {
  text: string
  bold: boolean
}

// "a **b** c" -> runs; a lone "**" stays as written
export const boldRuns = (s: string): Run[] =>
  s
    .split(/(\*\*[^*\n]+?\*\*)/)
    .filter(Boolean)
    .map((p) => (/^\*\*[^*\n]+\*\*$/.test(p) ? { text: p.slice(2, -2), bold: true } : { text: p, bold: false }))

// the text without the marks, for places that show it plainly (cards, lists)
export const plainText = (s: string) => s.replace(/\*\*([^*\n]+?)\*\*/g, '$1')

// where "1. ", "2. ", ... start, in order only (so "Rp 29.999.999" or "tanggal 5. " out of order is never an item)
function cuts(text: string) {
  const re = /(^|\s)(\d{1,2})\.\s+/g
  const out: { at: number; end: number }[] = []
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    if (Number(m[2]) !== out.length + 1) continue
    out.push({ at: m.index + m[1].length, end: m.index + m[0].length })
  }
  return out
}

/* A clause as its opening sentence and its numbered items; with fewer than two items it is one paragraph */
export function clauseParts(text: string): { lead: string; items: string[] } {
  const c = cuts(text)
  if (c.length < 2) return { lead: text.trim(), items: [] }
  return { lead: text.slice(0, c[0].at).trim(), items: c.map((x, i) => text.slice(x.end, c[i + 1]?.at ?? text.length).trim()) }
}

const html = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/* The clause as the editor shows it: **tebal** as real bold, one <br> per line break */
export const toHtml = (t: string) =>
  t
    .split('\n')
    .map((line) => boldRuns(line).map((r) => (r.bold ? `<b>${html(r.text)}</b>` : html(r.text))).join(''))
    .join('<br>') + (t.endsWith('\n') ? '<br>' : '')

/* Bold text from the editor back into marks: per line (a mark never spans lines), spaces kept outside the marks, nothing for blank text */
export const markBold = (s: string) =>
  s
    .split('\n')
    .map((line) => {
      const [, lead, core, trail] = /^(\s*)([\s\S]*?)(\s*)$/.exec(line)!
      return core ? `${lead}**${core}**${trail}` : line
    })
    .join('\n')

/* Tidy what the editor gives: no-break spaces as spaces, and "**a****b**" (two bold runs side by side) as one */
export const tidyMarks = (s: string) => s.replace(/\u00a0/g, ' ').replace(/\*\*\*\*/g, '')

/* "Daftar bernomor": the next number on a new line at the cursor */
export function addItem(t: string, at: number) {
  const before = t.slice(0, at)
  const line = `${before && !before.endsWith('\n') ? '\n' : ''}${cuts(before).length + 1}. `
  return { text: before + line + t.slice(at), cursor: at + line.length }
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/* The clause text without a heading the AI copied into it: a leading "[P-05]" (any case) and, right after it or at the very start,
   the clause's own title ("HAK DAN KEWAJIBAN"). The title alone is only taken off when a code came first or it stands on its own line. */
export function stripClauseHead(text: string, title: string): string {
  let t = text.trimStart()
  const coded = /^\[[a-z0-9 _.-]{1,20}\]\s*/i.exec(t)
  if (coded) t = t.slice(coded[0].length)
  if (title.trim()) {
    const head = new RegExp(`^${escape(title.trim()).replace(/\s+/g, '\\s+')}${coded ? '[\\s.:]*' : '\\s*\\n\\s*'}`, 'i')
    t = t.replace(head, '')
  }
  return t.trim() ? t : text
}

/* The same, for a list of clauses */
export const cleanClauses = <C extends { title: string; text: string }>(list: C[]): C[] => list.map((c) => ({ ...c, text: stripClauseHead(c.text, c.title) }))
