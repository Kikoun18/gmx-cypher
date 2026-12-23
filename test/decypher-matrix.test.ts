// The interaction matrix (R6a): the references of the RDFs compared by their selections, each cell with the RDF chart's
// own peaks. The values below were computed from the two .xvg files by a separate script, without gmx-cypher's code.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { exportData, exportHtml } from '../src/decypher/export'
import { figureScene, graphData } from '../src/core/export'
import { interactionMatrix, isRdf, matrixCsv, matrixFigureOf, matrixGroups, rowNote, rulesOf } from '../src/decypher/matrix'
import { fromFiles, fromVault, peakOf, seekShell, shellOf } from '../src/decypher/parse'
import { checkView } from '../src/decypher/state'
import { kit } from '../src/core/index'
import type { Analysis, VNode } from '../src/core/kit'
import { themeTokens } from '../src/core/tokens'
import { RUNNER } from './helpers'

const F = RUNNER + 'test/fixtures/decypher/', read = (n: string) => readFileSync(F + n, 'utf8')
const NAMES = ['9.multiwalker.gro', ...['H', 'S'].flatMap(k => ['ndx', 'run.json', 'xvg'].map(x => 'rdf_o111_Methionine_' + k + '.' + x))]
const rdfs = (): Analysis[] => { const l = fromFiles(NAMES.map(n => ({ path: n, text: read(n) }))).analyses; return l.map((a, i) => ({ ...a, label: ['Methionine_H', 'Methionine_S'][i] })) }
const TOKENS = themeTokens(readFileSync(RUNNER + 'src/tokens.json', 'utf8'), readFileSync(RUNNER + 'src/roles.json', 'utf8'))
const pal = kit.palette(false, TOKENS.light), dark = kit.palette(true, TOKENS.dark)
const nodes = (n: VNode | string, tag: string): VNode[] => (typeof n === 'string' ? [] : [...(n[0] === tag ? [n] : []), ...n.slice(2).flatMap(c => nodes(c as VNode, tag))])
const COLS = ['NH_N...S', 'NH_H...S', 'O5...S', 'O...S', 'OH_O...S', 'OH_H...S', 'CH...S', 'CH2...S', 'CH3_C...S', 'CH3_H...S', 'CH2OH_CH2...S', 'CH2OH_O...S', 'CH2OH_H...S']
// [peak g, its r, first shell g, its r], per selection.
const H = [[40.330, 0.6, 40.330479, 0.6], [24.578, 0.57, 24.577616, 0.57], [18.422, 0.54, 18.421659, 0.54], [17.536, 0.69, 17.535912, 0.69], [14.666, 0.66, 14.666159, 0.66], [14.197, 0.75, 14.197416, 0.75], [16.223, 0.57, 16.223171, 0.57], [13.343, 0.69, 13.342541, 0.69], [22.210, 0.33, 22.209999, 0.33], [17.420, 0.36, 17.420311, 0.36], [18.515, 0.42, 18.515097, 0.42], [19.989, 0.33, 19.988998, 0.33], [23.298, 0.45, 23.298306, 0.45]]
const S = [[49.998, 0.66, 21.506126, 0.45], [32.924, 0.63, 24.686792, 0.42], [22.988, 0.6, 22.988373, 0.6], [29.304, 0.51, 29.303593, 0.51], [18.098, 0.57, 18.098064, 0.57], [18.098, 0.57, 18.098064, 0.57], [17.655, 0.63, 17.654644, 0.63], [20.577, 0.63, 20.577204, 0.63], [28.629, 0.39, 28.628889, 0.39], [21.496, 0.3, 21.496174, 0.3], [28.801, 0.42, 28.801258, 0.42], [35.786, 0.39, 35.78611, 0.39], [24.687, 0.42, 24.686792, 0.42]]

describe('the interaction matrix (R6a)', () => {
  it('from the real RDF fixtures: two rows (H_Met twice, told apart), 13 columns, the values against peakOf and shellOf', () => {
    const l = rdfs(), m = interactionMatrix(l)
    expect(m.rows.map(r => r.name)).toEqual(['H_Met · Methionine_H', 'H_Met · Methionine_S'])
    expect(m.cols.map(c => c.name)).toEqual(COLS)
    ;[H, S].forEach((want, i) => want.forEach(([g, r, sg, sr], j) => {
      const c = m.cells[i][j]!, y = l[i].sels[j].y
      expect(c.peak!.g).toBeCloseTo(g, 3); expect(c.peak!.r).toBeCloseTo(r, 6)
      expect(c.shell!.g).toBeCloseTo(sg, 5); expect(c.shell!.r).toBeCloseTo(sr, 6)
      // A cell and its RDF never disagree: the same numbers, not numbers like them.
      expect(c.peak).toEqual(peakOf(l[i].x, y)); expect(c.shell).toEqual(shellOf(l[i].x, y))
    }))
    // Two references of one name with other atoms: said, with the atoms of each.
    expect(rowNote(l)).toMatch(/^two references are named H_Met with different atoms \(Methionine_H: 125-127[^)]*; Methionine_S: 123-242:17\)/)
    expect(rowNote(l.slice(0, 1))).toBeNull()
    // Atoms of files without a structure can't be compared: nothing is said of them.
    expect(rowNote(l.map(a => ({ ...a, struct: null })))).toBeNull()
  })

  it('two RDFs whose groups are as many but not the same: a column each, never by their place', () => {
    const [h, s] = rdfs(), other = { ...s, struct: null, sels: s.sels.map((g, i) => ({ ...g, name: 'x' + i, atoms: [i + 1] })) }
    expect(kit.matchGroup(h.sels[0], other, h)).toBe(other.sels[0])
    expect(matrixGroups([h, other]).cols).toHaveLength(26)
    expect(interactionMatrix([h, other]).cells[0].slice(13)).toEqual(Array(13).fill(null))
  })
  it('two groups of one name in one RDF: each has its own curve and column', () => {
    const text = '# Working dir:  /d\n@TYPE xy\n@ yaxis label "g(r)"\n@ s0 legend "A"\n@ s1 legend "A"\n0 0 0\n0.3 5 2\n0.6 1 1\n', rec = JSON.stringify({ job: 'j', groups: [{ index: 0, role: 'reference', name: 'R', atoms: '1' }, { index: 1, role: 'selection', name: 'A', atoms: '2' }, { index: 2, role: 'selection', name: 'A', atoms: '3' }] })
    const [a] = fromFiles([{ path: 'a.xvg', text }, { path: 'a.run.json', text: rec }]).analyses
    expect(a.sels.map(g => [g.name, g.atoms, g.y[1]])).toEqual([['A', [2], 5], ['A', [3], 2]])
    expect(interactionMatrix([a]).cells[0].map(c => c!.peak!.g)).toEqual([5, 2])
  })

  it('columns: the same group of another RDF by its atoms on the same structure or its name, never by its place; what an RDF lacks is empty', () => {
    const [h, s] = rdfs(), renamed = { ...s, sels: [{ ...s.sels[1], name: 'other name' }, s.sels[0], { ...s.sels[2], name: 'only here', atoms: [1] }] }
    const m = interactionMatrix([h, renamed])
    expect(m.cols.map(c => c.name)).toEqual([...COLS, 'only here'])
    expect(m.cells[1].map(c => c && c.peak!.g)).toEqual([s.sels[0].peak!.g, s.sels[1].peak!.g, ...Array(11).fill(null), s.sels[2].peak!.g])
    expect(m.cells[0][13]).toBeNull()
  })

  it('a vault RDF without groups fills its cells; other results, and a dropped cumulative number, are no row', () => {
    const [h] = rdfs(), v = fromVault({ id: 'vault:p/r/a', title: 'M × o111', label: 'M × o111 · 1', source: 'vault', curves: [{ label: 'O5...S', text: read('rdf_o111_Methionine_H.xvg'), xCol: 1, yCol: 4, xScale: 1 }], record: null, struct: null, structNote: 'no record' })
    const m = interactionMatrix([h, v])
    // Its file's header names the reference (R6c), here H_Met too.
    expect(m.rows[1].name).toBe('H_Met · M × o111 · 1')
    expect(m.cells[1][2]!.peak).toEqual(h.sels[2].peak)
    const file = (name: string, text: string) => fromFiles([{ path: name, text }]).analyses[0]
    const cn = readFileSync(RUNNER + 'test/fixtures/gmx-2025.4/rdf_nvt_cn.xvg', 'utf8')
    expect([h, v, file('a_cn.xvg', cn), { ...h, plot: { y: 'data' as const, rule: null } }, { ...h, sels: [] }, file('b.dat', '1 2\n2 3\n')].map(isRdf)).toEqual([true, true, false, false, false, false])
  })

  it('its CSV: every value and its r at full precision, the rows\' RDFs named', () => {
    const l = rdfs(), csv = matrixCsv(interactionMatrix(l), l).trim().split('\n'), rows = csv.filter(x => !x.startsWith('#'))
    expect(rows[0]).toBe('reference,selection,maximum g(r),at r (nm),first shell g(r),at r (nm)')
    expect(rows).toHaveLength(27)
    expect(rows[3]).toBe('H_Met · Methionine_H,O5...S,18.421659,0.54,18.421659,0.54')
    expect(csv.filter(x => x.startsWith('# row'))).toEqual(['# row H_Met · Methionine_H: rdf_o111_Methionine_H.xvg, reference H_Met, 24 atoms', '# row H_Met · Methionine_S: rdf_o111_Methionine_S.xvg, reference H_Met, 8 atoms'])
  })
})

describe('the first shell sought between two distances (T343)', () => {
  const l = rdfs().map(a => seekShell(a, { from: 0, to: 0.24 })), m = interactionMatrix(l)
  it('a cell, its words, the CSV and the figure all name the range beside the first shell; the maximum is untouched', () => {
    expect(m.cells[0][2]).toEqual({ peak: { r: 0.54, g: 18.421659 }, shell: { r: 0.24, g: 2.517903 }, number: null })
    expect(kit.matrixWords(m, 0, 2)).toBe('H_Met · Methionine_H × O5...S: maximum g(r) 18.42 at r = 0.540 nm · first shell (0–0.24 nm) 2.52 at 0.240 nm')
    expect(kit.matrixWords(m, 1, 0)).toMatch(/no first shell: g\(r\) never rises above 1 \(0–0.24 nm\)$/)
    expect(matrixCsv(m, l)).toContain('# first shell: sought in r 0–0.24 nm\n')
    const said = (rule: 'peak' | 'shell') => figureScene(matrixFigureOf(l, rule, '', pal), 'light').items.flatMap(i => (i.t === 'text' ? [i.s] : [])).filter(x => x.includes('0–0.24 nm'))
    expect([said('peak'), said('shell')]).toEqual([[], ['first shell (0–0.24 nm) g(r) of 2 RDFs', '15.1 · first shell (0–0.24 nm) g(r)']])
  })
  it('the HTML page keeps it; a curve\'s mark names it in a figure\'s legend; an axis that is not in nm has no such range', () => {
    const d = exportData({ analyses: l, structs: {}, selected: a => [a.sels[2].name], tones: {}, compare: null, matrix: 'shell', view: { rep: 'ball & stick', rest: 'grey', labels: true, hydrogens: true, arrange: 'side by side' }, by: 'gmx-cypher 0.1.0', theme: 'light', tokens: TOKENS, structures: false })
    expect([d.matrix!.m.shellIn, d.analyses[0].shellIn]).toEqual(['0–0.24 nm', '0–0.24 nm'])
    const curves = kit.buildCurves({ focus: l[0], plotted: [l[0]], selected: ['O5...S'], colorBy: 'group', pal, tones: {} })
    expect(graphData({ file: 'f', title: 't', xlabel: 'r (nm)', ylabel: 'g(r)', curves, marks: 'both' }, 'light').pins!.marks.map(p => p.curve.split(' · ').pop())).toEqual(['maximum', 'first shell (0–0.24 nm)'])
    const ps = { ...rdfs()[0], xlabel: 'Time (ps)' }
    expect(seekShell(ps, { from: 0, to: 0.24 })).toBe(ps)
  })
})

describe('the coordination number at one r (T344)', () => {
  const D = RUNNER + 'test/fixtures/gmx-2025.4/', g = (n: string) => ({ path: n, text: readFileSync(D + n, 'utf8') })
  const a = fromFiles([g('rdf_nvt.xvg'), g('rdf_nvt_cn.xvg')]).analyses.find(x => x.title === 'rdf_nvt.xvg')!, m = interactionMatrix([a], 0.35)
  it('gmx\'s own n(r) at that r, on the line its chart draws between two of its points; nothing past its end', () => {
    // The fixture's lines at 0.350 and 0.352 nm: 0.929 and 1.024 (water), 0.286 and 0.302 (sodium).
    expect(m.cells[0].map(c => c!.number)).toEqual([{ r: 0.35, g: 0.929 }, { r: 0.35, g: 0.286 }])
    expect(interactionMatrix([a], 0.351).cells[0][0]!.number!.g).toBeCloseTo((0.929 + 1.024) / 2, 9)
    expect(interactionMatrix([a], 5).cells[0][0]!.number).toBeNull()
    expect(kit.matrixWords(m, 0, 0)).toBe('sulfur × water_O: maximum g(r) 6.41 at r = 0.374 nm · first shell 6.41 at 0.374 nm · coordination number 0.929 at r = 0.35 nm')
    const csv = matrixCsv(m, [a]).trim().split('\n').filter(l => !l.startsWith('#'))
    expect(csv).toEqual(['reference,selection,maximum g(r),at r (nm),first shell g(r),at r (nm),coordination number,at r (nm)', 'sulfur,water_O,6.412606,0.374,6.412606,0.374,0.929,0.35', 'sulfur,sodium,36.625538,0.304,36.625538,0.304,0.286,0.35'])
  })
  it('offered only where -cn was written; until an r is set, the cells are empty and it is said', () => {
    expect([rulesOf([a]), rulesOf(rdfs())]).toEqual([['peak', 'shell', 'number'], ['peak', 'shell']])
    const none = interactionMatrix([a])
    expect(none.cells[0].map(c => c!.number)).toEqual([null, null])
    expect(kit.matrixHint(none, 'number', ', press it to open it')).toContain('type the r')
    // The HTML page has no field to type it in.
    expect(kit.matrixHint(none, 'number')).toBe('no r was set for the coordination number, so its cells are empty')
    const texts = figureScene(matrixFigureOf([a], 'number', '', pal, 0.35), 'light').items.flatMap(i => (i.t === 'text' ? [i.s] : []))
    expect(texts).toEqual(expect.arrayContaining(['coordination number at r = 0.35 nm of 1 RDF', '0.93', '0.29', '0.93 · coordination number at r = 0.35 nm']))
    expect(checkView({ matrix: 'number', matrixR: 0.35 })).toMatchObject({ matrix: 'number', matrixR: 0.35 })
    expect(checkView({ matrixR: -1 })).toMatchObject({ matrix: 'peak', matrixR: null })
  })
  it('the HTML page has what the page shows: it at the r set, and empty cells without one or past the curves\' end', () => {
    const of = (matrixR: number | null) => exportData({ analyses: [a], structs: {}, selected: x => [x.sels[0].name], tones: {}, compare: null, matrix: 'number', matrixR, view: { rep: 'ball & stick', rest: 'grey', labels: true, hydrogens: true, arrange: 'side by side' }, by: 'gmx-cypher 0.1.0', theme: 'light', tokens: TOKENS, structures: false }).matrix!
    expect([of(0.35).rule, of(0.35).m.cells[0][0]!.number, of(null).rule]).toEqual(['number', { r: 0.35, g: 0.929 }, 'number'])
    expect([of(99).rule, of(99).m.cells[0][0]!.number, of(99).m.numberAt]).toEqual(['number', null, 99])
  })
})

describe('the matrix drawn (R6a): the page, the HTML page and the figures', () => {
  const m = interactionMatrix(rdfs())
  it('a cell per value on the ordered ramp from 0 to the highest, read out in words; its number reads at 4.5:1 in both themes', () => {
    for (const p of [pal, dark]) {
      const out = kit.matrixChart({ m, rule: 'peak', pal: p, at: [0, 2], open: [1, 0] }), cells = nodes(out.tree, 'g').filter(g => g[1]['data-cell'])
      expect(cells).toHaveLength(26)
      for (const c of cells) {
        const [rect] = nodes(c, 'rect'), [text] = nodes(c, 'text')
        expect(kit.contrast(String(rect[1].fill), (text[1].style as { fill: string }).fill)).toBeGreaterThanOrEqual(4.5)
      }
      expect(nodes(cells[2], 'text')[0][2]).toBe('18.4')
      expect(cells[2][1]['aria-label']).toBe('H_Met · Methionine_H × O5...S: maximum g(r) 18.42 at r = 0.540 nm · first shell 18.42 at 0.540 nm')
      expect(cells.map(c => c[1]['aria-pressed']).filter(x => x === 'true')).toHaveLength(1)
      // One stop for Tab, the arrows move among them.
      expect(cells.filter(c => c[1].tabIndex === 0)).toHaveLength(1)
    }
    expect(kit.matrixStep(m, [0, 0], { key: 'ArrowRight' })).toEqual([0, 1])
    expect(kit.matrixStep(m, [0, 0], { key: 'ArrowUp' })).toEqual([0, 0])
    expect(kit.matrixStep(m, [1, 12], { key: 'Home' })).toEqual([1, 0])
    expect(kit.matrixStep(m, [0, 0], { key: 'a' })).toBeNull()
    // With Alt, Ctrl or Meta an arrow is the browser's: back, or the end of the page.
    for (const held of ['altKey', 'ctrlKey', 'metaKey']) expect(kit.matrixStep(m, [0, 0], { key: 'ArrowRight', [held]: true })).toBeNull()
  })

  it('what a cell without a value says', () => {
    const none = { ...m, rows: [m.rows[0]], cells: [[null, { peak: null, shell: null, number: null }, { peak: { r: 0.5, g: 0.8 }, shell: null, number: null }]], cols: m.cols.slice(0, 3) }
    expect(kit.matrixWords(none, 0, 0)).toBe('H_Met · Methionine_H × NH_N...S: this RDF has no such group')
    expect(kit.matrixWords(none, 0, 1)).toBe('H_Met · Methionine_H × NH_H...S: g(r) is 0 at every r')
    expect(kit.matrixWords(none, 0, 2)).toBe('H_Met · Methionine_H × O5...S: maximum g(r) 0.80 at r = 0.500 nm · no first shell: g(r) never rises above 1')
  })

  it('a figure through the Matrix\'s writers: every name and number, nothing cut, the size asked for', () => {
    for (const theme of ['light', 'dark', 'print'] as const) for (const w of [undefined, 480]) {
      const s = figureScene({ file: 'm', title: 'Interaction matrix', matrix: m, rule: 'peak', pal: theme === 'dark' ? dark : pal }, theme, { w }), texts = s.items.flatMap(i => (i.t === 'text' ? [i] : []))
      for (const name of [...COLS, ...m.rows.map(r => r.name)]) expect(texts.some(t => t.s === name), name).toBe(true)
      expect(texts.filter(t => t.s === '18.4')).toHaveLength(1)
      expect(s.items.filter(i => i.t === 'rect' && i.fill).length).toBeGreaterThanOrEqual(26)
      expect(Math.max(...s.items.flatMap(i => (i.t === 'rect' ? [i.x + i.w] : [])))).toBeLessThanOrEqual(s.w)
    }
  })

  it('the HTML page carries it, both rules of it, and no path', () => {
    const l = rdfs(), d = exportData({ analyses: l, structs: {}, selected: a => [a.sels[0].name], tones: {}, compare: null, matrix: 'shell', view: { rep: 'ball & stick', rest: 'grey', labels: true, hydrogens: true, arrange: 'side by side' }, theme: 'light', tokens: TOKENS, structures: false, by: 'test' })
    expect(d.matrix!.rule).toBe('shell')
    expect(d.matrix!.m.rows.map(r => [r.id, r.name])).toEqual([['a1', 'H_Met · Methionine_H'], ['a2', 'H_Met · Methionine_S']])
    expect(d.matrix!.m.cells[0][2]!.peak!.g).toBeCloseTo(18.422, 3)
    expect(exportHtml(d)).not.toContain('/home/')
  })
})
