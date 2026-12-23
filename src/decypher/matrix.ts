// The interaction matrix (R6a, T285): the RDFs compared as references (rows) by selections (columns), each cell with the
// numbers its RDF's chart shows (`peakOf`, `shellOf`). The kit draws it, on the page and in the HTML export.

import { kit, toRanges } from '../core/index'
import type { Analysis, Matrix, Palette, Peak, Rule, Sel } from '../core/kit'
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

/** The matrix of those groups: each cell with its curve's own two peaks, and its coordination number at `r`. */
export function interactionMatrix(rdfs: Analysis[], r: number | null = null): Matrix {
  const names = kit.refLabels(rdfs), { cols, rows } = matrixGroups(rdfs), within = rdfs.find(a => a.shellIn)?.shellIn
  const of = (g: Sel | undefined) => (g ? { peak: g.peak, shell: g.shell ?? null, number: r != null && g.count ? countAt(g.count, r) : null } : null)
  return { rows: rdfs.map(a => ({ id: a.id, name: names[a.id] })), cols: cols.map(g => ({ name: kit.shownName(g) })), cells: rows.map(row => row.map(of)), ...(within ? { shellIn: within } : {}), ...(r != null ? { numberAt: r } : {}) }
}

/** References of one name with different atoms, in one structure (T290): said, with the atoms of each. */
export function rowNote(rdfs: Analysis[]): string | null {
  const atoms = (a: Analysis) => toRanges(a.ref!.atoms), short = (s: string) => (s.length > 28 ? s.slice(0, s.lastIndexOf(',', 28) + 1 || 28) + '…' : s)
  for (const a of rdfs) {
    const alike = a.ref ? rdfs.filter(b => b.ref?.name === a.ref!.name && b.struct === a.struct) : []
    if (new Set(alike.map(atoms)).size > 1) return (['two', 'three', 'four'][alike.length - 2] ?? alike.length) + ' references are named ' + a.ref!.name + ' with different atoms (' + alike.map(b => b.label + ': ' + short(atoms(b))).join('; ') + '): their rows are told apart by what follows the name'
  }
  return null
}

/** Its CSV: a line for each cell, every value with its r as read, and which RDF each row is. */
export function matrixCsv(m: Matrix, rdfs: Analysis[]): string {
  const two = (p: Peak | null | undefined) => (p ? [String(p.g), String(p.r)] : ['', ''])
  const count = m.cells.flat().some(c => c?.number)
  const note = rdfs.map((a, i) => 'row ' + m.rows[i].name + ': ' + a.title + (a.ref ? ', reference ' + a.ref.name + ', ' + a.ref.atoms.length + ' atoms' : ', no reference known'))
  return [...note.map(n => '# ' + n), ...(m.shellIn ? ['# first shell: sought in r ' + m.shellIn] : []), 'reference,selection,maximum g(r),at r (nm),first shell g(r),at r (nm)' + (count ? ',coordination number,at r (nm)' : ''),
    ...m.rows.flatMap((r, i) => m.cols.map((c, j) => [r.name, c.name, ...two(m.cells[i][j]?.peak), ...two(m.cells[i][j]?.shell), ...(count ? two(m.cells[i][j]?.number) : [])].map(field).join(',')))].join('\n') + '\n'
}

/** Its heading over a figure: "Interaction matrix", with the place its RDFs share. */
const matrixTitle = (template: string, rdfs: Analysis[]) => chartTitle(template, rdfs.map(a => a.place && { ...a.place, analysis: 'Interaction matrix', by: '' }), 'Interaction matrix')
/** As a figure, for the menu here and compare's export. */
export const matrixFigureOf = (rdfs: Analysis[], rule: Rule, template: string, pal: Palette, r: number | null = null) => {
  const matrix = interactionMatrix(rdfs, r)
  return { title: matrixTitle(template, rdfs), sub: kit.matrixRule(matrix, rule) + ' of ' + (rdfs.length === 1 ? '1 RDF' : rdfs.length + ' RDFs'), file: 'interaction-matrix_' + rdfs.length + '-RDFs', matrix, rule, pal }
}
