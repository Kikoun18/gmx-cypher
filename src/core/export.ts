// Every chart exports (R6a): the core's curves as the Matrix's GraphData, drawn by its own graphScene into SVG, PDF and
// PNG (imported, so gmx-cypher's figures are the Matrix's, question 13); a result as the (de)Cypher HTML page.

import { graphScene, grey, renderExport, textW, type GraphData } from '../../../matrix/src/lib/export'
import { exportLayout, type ExportPrefs, type SceneOpts } from '../../../matrix/src/lib/exportPrefs'
import { fmtValue } from '../../../matrix/src/lib/seq'
import { kit, type Series } from './index'
import type { Analysis, Curve, Marks, Pins, Plot } from './kit'
import { poorNote, poorWords, type Interval } from '../lib/wham'

/** A chart as a figure: its title and file name, axes, curves (in the export theme's palette) and how it is drawn. */
export interface Figure { title: string; sub?: string; /** What its numbers rest on (R5a: a PMF's correction, zero and range): in place of `sub`, and in lines under the legend where there is no title or it is too long for one line. */ said?: string; /** Lines under the legend: an integral (R5c). */ also?: string[]; file: string; xlabel: string; ylabel: string; curves: Curve[]; y?: 'zero' | 'data'; rule?: number | null; marks?: Marks; xDigits?: number
  /** The y range shared with other charts (R11a); the Matrix's figures take no x range, so a shared x stays on the page. */
  share?: { x?: [number, number]; y?: [number, number] }
  /** Marks and lines put on the chart (R11c), as the Matrix's pins: on their curve, named in the legend. */
  pins?: Pins
  /** The steps between the ticks of its chart on the page; one not drawn there: those set in settings, if any. */
  steps?: { x?: number; y?: number }
  /** The stretches marked on the page (R4a): the Matrix draws none, so the note says them. */
  bands?: Interval[] }

/** A sentence the Matrix can wrap: a long word, a formula typed without spaces, is broken after its signs. */
const breakable = (s: string) => s.replace(/\S{25,}/g, w => w.replace(/(\d+\.?\d*(?:[eE][+-]?\d+)?)|[-+*/^,()]/g, (m, n) => n ?? m + ' '))

/**
 * A figure as the Matrix's graph: each curve a series in its colour (grey for print) and dash; the peaks pinned as
 * marks; g = 1 a reference line (the Matrix draws 0 itself); from 0 when asked; the page's ticks (T293). The Matrix
 * draws no band: an error band and the marked stretches (R4a) are left out, and the note says so (T291); with both, σ's
 * sentence goes under the title. A sentence the figure would cut, or that has no title to go under, is said shorter.
 * `layout`: the size it will be drawn at.
 */
export function graphData(f: Figure, theme: ExportPrefs['theme'], layout: SceneOpts = {}): GraphData {
  // Print: a curve's own grey (an ordered curve's, R7a), else the Matrix's grey of its colour.
  const ink = (c: Curve) => (theme === 'print' ? c.print ?? grey(c.color) : c.color), rule = f.rule === undefined ? 1 : f.rule, marks = f.marks ?? 'none'
  const name = (c: Curve) => { const n = kit.curveName(c); return n.name + (n.source ? ' · ' + n.source : '') }, digits = f.xDigits ?? kit.xDigitsOf(f.curves[0]?.x ?? [])
  // Its own width (R11b); in print, half a pixel heavier.
  const series = f.curves.map(c => ({ x: c.x, y: c.y, label: name(c), color: ink(c), width: (c.width ?? 2) + (theme === 'print' ? 0.5 : 0), dash: c.dash === 'none' ? undefined : c.dash }))
  const band = f.curves.find(c => c.err), sigma = band && '± σ' + (band.errFrom ? ' from ' + band.errFrom : '') + ': not drawn in this format', marked = poorNote(f.bands ?? [])
  // One line each, 28 px in on both sides, as graphScene draws them: the note at 9 px, the line under the title at 11.
  const fits = (s: string, size: number) => textW(s, size) <= (layout.w ?? 820) - 56, titled = layout.title !== false, own = f.said ? (titled && fits(f.said, 11) ? f.said : undefined) : f.sub, both = [own, sigma].filter(Boolean).join(' · ')
  const under = !!marked && !!sigma && titled && fits(both, 11), sub = under ? both : own, inNote = under ? undefined : sigma
  const short = (marks: string[]) => 'not drawn here: ' + [...(marked ? marks : []), ...(inNote ? ['± σ'] : [])].join(', ')
  const note = marked || inNote ? [[marked, inNote].filter(Boolean).join(' · '), short(poorWords(f.bands ?? []))].find(s => fits(s, 9)) ?? short(['marks']) : undefined
  // Each peak rule a pin, as the Matrix writes them: its y value on the plot, and in the legend `curve · rule: y at x = r`;
  // one pin when both rules fall on the same point.
  const pins = f.curves.flatMap(c => {
    const max = (marks === 'both' || marks === 'maximum') && c.peak ? c.peak : null, shell = (marks === 'both' || marks === 'first shell') && c.shell ? c.shell : null
    const pin = (p: { r: number; g: number }, rule: string) => ({ x: p.r, y: p.g, color: ink(c), label: fmtValue(p.g), curve: name(c) + ' · ' + rule })
    if (max && shell && max.r.toFixed(digits) === shell.r.toFixed(digits)) return [pin(max, 'maximum = first shell')]
    return [...(max ? [pin(max, 'maximum')] : []), ...(shell ? [pin(shell, 'first shell')] : [])]
  })
  let x0 = Infinity, x1 = -Infinity, lo = Infinity, hi = -Infinity, whole = true
  for (const c of f.curves) c.y.forEach((v, i) => { if (v % 1) whole = false; x0 = Math.min(x0, c.x[i]); x1 = Math.max(x1, c.x[i]); lo = Math.min(lo, v); hi = Math.max(hi, v) })
  const zero = (f.y ?? 'zero') === 'zero', sy = f.share?.y, pad = sy ? (sy[1] - sy[0]) * 0.06 || Math.abs(sy[1]) * 0.06 || 1 : 0
  if (sy) hi = sy[1]
  // The Matrix's PDF writer has no ∫ and prints a question mark for it: a word in every figure.
  const values = [...(f.said && !own ? [f.said] : []), ...(f.also ?? []).map(s => s.replace('∫', 'integral'))].map(breakable)
  const g: GraphData = {
    file: f.file, title: f.title, ...(sub ? { sub } : {}), xLabel: f.xlabel, yLabel: f.ylabel, series, ...(note ? { note } : {}), ...(values.length ? { values } : {}),
    ...(zero ? { domain: { lo: 0, hi: Math.max(Number.isFinite(hi) ? hi : 0, rule != null && rule > 0 ? rule : 0) * 1.12 || 1 } } : sy ? { domain: { lo: sy[0] - pad, hi: sy[1] + pad } } : {}),
    pins: {
      marks: [...pins, ...(f.pins?.points ?? []).flatMap(p => { const c = f.curves.find(x => x.key === p.key); return c && p.i < c.x.length ? [{ x: c.x[p.i], y: c.y[p.i], color: ink(c), label: p.label ?? fmtValue(c.y[p.i]), curve: name(c) }] : [] })],
      lines: [...(rule != null && rule !== 0 ? [{ axis: 'y' as const, v: rule, label: rule === 1 ? 'g = 1' : 'y = ' + rule }] : []), ...(f.pins?.lines ?? []).map(l => ({ axis: l.axis, v: l.v, label: l.label ?? (l.axis === 'x' ? 'x = ' : 'y = ') + l.v }))],
    },
  }
  if (!Number.isFinite(x0) || !Number.isFinite(lo)) return g
  // The ticks on the figure's own ranges and size, as graphScene lays it out: 102 px beside the plot, up to 260 more for a
  // legend at its right; 420 px high, or what a height asked for leaves; a y range of its own is the data's and 8 % on each side.
  const w = (layout.w ?? 820) - 102 - (layout.legend?.at === 'right' ? 260 : 0), h = layout.h ? Math.max(80, 420 + layout.h - graphScene(g, { ...layout, h: 0 }).h) : 420
  const room = (hi - lo) * 0.08 || 1, [y0, y1] = g.domain ? [g.domain.lo, g.domain.hi] : [lo - room, hi + room]
  const set = (label: string, whole: boolean, step?: number) => ({ label, whole, steps: step ? { [kit.unitOf(label)]: step } : {} })
  const xt = kit.axisOf(x0, x1, w, { ...kit.X_AXIS, ...set(f.xlabel, kit.xDigitsOf(f.curves[0].x) === 0, f.steps?.x) }), yt = kit.axisOf(y0, y1, h, { ...kit.Y_AXIS, ...set(f.ylabel, whole, f.steps?.y) })
  // The Matrix writes every y label, so its step is that of the labels.
  return { ...g, xTicks: xt.ticks.map(v => ({ v, label: xt.shown.includes(v) ? v.toFixed(xt.decimals) : '' })), yStep: +(yt.step * yt.every).toPrecision(12) }
}

/** A figure as a file in a format, laid out by the export settings: through the Matrix's renderExport. */
export const figureFile = (f: Figure, format: 'svg' | 'pdf' | 'png', p: ExportPrefs) => renderExport({ graph: graphData(f, p.theme, exportLayout(p)) }, format, p)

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

export function resultAnalysis(o: { id: string; title: string; sub: string; xlabel: string; ylabel: string; series: Series[]; y?: Plot['y']; rule?: number | null; xDigits?: number; bands?: Interval[] }): Analysis | null {
  const x = o.series[0]?.points.map(p => p[0]) ?? []
  if (!o.series.length || o.series.some(s => s.points.length !== x.length || s.points.some((p, i) => p[0] !== x[i]))) return null
  const plot: Plot | undefined = o.y || o.rule !== undefined ? { y: o.y ?? 'zero', rule: o.rule === undefined ? 1 : o.rule, ...(o.xDigits != null ? { xDigits: o.xDigits } : {}), ...(o.bands?.length ? { bands: o.bands } : {}) } : undefined
  return {
    id: o.id, kind: 'job', title: o.title, label: o.title, sub: o.sub, x, xlabel: o.xlabel, ylabel: o.ylabel, ref: null,
    sels: o.series.map(s => ({ name: s.label, atoms: [], tone: s.tone, y: s.points.map(p => p[1]), ...(s.err ? { err: s.err } : {}), peak: s.peak ?? null, shell: s.shell ?? null, ...(s.colors ? { colors: s.colors } : {}) })),
    struct: null, structNote: 'a result without a structure', ...(plot ? { plot } : {}),
  }
}
