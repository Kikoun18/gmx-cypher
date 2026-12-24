// The core's chart in React (R5c): the kit's SVG tree rendered as elements, filling its box, with a rule, a dot on
// each curve and their values under the pointer, highest first (T153). (de)Cypher and every result view draw with
// it, and the HTML export draws the same tree with the DOM.

import * as React from 'react'
import { Download } from 'lucide-react'
import { download } from '../../../matrix/src/lib/export'
import { formatHints } from '../../../matrix/src/lib/exportPrefs'
import { axisUnit } from '../../../matrix/src/lib/axis'
import { nearestIndex, roundToAxis } from '../../../matrix/src/lib/interact'
import type { Stretch } from '../../../matrix/src/lib/overlap'
import { chartKey } from './gestures'
import { Select, SelectContent, SelectItem, SelectTrigger } from '../ui/select'
import { Legend } from '../ui/legend'
import { cn } from '../lib/utils'
import { bandWords, figureFile, figureFiles, resultAnalysis, resultPins, type Figure, type MatrixFigure } from './export'
import { charts, FiguresContext, LabelsContext, NO_PINS, type ChartExport, type PageFigure } from './chartState'
import { chartPrefs, useChartPrefs } from './chartPrefs'
import { fileName, useExportPrefs, type NameFields } from './exportPrefs'
import { chartTitle } from '../lib/displayName'
import { curvesOf, kit, type Series } from './index'
import type { ChartGeom, Curve, Marks, Palette, Pins, VNode } from './kit'
import { pinNotes, withNotes } from '../lib/csv'
import { Input } from '../ui/input'
import { PALETTES, TOKENS_BY_THEME, usePageTheme } from './theme'

/** A line of a curve in its colour and dash, for legends, tables and readouts. */
export function Swatch({ color, dash, width = 22 }: { color: string; dash: string; width?: number }) {
  return <svg width={width} height={6} aria-hidden className="shrink-0"><line x1={1} x2={width - 1} y1={3} y2={3} stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeDasharray={dash === 'none' ? undefined : dash} /></svg>
}

/** A kit chart tree as React elements. */
function toReact(n: VNode | string, i: number): React.ReactNode {
  if (typeof n === 'string') return n
  const [tag, { key, ...attrs }, ...kids] = n
  return React.createElement(tag, { ...attrs, key: (key as string | undefined) ?? i }, ...kids.map((c, j) => toReact(c, j)))
}

export const KitTree = ({ tree }: { tree: VNode }) => <>{toReact(tree, 0)}</>

export interface ChartOptions {
  /** `zero`: from 0 (g(r), counts); `data`: the data's own range. */
  y?: 'zero' | 'data'
  /** A dashed rule: g = 1 (the default), 0 for a signed quantity, null for none. */
  rule?: number | null
  /** Digits of x in peak labels and the readout (an RDF's r: 3); by default as the grid's values are written. */
  xDigits?: number
  /** Ranges shared with other charts (R11a), in place of this chart's own. */
  share?: { x?: [number, number]; y?: [number, number] }
  /** Marks and lines put on the chart (R11c), drawn, listed under it, and carried into its exports. */
  pins?: Pins
  /** Stretches of x marked with a word (R4a): poor sampling, and beyond the windows. */
  bands?: Stretch[]
}

/** Charts one above the other (R4a): one x under the pointer, and the left margin the widest of them needs. */
const TwinsContext = React.createContext<{ at: number | null; onAt: (x: number | null) => void; left: number; onLeft: (px: number) => void } | null>(null)
export function Twins({ children }: { children: React.ReactNode }) {
  const [at, onAt] = React.useState<number | null>(null), [left, setLeft] = React.useState(0), onLeft = React.useCallback((px: number) => setLeft(l => Math.max(l, px)), [setLeft])
  return <TwinsContext.Provider value={{ at, onAt, left, onLeft }}>{children}</TwinsContext.Provider>
}

/**
 * A chart's marks and lines under it (R11c): each with what it marks, a label of its own (empty: its value), and ×;
 * all cleared at once.
 */
function PinList({ pins, curves, geom, onPins }: { pins: Pins; curves: Curve[]; geom: ChartGeom; onPins: (p: Pins) => void }) {
  const points = pins.points.flatMap((p, n) => { const c = curves.find(x => x.key === p.key); return c && p.i < c.x.length ? [{ p, n, c }] : [] })
  if (!points.length && !pins.lines.length) return null
  const relabel = <T extends { label?: string }>(list: T[], n: number, label: string) => list.map((e, j) => (j === n ? { ...e, label: label || undefined } : e))
  const named = (c: Curve) => { const n = kit.curveName(c); return n.name + (n.source ? ' · ' + n.source : '') }
  const row = 'grid grid-cols-[14px_minmax(0,1fr)_minmax(0,160px)_22px] items-center gap-2 text-caption'
  return (
    <div className="flex flex-col gap-1" aria-label="marks and lines">
      {points.map(({ p, n, c }) => (
        <div key={'p' + n} className={row}>
          <span className="size-2.5 justify-self-center rounded-full" style={{ background: c.color }} aria-hidden />
          <span className="truncate" title={named(c)}>{c.x[p.i].toFixed(geom.xDigits)}, {c.y[p.i].toFixed(geom.yDigits)} · {named(c)}</span>
          <Input className="h-6 text-caption" value={p.label ?? ''} placeholder="label" aria-label={'label of the mark on ' + c.name} onChange={e => onPins({ ...pins, points: relabel(pins.points, n, e.target.value) })} />
          <button type="button" aria-label={'remove the mark on ' + c.name} className="grid size-[22px] place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground" onClick={() => onPins({ ...pins, points: pins.points.filter((_, j) => j !== n) })}>×</button>
        </div>
      ))}
      {pins.lines.map((l, n) => (
        <div key={'l' + n} className={row}>
          <svg width={14} height={10} aria-hidden className="justify-self-center">{l.axis === 'x' ? <line x1={7} x2={7} y1={0} y2={10} stroke="currentColor" strokeDasharray="2 2" /> : <line x1={0} x2={14} y1={5} y2={5} stroke="currentColor" strokeDasharray="2 2" />}</svg>
          <span className="truncate">{(l.axis === 'x' ? 'vertical line at x = ' : 'horizontal line at y = ') + l.v}</span>
          <Input className="h-6 text-caption" value={l.label ?? ''} placeholder="label" aria-label={'label of the line at ' + l.axis + ' = ' + l.v} onChange={e => onPins({ ...pins, lines: relabel(pins.lines, n, e.target.value) })} />
          <button type="button" aria-label={'remove the line at ' + l.axis + ' = ' + l.v} className="grid size-[22px] place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground" onClick={() => onPins({ ...pins, lines: pins.lines.filter((_, j) => j !== n) })}>×</button>
        </div>
      ))}
      <button type="button" className="self-start text-caption text-muted-foreground underline underline-offset-2 hover:text-foreground" onClick={() => onPins(NO_PINS)}>clear all</button>
    </div>
  )
}

/** A box and its size, followed. */
function useSize() {
  const box = React.useRef<HTMLDivElement>(null), [size, setSize] = React.useState({ w: 0, h: 0 })
  React.useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize(s => (s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight })))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [box, size] as const
}

/** A chart as a picture, without gestures or readout (R4b): for a card that opens it larger, which names it. */
export function ChartPicture({ height, ...o }: { height: number } & Pick<Parameters<typeof kit.chart>[0], 'curves' | 'xlabel' | 'ylabel' | 'pal' | 'y' | 'rule' | 'bands'>) {
  const [box, size] = useSize(), id = 'plot-' + React.useId().replace(/[^\w-]/g, ''), [{ steps }] = useChartPrefs()
  return <div ref={box} aria-hidden style={{ height }}>{size.w > 0 && toReact(kit.chart({ ...o, W: size.w, H: size.h, grid: o.curves[0]?.x ?? [], hover: null, marks: 'none', id, steps }).tree, 0)}</div>
}

/**
 * The chart, filling its box (or `height` tall); under the pointer, a rule, a dot on each curve and their values. The
 * gestures are the Matrix's (R8a): a click marks the nearest point (again: unmarks it), ⌘/Ctrl-click draws a vertical
 * line, with Shift a horizontal one; focused, ← → step along a curve (Shift: ten), ↑ ↓ change curve, Enter marks,
 * Esc hides the cursor.
 */
export function ChartPanel({ curves, grid, xlabel, ylabel, pal, marks, y, rule, xDigits, share, pins: held, onPins, height, className, empty, at = null, onAt, title, aside, ticksAs, bands, left, onLeft }: ChartOptions & {
  /** Its title (R3b), drawn over the plot; `aside`, the px its export menu takes at the title's right. */
  title?: string; aside?: number
  /** The name its tick steps are kept under while it is drawn, for its figures (T293): settings' steps, and in their place the ones it drew. */
  ticksAs?: string
  curves: Curve[]; grid: number[]; xlabel: string; ylabel: string; pal: Palette; marks: Marks; height?: number; className?: string; empty?: { title: string; hint: string } | null
  /** An x pointed at elsewhere (a structure's atom, R10b), read out while the pointer is not on the chart; and the x under the pointer, told back. */
  at?: number | null; onAt?: (x: number | null) => void
  /** The least left margin, and the one it takes, told back: for charts one above the other (R4a). */
  left?: number; onLeft?: (px: number) => void
  /** Keeping the marks and lines (R11c) where the chart's exports read them; without it the chart keeps its own. */
  onPins?: (p: Pins) => void
}) {
  const [box, size] = useSize()
  const id = 'plot-' + React.useId().replace(/[^\w-]/g, '')
  const [over, setHover] = React.useState<number | null>(null), [near, setNear] = React.useState<string | null>(null), hover = over ?? at
  const told = React.useRef(onAt)
  React.useLayoutEffect(() => { told.current = onAt })
  React.useEffect(() => { told.current?.(over) }, [over])
  const [own, setOwn] = React.useState<Pins>(NO_PINS), [said, setSaid] = React.useState('')
  const pins = held ?? own, setPins = onPins ?? setOwn, [{ steps }] = useChartPrefs()
  // The curve nearest the pointer is drawn over the others, which dim (Morpheus's 40 %, R7a).
  const drawn = React.useMemo(() => (near && curves.length > 1 ? curves.map(c => (c.key === near ? { ...c, hot: true, dim: false } : { ...c, dim: true })) : curves), [curves, near])
  const out = React.useMemo(() => (size.w && size.h ? kit.chart({ W: size.w, H: size.h, curves: drawn, grid, xlabel, ylabel, hover, marks, pal, animate: true, y, rule, id, xDigits, share, pins, steps, title, aside, bands, left }) : null), [size, drawn, grid, xlabel, ylabel, hover, marks, pal, y, rule, id, xDigits, share, pins, steps, title, aside, bands, left])
  const geom: ChartGeom | null = out?.geom ?? null
  React.useEffect(() => { if (ticksAs && geom && curves.length) { charts.steps.set(ticksAs, { ...steps, [axisUnit(xlabel)]: geom.steps.x, [axisUnit(ylabel)]: geom.steps.y }); return () => { charts.steps.delete(ticksAs) } } }, [ticksAs, geom, curves.length, steps, xlabel, ylabel])
  React.useEffect(() => { if (geom) onLeft?.(geom.m.l) }, [geom, onLeft])
  const xv = geom && hover != null ? geom.m.l + ((hover - geom.x0) / (geom.x1 - geom.x0 || 1)) * geom.iw : 0
  const read = geom && hover != null ? kit.hoverRows(curves, hover) : []
  // Data ↔ pixels on this chart's axes.
  const px = (x: number) => geom!.m.l + ((x - geom!.x0) / (geom!.x1 - geom!.x0 || 1)) * geom!.iw, py = (y: number) => geom!.m.t + geom!.ih - ((y - geom!.y0) / (geom!.y1 - geom!.y0 || 1)) * geom!.ih
  const fmt = (v: number, d: number) => v.toFixed(d)
  const pin = (c: Curve, i: number) => {
    const had = pins.points.some(p => p.key === c.key && p.i === i)
    setPins({ ...pins, points: had ? pins.points.filter(p => !(p.key === c.key && p.i === i)) : [...pins.points, { key: c.key, i }] })
    setSaid((had ? 'unmarked ' : 'marked ') + c.name + ' at ' + fmt(c.x[i], geom!.xDigits) + ', ' + fmt(c.y[i], geom!.yDigits))
  }
  const line = (axis: 'x' | 'y', v: number) => {
    const had = pins.lines.some(l => l.axis === axis && l.v === v)
    setPins({ ...pins, lines: had ? pins.lines.filter(l => !(l.axis === axis && l.v === v)) : [...pins.lines, { axis, v }] })
    setSaid((had ? 'removed the ' : '') + (axis === 'x' ? 'vertical line at ' : 'horizontal line at ') + v)
  }
  const onClick = (e: React.MouseEvent) => {
    if (!geom || !curves.length) return
    const r = e.currentTarget.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top
    if (x < geom.m.l || x > geom.m.l + geom.iw || y < geom.m.t || y > geom.m.t + geom.ih) return
    const dx = geom.x0 + ((x - geom.m.l) / geom.iw) * (geom.x1 - geom.x0), dy = geom.y0 + ((geom.m.t + geom.ih - y) / geom.ih) * (geom.y1 - geom.y0)
    if (e.metaKey || e.ctrlKey) { line(e.shiftKey ? 'y' : 'x', e.shiftKey ? roundToAxis(dy, geom.y0, geom.y1) : roundToAxis(dx, geom.x0, geom.x1)); return }
    // The nearest point on screen, within 12 px, among a few on either side of the pointer's x on each curve.
    let best: { c: Curve; i: number; d: number } | null = null
    for (const c of curves) {
      const i0 = nearestIndex(c.x, c.y, dx)
      for (let i = Math.max(0, i0 - 4); i <= Math.min(c.x.length - 1, i0 + 4); i++) { const d = Math.hypot(px(c.x[i]) - x, py(c.y[i]) - y); if (d <= 12 && (!best || d < best.d)) best = { c, i, d } }
    }
    if (best) pin(best.c, best.i)
  }
  const onKey = (e: React.KeyboardEvent) => {
    const a = chartKey(e)
    if (!a || !geom || !curves.length) return
    const c = curves.find(x => x.key === near) ?? curves[0], i = hover == null ? 0 : nearestIndex(c.x, c.y, hover), at = (k: Curve, j: number) => { setNear(k.key); setHover(k.x[Math.max(0, Math.min(k.x.length - 1, j))]) }
    if (a === 'hide') { if (hover == null) return; setHover(null); setNear(null) }
    else if (a === 'mark') { if (hover != null) pin(c, i) }
    else if ('step' in a) at(c, hover == null ? 0 : i + a.step)
    else if ('to' in a) at(c, a.to === 'first' ? 0 : c.x.length - 1)
    else if ('curve' in a) { const k = curves[(curves.indexOf(c) + a.curve + curves.length) % curves.length]; at(k, hover == null ? 0 : nearestIndex(k.x, k.y, hover)) }
    else if (hover != null) line(a.line, a.line === 'x' ? c.x[i] : c.y[i])
    e.preventDefault(); e.stopPropagation()
  }
  return (<>
    <div ref={box} data-slot="chart" className={cn('relative outline-offset-2', height ? null : 'min-h-[260px]', className)} style={height ? { height } : undefined}
      tabIndex={curves.length ? 0 : undefined} role={curves.length ? 'group' : undefined} aria-label={curves.length ? (title ? title + ': ' : '') + ylabel + ' against ' + xlabel + ': hover or use the arrow keys to read values; click marks a point' : undefined}
      onClick={onClick} onKeyDown={onKey} onBlur={() => { setHover(null); setNear(null) }} onMouseEnter={e => { charts.pointed = e.currentTarget }}
      onMouseMove={e => {
        if (!geom) return
        const box = e.currentTarget.getBoundingClientRect(), r = kit.hoverX(geom, e.clientX - box.left), py = e.clientY - box.top
        if (r !== hover) setHover(r)
        // Within 10 px of a curve at this x: that one.
        let best: string | null = null, d = 10
        if (r != null) for (const { curve, v } of kit.hoverRows(curves, r)) { const at = geom.m.t + geom.ih - ((v - geom.y0) / (geom.y1 - geom.y0 || 1)) * geom.ih; if (Math.abs(at - py) < d) { d = Math.abs(at - py); best = curve.key } }
        if (best !== near) setNear(best)
      }}
      onMouseLeave={e => { setHover(null); setNear(null); if (charts.pointed === e.currentTarget) charts.pointed = null }}>
      <div className="absolute inset-0">{out && toReact(out.tree, 0)}</div>
      <span className="sr-only" aria-live="polite">{said}</span>
      {empty && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 px-6 text-center">
          <div className="text-heading font-bold">{empty.title}</div>
          <div className="max-w-[46ch] text-caption text-muted-foreground">{empty.hint}</div>
        </div>
      )}
      {geom && hover != null && curves.length > 0 && (
        <div data-slot="readout" className="pointer-events-none absolute z-10 flex w-[300px] flex-col gap-1 rounded-lg border border-border bg-popover px-2.5 py-2 shadow-menu" style={{ left: Math.max(0, xv + 314 > size.w ? xv - 314 : xv + 14), top: geom.m.t + 4 }}>
          <div className="text-caption text-muted-foreground">{kit.readoutTitle(geom, xlabel, ylabel, hover, bands)}</div>
          {read.slice(0, 14).map(({ curve: c, v }) => (
            <div key={c.key} className="grid grid-cols-[22px_minmax(0,1fr)_auto_auto] items-center gap-[7px] text-caption">
              <Swatch color={c.color} dash={c.dash} />
              <span className="truncate font-bold" style={{ color: c.color }}>{kit.curveName(c).name}</span>
              <span className="truncate text-muted-foreground">{kit.curveName(c).source}</span>
              <span>{v.toFixed(geom.yDigits)}</span>
            </div>
          ))}
          {read.length > 14 && <div className="text-caption text-muted-foreground">+ {read.length - 14} more</div>}
        </div>
      )}
    </div>
    {geom?.refused && curves.length > 0 && <p className="m-0 text-caption text-muted-foreground">{geom.refused}</p>}
    {geom && <PinList pins={pins} curves={curves} geom={geom} onPins={p => { setPins(p); setSaid(p === NO_PINS ? 'marks cleared' : '') }} />}
  </>)
}

/** What a chart exports under (R6a): its file's own name and the fields of the name template (R6b), its title, its data as CSV, and (when it can be one) an HTML page. */

/**
 * A chart's export menu (R6a): SVG, PDF and PNG through the Matrix's figures, in the export theme's palette; CSV at
 * gmx's own precision; the interactive HTML page when the chart can be one (else why not).
 */
export function ExportMenu({ exp, curves, xlabel, ylabel, marks, className, ticksAs, ...o }: ChartOptions & {
  ticksAs: string; exp: ChartExport; curves: (pal: Palette) => Curve[]; xlabel: string; ylabel: string; marks: Marks; className?: string
}) {
  // The marks and lines (R11c) as comment lines above the CSV's own.
  const csv = async () => withNotes(await exp.csv(), o.pins ? pinNotes(o.pins, curves(PALETTES.light)) : [])
  return <FigureMenu exp={{ ...exp, csv }} className={className} figure={pal => ({ ...inFigure(exp, pal), xlabel, ylabel, curves: curves(pal), marks, ...o, steps: charts.steps.get(ticksAs) })} />
}
/** What a chart's export says and holds beside its own curves, in a figure's palette. */
const inFigure = ({ title, sub, said, also, file, under }: ChartExport, pal: Palette) => ({ title, sub, said, also, file, ...(under ? { under: { ...under, curves: curvesOf(under.series, pal) } } : {}) })
/** The menu of anything drawn as a figure: a chart, or the interaction matrix (R6a). */
export function FigureMenu({ exp, figure, className }: { exp: ChartExport; figure: (pal: Palette) => Figure | MatrixFigure; className?: string }) {
  const [busy, setBusy] = React.useState(false), [prefs] = useExportPrefs(), hints = formatHints(prefs, '')
  const trigger = React.useRef<HTMLButtonElement>(null)
  const go = async (f: string) => {
    setBusy(true)
    try {
      const name = (ext: string) => fileName(prefs.name, { ...exp.fields, file: exp.file }, ext)
      if (f === 'csv') download(new Blob([await exp.csv()], { type: 'text/csv;charset=utf-8' }), name('csv'))
      else if (f === 'html') { if (exp.html) download(new Blob([await exp.html()], { type: 'text/html;charset=utf-8' }), name('html')) }
      else if (f === 'svg' || f === 'pdf' || f === 'png') download(await figureFile(figure(PALETTES[prefs.theme === 'dark' ? 'dark' : 'light']), f, prefs), name(f))
    } finally { setBusy(false) }
  }
  // The export key exports this chart in the default format while it is focused or under the pointer (R8b).
  React.useEffect(() => { const t = trigger.current; if (!t) return; charts.menus.set(t, () => void go(prefs.format)); return () => { charts.menus.delete(t) } })
  return (
    <Select value="" onValueChange={v => void go(v)}>
      <SelectTrigger ref={trigger} size="sm" className={cn('h-7 gap-1.5 border-transparent bg-transparent px-2 text-muted-foreground hover:text-foreground', className)} aria-label={'export ' + exp.title} disabled={busy}>
        <Download className="size-3.5" />{busy ? 'exporting…' : 'export'}
      </SelectTrigger>
      <SelectContent align="end">
        {(['svg', 'pdf', 'png'] as const).map(f => <SelectItem key={f} value={f}>{f} · {hints[f]}{prefs.format === f ? ' · default' : ''}</SelectItem>)}
        <SelectItem value="csv">csv · {exp.points ?? 'every point as gmx wrote it'}</SelectItem>
        {exp.html !== undefined && <SelectItem value="html" disabled={!exp.html}>html · {exp.html ? 'interactive page, one file' : exp.why}</SelectItem>}
      </SelectContent>
    </Select>
  )
}

/**
 * A result's export (R9b, the action bar's): every chart of the page as figures, laid out as settings → export says
 * (one PDF, a file each, or one grid), or every chart's CSV, a file each.
 */
export function ExportAll({ figures, file, fields }: { figures: Map<string, PageFigure>; file: string; fields?: NameFields }) {
  const [busy, setBusy] = React.useState(false), [prefs] = useExportPrefs()
  const go = async (what: string) => {
    const list = [...figures.values()].filter(f => what === 'csv' || !f.exp.within)
    if (!list.length) return
    setBusy(true)
    try {
      const taken = new Set<string>(), name = (f: PageFigure, ext: string) => fileName(prefs.name, { ...f.exp.fields, file: f.exp.file }, ext, taken)
      if (what === 'csv') { for (const f of list) { const g = f.figure(PALETTES.light); download(new Blob([withNotes(await f.exp.csv(), g.pins ? pinNotes(g.pins, g.curves) : [])], { type: 'text/csv;charset=utf-8' }), name(f, 'csv')) } return }
      const pal = PALETTES[prefs.theme === 'dark' ? 'dark' : 'light'], ext = prefs.layout === 'pdf' ? 'pdf' : prefs.format
      const out = await figureFiles(list.map(f => ({ figure: f.figure(pal), name: name(f, ext) })), prefs, fileName(prefs.name, { ...fields, file }, 'x').replace(/\.x$/, ''))
      out.forEach(f => download(f.blob, f.name))
    } finally { setBusy(false) }
  }
  const layout = prefs.layout === 'pdf' ? 'one PDF, a page each' : prefs.layout === 'grid' ? 'one ' + prefs.format + ' grid' : 'a ' + prefs.format + ' each'
  return (
    <Select value="" onValueChange={v => void go(v)}>
      <SelectTrigger size="sm" aria-label="export this result" disabled={busy}><Download className="size-3.5" />{busy ? 'exporting…' : 'export'}</SelectTrigger>
      <SelectContent align="end">
        <SelectItem value="figures">figures · every chart, {layout} (settings → export)</SelectItem>
        <SelectItem value="csv">csv · every chart's points, a file each</SelectItem>
      </SelectContent>
    </Select>
  )
}

/** The interactive page of a result's chart (R6a), from the (de)Cypher export, loaded when asked: with its groups' labels and its marks and lines (review). */
async function resultHtml(given: ChartExport, series: Series[], xlabel: string, ylabel: string, o: Pick<ChartOptions, 'y' | 'rule' | 'xDigits' | 'bands'>, pins: Pins, named: Record<string, string>) {
  const { exportData, exportHtml, fontData } = await import('../decypher/export')
  const { steps, title: template } = chartPrefs()
  const sub = [given.said ?? given.sub, bandWords(series)].filter(Boolean).join(' · ')
  const a = { ...kit.withLabels(resultAnalysis({ id: 'result', title: given.title, sub, xlabel, ylabel, series, y: o.y ?? 'zero', rule: o.rule === undefined ? 1 : o.rule, xDigits: o.xDigits, bands: o.bands })!, named), place: given.place }
  const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
  const d = exportData({ analyses: [a], structs: {}, selected: () => a.sels.map(g => g.name), tones: {}, compare: null, view: { rep: 'ball & stick', rest: 'grey', labels: true, hydrogens: true, arrange: 'side by side', pins: resultPins(pins, series) }, theme, tokens: TOKENS_BY_THEME, structures: false, by: 'gmx-cypher', header: chartTitle(template, [given.place], given.title), steps, template })
  return exportHtml(d, await fontData())
}

/**
 * A result's chart (R5c): its series as the core's curves, in the page's theme, under its title (R3b), and, of several
 * curves, the one legend (R8a): a curve alone, shown or hidden (a hidden one leaves the scale), highlighted, or dimmed
 * from its menu; with `exp`, its export menu (R6a), which exports every curve, shown or not.
 */
export function SeriesChart({ series, xlabel, ylabel, marks = 'none', height = 240, ramp, exp: given, ...o }: ChartOptions & {
  series: Series[]; xlabel: string; ylabel: string; marks?: Marks; height?: number; exp?: ChartExport
  /** Ordered curves (R7a): the legend is a bar of their ramp, from the first curve's name to the last's. */
  ramp?: { first: string; last: string }
}) {
  const pal = PALETTES[usePageTheme()], named = React.useContext(LabelsContext), [{ title: template }] = useChartPrefs()
  const exp = React.useMemo(() => given && { ...given, title: chartTitle(template, [given.place], given.title) }, [given, template])
  const labelled = React.useCallback((p: Palette) => curvesOf(series, p).map(c => (named[c.name] ? { ...c, label: named[c.name] } : c)), [series, named])
  const all = React.useMemo(() => labelled(pal), [labelled, pal])
  const [hidden, setHidden] = React.useState<string[]>([]), [dimmed, setDimmed] = React.useState<string[]>([]), [lit, setLit] = React.useState<string | null>(null), [pins, setPins] = React.useState<Pins>(NO_PINS)
  const curves = React.useMemo(() => all.filter(c => !hidden.includes(c.key)).map(c => (lit ? { ...c, dim: c.key !== lit } : dimmed.includes(c.key) ? { ...c, dim: true } : c)), [all, hidden, dimmed, lit])
  // On a result page, the chart is one of its figures (R9b) while it is drawn.
  const figures = React.useContext(FiguresContext), fid = React.useId()
  React.useEffect(() => {
    if (!figures || !exp) return
    figures.set(fid, { exp, figure: p => ({ ...inFigure(exp, p), xlabel, ylabel, curves: labelled(p), marks, ...o, pins, steps: charts.steps.get(fid) }) })
    return () => { figures.delete(fid) }
  })
  const { y, rule, xDigits, bands } = o, twins = React.useContext(TwinsContext)
  const full = React.useMemo(() => exp && { ...exp, ...(resultAnalysis({ id: 'r', title: '', sub: '', xlabel, ylabel, series }) ? { html: () => resultHtml(given!, series, xlabel, ylabel, { y, rule, xDigits, bands }, pins, named) } : { html: null, why: 'its curves are on different x grids' }) },
    [given, exp, series, xlabel, ylabel, y, rule, xDigits, bands, pins, named])
  return (
    <figure className="relative m-0 flex flex-col gap-2">
      {full && <ExportMenu className="absolute right-0 top-0 z-[1]" exp={full} ticksAs={fid} curves={labelled} xlabel={xlabel} ylabel={ylabel} marks={marks} {...o} pins={pins} />}
      <ChartPanel curves={curves} grid={curves[0]?.x ?? []} xlabel={xlabel} ylabel={ylabel} pal={pal} marks={marks} height={height} {...o} {...twins} ticksAs={fid} pins={pins} onPins={setPins} title={exp && exp.title !== exp.heading ? exp.title : undefined} aside={exp ? 96 : 0} />
      {ramp && curves.length > 1 && (
        <figcaption className="flex flex-wrap items-center gap-x-3 text-caption text-muted-foreground">
          <span>{ramp.first}</span>
          <span aria-hidden className="h-1.5 w-48 rounded-full" style={{ background: 'linear-gradient(to right, ' + curves.map(c => c.color).join(', ') + ')' }} />
          <span>{ramp.last}</span>
          <span>· {curves.length} curves, in order · hover one to see it alone</span>
        </figcaption>
      )}
      {!curves.length && <p className="m-0 text-caption text-muted-foreground">every curve is hidden · click a name below to show it</p>}
      {all.length > 1 && !ramp && (
        <figcaption>
          <Legend label={'curves of ' + ylabel} items={all.map(c => ({ ...c, label: c.label ?? c.name }))} shown={all.filter(c => !hidden.includes(c.key)).map(c => c.key)} onShown={k => setHidden(all.filter(c => !k.includes(c.key)).map(c => c.key))}
            onHover={setLit} dimmed={dimmed} onDimmed={setDimmed} className="gap-x-3 gap-y-1"
            itemClass={(_, on) => cn('inline-flex items-center gap-2 rounded-md px-1 text-caption hover:text-foreground', on ? 'text-muted-foreground' : 'text-muted-foreground/60 line-through')}
            itemStyle={c => ({ opacity: dimmed.includes(c.key) ? 0.4 : 1 })} item={c => <><Swatch color={c.color} dash={c.dash} />{c.label ?? c.name}</>} />
        </figcaption>
      )}
    </figure>
  )
}
