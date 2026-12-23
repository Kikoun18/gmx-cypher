// The interaction matrix (R6a): the references of the RDFs compared by their selections, each cell with the RDF chart's
// own peaks. The values below were computed from the two .xvg files by a separate script, without gmx-cypher's code.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { exportData, exportHtml } from '../src/decypher/export'
import { figureScene } from '../src/core/export'
import { interactionMatrix, isRdf, matrixCsv, rowNote } from '../src/decypher/matrix'
import { fromFiles, fromVault, peakOf, shellOf } from '../src/decypher/parse'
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
const H = [[40.330, 0.6, 17.921772, 0.45], [24.578, 0.57, 11.198771, 0.36], [18.422, 0.54, 2.517903, 0.24], [17.536, 0.69, 2.799693, 0.36], [14.666, 0.66, 1.258952, 0.24], [14.197, 0.75, 2.235876, 0.18], [16.223, 0.57, 4.378962, 0.24], [13.343, 0.69, 12.327682, 0.21], [22.210, 0.33, 8.061066, 0.3], [17.420, 0.36, 7.305293, 0.21], [18.515, 0.42, 2.739485, 0.21], [19.989, 0.33, 9.949988, 0.27], [23.298, 0.45, 6.294758, 0.24]]
const S = [[49.998, 0.66, 14.314445, 0.39], [32.924, 0.63, 14.314445, 0.39], [22.988, 0.6, 11.993401, 0.33], [29.304, 0.51, 8.399077, 0.36], [18.098, 0.57, 2.418319, 0.3], [18.098, 0.57, 15.107418, 0.24], [17.655, 0.63, 7.786947, 0.27], [20.577, 0.63, 6.045798, 0.3], [28.629, 0.39, 6.663, 0.33], [21.496, 0.3, 9.949988, 0.27], [28.801, 0.42, 4.974994, 0.27], [35.786, 0.39, 9.994499, 0.33], [24.687, 0.42, 12.091597, 0.3]]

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
    expect(m.rows[1].name).toBe('M × o111 · 1')
    expect(m.cells[1][2]!.peak).toEqual(h.sels[2].peak)
    const file = (name: string, text: string) => fromFiles([{ path: name, text }]).analyses[0]
    const cn = readFileSync(RUNNER + 'test/fixtures/gmx-2025.4/rdf_nvt_cn.xvg', 'utf8')
    expect([h, v, file('a_cn.xvg', cn), { ...h, plot: { y: 'data' as const, rule: null } }, { ...h, sels: [] }, file('b.dat', '1 2\n2 3\n')].map(isRdf)).toEqual([true, true, false, false, false, false])
  })

  it('its CSV: every value and its r at full precision, the rows\' RDFs named', () => {
    const l = rdfs(), csv = matrixCsv(interactionMatrix(l), l).trim().split('\n'), rows = csv.filter(x => !x.startsWith('#'))
    expect(rows[0]).toBe('reference,selection,maximum g(r),at r (nm),first shell g(r),at r (nm)')
    expect(rows).toHaveLength(27)
    expect(rows[3]).toBe('H_Met · Methionine_H,O5...S,18.422,0.54,2.517903,0.24'.replace('18.422', String(l[0].sels[2].peak!.g)))
    expect(csv.filter(x => x.startsWith('# row'))).toEqual(['# row H_Met · Methionine_H: rdf_o111_Methionine_H.xvg, reference H_Met, 24 atoms', '# row H_Met · Methionine_S: rdf_o111_Methionine_S.xvg, reference H_Met, 8 atoms'])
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
      expect(cells[2][1]['aria-label']).toBe('H_Met · Methionine_H × O5...S: maximum g(r) 18.42 at r = 0.540 nm · first shell 2.52 at 0.240 nm')
      expect(cells.map(c => c[1]['aria-pressed']).filter(x => x === 'true')).toHaveLength(1)
      // One stop for Tab, the arrows move among them.
      expect(cells.filter(c => c[1].tabIndex === 0)).toHaveLength(1)
    }
    expect(kit.matrixStep(m, [0, 0], 'ArrowRight')).toEqual([0, 1])
    expect(kit.matrixStep(m, [0, 0], 'ArrowUp')).toEqual([0, 0])
    expect(kit.matrixStep(m, [1, 12], 'Home')).toEqual([1, 0])
    expect(kit.matrixStep(m, [0, 0], 'a')).toBeNull()
  })

  it('what a cell without a value says', () => {
    const none = { ...m, rows: [m.rows[0]], cells: [[null, { peak: null, shell: null }, { peak: { r: 0.5, g: 0.8 }, shell: null }]], cols: m.cols.slice(0, 3) }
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
