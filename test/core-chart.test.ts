import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { parseTable } from '../../matrix/src/lib/seq'
import { curvesOf, kit, TONES, type Series } from '../src/core/index'
import type { Place, VNode } from '../src/core/kit'
import { themeTokens } from '../src/core/tokens'
import { resultSeries } from '../src/lib/rdf'
import { parseHistograms, type Interval } from '../src/lib/wham'
import { RUNNER } from './helpers'

// Every chart drawn by the core (R5c): result views and (de)Cypher alike, the numbers unchanged on the way.

const F = RUNNER + 'test/fixtures/'
const read = (f: string) => readFileSync(F + f, 'utf8')
const TOKENS = themeTokens(readFileSync(RUNNER + 'src/tokens.json', 'utf8'), readFileSync(RUNNER + 'src/roles.json', 'utf8'))
const pal = kit.palette(false, TOKENS.light)
/** Every node of a chart tree with its tag. */
const nodes = (n: VNode | string, tag: string): VNode[] => (typeof n === 'string' ? [] : [...(n[0] === tag ? [n] : []), ...n.slice(2).flatMap(c => nodes(c as VNode, tag))])
const texts = (n: VNode) => nodes(n, 'text').map(t => t[2])
const one = (x: number[], y: number[], extra: Partial<Series> = {}) => curvesOf([{ label: 'c', points: x.map((v, i) => [v, y[i]]), tone: 'coral', ...extra }], pal)[0]
const base = { W: 600, H: 300, xlabel: 'x', ylabel: 'y', hover: null, marks: 'none' as const, pal }

describe("the numbers don't move: every result kind through the core", () => {
  const KINDS: [string, string[]][] = [
    ['rdf', ['gmx-2025.4/rdf_nvt.xvg', 'gmx-2025.4/rdf_nvt_cn.xvg', 'decypher/rdf_o111_Methionine_H.xvg']],
    ['energy', ['gmx-2025.4/energy-potential.xvg']],
    ['awh', ['awh/out/awh_t0.xvg', 'awh/out/awh_t20.xvg']],
    ['wham', ['wham/out/profile.xvg', 'wham/out/histo.xvg', 'wham/out/bsres.xvg']],
    ['distance', ['distance/com/distance_nvt.xvg', 'distance/com/distance_nvt_hist.xvg', 'distance/pairs/distance_nvt.xvg']],
    ['hbond', ['hbond/new/hbond_nvt.xvg', 'hbond/legacy/hbond_nvt.xvg', 'hbond/legacy/hbond_nvt_dist.xvg', 'hbond/legacy/hbond_nvt_ang.xvg']],
    ['rms', ['r9/rms/rmsd_nvt.xvg', 'r9/rms-nofit/rmsd_nvt.xvg']],
    ['rmsf', ['r9/rmsf/rmsf_nvt.xvg', 'r9/rmsf-res/rmsf_nvt.xvg']],
    ['gyrate', ['r9/gyrate/gyrate_nvt.xvg', 'r9/gyrate-legacy/gyrate_nvt.xvg']],
    ['mindist', ['r9/mindist/mindist_nvt.xvg', 'r9/mindist/mindist_nvt_numcont.xvg']],
  ]
  for (const [kind, files] of KINDS) {
    it(kind + ': every point of every column as gmx wrote it, its name, and one vertex each in the drawing', () => {
      for (const f of files) {
        const text = read(f), t = parseTable(text), series = resultSeries(text)
        const curves = curvesOf(series.map((s, i) => ({ label: s.label, points: s.points, tone: TONES[i % TONES.length] })), pal)
        expect(curves.length, f).toBeGreaterThan(0)
        expect(curves.map(c => c.name)).toEqual(series.map(s => s.label))
        curves.forEach((c, j) => {
          const keep = t.cols[0].map((x, i) => Number.isFinite(x) && Number.isFinite(t.cols[j + 1][i]))
          expect(c.x, f).toEqual(t.cols[0].filter((_, i) => keep[i]))
          expect(c.y, f).toEqual(t.cols[j + 1].filter((_, i) => keep[i]))
        })
        const { tree } = kit.chart({ ...base, curves, grid: curves[0].x, xlabel: t.head.xLabel, ylabel: t.head.yLabel, y: 'data', rule: null })
        const paths = nodes(tree, 'path').filter(p => p[1].key === 'p')
        expect(paths.map(p => String(p[1].d).split(/[ML]/).length - 1), f).toEqual(curves.map(c => c.x.length))
      }
    })
  }

  it("wham's histograms: the windows drawn are the file's columns", () => {
    const text = read('wham/out/histo.xvg'), t = parseTable(text), h = parseHistograms(text)
    const curves = curvesOf(h.windows.map((c, j) => ({ label: 'window ' + (j + 1), points: h.x.map((x, i) => [x, c[i]] as [number, number]), tone: TONES[j % TONES.length] })), pal)
    expect(curves).toHaveLength(t.cols.length - 1)
    curves.forEach((c, j) => { expect(c.x).toEqual(t.cols[0]); expect(c.y).toEqual(t.cols[j + 1]) })
  })
})

describe('the core chart serves every result (R5c)', () => {
  it("a signed quantity: the data's own y range, the zero rule inside it, no g = 1", () => {
    const { tree, geom } = kit.chart({ ...base, curves: [one([0, 1, 2, 3], [-12, -3, 0, 5])], grid: [0, 1, 2, 3], y: 'data', rule: 0 })
    expect(geom.y0).toBeLessThan(-12)
    expect(geom.y1).toBeGreaterThan(5)
    expect(nodes(tree, 'line').filter(l => l[1].key === 'rule')).toHaveLength(1)
    const above = kit.chart({ ...base, curves: [one([0, 1], [3, 4])], grid: [0, 1], y: 'data', rule: 0 })
    expect(above.geom.y0).toBeGreaterThan(0)
    expect(nodes(above.tree, 'line').filter(l => l[1].key === 'rule')).toHaveLength(0)
  })

  it('g(r) from 0 with its g = 1 line (the default); a count from 0 without one', () => {
    const rdf = kit.chart({ ...base, curves: [one([0.1, 0.2, 0.3], [0, 2.5, 1])], grid: [0.1, 0.2, 0.3] })
    expect(rdf.geom.y0).toBe(0)
    expect(nodes(rdf.tree, 'line').filter(l => l[1].key === 'rule')).toHaveLength(1)
    const count = kit.chart({ ...base, curves: [one([0, 1, 2], [40, 52, 47])], grid: [0, 1, 2], y: 'zero', rule: null })
    expect(count.geom.y0).toBe(0)
    expect(count.geom.y1).toBeGreaterThan(52)
    expect(nodes(count.tree, 'line').filter(l => l[1].key === 'rule')).toHaveLength(0)
  })

  it("curves are clipped to the plot: one reaching past the leading curve's range stays inside", () => {
    const lead = one([0, 1, 2], [1, 2, 1]), long = { ...one([0, 1, 2, 3, 4], [1, 3, 2, 1, 9]), key: 'long' }
    const { tree, geom } = kit.chart({ ...base, curves: [lead, long], grid: lead.x, id: 'plot-1' })
    const [clip] = nodes(tree, 'clipPath'), [rect] = nodes(clip, 'rect')
    expect(clip[1].id).toBe('plot-1')
    expect([rect[1].x, rect[1].y, rect[1].width, rect[1].height]).toEqual([geom.m.l, geom.m.t, geom.iw, geom.ih])
    const clipped = nodes(tree, 'g').filter(g => g[1].clipPath === 'url(#plot-1)')
    expect(clipped.flatMap(g => nodes(g, 'path')).filter(p => p[1].key === 'p')).toHaveLength(2)
    expect(geom.x1).toBe(4)
  })

  it("an error band (WHAM's bootstrap): a filled path around the curve, inside the y range", () => {
    const c = one([0, 1, 2], [0, 5, 2], { err: [0.5, 1, 3] })
    const { tree, geom } = kit.chart({ ...base, curves: [c], grid: c.x, y: 'data', rule: 0 })
    const band = nodes(tree, 'path').filter(p => p[1].key === 'band')
    expect(band).toHaveLength(1)
    expect(band[0][1].fill).toBe(c.color)
    expect(geom.y1).toBeGreaterThan(6)
    expect(geom.y0).toBeLessThan(-0.5)
  })

  it('axis labels keep their case: data names and units are not shouted (contract §2a)', () => {
    const { tree } = kit.chart({ ...base, curves: [one([0, 1], [1, 2])], grid: [0, 1], xlabel: 'ξ (nm)', ylabel: 'E (kJ/mol)', y: 'data', rule: null })
    expect(texts(tree)).toContain('ξ (nm)')
    expect(texts(tree)).toContain('E (kJ/mol)')
  })

  it("a maximum's label is written at the x values' own precision: an atom number, an r", () => {
    const atoms = one([1, 2, 5, 9], [0.1, 0.4, 0.2, 0.3], { peak: { r: 2, g: 0.4 } })
    expect(texts(kit.chart({ ...base, curves: [atoms], grid: atoms.x, marks: 'maximum', y: 'data', rule: null }).tree)).toContain('2')
    const rdf = one([0.372, 0.374, 0.376], [1, 6.4, 2], { peak: { r: 0.374, g: 6.4 } })
    expect(texts(kit.chart({ ...base, curves: [rdf], grid: rdf.x, marks: 'maximum' }).tree)).toContain('0.374')
  })

  it("the readout's heading takes the unit from the x label, with what follows it left out (AWH's ξ, R7c)", () => {
    const { geom } = kit.chart({ ...base, curves: [one([0.3, 0.35], [0, 1])], grid: [0.3, 0.35], y: 'data', rule: 0 })
    expect(kit.readoutTitle(geom, 'ξ (nm) · pull coordinate 1, distance', 'PMF (kJ/mol)', 0.35)).toBe('PMF (kJ/mol) at ξ = 0.35 nm')
    expect(kit.readoutTitle(geom, 'r (nm)', 'g(r)', 0.3)).toBe('g(r) at r = 0.30 nm')
    expect(kit.readoutTitle(geom, 'atom', 'RMSF (nm)', 0.3)).toBe('RMSF (nm) at atom = 0.30')
  })

  it('the hover reads the nearest point, on an uneven x too (atom numbers)', () => {
    const x = [1, 2, 5, 9], y = [10, 20, 50, 90], c = one(x, y)
    expect(kit.valAt(x, y, 4.4)).toBe(50)
    expect(kit.valAt(x, y, 3.4)).toBe(20)
    expect(kit.valAt(x, y, 100)).toBe(90)
    const { geom } = kit.chart({ ...base, curves: [c], grid: x, y: 'data', rule: null })
    const at = (v: number) => geom.m.l + ((v - geom.x0) / (geom.x1 - geom.x0)) * geom.iw
    expect(kit.hoverX(geom, at(6.9))).toBe(5)
    expect(kit.hoverX(geom, at(7.1))).toBe(9)
  })
})

describe('the readout of curves over different ranges (review)', () => {
  // As an AWH PMF beside an umbrella one: neither has points everywhere the other does.
  const a = { ...one([0.3, 0.4, 0.5, 0.6, 0.7, 0.8], [1, 2, 3, 4, 5, 6]), key: 'a' }, b = { ...one([0.25, 0.35, 0.45, 0.55, 0.65], [-1, -2, -3, -4, -5]), key: 'b' }
  const at = (r: number) => kit.hoverRows([a, b], r).map(x => [x.curve.key, x.v])
  it('gives no value where a curve has no point, to half a step past its ends', () => {
    expect(at(0.54)).toEqual([['a', 3], ['b', -4]])
    expect(at(0.8)).toEqual([['a', 6]])
    expect(at(0.7)).toEqual([['a', 5], ['b', -5]])
    expect(at(0.24)).toEqual([['b', -1]])
    expect(kit.hoverRows([one([0.5], [1])], 0.6)).toEqual([])
    const { tree } = kit.chart({ ...base, curves: [a, b], grid: a.x, y: 'data', rule: null, hover: 0.8 })
    expect(nodes(tree, 'circle')).toHaveLength(1)
  })
  it('stops at every curve\'s points, the first one\'s where two are as near', () => {
    const { geom } = kit.chart({ ...base, curves: [a, b], grid: a.x, y: 'data', rule: null }), px = (v: number) => geom.m.l + ((v - geom.x0) / (geom.x1 - geom.x0)) * geom.iw
    expect([0.26, 0.31, 0.34, 0.79].map(v => kit.hoverX(geom, px(v)))).toEqual([0.25, 0.3, 0.35, 0.8])
    expect(kit.hoverX({ ...geom, grids: [[1, 2], [1.5, 3]], x0: 0, x1: 4 }, geom.m.l + geom.iw * 1.25 / 4)).toBe(1)
  })
})

describe('ticks and grid (R3a, T275)', () => {
  const PMF = one([0.3, 1, 2, 3.5], [-50.4, -12.5, 3, 0]), at = (o: object) => kit.chart({ ...base, W: 420, H: 300, curves: [PMF], grid: PMF.x, xlabel: 'ξ (nm)', ylabel: 'PMF (kJ/mol)', y: 'data', rule: 0, ...o })
  const lines = (t: VNode, key: string) => nodes(t, 'line').filter(l => new RegExp('^' + key + '-?[\\d.]').test(String(l[1].key))), labels = (t: VNode, key: string) => nodes(t, 'text').filter(l => new RegExp('^' + key + '-?[\\d.]').test(String(l[1].key)))
  /** The x or y labels of a chart that touch their neighbour, at 6.6 px a character and 11 px high. */
  const meet = (t: VNode, axis: 'x' | 'y') => labels(t, 't' + axis).map(l => [Number(l[1][axis]), String(l[2])] as const).sort((a, b) => a[0] - b[0])
    .filter(([p, s], i, all) => i > 0 && p - all[i - 1][0] < (axis === 'x' ? (s.length + all[i - 1][1].length) * 3.3 + 2 : 11)).map(x => x[1])

  it('about twice as many as before: 0–3.5 nm at 420 px in steps of 0.5; 0–80 kJ/mol in tens; a negative PMF through 0', () => {
    const rdf = one([0, 1, 3.5], [0, 2, 1])
    expect(labels(kit.chart({ ...base, W: 420, H: 300, curves: [rdf], grid: rdf.x }).tree, 'tx').map(t => t[2])).toEqual(['0.0', '0.5', '1.0', '1.5', '2.0', '2.5', '3.0', '3.5'])
    expect(kit.niceTicks(0, 80, 8)).toMatchObject({ ticks: [0, 10, 20, 30, 40, 50, 60, 70, 80], step: 10, decimals: 0 })
    expect(kit.niceTicks(-53, 6, 6)).toMatchObject({ ticks: [-50, -40, -30, -20, -10, 0], step: 10 })
  })
  it('steps of 2.5 where they fit, written with their decimals; whole numbers (atoms, counts) take whole steps', () => {
    expect(kit.niceTicks(0, 20, 8)).toMatchObject({ step: 2.5, decimals: 1, ticks: [0, 2.5, 5, 7.5, 10, 12.5, 15, 17.5, 20] })
    expect(kit.niceTicks(0.3, 1, 3)).toMatchObject({ step: 0.25, decimals: 2, ticks: [0.5, 0.75, 1] })
    expect(kit.niceTicks(0, 2000, 8)).toMatchObject({ step: 250, decimals: 0 })
    expect(kit.niceTicks(1, 20, 8, { whole: true })).toMatchObject({ step: 2, decimals: 0 })
    expect(kit.niceTicks(0, 3, 8, { whole: true })).toMatchObject({ step: 1, ticks: [0, 1, 2, 3] })
    expect(kit.niceTicks(0, 1e-12, 4).ticks).toEqual([0, 2.5e-13, 5e-13, 7.5e-13, 1e-12])
    // One point: its own tick, none outside the plot.
    expect(kit.niceTicks(5, 5, 8)).toMatchObject({ ticks: [5], minor: [], decimals: 0 })
    expect(kit.niceTicks(0.35, 0.35, 8)).toMatchObject({ ticks: [0.35], minor: [], decimals: 2 })
    // Read from the data: gmx order's carbons and gmx mindist's pairs of atoms.
    const count = one([1, 5, 9, 14], [0, 7, 3, 2]), t = kit.chart({ ...base, curves: [count], grid: count.x, y: 'zero', rule: null }).tree
    expect([...labels(t, 'tx'), ...labels(t, 'ty')].filter(l => String(l[2]).includes('.'))).toEqual([])
  })
  it('light minor lines halfway between the ticks, before the first and after the last too, inside the axes', () => {
    expect(kit.niceTicks(0.3, 1.2, 3)).toMatchObject({ step: 0.25, ticks: [0.5, 0.75, 1], minor: [0.375, 0.625, 0.875, 1.125] })
    const { tree, geom } = at({}), minor = lines(tree, 'mx'), major = lines(tree, 'gx')
    expect(minor.length).toBeGreaterThanOrEqual(major.length - 1)
    for (const l of [...minor, ...lines(tree, 'my')]) expect([l[1].stroke, Number(l[1].strokeOpacity) < 1]).toEqual([pal.border, true])
    expect(minor.every(l => Number(l[1].x1) > geom.m.l && Number(l[1].x1) < geom.m.l + geom.iw)).toBe(true)
  })
  it('a step from settings, for each axis in its unit; no step is asked twice of an axis with another unit', () => {
    const { tree, geom } = at({ steps: { nm: 0.25, 'kJ/mol': 5 } })
    expect(lines(tree, 'gx').map(l => Number(String(l[1].key).slice(2)))).toEqual([0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5])
    expect(lines(tree, 'gy').map(l => Number(String(l[1].key).slice(2))).slice(0, 3)).toEqual([-50, -45, -40])
    expect(geom.refused).toBeNull()
    expect(at({ steps: { ps: 0.25 } }).tree).toEqual(at({}).tree)
    // AWH's x label says more after its unit, and an energy term's y label is its unit alone.
    expect(lines(at({ xlabel: 'ξ (nm) · pull coordinate 1, distance', ylabel: 'kJ/mol', steps: { nm: 0.25, 'kJ/mol': 5 } }).tree, 'g[xy]')).toHaveLength(lines(tree, 'g[xy]').length)
  })
  it('a step that would draw over 200 ticks, or fewer than two, is refused in words, and that axis stays on auto', () => {
    const { tree, geom } = at({ steps: { nm: 0.001, 'kJ/mol': 5 } })
    expect(geom.refused).toBe('settings → charts: a step of 0.001 nm would draw 3201 ticks here (at most 200), so this axis is on auto')
    expect(labels(tree, 'tx')).toEqual(labels(at({}).tree, 'tx'))
    expect(lines(tree, 'gy')).toHaveLength(lines(at({ steps: { 'kJ/mol': 5 } }).tree, 'gy').length)
    expect(at({ steps: { nm: 10 } }).geom.refused).toBe('settings → charts: a step of 10 nm leaves fewer than two ticks here, so this axis is on auto')
    expect(kit.cleanSteps({ nm: 0.25, ps: 0, deg: -1, x: 'y', K: Infinity, 'kJ/mol': '5' })).toEqual({ nm: 0.25 })
    expect(kit.cleanSteps(null)).toEqual({})
  })
  it('a wide chart keeps air between its labels: 0.26–0.80 nm at 1000 px in steps of 0.05, not 0.025', () => {
    const wham = one([0.26, 0.5, 0.8], [0, -9, -3]), t = kit.chart({ ...base, W: 1000, H: 260, curves: [wham], grid: wham.x, y: 'data', rule: 0 }).tree
    expect(labels(t, 'tx').map(l => l[2])).toEqual(['0.30', '0.35', '0.40', '0.45', '0.50', '0.55', '0.60', '0.65', '0.70', '0.75', '0.80'])
  })
  it('the labels never meet: at a compare card\'s width, narrower, with x such as 0.25 and y such as -12.5, on auto and with a step', () => {
    const long = one([0, 100000], [-12.5, 0.0025])
    for (const W of [240, 270, 330, 420, 900]) for (const H of [140, 180, 300]) for (const steps of [{}, { nm: 0.25, 'kJ/mol': 2.5 }, { nm: 0.02, 'kJ/mol': 0.5 }]) {
      const { tree } = at({ W, H, steps })
      expect([W, H, meet(tree, 'x'), meet(tree, 'y')]).toEqual([W, H, [], []])
      expect(labels(tree, 'tx').length, W + ' ' + JSON.stringify(steps)).toBeGreaterThan(1)
      expect(meet(at({ W, H, steps, curves: [long], grid: long.x }).tree, 'x')).toEqual([])
    }
  })
})

/** Every .tsx file under a folder. */
const tsx = (dir: string): string[] => readdirSync(dir).flatMap(n => { const p = join(dir, n); return statSync(p).isDirectory() ? tsx(p) : n.endsWith('.tsx') ? [p] : [] })

describe('every chart comes from the core (R5c)', () => {
  it("the Morpheus LineChart copy is gone, and nothing in src/views or src/decypher draws a chart's path itself", () => {
    expect(existsSync(RUNNER + 'src/ui/line-chart.tsx')).toBe(false)
    const drawn: string[] = []
    for (const f of [...tsx(RUNNER + 'src/views'), ...tsx(RUNNER + 'src/decypher')]) {
      const text = readFileSync(f, 'utf8'), src = ts.createSourceFile(f, text, ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX)
      if (/ui\/line-chart/.test(text)) drawn.push(relative(RUNNER, f) + ' imports line-chart')
      const visit = (n: ts.Node) => {
        // A <path d={…}> computed from data is a chart drawn by hand; the core's trees are rendered by its ChartPanel.
        if ((ts.isJsxSelfClosingElement(n) || ts.isJsxOpeningElement(n)) && n.tagName.getText(src) === 'path'
          && n.attributes.properties.some(a => ts.isJsxAttribute(a) && a.name.getText(src) === 'd' && !!a.initializer && ts.isJsxExpression(a.initializer))) drawn.push(relative(RUNNER, f) + ':' + (src.getLineAndCharacterOfPosition(n.getStart(src)).line + 1))
        ts.forEachChild(n, visit)
      }
      visit(src)
    }
    expect(drawn).toEqual([])
  })
})

describe('names on a chart (R3b, T273, T276)', () => {
  const wham = one([0.3, 0.5, 0.7], [0, -12.5, -3])
  const text = (o: Partial<Parameters<typeof kit.chart>[0]>, key: string) => nodes(kit.chart({ ...base, curves: [wham], grid: wham.x, xlabel: 'ξ (nm)', ylabel: 'E (kJ/mol)', y: 'data', rule: 0, ...o }).tree, 'text').find(t => t[1].key === key)
  it('the axis names centred on their axes at body size in the foreground colour, the y name turned to read upwards', () => {
    const { geom: g } = kit.chart({ ...base, curves: [wham], grid: wham.x, y: 'data', rule: 0 }), x = text({}, 'xl')!, y = text({}, 'yl')!
    expect([x[1].x, x[1].textAnchor, x[2]]).toEqual([g.m.l + g.iw / 2, 'middle', 'ξ (nm)'])
    expect([y[1].transform, y[1].textAnchor, y[2]]).toEqual(['rotate(-90 13 ' + (g.m.t + g.ih / 2) + ')', 'middle', 'E (kJ/mol)'])
    for (const t of [x, y]) expect(t[1].style).toMatchObject({ fontSize: '13px', fill: pal.fg })
  })
  it('the title above the plot, at its left edge; without one, nothing', () => {
    const t = text({ title: 'PMF – umbrella – o111/MMMMMMMM' }, 'title')!, { geom: g } = kit.chart({ ...base, curves: [wham], grid: wham.x })
    expect([t[1].x, t[2], t[1].style]).toEqual([g.m.l, 'PMF – umbrella – o111/MMMMMMMM', expect.objectContaining({ fontSize: '13px', fill: pal.fg })])
    expect(text({}, 'title')).toBeUndefined()
  })
  it('a peak label never sits on the title: it goes up beside it, or is left out', () => {
    const tall = [0, 1, 2].map(k => ({ ...one([0, 0.3, 0.6, 3], [0, 6, 1, 1]), key: 'c' + k, peak: { r: 0.3, g: 6 } })), long = 'RDF – o111/MMMMMMMM'
    const tops = (title?: string) => nodes(kit.chart({ ...base, curves: tall, grid: tall[0].x, marks: 'maximum', title }).tree, 'text').filter(t => t[1].key === 't').length
    expect([tops(), tops(long)]).toEqual([3, 2])
  })
  it('the y name never touches a tick label: −12.5 and 0.25 get the room they need', () => {
    for (const [lo, hi] of [[-12.5, 0], [0.1, 0.5], [-250, 100], [0, 9]]) {
      const c = one([0, 1, 2], [lo, hi, lo]), { tree, geom } = kit.chart({ ...base, W: 320, H: 260, curves: [c], grid: c.x, y: 'data', rule: null })
      const widest = Math.max(...nodes(tree, 'text').filter(t => String(t[1].key).startsWith('ty')).map(t => String(t[2]).length))
      expect(geom.m.l - 8 - widest * 6.2, lo + ' to ' + hi).toBeGreaterThanOrEqual(16 + 3)
      expect(geom.m.l).toBeLessThan(68)
    }
  })
  it('a name too long for its place is cut with …, its unit kept and the whole name on hover', () => {
    const t = text({ W: 380, H: 240, ylabel: 'minimum distance to chondroitin (nm)' }, 'yl')!
    expect(t[2]).toMatch(/^minimum distance .*… \(nm\)$/)
    expect(t[3]).toEqual(['title', {}, 'minimum distance to chondroitin (nm)'])
    const cut = text({ W: 300, title: 'PMF – umbrella – o111/MMMMMMMMMMMMMMMMMMMMMMMM', aside: 96 }, 'title')!
    expect(String(cut[2]).length * 7.3).toBeLessThanOrEqual(300 - 48 - 96)
  })
})

describe('legend names (R3b, T274): the fewest fields that tell the curves apart', () => {
  const at = (column: string, sequence: string, o: Partial<Place> = {}): Place => ({ analysis: 'RDF', by: '', project: '', method: 'hmr', run: 'a', column, sequence, ...o })
  const c = (name: string, place?: Place, source = '') => ({ name, source, ...(place ? { place } : {}) }), names = (...l: ReturnType<typeof c>[]) => kit.legendNames(l)
  it.each([
    ['one system: its groups', [c('water', at('o111', 'M')), c('sodium', at('o111', 'M'))], ['water', 'sodium']],
    ['two sequences', [c('water', at('o111', 'M')), c('water', at('o111', 'P'))], ['M', 'P']],
    ['two saccharides, one sequence', [c('water', at('o111', 'M')), c('water', at('pg', 'M'))], ['o111/M', 'pg/M']],
    ['two saccharides and two sequences', [c('w', at('o111', 'M')), c('w', at('o111', 'P')), c('w', at('pg', 'M')), c('w', at('pg', 'P'))], ['o111/M', 'o111/P', 'pg/M', 'pg/P']],
    ['two groups of two sequences', [c('water', at('o111', 'M')), c('water', at('o111', 'P')), c('sodium', at('o111', 'M')), c('sodium', at('o111', 'P'))], ['water · M', 'water · P', 'sodium · M', 'sodium · P']],
    ['AWH and umbrella sampling of one system', [c('PMF', at('o111', 'M', { by: 'AWH' })), c('PMF', at('o111', 'M', { by: 'umbrella' }))], ['AWH', 'umbrella']],
    ['two methods, two runs', [c('w', at('o111', 'M', { method: 'hmr' })), c('w', at('o111', 'M', { method: 'charmm', run: 'b' })), c('w', at('o111', 'M', { method: 'charmm' }))], ['hmr · run a', 'charmm · run b', 'charmm · run a']],
    ['the run alone would tell them apart, but they are of two saccharides (T303)', [c('w', at('pg', 'M')), c('w', at('pg', 'M', { run: 'b' })), c('w', at('ha', 'M', { run: 'c' }))], ['pg/M · run a', 'pg/M · run b', 'ha/M · run c']],
    ['… of two sequences', [c('w', at('o111', 'M')), c('w', at('o111', 'M', { run: 'b' })), c('w', at('o111', 'P', { run: 'c' }))], ['M · run a', 'M · run b', 'P · run c']],
    ['… of two ways to a free energy', [c('w', at('o111', 'M', { by: 'AWH' })), c('w', at('o111', 'M', { by: 'AWH', run: 'b' })), c('w', at('o111', 'M', { by: 'umbrella', run: 'c' }))], ['AWH · run a', 'AWH · run b', 'umbrella · run c']],
    ['two saccharides, and nothing in the folders tells two of the results apart', [c('w', at('pg', 'M'), 'rdf_nvt'), c('w', at('pg', 'M'), 'rdf_nvt (2)'), c('w', at('ha', 'M'), 'rdf_nvt (3)')], ['pg/M · rdf_nvt', 'pg/M · rdf_nvt (2)', 'ha/M · rdf_nvt (3)']],
    ['nothing in a folder tells them apart: their results', [c('w', at('o111', 'M'), 'rdf_nvt'), c('w', at('o111', 'M'), 'rdf_nvt (2)')], ['rdf_nvt', 'rdf_nvt (2)']],
    ['a file dropped on the page among them: their results, and the group where that is not enough', [c('w', at('o111', 'M'), 'a'), c('w', undefined, 'b'), c('x', undefined, 'b')], ['w · a', 'w · b', 'x · b']],
    ['one curve → none', [c('water', at('o111', 'M'))], []],
  ])('%s', (_, curves, out) => expect(names(...curves)).toEqual(out))
  it("a renamed group by its label", () => expect(kit.legendNames([{ ...c('SOL'), label: 'water' }, c('NA')])).toEqual(['water', 'NA']))
  it('two groups under one label: with their own names', () => expect(kit.legendNames([{ ...c('SOL'), label: 'polar' }, { ...c('NA'), label: 'polar' }, c('CL')])).toEqual(['polar (SOL)', 'polar (NA)', 'CL']))
})

describe('stretches marked on a chart (R4a, T278, T301)', () => {
  const c = one([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], [3, 1, 4, 1, 5, 9, 2, 6, 5, 3, 5]), at = (geom: { m: { l: number }; iw: number }, v: number) => geom.m.l + (v / 10) * geom.iw
  const draw = (bands: Interval[], o = {}) => kit.chart({ ...base, W: 800, curves: [c], grid: c.x, y: 'zero', rule: null, id: 'plot-1', bands, ...o })
  const rects = (t: VNode) => nodes(t, 'rect').filter(r => r[1].fillOpacity != null), words = (t: VNode) => nodes(t, 'text').filter(x => String(x[1].key).startsWith('bw'))
  const low: Interval = { from: 4, to: 6, word: 'low overlap 0.006', more: 'windows 1 and 2' }, beyond: Interval = { from: 9, to: 12, word: 'beyond the windows', quiet: true }

  it('a poor stretch is hatched in the destructive role with its word over it; beyond the windows is grey, not hatched', () => {
    const { tree, geom } = draw([beyond, low]), [grey, , ...rest] = rects(tree)
    expect(grey[1]).toMatchObject({ fill: pal.muted, x: at(geom, 9) })
    // Cut at the plot's edge, as the curves are.
    expect((grey[1].x as number) + (grey[1].width as number)).toBeCloseTo(geom.m.l + geom.iw, 6)
    expect(rects(tree).filter(r => r[1].fill === pal.destructive).map(r => [r[1].x, (r[1].x as number) + (r[1].width as number)])).toEqual([[at(geom, 4), at(geom, 6)]])
    expect(rest).toEqual([])
    expect(nodes(tree, 'rect').filter(r => r[1].fill === 'url(#plot-1-hatch)')).toHaveLength(1)
    expect(nodes(nodes(tree, 'pattern')[0], 'line')[0][1].stroke).toBe(pal.destructive)
    expect(words(tree).map(w => [w[2], (w[1].style as { fill: string }).fill])).toEqual([['low overlap 0.006', pal.destructive], ['beyond the windows', pal.muted]])
    // Under the curve: the numbers stay readable.
    const order = JSON.stringify(tree)
    expect(order.indexOf('url(#plot-1-hatch)')).toBeLessThan(order.indexOf('"key":"p"'))
  })

  it('a chart without stretches has no hatch, and one outside the plot draws nothing', () => {
    for (const bands of [[], [{ ...low, from: 20, to: 30 }]] as Interval[][]) { const { tree } = draw(bands); expect([rects(tree).length, words(tree).length, nodes(tree, 'pattern').length]).toEqual([0, 0, 0]) }
    expect(nodes(kit.chart({ ...base, curves: [c], grid: c.x }).tree, 'pattern')).toHaveLength(0)
  })

  it('words stay on the plot, apart from each other; neighbours of one word share it; a bin narrower than 2 px is still seen', () => {
    const many: Interval[] = [low, ...[3, 4, 4.5, 5, 5.5].map(v => ({ from: v, to: v + 0.01, word: 'no samples' })), { from: 0, to: 0.2, word: 'low overlap 0.01' }]
    const { tree, geom } = draw(many), w = words(tree).map(t => ({ text: String(t[2]), x: t[1].x as number, y: t[1].y as number }))
    // Three have room of their own; those at 4.5 and 5.5 would run into the one before.
    expect(w.filter(t => t.text === 'no samples')).toHaveLength(3)
    expect(w.every(t => t.x >= geom.m.l && t.x + t.text.length * 6.2 <= geom.m.l + geom.iw)).toBe(true)
    expect(w.every((a, i) => w.slice(i + 1).every(b => a.y !== b.y || a.x + a.text.length * 6.2 + 10 <= b.x || b.x + b.text.length * 6.2 + 10 <= a.x))).toBe(true)
    expect(rects(tree).every(r => (r[1].width as number) >= 2)).toBe(true)
  })

  it("the readout says the stretches at the pointer, with the windows a low overlap is between", () => {
    const { geom } = draw([])
    expect(kit.readoutTitle(geom, 'ξ (nm)', 'E (kJ/mol)', 5, [low, { from: 4.9, to: 5.1, word: 'no samples' }, beyond])).toBe('E (kJ/mol) at ξ = 5 nm · low overlap 0.006, windows 1 and 2 · no samples')
    expect(kit.readoutTitle(geom, 'ξ (nm)', 'E (kJ/mol)', 7, [low, beyond])).toBe('E (kJ/mol) at ξ = 7 nm')
  })

  it('the hatch and its words are at least 3:1 against the card in both themes', () => {
    for (const theme of ['light', 'dark'] as const) {
      const p = kit.palette(theme === 'dark', TOKENS[theme]), { tree } = kit.chart({ ...base, pal: p, curves: [c], grid: c.x, bands: [low], id: 'q' }), l = nodes(nodes(tree, 'pattern')[0], 'line')[0][1]
      expect([kit.contrast(l.stroke as string, p.card) >= 3, l.strokeOpacity]).toEqual([true, undefined])
    }
  })

  it('charts one above the other start at one x: a chart takes at least the left margin given', () => {
    const wide = kit.chart({ ...base, curves: [one([0, 1], [-1000000, 5])], grid: [0, 1], y: 'data', rule: 0 }).geom.m.l
    expect(wide).toBeGreaterThan(48)
    expect(kit.chart({ ...base, curves: [c], grid: c.x, left: wide }).geom.m.l).toBe(wide)
    expect(kit.chart({ ...base, curves: [c], grid: c.x, left: 10 }).geom.m.l).toBe(48)
  })
})
