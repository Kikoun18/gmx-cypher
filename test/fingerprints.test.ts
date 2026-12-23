// Fingerprints (R6c): the interaction matrices of the trajectories compared, side by side, and one less another. The
// files are made up, in the form gmx rdf 2025.4 writes (its header read from real files): each says its trajectory by its
// working folder and -f, and its reference in the subtitle.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { figureScene } from '../src/core/export'
import { kit } from '../src/core/index'
import type { Analysis, VNode } from '../src/core/kit'
import { themeTokens } from '../src/core/tokens'
import { exportData, exportHtml } from '../src/decypher/export'
import { bestPair, interactionMatrix, matrixCsv, matrixFigureOf, printsOf, rowNotes } from '../src/decypher/matrix'
import { fromFiles, fromVault, parseXvg } from '../src/decypher/parse'
import { checkView } from '../src/decypher/state'
import { RUNNER } from './helpers'

const TOKENS = themeTokens(readFileSync(RUNNER + 'src/tokens.json', 'utf8'), readFileSync(RUNNER + 'src/roles.json', 'utf8'))
const pal = kit.palette(false, TOKENS.light), dark = kit.palette(true, TOKENS.dark)
const nodes = (n: VNode | string, tag: string): VNode[] => (typeof n === 'string' ? [] : [...(n[0] === tag ? [n] : []), ...n.slice(2).flatMap(c => nodes(c as VNode, tag))])
/** An RDF of `dir`: a curve per selection, 0 at 0 and 1.2 nm, its value at 0.3 and half of it at 0.6. */
const xvg = (dir: string, ref: string, sels: Record<string, number>) => [
  '# This file was created by a test, in the form gmx rdf writes', '# Working dir:  ' + dir, '# Command line:',
  "#   gmx_mpi rdf -f 9.multiwalker.xtc -s 9.multiwalker.tpr -n rdf/a.ndx -o rdf/a.xvg -bin 0.3 -ref 'group 0' -sel 'group 1' 'group 2'",
  '@    title "Radial distribution"', '@    xaxis  label "r (nm)"', '@    yaxis  label "g(r)"', '@TYPE xy', '@ subtitle "reference ' + ref + '"',
  ...Object.keys(sels).map((s, i) => '@ s' + i + ' legend "' + s + '"'), ...[0, 1, 0.5, 0].map((f, i) => [0, 0.3, 0.6, 1.2][i] + ' ' + Object.values(sels).map(v => v * f).join(' ')),
].join('\n')
const D = '/data/someone/walkers/set+6/', at = (sys: string) => D + sys + '/9.multiwalker/3'
const FILES = {
  'sa_m_H.xvg': xvg(at('sa/m'), 'H_Met', { N: 10, O5: 4 }), 'sb_m_H.xvg': xvg(at('sb/m'), 'H_Met', { N: 16, O5: 3, P: 8 }),
  'sa_m_S.xvg': xvg(at('sa/m'), 'S_Met', { N: 6, O5: 2 }), 'sb_c_S.xvg': xvg(at('sb/c'), 'S_Cys', { N: 5, P: 7 }),
}
const load = (names: string[] = Object.keys(FILES)) => names.map(n => fromFiles([{ path: n, text: FILES[n as keyof typeof FILES] }]).analyses[0])

describe('which RDFs make one fingerprint (R6c)', () => {
  it('those of one trajectory, as a dropped file\'s own header names it; its reference from there too', () => {
    expect(parseXvg(FILES['sa_m_H.xvg'])).toMatchObject({ traj: at('sa/m') + '/9.multiwalker.xtc', refName: 'H_Met' })
    const m = interactionMatrix(load())
    expect(m.rows.map(r => r.name)).toEqual(['H_Met · sa_m_H', 'H_Met · sb_m_H', 'S_Met', 'S_Cys'])
    // Each named by the last folders that differ, never by the whole path; its rows by the reference alone.
    expect(m.prints).toEqual([{ name: 'sa/m', rows: [0, 2] }, { name: 'sb/m', rows: [1] }, { name: 'sb/c', rows: [3] }])
    expect(m.rows.map(r => r.own)).toEqual(['H_Met', 'H_Met', 'S_Met', 'S_Cys'])
  })
  it('a trajectory in another layout gets no longer a name than it needs', () => {
    const other = fromFiles([{ path: 'x.xvg', text: xvg('/home/someone/private/o111/MMMM', 'H_Met', { N: 1.5 }) }]).analyses[0]
    expect(interactionMatrix([...load(), other]).prints!.map(p => p.name)).toEqual(['sa/m/9.multiwalker/3', 'sb/m/9.multiwalker/3', 'sb/c/9.multiwalker/3', 'o111/MMMM'])
  })
  it('RDFs of one trajectory alone have none to compare; a file without a header is one by itself', () => {
    expect(interactionMatrix(load(['sa_m_H.xvg', 'sa_m_S.xvg'])).prints).toBeUndefined()
    const bare = fromFiles([{ path: 'bare.xvg', text: FILES['sa_m_H.xvg'].split('\n').filter(l => !l.startsWith('#')).join('\n') }]).analyses[0]
    expect(interactionMatrix([...load(['sa_m_H.xvg', 'sa_m_S.xvg']), bare]).prints!.map(p => p.rows)).toEqual([[0, 1], [2]])
  })
  it('a header\'s -f with spaces in quotes, and one that goes up a folder, name the same trajectory as the plain path', () => {
    const of = (f: string, dir = '/data/walkers/sa m/3') => parseXvg(xvg(dir, 'H_Met', { N: 1 }).replace('-f 9.multiwalker.xtc', '-f ' + f)).traj
    expect(['md.xtc', "'md.xtc'", '../3/./md.xtc', "'/data/walkers/sa m/3/md.xtc'", '"../../sa m/3/md.xtc"'].map(f => of(f))).toEqual(Array(5).fill('/data/walkers/sa m/3/md.xtc'))
    // A long run of blanks in the header is read in no time.
    const t = performance.now()
    parseXvg('# Working dir:' + ' '.repeat(60_000) + 'x\ty\n' + xvg('/data', 'H', { N: 1 }))
    expect(performance.now() - t).toBeLessThan(500)
  })
  it('vault RDFs without a record: those of one row and run; two rows that differ in their method alone are two', () => {
    const v = (id: string, run: string) => ({ ...fromVault({ id, title: id, label: id, source: 'vault', curves: [{ label: 'N', text: '0 0\n0.3 5\n0.6 1\n', xCol: 1, yCol: 2, xScale: 1 }], record: null, struct: null, structNote: '' }), place: { analysis: 'RDF', by: '', project: 'p', method: '', column: 'o111', sequence: 'WRW', run } })
    expect(interactionMatrix([v('vault:p/r1/a', '1'), v('vault:p/r1/b', '2'), v('vault:p/r1/c', '1')]).prints!.map(p => [p.name, p.rows])).toEqual([['WRW × o111 · 1', [0, 2]], ['WRW × o111 · 2', [1]]])
    expect(interactionMatrix([v('vault:p/r1/a', '1'), v('vault:p/r2/a', '1')]).prints!.map(p => p.rows)).toEqual([[0], [1]])
  })
})

describe('one fingerprint less another (R6c, T288)', () => {
  const m = interactionMatrix(load()), d = kit.matrixDiff(m, 'peak', [0, 1])
  it('rows and columns by name; a cell only one side has carries no number, and is named', () => {
    expect([d.a, d.b, d.rows.map(r => r.name), d.cols.map(c => c.name)]).toEqual(['sa/m', 'sb/m', ['H_Met', 'S_Met'], ['N', 'O5', 'P']])
    expect(d.cells.map(r => r.map(c => c.d))).toEqual([[-6, 1, null], [null, null, null]])
    expect(d.top).toBe(6)
    expect(kit.diffNotes(d)).toEqual(['only sa/m has the reference S_Met', 'only sb/m has the selection P'])
    expect(kit.diffWords(d, 0, 0)).toBe('H_Met × N: maximum g(r) 10.00 at r = 0.300 nm in sa/m, 16.00 at r = 0.300 nm in sb/m · difference −6.00')
    expect(kit.diffWords(d, 0, 2)).toBe('H_Met × P: only sb/m has it, maximum g(r) 8.00 at r = 0.300 nm')
    expect(kit.diffWords(d, 1, 2)).toBe('S_Met × P: neither has it')
  })
  it('the other way round it is the same with the other sign; with no reference of one name, it says so', () => {
    expect(kit.matrixDiff(m, 'peak', [1, 0]).cells[0].map(c => c.d)).toEqual([6, -1, null])
    expect(kit.diffNotes(kit.matrixDiff(m, 'peak', [0, 2]))[0]).toBe('no reference matches by name: H_Met, S_Met in sa/m, S_Cys in sb/c')
  })
  it('the first shown pair is the one with most references in common', () => {
    expect(bestPair(m)).toEqual([0, 1])
    expect(bestPair(interactionMatrix(load(['sb_c_S.xvg', 'sa_m_H.xvg', 'sb_m_H.xvg'])))).toEqual([1, 2])
  })
  it('a side without a value of the rule shown has no difference: said', () => {
    const low = interactionMatrix([...load(['sa_m_H.xvg']), fromFiles([{ path: 'low.xvg', text: xvg(at('sb/m'), 'H_Met', { N: 0.5 }) }]).analyses[0]]), s = kit.matrixDiff(low, 'shell', [0, 1])
    expect(s.cells[0][0].d).toBeNull()
    expect(kit.diffWords(s, 0, 0)).toBe('H_Met × N: first shell g(r) 10.00 at r = 0.300 nm in sa, none in sb')
  })
})

describe('which references a difference pairs (review)', () => {
  const rdf = (sys: string, file: string, ref: string, N: number) => fromFiles([{ path: file + '.xvg', text: xvg(at(sys), ref, { N }) }]).analyses[0]
  const diff = (l: Analysis[]) => { const m = interactionMatrix(l); return kit.matrixDiff(m, 'peak', bestPair(m)) }, rows = (l: Analysis[]) => { const d = diff(l); return [d.rows.map((r, i) => [r.name, d.cells[i][0].d]), kit.diffNotes(d)] }
  it('by gmx\'s own name, whatever a reference was renamed to on one side', () => {
    const [a, b] = [rdf('sa/m', 'x', 'H_Met', 10), rdf('sb/m', 'y', 'H_Met', 16)], as = (x: Analysis, label: string): Analysis => ({ ...x, ref: { name: 'H_Met', label, atoms: [1], tone: 'stone' } })
    expect(rows([as(a, 'the sulphur\'s H'), b])).toEqual([[['the sulphur\'s H', -6]], []])
    // Two references of other names called alike are not one.
    expect(rows([as(a, 'mine'), { ...b, ref: { name: 'S_Met', label: 'mine', atoms: [2], tone: 'stone' } }])[0]).toEqual([['mine', null], ['mine', null]])
  })
  it('a name twice on a side is paired by the name of the RDF too, each once; else it is said, and no number made', () => {
    const two = [rdf('sa/m', 'rdf_H', 'H_Met', 10), rdf('sa/m', 'rdf_H2', 'H_Met', 3)]
    const l = (x: Analysis, label: string) => ({ ...x, label })
    expect(rows([...two, l(rdf('sb/m', 'q', 'H_Met', 16), 'rdf_H'), l(rdf('sb/m', 'q', 'H_Met', 1), 'rdf_H2')])).toEqual([[['H_Met · rdf_H', -6], ['H_Met · rdf_H2', 2]], []])
    const one = [...two, rdf('sb/m', 'other', 'H_Met', 16)]
    expect(rows(one)).toEqual([[['H_Met · rdf_H', null], ['H_Met · rdf_H2', null], ['H_Met', null]], ['H_Met is in both, more than once in sa: which of them go together is not known, so no difference is made']])
    expect(kit.diffWords(diff(one), 0, 0)).toBe('H_Met · rdf_H × N: maximum g(r) 10.00 at r = 0.300 nm in sa, not paired with one of sb')
  })
  it('the chosen pair stays while any RDF of each is shown; one of the vault or none of it falls back to the best', () => {
    const l = load(), m = interactionMatrix(l), ids = (i: number) => m.prints![i].rows.map(k => l[k].id), pair: [string[], string[]] = [ids(0), ids(2)], of = (x: Analysis[], p = pair) => { const y = interactionMatrix(x); return printsOf(y, { prints: 'difference', pair: p }).pair.map(i => y.prints![i].name) }
    expect(of(l)).toEqual(['sa/m', 'sb/c'])
    // The first RDF of sa/m hidden: its other one still is of sa/m.
    expect(of(l.slice(1))).toEqual(['sa/m', 'sb/c'])
    expect(of(l.slice(0, 3))).toEqual(['sa', 'sb'])
    expect(printsOf(interactionMatrix(l.slice(0, 3)), { prints: 'difference', pair }).instead).toBe(true)
    expect(printsOf(m, { prints: 'difference', pair }).instead).toBeUndefined()
    expect(printsOf(m, { prints: 'difference', pair: null }).instead).toBeUndefined()
  })
})

describe('fingerprints drawn, exported and kept (R6c)', () => {
  const l = load(), m = interactionMatrix(l), texts = (s: ReturnType<typeof figureScene>) => s.items.flatMap(i => (i.t === 'text' ? [i.s] : []))
  it('the difference: its sign in the number and in one of two hues, readable at 4.5:1 in both themes; one-sided cells grey', () => {
    for (const p of [pal, dark]) {
      const cells = nodes(kit.matrixChart({ m, rule: 'peak', pal: p, pair: [0, 1] }).tree, 'g').filter(g => g[1]['data-cell'])
      expect(cells.map(c => nodes(c, 'text')[0][2])).toEqual(['−6.0', '+1.0', '–', '–', '–', '–'])
      // At either end of the scale too, where the colour is strongest.
      const { scale } = kit.matrixGrid({ m, rule: 'peak', pal: p, pair: [0, 1] })
      for (let t = 0; t <= 1; t += 0.05) expect(kit.contrast(scale!.at(t), p.fg)).toBeGreaterThanOrEqual(4.5)
      for (const c of cells) expect(kit.contrast(String(nodes(c, 'rect')[0][1].fill), (nodes(c, 'text')[0][1].style as { fill: string }).fill)).toBeGreaterThanOrEqual(4.5)
      expect(new Set(cells.slice(2).map(c => nodes(c, 'rect')[0][1].fill))).toEqual(new Set([p.secondary]))
    }
  })
  it('side by side: each with its own rows, the same columns, one scale', () => {
    const [a, b] = m.prints!.map(p => kit.matrixChart({ m, rule: 'peak', pal, rows: p.rows })), hi = (t: VNode) => nodes(t, 'text').map(n => n[2]).filter(x => String(x).includes('maximum'))
    expect([hi(a.tree), hi(b.tree)]).toEqual([['16.0 · maximum g(r)'], ['16.0 · maximum g(r)']])
    expect(nodes(a.tree, 'g').filter(g => g[1]['data-cell'])).toHaveLength(6)
    expect(nodes(a.tree, 'text').map(n => n[2])).toContain('S_Met')
  })
  it('its figures and CSVs say which is which', () => {
    const side = texts(figureScene(matrixFigureOf(l, 'peak', '', pal, null, { show: 'side by side', pair: [0, 1] }), 'light'))
    expect(side).toEqual(expect.arrayContaining(['sa/m', 'sb/m', 'sb/c', '10.0', '16.0 · maximum g(r)']))
    const diff = matrixFigureOf(l, 'peak', '', pal, null, { show: 'difference', pair: [0, 1] })
    expect(texts(figureScene(diff, 'light'))).toEqual(expect.arrayContaining(['maximum g(r): sa/m − sb/m', '−6.0', 'only sb/m has the selection P']))
    expect(diff.file).toBe('fingerprints_difference')
    const csv = matrixCsv(m, l, 'peak', [0, 1]).trim().split('\n').filter(x => !x.startsWith('#'))
    expect(csv).toEqual(['reference,selection,maximum g(r) in sa/m,at r (nm),maximum g(r) in sb/m,at r (nm),difference', 'H_Met,N,10,0.3,16,0.3,-6', 'H_Met,O5,4,0.3,3,0.3,1', 'H_Met,P,,,8,0.3,', 'S_Met,N,6,0.3,,,', 'S_Met,O5,2,0.3,,,', 'S_Met,P,,,,,'])
    expect(matrixCsv(m, l)).toContain('# row S_Met: sa_m_S.xvg, reference S_Met by its file, its atoms not known\n')
    expect(matrixCsv(m, l).split('\n').find(x => x.startsWith('fingerprint,'))).toBe('fingerprint,reference,selection,maximum g(r),at r (nm),first shell g(r),at r (nm)')
  })
  it('the HTML page has what the page shows, and no path', () => {
    const d = exportData({ analyses: l, structs: {}, selected: x => [x.sels[0].name], tones: {}, compare: null, matrix: 'peak', prints: { show: 'difference', pair: [0, 1] }, view: { rep: 'ball & stick', rest: 'grey', labels: true, hydrogens: true, arrange: 'side by side' }, by: 'gmx-cypher 0.1.0', theme: 'light', tokens: TOKENS, structures: false })
    expect([d.matrix!.show, d.matrix!.pair, d.matrix!.m.prints]).toEqual(['difference', [0, 1], m.prints])
    expect(exportHtml(d)).not.toContain('/data/someone')
  })
  it('two references of one name with other atoms are said where their rows stand in one matrix, not where each has its own (review)', () => {
    const as = (a: Analysis, atoms: number[]): Analysis => ({ ...a, struct: 's', ref: { name: 'H_Met', atoms, tone: 'stone' } }), of = (x: Analysis[]) => { const y = interactionMatrix(x); return Object.keys(rowNotes(x, y, [0, 1])) }
    expect(of([as(l[0], [1]), as(l[1], [2])])).toEqual(['all in one'])
    expect(of([as(l[0], [1]), as(l[2], [2]), l[1]])).toEqual(['all in one', 'side by side', 'difference'])
  })
  it('the view keeps which is shown; one saved before shows them all in one', () => {
    expect(checkView({ prints: 'difference', pair: [['file:a', 'file:c'], ['file:b']] })).toMatchObject({ prints: 'difference', pair: [['file:a', 'file:c'], ['file:b']] })
    expect(checkView({ prints: 'difference', pair: ['file:a', 'file:b'] })).toMatchObject({ pair: [['file:a'], ['file:b']] })
    for (const pair of [['a'], [['a'], []], [['a'], [1]], 'ab', null]) expect(checkView({ prints: 'x', pair })).toMatchObject({ prints: 'all in one', pair: null })
  })
})
