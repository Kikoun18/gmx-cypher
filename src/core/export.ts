// Every chart exports (R6a): the core's curves as the Matrix's GraphData, drawn by its own graphScene into SVG, PDF and
// PNG (imported, so gmx-cypher's figures are the Matrix's, question 13); a result as the (de)Cypher HTML page.

import { graphScene, grey, gridScene, textW, toPDF, toPNG, toSVG, type GraphData, type Scene } from '../../../matrix/src/lib/export'
import { exportLayout, type ExportPrefs, type SceneOpts } from '../../../matrix/src/lib/exportPrefs'
import type { Stretch } from '../../../matrix/src/lib/overlap'
import { fmtValue } from '../../../matrix/src/lib/seq'
import { kit, type Series } from './index'
import type { Analysis, Curve, Marks, Matrix, Palette, Pins, Plot, Prints, Rule } from './kit'

/** A chart as a figure: its title and file name, axes, curves (in the export theme's palette) and how it is drawn. */
export interface Figure { title: string; sub?: string; /** What its numbers rest on (R5a: a PMF's correction, zero and range): in place of `sub`, or in rows under the figure where there is no title or it is too long for one line. */ said?: string; /** More rows under the figure: each PMF's range, an integral (R5c). */ also?: string[]; file: string; xlabel: string; ylabel: string; curves: Curve[]; y?: 'zero' | 'data'; rule?: number | null; marks?: Marks; xDigits?: number
  /** The ranges shared with other charts (R11a). */
  share?: { x?: [number, number]; y?: [number, number] }
  /** Marks and lines put on the chart (R11c), as the Matrix's pins: on their curve, named in the legend. */
  pins?: Pins
  /** The steps between ticks set in settings, by the axis's unit; an axis without one has as many ticks as suit its size (T511). */
  steps?: Record<string, number>
  /** The stretches marked on the page (R4a). */
  bands?: Stretch[]
  /** A chart drawn under this one on the same x axis, with the same stretches marked: the histograms a PMF is made from (T509). */
  under?: { head: string; ylabel: string; curves: Curve[] } }

/** A sentence in rows of `max` px, at its spaces; a word longer than a row, as a formula typed without them, is broken after its signs, and a number longer than a row where the row ends. */
export function rowsOf(s: string, max: number): string[] {
  const rows = ['']
  const put = (w: string, gap: string): void => {
    const on = rows[rows.length - 1], one = on ? on + gap + w : w
    if (textW(one, 10) <= max || w.length < 2) { if (textW(one, 10) <= max || !on) rows[rows.length - 1] = one; else rows.push(w); return }
    if (textW(w, 10) <= max) { rows.push(w); return }
    const parts = w.match(/(?:\d+\.?\d*(?:[eE][+-]?\d+)?|[^-+*/^,()])+[-+*/^,()]*|[-+*/^,()]+/g) ?? [w]
    for (const [i, p] of (parts.length > 1 ? parts : [...w]).entries()) put(p, i ? '' : gap)
  }
  for (const w of s.split(' ')) put(w, ' ')
  return rows
}
/** What stands in place of the line under the title: `said`, where there is a title and it fits one line at 11 px, 28 px in on both sides. */
const underTitle = (f: Figure, layout: SceneOpts) => (f.said && layout.title !== false && textW(f.said, 11) <= (layout.w ?? 820) - 56 ? f.said : undefined)

/** What a chart's error bands are, for the line under its title; '' without one. */
export const bandWords = (curves: { err?: number[]; errFrom?: string }[]) => { const of = curves.filter(c => c.err), from = [...new Set(of.flatMap(c => c.errFrom ?? []))]; return of.length ? 'the band: ± σ' + (from.length ? ' from ' + from.join(', ') : '') : '' }

/**
 * A figure as the Matrix's graph: each curve a series in its colour (grey for print) and dash, with its error band; the
 * peaks pinned as marks; g = 1 a reference line (the Matrix draws 0 itself); from 0 when asked; the page's
 * ranges and marked stretches. One curve has no legend: its name stands under the title. `layout`: how it will be drawn.
 */
export function graphData(f: Figure, theme: ExportPrefs['theme'], layout: SceneOpts = {}): GraphData {
  // Print: a curve's own grey (an ordered curve's, R7a), else the Matrix's grey of its colour.
  const ink = (c: Curve) => (theme === 'print' ? c.print ?? grey(c.color) : c.color), rule = f.rule === undefined ? 1 : f.rule, marks = f.marks ?? 'none'
  const name = (c: Curve) => { const n = kit.curveName(c); return n.name + (n.source ? ' · ' + n.source : '') }, digits = f.xDigits ?? kit.xDigitsOf(f.curves[0]?.x ?? [])
  // Its own width (R11b); in print, half a pixel heavier.
  const series = f.curves.map(c => ({ x: c.x, y: c.y, ...(c.err ? { err: c.err, errFrom: c.errFrom } : {}), label: name(c), color: ink(c), width: (c.width ?? 2) + (theme === 'print' ? 0.5 : 0), dash: c.dash === 'none' ? undefined : c.dash }))
  // What the bands are goes under the title; without a title, in the note.
  const band = bandWords(f.curves), titled = layout.title !== false, sub = [f.said ? underTitle(f, layout) : f.sub, titled && band].filter(Boolean).join(' · ')
  // Each peak rule a pin, as the Matrix writes them: its y value on the plot, and in the legend `curve · rule: y at x = r`;
  // one pin when both rules fall on the same point.
  const pins = f.curves.flatMap(c => {
    const max = (marks === 'both' || marks === 'maximum') && c.peak ? c.peak : null, shell = (marks === 'both' || marks === 'first shell') && c.shell ? c.shell : null
    const pin = (p: { r: number; g: number }, rule: string) => ({ x: p.r, y: p.g, color: ink(c), label: fmtValue(p.g), curve: name(c) + ' · ' + rule })
    if (max && shell && max.r.toFixed(digits) === shell.r.toFixed(digits)) return [pin(max, 'maximum = ' + kit.ruleName('shell', c.shellIn))]
    return [...(max ? [pin(max, 'maximum')] : []), ...(shell ? [pin(shell, kit.ruleName('shell', c.shellIn))] : [])]
  })
  let hi = -Infinity
  for (const c of f.curves) c.y.forEach((v, i) => { hi = Math.max(hi, v + (c.err?.[i] || 0)) })
  const zero = (f.y ?? 'zero') === 'zero', sx = f.share?.x, sy = f.share?.y, pad = sy ? (sy[1] - sy[0]) * 0.06 || Math.abs(sy[1]) * 0.06 || 1 : 0
  if (sy) hi = sy[1]
  return {
    file: f.file, title: f.title, ...(sub ? { sub } : {}), xLabel: f.xlabel, yLabel: f.ylabel, series, ...(band && !titled ? { note: band } : {}),
    axes: { steps: f.steps }, intervals: f.bands, ...(sx ? { xDomain: { lo: sx[0], hi: sx[1] } } : {}), ...(series.length === 1 ? { same: series[0].label } : {}),
    ...(f.under ? { sampling: [{ head: f.under.head, yLabel: f.under.ylabel, intervals: f.bands, series: f.under.curves.map(c => ({ x: c.x, y: c.y, label: name(c), color: ink(c) })) }] } : {}),
    ...(zero ? { domain: { lo: 0, hi: Math.max(Number.isFinite(hi) ? hi : 0, rule != null && rule > 0 ? rule : 0) * 1.12 || 1 } } : sy ? { domain: { lo: sy[0] - pad, hi: sy[1] + pad } } : {}),
    pins: {
      marks: [...pins, ...(f.pins?.points ?? []).flatMap(p => { const c = f.curves.find(x => x.key === p.key); return c && p.i < c.x.length ? [{ x: c.x[p.i], y: c.y[p.i], color: ink(c), label: p.label ?? fmtValue(c.y[p.i]), curve: name(c) }] : [] })],
      lines: [...(rule != null && rule !== 0 ? [{ axis: 'y' as const, v: rule, label: rule === 1 ? 'g = 1' : 'y = ' + rule }] : []), ...(f.pins?.lines ?? []).map(l => ({ axis: l.axis, v: l.v, label: l.label ?? (l.axis === 'x' ? 'x = ' : 'y = ') + l.v }))],
    },
  }
}

/** The interaction matrix as a figure (R6a), in the export theme's palette; its fingerprints each by itself, or one less another (R6c). */
export interface MatrixFigure { title: string; sub?: string; file: string; matrix: Matrix; rule: Rule; pal: Palette; show?: Prints; pair?: [number, number] }
/**
 * The matrix by the Matrix's writers, under the heading its figures have. They turn no text, so the column names stand
 * level, each on its own line over a rule down to its column. As wide as asked; one with too many columns is drawn wider
 * and scaled to it. Fingerprints side by side stand one below another, under the one set of column names.
 */
function matrixFigure({ matrix: m, rule, pal, show, pair, ...f }: MatrixFigure, theme: ExportPrefs['theme'], layout: SceneOpts): Scene {
  // Its heading and colours are those of an empty graph of the Matrix's.
  const base = graphScene({ ...f, xLabel: '', yLabel: ' ', series: [] }, { ...layout, h: undefined, k: undefined }), edge = layout.title === false ? 0 : base.items.findIndex(i => i.t === 'line') + 1
  const axis = base.items.find(i => i.t === 'line' && i.sw === 2), thin = base.items.find(i => i.t === 'line' && i.sw === 1), quiet = base.items[edge], ink = axis?.t === 'line' ? axis.stroke : '', line = thin?.t === 'line' ? thin.stroke : '', mut = quiet?.t === 'text' ? quiet.fill : ink
  const asOne = { m, rule, pal }, blocks = show === 'side by side' && m.prints ? m.prints.map(p => ({ name: p.name, g: kit.matrixGrid({ ...asOne, rows: p.rows }) })) : [{ name: '', g: kit.matrixGrid(show === 'difference' && pair ? { ...asOne, pair } : asOne) }], { cols, scale } = blocks[0].g, all = blocks.flatMap(b => b.g.rows)
  const L = 28, x0 = L + 14 + Math.max(...all.map(r => textW(r, 11)), scale ? textW(scale.lo, 10) : 0), n = cols.length, names = cols.map(c => textW(c, 10)), asked = layout.w ?? 820
  // The widest cells, up to 40 px, that leave each name its room at the right.
  const P = Math.max(24, Math.min(40, ...names.map((w, j) => (asked - L - x0 - w) / (j + 0.5)), (asked - L - x0) / n)), W = Math.max(asked, L + x0 + P * n, ...names.map((w, j) => x0 + P * (j + 0.5) + w + L)), S = P - 4
  const T = (layout.title === false ? 10 : 100) + 14 * n + 8, tone = (c: string) => (theme === 'print' ? grey(c) : c)
  const items: Scene['items'] = [...base.items.slice(0, edge).map(i => (i.t === 'line' ? { ...i, x2: W - L } : i))], put = (x: number, y: number, s: string, size: number, fill: string, anchor: 'start' | 'middle' | 'end' = 'start') => items.push({ t: 'text', x, y, s, size, fill, anchor, bold: false })
  cols.forEach((c, j) => { const x = x0 + P * j + S / 2, y = T - 8 - 14 * (n - 1 - j); items.push({ t: 'line', x1: x, y1: y - 3, x2: x, y2: T - 4, stroke: line, sw: 1 }); put(x + 4, y, c, 10, blocks[0].g.quiet.cols[j] ? mut : ink) })
  let y = T
  for (const { name, g } of blocks) {
    if (name) { put(L, y + 12, name, 11, mut); y += 20 }
    g.rows.forEach((r, i) => {
      put(x0 - 10, y + S / 2 + 4, r, 11, g.quiet.rows[i] ? mut : ink, 'end')
      g.faces[i].forEach((c, j) => {
        const x = x0 + P * j
        if (c.dash) { items.push({ t: 'rect', x: x + 0.5, y: y + 0.5, w: S - 1, h: S - 1, stroke: line, sw: 1, dash: '3 3' }); return }
        items.push({ t: 'rect', x, y, w: S, h: S, fill: tone(c.fill) })
        put(x + S / 2, y + S / 2 + 4, c.text, P < 30 ? 9 : 11, tone(c.ink), 'middle')
      })
      y += P
    })
  }
  y += 18
  if (scale) { put(x0 - 10, y, scale.lo, 10, mut, 'end'); for (let i = 0; i < 32; i++) items.push({ t: 'rect', x: x0 + 5 * i, y: y - 8, w: 5, h: 8, fill: tone(scale.at(i / 31)) }); put(x0 + 170, y, scale.hi, 10, mut) }
  if (show === 'difference' && pair) for (const s of kit.diffNotes(kit.matrixDiff(m, rule, pair)).flatMap(s => rowsOf(s, W - 2 * L))) put(L, y += 18, s, 10, ink)
  return { w: W, h: y + 28, bg: base.bg, items, k: ((layout.k ?? 1) * asked) / W }
}

/** A figure as drawn: the Matrix's graphScene, and under it, over its whole width, what its numbers rest on. The Matrix's legend can't hold that: at the plot's right or inside it, a sentence would take the plot's room (the review). */
export function figureScene(f: Figure | MatrixFigure, theme: ExportPrefs['theme'], layout: SceneOpts = {}): Scene {
  if ('matrix' in f) return matrixFigure(f, theme, layout)
  // The Matrix's PDF writer has no ∫ and prints a question mark for it: a word in every figure.
  const rows = [...(f.said && !underTitle(f, layout) ? [f.said] : []), ...(f.also ?? [])].flatMap(s => rowsOf(s.replace('∫', 'integral'), (layout.w ?? 820) - 56))
  // Of a height asked for, the plot gives what the rows take.
  const more = rows.length ? 14 * rows.length + 8 : 0, l = more && layout.h ? { ...layout, h: Math.max(1, layout.h - more) } : layout, s = graphScene(graphData(f, theme, l), l)
  // In the ink of its axes, which the Matrix gives its words too.
  const axis = s.items.find(i => i.t === 'line' && i.sw === 2), ink = axis?.t === 'line' ? axis.stroke : ''
  return more ? { ...s, h: s.h + more, items: [...s.items, ...rows.map((row, i) => ({ t: 'text' as const, x: 28, y: s.h - 6 + 14 * i, s: row, size: 10, fill: ink, anchor: 'start' as const, bold: false }))] } : s
}
const sceneFile = async (s: Scene | Scene[], format: ExportPrefs['format'], p: ExportPrefs) => (format === 'pdf' ? toPDF(s) : format === 'png' ? toPNG([s].flat()[0], p.scale) : new Blob([toSVG([s].flat()[0])], { type: 'image/svg+xml' }))
/** A figure as a file in a format, laid out by the export settings. */
export const figureFile = (f: Figure | MatrixFigure, format: 'svg' | 'pdf' | 'png', p: ExportPrefs) => sceneFile(figureScene(f, p.theme, exportLayout(p)), format, p)
/** Several as the settings lay them out, as the Matrix's renderBatch does: a file each, one PDF with a page each, or one grid, the last two named `base`. */
export async function figureFiles(list: { figure: Figure | MatrixFigure; name: string }[], p: ExportPrefs, base: string): Promise<{ name: string; blob: Blob; note?: string }[]> {
  const out: { name: string; blob: Blob }[] = [], scenes: Scene[] = [], each = list.length < 2 || p.layout === 'each'
  for (const { figure, name } of list) {
    if (each) out.push({ name, blob: await figureFile(figure, p.format as 'svg', p) }); else scenes.push(figureScene(figure, p.theme, exportLayout(p)))
    await new Promise(r => setTimeout(r, 0))
  }
  if (each) return out
  if (p.layout === 'pdf') return [{ name: base + '.pdf', blob: await sceneFile(scenes, 'pdf', p), note: scenes.length + ' pages' }]
  return [{ name: base + '.' + p.format, blob: await sceneFile(gridScene(scenes, p.gridCols), p.format, p), note: scenes.length + ' graphs, ' + Math.min(p.gridCols, scenes.length) + ' columns' }]
}

/**
 * A result's chart as an analysis for the HTML page (any result, R6a): its curves as groups without atoms, drawn as
 * the result draws them (`plot`). Curves on different x grids can't share one: null, and the menu says why.
 */
/** A result chart's marks and lines (R11c) as its interactive page keys them: a curve by its analysis, group and name. */
export function resultPins(pins: Pins, series: Series[]): Record<string, Pins> {
  if (!pins.points.length && !pins.lines.length) return {}
  const key = (k: string) => { const s = series[Number(k)]; return s ? 'result|' + s.label + '|' + s.label : null }
  return { result: { points: pins.points.flatMap(p => { const k = key(p.key); return k ? [{ ...p, key: k }] : [] }), lines: pins.lines } }
}

export function resultAnalysis(o: { id: string; title: string; sub: string; xlabel: string; ylabel: string; series: Series[]; y?: Plot['y']; rule?: number | null; xDigits?: number; bands?: Stretch[] }): Analysis | null {
  const x = o.series[0]?.points.map(p => p[0]) ?? []
  if (!o.series.length || o.series.some(s => s.points.length !== x.length || s.points.some((p, i) => p[0] !== x[i]))) return null
  const plot: Plot | undefined = o.y || o.rule !== undefined ? { y: o.y ?? 'zero', rule: o.rule === undefined ? 1 : o.rule, ...(o.xDigits != null ? { xDigits: o.xDigits } : {}), ...(o.bands?.length ? { bands: o.bands } : {}) } : undefined
  return {
    id: o.id, kind: 'job', title: o.title, label: o.title, sub: o.sub, x, xlabel: o.xlabel, ylabel: o.ylabel, ref: null,
    sels: o.series.map(s => ({ name: s.label, atoms: [], tone: s.tone, y: s.points.map(p => p[1]), ...(s.err ? { err: s.err } : {}), peak: s.peak ?? null, shell: s.shell ?? null, ...(s.colors ? { colors: s.colors } : {}) })),
    ...(o.series[0].shellIn ? { shellIn: o.series[0].shellIn } : {}), struct: null, structNote: 'a result without a structure', ...(plot ? { plot } : {}),
  }
}
