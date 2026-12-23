// The interaction matrix (R6a, T285): the RDFs compared as references (rows) by selections (columns), each cell with the
// numbers its RDF's chart shows (`peakOf`, `shellOf`). The kit draws it, on the page and in the HTML export.

import { kit, toRanges } from '../core/index'
import type { Analysis, Matrix, Palette, Peak, Prints, Rule, Sel } from '../core/kit'
import { field } from '../lib/csv'
import { chartTitle } from '../lib/displayName'

/** Whether a result is a row of it: an RDF with a curve; of the files dropped, one whose y axis is g(r). */
export const isRdf = (a: Analysis) => !a.plot && a.sels.length > 0 && (a.kind !== 'file' || a.ylabel === 'g(r)')

/** A row for each RDF; a column for each group, the same one in another RDF by its atoms or its name as on one graph, but never by its place in the list (T288). */
export function matrixGroups(rdfs: Analysis[]): { cols: Sel[]; rows: (Sel | undefined)[][] } {
  const cols: { g: Sel; a: Analysis }[] = []
  const rows = rdfs.map(a => {
    const row = new Map<number, Sel>(), taken = new Set<Sel>()
    cols.forEach((c, j) => { const g = kit.sameGroup(c.g, a, c.a); if (g && !taken.has(g)) { row.set(j, g); taken.add(g) } })
    for (const g of a.sels) if (!taken.has(g)) { row.set(cols.length, g); cols.push({ g, a }) }
    return row
  })
  return { cols: cols.map(c => c.g), rows: rows.map(row => cols.map((_, j) => row.get(j))) }
}

/** gmx's own n(r) at an r (T344): on the line its chart draws between two of its points; none past either end. */
function countAt({ x, y }: { x: number[]; y: number[] }, r: number): Peak | null {
  const i = x.findIndex(v => v >= r - 1e-9)
  if (i < 0 || (!i && x[0] > r + 1e-9)) return null
  return { r, g: Math.abs(x[i] - r) < 1e-9 ? y[i] : y[i - 1] + ((r - x[i - 1]) / (x[i] - x[i - 1])) * (y[i] - y[i - 1]) }
}
/** What its cells can show: the coordination number only where an RDF of it was run with `-cn`. */
export const rulesOf = (rdfs: Analysis[]): Rule[] => ['peak', 'shell', ...(rdfs.some(a => a.sels.some(g => g.count)) ? ['number' as const] : [])]

/** The RDFs of one trajectory make one fingerprint (R6c); a vault RDF without a record goes by its row and run, a file that names no trajectory by itself. */
const printKey = (a: Analysis) => a.run?.trajectory ?? a.traj ?? (a.kind === 'vault' && a.place ? a.id.replace(/[^/]*$/, '') + a.place.run : a.id)
/** Fingerprints named by the last folders of their trajectories, the ones they all share left out: two, or as many more as tell each from the others; never a whole path when less will do. */
function printNames(first: Analysis[]): string[] {
  const paths = first.map(a => (a.run?.trajectory ?? a.traj)?.replace(/\.\w+$/, '').split('/').filter(Boolean)), known = paths.filter(p => !!p)
  const same = (at: (p: string[]) => string | undefined) => known.length > 1 && known.every(p => at(p) != null && at(p) === at(known[0]))
  while (same(p => p[p.length - 1])) known.forEach(p => p.pop())
  while (same(p => p[0])) known.forEach(p => p.shift())
  const last = (p: string[], n: number) => p.slice(-n).join('/')
  const names = first.map((a, i) => {
    const p = paths[i]
    if (known.length < 2 || !p?.length) return a.kind === 'vault' && a.place ? a.place.sequence + ' × ' + a.place.column + ' · ' + a.place.run : a.label
    // Those that end alike are told apart together, so their names say the same folders.
    const alike = known.filter(q => last(q, 2) === last(p, 2)), most = Math.max(...alike.map(q => q.length))
    let n = 2
    while (n < most && new Set(alike.map(q => last(q, n))).size < alike.length) n++
    return last(p, n)
  })
  return names.map((n, i) => (names.indexOf(n) === i && names.lastIndexOf(n) === i ? n : n + ' · ' + (i + 1)))
}
/** The two fingerprints with most references paired, the first such pair: the difference first shown. */
export function bestPair(m: Matrix): [number, number] {
  let best: [number, number] = [0, 1], most = -1
  m.prints?.forEach((a, i) => m.prints!.slice(i + 1).forEach((b, k) => { const n = kit.pairRows(m, a.rows, b.rows).filter(r => r[0] != null && r[1] != null).length; if (n > most) { most = n; best = [i, i + 1 + k] } }))
  return best
}
/** What the view shows of a matrix with several fingerprints; its pair is kept by the RDFs of each. `instead`: the pair chosen isn't among them, so another is shown. */
export function printsOf(m: Matrix, v: { prints: Prints; pair: [string[], string[]] | null }): { show: Prints; pair: [number, number]; instead?: true } {
  const at = v.pair?.map(ids => m.prints?.findIndex(p => p.rows.some(i => ids.includes(m.rows[i].id))) ?? -1) ?? [], kept = at.length === 2 && at.every(i => i >= 0) && at[0] !== at[1]
  return { show: m.prints ? v.prints : 'all in one', pair: kept ? [at[0], at[1]] : bestPair(m), ...(v.pair && !kept ? { instead: true } : {}) }
}

/** The matrix of those groups: each cell with its curve's own two peaks, and its coordination number at `r`. */
export function interactionMatrix(rdfs: Analysis[], r: number | null = null): Matrix {
  // A file without its groups still names its reference in its header (R6c).
  const named = rdfs.map(a => (a.ref || !a.refName ? a : { ...a, ref: { name: a.refName } })), names = kit.refLabels(named), { cols, rows } = matrixGroups(rdfs), within = rdfs.find(a => a.shellIn)?.shellIn
  const of = (g: Sel | undefined) => (g ? { peak: g.peak, shell: g.shell ?? null, number: r != null && g.count ? countAt(g.count, r) : null } : null)
  const keys = [...new Set(rdfs.map(printKey))], prints = keys.map(k => rdfs.flatMap((a, i) => (printKey(a) === k ? [i] : []))), called = keys.length > 1 ? printNames(prints.map(l => rdfs[l[0]])) : []
  const own = Object.assign({}, ...prints.map(l => kit.refLabels(l.map(i => named[i])))) as Record<string, string>
  return { ...(called.length ? { prints: called.map((name, i) => ({ name, rows: prints[i] })) } : {}), rows: rdfs.map(a => ({ id: a.id, name: names[a.id], ...(called.length ? { own: own[a.id], ref: { name: a.ref?.name ?? a.refName ?? '', of: a.label } } : {}) })), cols: cols.map(g => ({ name: kit.shownName(g) })), cells: rows.map(row => row.map(of)), ...(within ? { shellIn: within } : {}), ...(r != null ? { numberAt: r } : {}) }
}

/** References of one name with different atoms, in one structure (T290): said, with the atoms of each. */
export function rowNote(rdfs: Analysis[]): string | null {
  const atoms = (a: Analysis) => toRanges(a.ref!.atoms), short = (s: string) => (s.length > 28 ? s.slice(0, s.lastIndexOf(',', 28) + 1 || 28) + '…' : s)
  for (const a of rdfs) {
    const alike = a.ref && a.struct ? rdfs.filter(b => b.ref?.name === a.ref!.name && b.struct === a.struct) : []
    if (new Set(alike.map(atoms)).size > 1) return (['two', 'three', 'four'][alike.length - 2] ?? alike.length) + ' references are named ' + a.ref!.name + ' with different atoms (' + alike.map(b => b.label + ': ' + short(atoms(b))).join('; ') + '): their rows are told apart by what follows the name'
  }
  return null
}

/** That note for each way of showing them: the names are told apart within the matrix each row stands in, so it is said of the RDFs of one. */
export function rowNotes(rdfs: Analysis[], m: Matrix, pair?: [number, number]): Partial<Record<Prints, string>> {
  const of = (l: { rows: number[] }[]) => l.map(p => rowNote(p.rows.map(i => rdfs[i]))).find(Boolean), all: [Prints, string | null | undefined][] = [['all in one', rowNote(rdfs)], ['side by side', of(m.prints ?? [])], ['difference', of(pair && m.prints ? pair.map(i => m.prints![i]) : [])]]
  return Object.fromEntries(all.filter(([, n]) => n))
}

/** Its CSV: a line for each cell, every value with its r as read, and which RDF each row is. With `pair`, the first of these fingerprints less the second by one rule. */
export function matrixCsv(m: Matrix, rdfs: Analysis[], rule: Rule = 'peak', pair?: [number, number]): string {
  const two = (p: Peak | null | undefined) => (p ? [String(p.g), String(p.r)] : ['', ''])
  const count = m.cells.flat().some(c => c?.number)
  const note = rdfs.map((a, i) => 'row ' + m.rows[i].name + ': ' + a.title + (a.ref ? ', reference ' + a.ref.name + ', ' + a.ref.atoms.length + ' atoms' : a.refName ? ', reference ' + a.refName + ' by its file, its atoms not known' : ', no reference known'))
  if (pair) {
    const d = kit.matrixDiff(m, rule, pair)
    return [...note.map(n => '# ' + n), ...(m.shellIn && rule === 'shell' ? ['# first shell: sought in r ' + m.shellIn] : []), ...kit.diffNotes(d).map(n => '# ' + n), ['reference', 'selection', d.rule + ' in ' + d.a, 'at r (nm)', d.rule + ' in ' + d.b, 'at r (nm)', 'difference'].map(field).join(','),
      ...d.rows.flatMap((r, i) => d.cols.map((c, j) => [r.name, c.name, ...two(d.cells[i][j].a), ...two(d.cells[i][j].b), d.cells[i][j].d == null ? '' : String(+d.cells[i][j].d!.toPrecision(10))].map(field).join(',')))].join('\n') + '\n'
  }
  const print = (i: number) => (m.prints ? [m.prints.find(p => p.rows.includes(i))!.name] : [])
  return [...note.map(n => '# ' + n), ...(m.shellIn ? ['# first shell: sought in r ' + m.shellIn] : []), (m.prints ? 'fingerprint,' : '') + 'reference,selection,maximum g(r),at r (nm),first shell g(r),at r (nm)' + (count ? ',coordination number,at r (nm)' : ''),
    ...m.rows.flatMap((r, i) => m.cols.map((c, j) => [...print(i), r.name, c.name, ...two(m.cells[i][j]?.peak), ...two(m.cells[i][j]?.shell), ...(count ? two(m.cells[i][j]?.number) : [])].map(field).join(',')))].join('\n') + '\n'
}

/** Its heading over a figure: "Interaction matrix" or "Fingerprints", with the place its RDFs share. */
const matrixTitle = (template: string, rdfs: Analysis[], what: string) => chartTitle(template, rdfs.map(a => a.place && { ...a.place, analysis: what, by: '' }), what)
/** As a figure, for the menu here and compare's export; `prints`: which of its fingerprints, and how. */
export const matrixFigureOf = (rdfs: Analysis[], rule: Rule, template: string, pal: Palette, r: number | null = null, prints?: { show: Prints; pair: [number, number] }) => {
  const matrix = interactionMatrix(rdfs, r), p = matrix.prints && prints?.show !== 'all in one' ? prints : undefined, what = kit.matrixRule(matrix, rule)
  return {
    title: matrixTitle(template, rdfs, p ? 'Fingerprints' : 'Interaction matrix'), sub: p?.show === 'difference' ? what + ': ' + p.pair.map(i => matrix.prints![i].name).join(' − ') : what + ' of ' + (rdfs.length === 1 ? '1 RDF' : rdfs.length + ' RDFs'),
    file: p ? 'fingerprints_' + p.show.replaceAll(' ', '-') : 'interaction-matrix_' + rdfs.length + '-RDFs', matrix, rule, pal, ...p,
  }
}
