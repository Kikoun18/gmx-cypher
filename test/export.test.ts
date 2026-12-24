import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { graphScene, toPDF, toSVG } from '../../matrix/src/lib/export'
import type { SceneOpts } from '../../matrix/src/lib/exportPrefs'
import { fmtValue, parseTable } from '../../matrix/src/lib/seq'
import { graphData, resultAnalysis } from '../src/core/export'
import { rampColors } from '../src/core/ramp'
import { curvesOf, kit, TONES, type Series } from '../src/core/index'
import { themeTokens } from '../src/core/tokens'
import { exportData, exportHtml } from '../src/decypher/export'
import { csvMeta, xvgCsv } from '../src/lib/csv'
import { peaks, resultSeries } from '../src/lib/rdf'
import type { RunRecord } from '../src/lib/record'
import type { Stretch } from '../../matrix/src/lib/overlap'
import { RUNNER } from './helpers'

// Every chart exports (R6a): figures through the Matrix's own pipeline, data as CSV at gmx's own precision, any result as HTML.

const F = RUNNER + 'test/fixtures/'
const read = (f: string) => readFileSync(F + f, 'utf8')
const TOKENS = themeTokens(readFileSync(RUNNER + 'src/tokens.json', 'utf8'), readFileSync(RUNNER + 'src/roles.json', 'utf8'))
const light = kit.palette(false, TOKENS.light), dark = kit.palette(true, TOKENS.dark)
const rdfSeries = (text: string): Series[] => resultSeries(text).map((s, i) => { const p = peaks(s.points); return { label: s.label, points: s.points, tone: TONES[i % TONES.length], dash: Math.floor(i / TONES.length), peak: p.maximum, shell: p.firstShell } })

describe('SVG, PDF and PNG through the Matrix (graphScene, by import)', () => {
  const text = read('decypher/rdf_o111_Methionine_H.xvg'), series = rdfSeries(text)
  const fig = { title: 'rdf_o111_Methionine_H', file: 'rdf_o111_Methionine_H', xlabel: 'r (nm)', ylabel: 'g(r)', curves: curvesOf(series, light), marks: 'both' as const, xDigits: 3 }

  it('every curve a series in its tone, its label and its dash; the maxima pinned; g = 1 a reference line; from 0', () => {
    const g = graphData(fig, 'light')
    expect(g.series).toHaveLength(13)
    expect(g.series.map(s => s.label)).toEqual(series.map(s => s.label))
    expect(g.series[0]).toMatchObject({ color: light.hues.coral.strong, dash: undefined })
    expect(g.series[8].dash).toBe('5 4')
    expect(g.series[3].x).toEqual(series[3].points.map(p => p[0]))
    expect(g.pins!.lines).toEqual([{ axis: 'y', v: 1, label: 'g = 1' }])
    expect(g.pins!.marks.filter(m => / · maximum/.test(m.curve))).toHaveLength(series.filter(s => s.peak).length)
    // As the Matrix writes pins: the y value as the label, the rule after the curve's name (its legend: `curve · rule: y at x = r`).
    expect(g.pins!.marks.find(m => m.curve.startsWith(series[2].label + ' · maximum'))).toMatchObject({ x: series[2].peak!.r, y: series[2].peak!.g, label: fmtValue(series[2].peak!.g) })
    // A first shell apart from the maximum is a pin of its own; on the same point, one pin says both.
    const other = rdfSeries(read('decypher/rdf_o111_Methionine_S.xvg')), two = graphData({ ...fig, curves: curvesOf(other, light) }, 'light')
    const apart = other.find(s => s.peak && s.shell && s.peak.r !== s.shell.r)!, same = series.find(s => s.peak && s.shell && s.peak.r === s.shell.r)!
    expect(two.pins!.marks.filter(m => m.curve.startsWith(apart.label + ' · ')).map(m => [m.curve, m.x])).toEqual([[apart.label + ' · maximum', apart.peak!.r], [apart.label + ' · first shell', apart.shell!.r]])
    expect(g.pins!.marks.filter(m => m.curve.startsWith(same.label + ' · ')).map(m => m.curve)).toEqual([same.label + ' · maximum = first shell'])
    expect(g.domain!.lo).toBe(0)
    expect([g.xLabel, g.yLabel, g.title]).toEqual(['r (nm)', 'g(r)', 'rdf_o111_Methionine_H'])
  })

  it('the SVG: 13 curves with their dashes and colours, no external reference', () => {
    const svg = toSVG(graphScene(graphData(fig, 'light')))
    const paths = svg.match(/<path d="M[^"]*" fill="none"[^>]*>/g)!
    expect(paths).toHaveLength(13)
    expect(paths.filter(p => p.includes('stroke-dasharray="5 4"'))).toHaveLength(5)
    expect(svg).toContain('stroke="' + light.hues.sky.strong + '"')
    expect(svg.replace(' xmlns="http://www.w3.org/2000/svg"', '')).not.toMatch(/href|url\(|https?:/)
  })

  it('the dark and print themes: curves in the dark palette, or grey for print', () => {
    expect(graphData({ ...fig, curves: curvesOf(series, dark) }, 'dark').series[1].color).toBe(dark.hues.sky.strong)
    expect(graphData(fig, 'print').series[1].color).toMatch(/^#([0-9a-f]{2})\1\1$/)
  })

  it("ordered curves (R7a) keep their ramp: the theme's colour, print's even grey, and on the HTML page", () => {
    const colors = rampColors(3, TOKENS), ramped: Series[] = [0, 1, 2].map(i => ({ label: 't = ' + i, points: [[0, i], [1, i + 1]], tone: 'coral', colors: colors[i] }))
    expect(graphData({ ...fig, curves: curvesOf(ramped, light) }, 'light').series.map(s => s.color)).toEqual(colors.map(c => c.light))
    expect(graphData({ ...fig, curves: curvesOf(ramped, dark) }, 'dark').series.map(s => s.color)).toEqual(colors.map(c => c.dark))
    expect(graphData({ ...fig, curves: curvesOf(ramped, light) }, 'print').series.map(s => s.color)).toEqual(colors.map(c => c.print))
    const a = resultAnalysis({ id: 'awh', title: 'awh', sub: '', xlabel: 'x', ylabel: 'PMF (kJ/mol)', series: ramped, y: 'data', rule: 0 })!
    const d = exportData({ analyses: [a], structs: {}, selected: () => a.sels.map(g => g.name), tones: {}, compare: null, view: { rep: 'ball & stick', rest: 'grey', labels: true, hydrogens: true, arrange: 'side by side' }, theme: 'dark', tokens: TOKENS, structures: false, by: 'x' })
    expect(d.analyses[0].sels.map(g => g.colors)).toEqual(colors)
    const curves = kit.buildCurves({ focus: a, plotted: [a], selected: a.sels.map(g => g.name), colorBy: 'group', pal: dark, tones: {} })
    expect(curves.map(c => c.color)).toEqual(colors.map(c => c.dark))
  })

  it('the PDF parses: its header, one page, its trailer', async () => {
    const pdf = await toPDF(graphScene(graphData(fig, 'light'))).text()
    expect(pdf.startsWith('%PDF-1.4')).toBe(true)
    expect(pdf).toMatch(/\/Type \/Pages[^]*\/Count 1/)
    expect(pdf).toMatch(/trailer[^]*startxref\s+\d+\s+%%EOF\s*$/)
  })

  // R2 of batch 8a: what the page draws, the figure draws too (T508), where T291 to T293 had a note.
  const banded: Series[] = [{ label: 'profile', points: [[0, 0], [1, 2]], tone: 'coral', err: [0.5, 1], errFrom: '10 bootstraps' }]
  const bands: Stretch[] = [{ from: -1, to: 0.3, word: 'beyond the windows', more: 'below 0.300 nm', quiet: true }, { from: 0.4, to: 0.55, word: 'low overlap 0.031', more: 'windows 5 and 6' }, { from: 0.7, to: 0.72, word: 'no samples', bins: 1 }]
  const at = (o: object, layout?: SceneOpts) => graphData({ title: 'p', file: 'p', xlabel: 'ξ (nm)', ylabel: 'E (kJ/mol)', curves: curvesOf(banded, light), y: 'data', rule: 0, ...o }, 'light', layout)
  type Item = ReturnType<typeof graphScene>['items'][number]
  const drawn = (g: ReturnType<typeof at>, layout: SceneOpts = {}) => { const items = graphScene(g, layout).items, of = <T extends Item['t']>(t: T) => items.filter((i): i is Extract<Item, { t: T }> => i.t === t); return { of, words: of('text').map(t => t.s) } }
  it("WHAM's error band: drawn behind the curve in its colour, inside the y range, and named under the title; no note", () => {
    const g = at({}), { of, words } = drawn(g)
    expect(g.series).toMatchObject([{ label: 'profile', y: [0, 2], err: [0.5, 1], errFrom: '10 bootstraps' }])
    expect(of('shape')).toMatchObject([{ fill: light.hues.coral.strong, op: 0.18 }])
    expect(of('shape')[0].pts).toHaveLength(4)
    expect(words).toContain('the band: ± σ from 10 bootstraps · profile')
    expect([g.note, words.join()]).toEqual([undefined, expect.not.stringMatching(/not drawn|marked on the page/)])
    // From zero, the top has room for the band's upper side.
    expect(at({ y: 'zero' }).domain).toEqual({ lo: 0, hi: 3 * 1.12 })
    // Without a title there is no line under it: the note says it. Without a band, neither does.
    expect([at({}, { title: false }).sub, at({}, { title: false }).note]).toEqual([undefined, 'the band: ± σ from 10 bootstraps'])
    expect([at({ curves: curvesOf([{ ...banded[0], err: undefined }], light) }).sub, at({ sub: 'gmx wham' }).sub]).toEqual([undefined, 'gmx wham · the band: ± σ from 10 bootstraps'])
  })
  it('one curve: no legend, its name under the title; several: a legend line each', () => {
    const swatches = (g: ReturnType<typeof at>) => drawn(g).of('line').filter(l => l.sw === 3).length
    expect([swatches(at({})), swatches(at({ curves: curvesOf([...banded, { ...banded[0], label: 'other', tone: 'sky' }], light) }))]).toEqual([0, 2])
    expect(drawn(at({})).words.filter(w => /profile/.test(w))).toHaveLength(1)
  })
  it('the marked stretches: each over its x, hatched but for the quiet one, with its word; in a narrow figure the words without room go to the note', () => {
    const { of, words } = drawn(at({ bands })), marks = of('rect').filter(r => r.op === 0.12), axis = of('line').filter(l => l.sw === 2)[1], at01 = (px: number) => (px - axis.x1) / (axis.x2 - axis.x1)
    expect(marks.map(r => [at01(r.x), at01(r.x + r.w)])).toEqual([[0, 0.3], [0.4, 0.55], [0.7, 0.72]].map(b => b.map(v => expect.closeTo(v, 6))))
    expect(of('poly').filter(p => p.sw === 0.75)).toHaveLength(2)
    expect(words).toEqual(expect.arrayContaining(['beyond the windows', 'low overlap 0.031', 'no samples']))
    expect(drawn(at({ bands }, { w: 180 }), { w: 180 }).words.join(' ')).toContain('also marked: low overlap 0.031 (0.4–0.55 nm), beyond the windows')
    expect(resultAnalysis({ id: 'w', title: 'wham', sub: '', xlabel: 'ξ (nm)', ylabel: 'E (kJ/mol)', series: banded, y: 'data', rule: 0, bands })!.plot).toEqual({ y: 'data', rule: 0, bands })
  })
  it('a shared x range: the axis is that range, the curves inside it', () => {
    const g = at({ share: { x: [-1, 3] } }), line = drawn(g).of('poly').find(p => p.sw === 2)!.segs[0], axis = drawn(g).of('line').filter(l => l.sw === 2)[1]
    expect(g.xDomain).toEqual({ lo: -1, hi: 3 })
    expect(line.map(p => (p[0] - axis.x1) / (axis.x2 - axis.x1))).toEqual([expect.closeTo(0.25, 3), expect.closeTo(0.5, 3)])
  })
  it('the histograms under the profile: one figure, two plots, one x axis, both marked', () => {
    const hist: Series[] = [1, 2].map(n => ({ label: 'window ' + n, points: [[0, n], [0.5, 9], [1, 0]], tone: 'coral' as const })), under = { head: 'histograms · 2 windows', ylabel: 'count', curves: curvesOf(hist, light) }
    const g = at({ bands, under }), { of, words } = drawn(g), axes = of('line').filter(l => l.sw === 2 && l.y1 === l.y2)
    expect(axes).toHaveLength(2)
    expect([axes[0].x1, axes[0].x2]).toEqual([axes[1].x1, axes[1].x2])
    expect(words.filter(w => w === 'ξ (nm)')).toHaveLength(1)
    expect(words).toEqual(expect.arrayContaining(['E (kJ/mol)', 'count', 'Sampling · histograms · 2 windows']))
    expect([of('rect').filter(r => r.op === 0.12).length, of('poly').filter(p => p.sw === 1.6).length]).toEqual([6, 2])
  })
  it('the HTML export keeps the band: σ is in its data and on its curve', () => {
    const a = resultAnalysis({ id: 'w', title: 'wham', sub: '', xlabel: 'ξ (nm)', ylabel: 'E (kJ/mol)', series: banded, y: 'data', rule: 0 })!
    const d = exportData({ analyses: [a], structs: {}, selected: () => ['profile'], tones: {}, compare: null, view: { rep: 'ball & stick', rest: 'grey', labels: true, hydrogens: true, arrange: 'side by side' }, theme: 'light', tokens: TOKENS, structures: false, by: 'x' })
    expect(d.analyses[0].sels[0].err).toEqual([0.5, 1])
    expect(kit.buildCurves({ focus: a, plotted: [a], selected: ['profile'], colorBy: 'group', pal: light, tones: {} })[0].err).toEqual([0.5, 1])
  })

  describe("the page's ticks (T293)", () => {
    const line = (x: number[], y: number[]) => curvesOf([{ label: 'c', points: x.map((v, i) => [v, y[i]] as [number, number]), tone: 'coral' }], light)
    const at = (o: object) => graphData({ title: 't', file: 'f', xlabel: 'r (nm)', ylabel: 'E (kJ/mol)', curves: line([0.03, 1.72], [-10, 2]), y: 'data', rule: 0, ...o }, 'light')
    const grid = (g: ReturnType<typeof at>, layout: SceneOpts = {}) => { const { items } = graphScene(g, layout); return { words: items.flatMap(i => (i.t === 'text' ? [i.s] : [])), up: items.filter(i => i.t === 'line' && i.sw === 1 && i.x1 === i.x2).length } }
    it("its ticks at the page's steps, written as on the page, with the light lines halfway between", () => {
      const { words, up } = grid(at({ steps: { nm: 0.1, 'kJ/mol': 2.5 } }))
      expect(words).toEqual(expect.arrayContaining(['-10.0', '-7.5', '-5.0', '-2.5', '0.0', '0.1', '0.2', '1.6', '1.7']))
      expect(up).toBe(17 + 17)
    })
    it("the page's steps are the chart's own: what it drew is what the figure gets", () => {
      const curves = line([0.03, 1.72], [-10, 2]), drawn = (W: number) => kit.chart({ W, H: 300, curves, grid: curves[0].x, xlabel: 'r (nm)', ylabel: 'E (kJ/mol)', hover: null, marks: 'none', pal: light, y: 'data', rule: 0 }).geom.steps
      expect([drawn(1000), drawn(300)]).toEqual([{ x: 0.1, y: 2 }, { x: 0.5, y: 2 }])
      expect(grid(at({ steps: { nm: drawn(300).x } })).words.filter(w => /^[01]\.\d$/.test(w))).toEqual(['0.5', '1.0', '1.5'])
    })
    it('labels that would meet are left out, their lines kept', () => {
      const wide = grid(at({ steps: { nm: 0.02 } })), small = grid(at({ steps: { nm: 0.1 } }), { w: 300, h: 300 }), labels = (g: ReturnType<typeof grid>) => g.words.filter(w => /^[01]\.\d+$/.test(w))
      expect([wide.up, labels(wide).length]).toEqual([85 + 84, 8])
      expect([small.up, labels(small).length < 17]).toEqual([17 + 17, true])
    })
    it('one point: its own tick', () => {
      expect(grid(graphData({ title: 't', file: 'f', xlabel: 'time (ps)', ylabel: 'E (kJ/mol)', curves: line([5], [3]), y: 'data', rule: null }, 'light')).words).toContain('5')
    })
    it("a step that doesn't suit the figure's range, or none: about as many ticks as the page would have", () => {
      for (const steps of [undefined, { nm: 0.001, 'kJ/mol': 0.01 }, { nm: 5, 'kJ/mol': 50 }]) expect(grid(at({ steps })).words).toEqual(expect.arrayContaining(['0.1', '0.2', '0.3', '-9', '-10']))
    })
  })
})

describe('CSV: every point as gmx wrote it, under one header of names and units, after where it came from', () => {
  const record = JSON.parse(read('decypher/rdf_o111_Methionine_H.run.json')) as RunRecord
  const fields = (text: string) => text.split('\n').filter(l => l.trim() && !/^[#@]/.test(l)).map(l => l.trim().split(/\s+/))
  const rows = (csv: string) => csv.split('\n').filter(l => l && !l.startsWith('#')).map(l => l.split(','))

  it("round trip: the xvg's every field, digit for digit", () => {
    for (const f of ['decypher/rdf_o111_Methionine_H.xvg', 'gmx-2025.4/energy-potential.xvg', 'r9/rmsf/rmsf_nvt.xvg', 'wham/out/histo.xvg']) {
      const text = read(f), t = parseTable(text), n = t.cols.length - 1
      const csv = xvgCsv(Array.from({ length: n }, (_, j) => ({ text, col: j + 1, name: 'c' + j })), t.head.xLabel, t.head.yLabel, {})
      const [head, ...body] = rows(csv)
      expect(head).toHaveLength(n + 1)
      expect(body).toEqual(fields(text).map(r => r.slice(0, n + 1)))
      body.forEach((r, i) => r.forEach((v, j) => expect(Number(v)).toBe(t.cols[j][i])))
    }
  })

  it('the header: the x label with its unit, then each curve named, with the y unit when there is one', () => {
    const text = read('gmx-2025.4/energy-potential.xvg')
    expect(xvgCsv([{ text, col: 1, name: 'Bond' }, { text, col: 2, name: 'Potential, total' }], 'time (ps)', 'kJ/mol', {}).split('\n')[0]).toBe('time (ps),Bond (kJ/mol),"Potential, total (kJ/mol)"')
    expect(rows(xvgCsv([{ text: read('decypher/rdf_o111_Methionine_H.xvg'), col: 1, name: 'NH_N...S' }], 'r (nm)', 'g(r)', {}))[0]).toEqual(['r (nm)', 'NH_N...S'])
  })

  it("curves from several files (AWH's frames) share one x column when their x is the same, else each keeps its own", () => {
    const a = read('awh/out/awh_t0.xvg'), b = read('awh/out/awh_t20.xvg')
    expect(rows(xvgCsv([{ text: a, col: 1, name: 't = 0 ps' }, { text: b, col: 1, name: 't = 20 ps' }], 'x', 'PMF (kJ/mol)', {}))[0]).toEqual(['x', 't = 0 ps (kJ/mol)', 't = 20 ps (kJ/mol)'])
    const short = 'a\n1 5\n2 6\n', long = '1 7\n2 8\n3 9\n'
    expect(rows(xvgCsv([{ text: short, col: 1, name: 'a' }, { text: long, col: 1, name: 'b' }], 't (ps)', 'y', {}))).toEqual([['t (ps) · a', 'a', 't (ps) · b', 'b'], ['1', '5', '1', '7'], ['2', '6', '2', '8'], ['', '', '3', '9']])
  })

  it('# lines: the command, the gmx version, the record, the source with its SHA-256, each group label → gmx name and atoms', () => {
    const meta = csvMeta(record, '/home/me/sims/o111/rdf_o111_Methionine_H.run.json', 'rdf_o111_Methionine_H.xvg', g => g.name)
    const csv = xvgCsv([{ text: read('decypher/rdf_o111_Methionine_H.xvg'), col: 1, name: 'NH_N...S' }], 'r (nm)', 'g(r)', meta)
    const notes = csv.split('\n').filter(l => l.startsWith('#'))
    expect(notes[0]).toMatch(/^# command: gmx_mpi rdf -f 9\.multiwalker\.xtc .* -ref 'group 0' -sel 'group 1' 'group 2' /)
    expect(notes).toContain('# directory: ' + record.command.cwd)
    expect(notes).toContain('# gmx: ' + record.gmx.version)
    expect(notes).toContain('# record: /home/me/sims/o111/rdf_o111_Methionine_H.run.json')
    const xvg = record.outputs.find(o => o.path.endsWith('rdf_o111_Methionine_H.xvg'))!
    expect(notes).toContain('# source: rdf_o111_Methionine_H.xvg sha256 ' + xvg.sha256)
    expect(notes).toContain('# group ' + record.groups[0].name + ': gmx name ' + record.groups[0].name + ', atoms ' + record.groups[0].atoms)
  })
})

describe('any result as the interactive HTML page', () => {
  it('a result that is not an RDF keeps its own y range and rule on the page', () => {
    const text = read('gmx-2025.4/energy-potential.xvg'), series: Series[] = resultSeries(text).map((s, i) => ({ label: s.label, points: s.points, tone: TONES[i] }))
    const a = resultAnalysis({ id: 'energy', title: 'energy_rerun', sub: 'gmx energy', xlabel: 'time (ps)', ylabel: 'kJ/mol', series, y: 'data', rule: 0 })!
    expect(a.sels.map(s => s.name)).toEqual(series.map(s => s.label))
    expect(a.x).toEqual(series[0].points.map(p => p[0]))
    expect(a.plot).toEqual({ y: 'data', rule: 0 })
    const d = exportData({ analyses: [a], structs: {}, selected: () => a.sels.map(s => s.name), tones: {}, compare: null, view: { rep: 'ball & stick', rest: 'grey', labels: true, hydrogens: true, arrange: 'side by side' }, theme: 'light', tokens: TOKENS, structures: false, by: 'gmx-cypher' })
    expect(d.analyses[0].plot).toEqual({ y: 'data', rule: 0 })
    expect(exportHtml(d)).toContain('"plot":{"y":"data","rule":0}')
  })

  it('curves on different grids make no page: said, not drawn wrong', () => {
    expect(resultAnalysis({ id: 'x', title: 't', sub: '', xlabel: 'x', ylabel: 'y', series: [{ label: 'a', points: [[0, 1], [1, 2]], tone: 'coral' }, { label: 'b', points: [[0, 1]], tone: 'sky' }] })).toBeNull()
  })
})
