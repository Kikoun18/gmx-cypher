// What (de)Cypher shows, kept in this browser (a convenience, never data): the vault RDFs and records on disk you
// picked, and how you last looked at them. Jobs are in the address; files from disk are read in the page, not kept.

import * as React from 'react'
import type { Correction } from '../../../matrix/src/lib/correct'
import type { ColorBy, Arrange, LineStyle, Marks, Pins, Rep, Rest, Prints, Rule, Scale } from '../core/kit'
import { kit } from '../core/index'
import { cleanPmfView, PMF_VIEW, type PmfView } from './pmfGraph'

export type SourceRef =
  | { kind: 'job'; id: string }
  | { kind: 'record'; path: string }
  | { kind: 'vault'; project: string; row: string; rdf: string }

export const refKey = (r: SourceRef) => (r.kind === 'job' ? 'job:' + r.id : r.kind === 'record' ? 'record:' + r.path : 'vault:' + r.project + '/' + r.row + '/' + r.rdf)

const REFS = 'gmx-cypher-decypher-sources', VIEW = 'gmx-cypher-decypher-view'

function load<T>(key: string, check: (v: unknown) => T | null): T | null {
  try { const v = localStorage.getItem(key); return v ? check(JSON.parse(v)) : null } catch { return null }
}
function save(key: string, v: unknown) { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* a convenience only */ } }

export const isRef = (r: unknown): r is SourceRef => {
  const x = r as Record<string, unknown> | null
  return !!x && ((x.kind === 'job' && typeof x.id === 'string') || (x.kind === 'record' && typeof x.path === 'string') || (x.kind === 'vault' && ['project', 'row', 'rdf'].every(k => typeof x[k] === 'string')))
}

/**
 * What compare shows: the jobs the address names (the jobs list's selection, R9a), then the vault RDFs and runs on
 * disk picked, kept in this browser in the order they were picked. A job is never kept here: the address holds it.
 */
export function useDecypherSources(jobs: string[], setJobs: (ids: string[]) => void) {
  const [stored, setStored] = React.useState<SourceRef[]>(() => load(REFS, v => (Array.isArray(v) ? v.filter(isRef).filter(r => r.kind !== 'job') : null)) ?? [])
  React.useEffect(() => save(REFS, stored), [stored])
  const refs = React.useMemo(() => [...jobs.map((id): SourceRef => ({ kind: 'job', id })), ...stored], [jobs, stored])
  const keys = new Set(refs.map(refKey))
  const set = (next: SourceRef[]) => { setJobs(next.flatMap(r => (r.kind === 'job' ? [r.id] : []))); setStored(next.filter(r => r.kind !== 'job')) }
  return {
    refs,
    has: (r: SourceRef) => keys.has(refKey(r)),
    toggle: (r: SourceRef) => set(keys.has(refKey(r)) ? refs.filter(x => refKey(x) !== refKey(r)) : [...refs, r]),
    add: (rs: SourceRef[]) => set([...refs, ...rs.filter(r => !keys.has(refKey(r)))]),
    remove: (key: string) => set(refs.filter(x => refKey(x) !== key)),
    /** What a saved view shows (R14b), in place of what compare shows now. */
    replace: (next: SourceRef[]) => set(next),
  }
}
export type DecypherSources = ReturnType<typeof useDecypherSources>

/** RDFs shown as one card because they differ only in their reference: the first leads; `off` are those whose reference is not plotted. */
export interface Morph { ids: string[]; off: string[] }
/** A morph as it shows now: the RDFs that are shown, and those of them whose reference is plotted. */
export interface ActiveMorph { ids: string[]; on: string[] }

export interface View {
  mode: 'each' | 'one'
  colorBy: ColorBy
  rep: Rep
  rest: Rest
  arrange: Arrange
  labels: boolean
  hydrogens: boolean
  /** The peak marks the charts draw (R3d): the maximum filled, the first shell hollow. A view saved before kept a `peaks` switch. */
  marks: Marks
  /** Picking a group in one job picks the same group in the others. */
  link: boolean
  /** Analyses left out of the view, by id. */
  hidden: string[]
  /** The plotted groups of each analysis, by id. */
  selected: Record<string, string[]>
  /** The analysis whose structure and groups lead the one graph. */
  focus: string | null
  /** RDFs morphed into one card each (while each job is shown). */
  morphed: Morph[]
  /** The axes the cards' charts share (R11a), among like quantities; the cards reset to their own scale, by lead id. */
  scale: Scale
  ownScale: string[]
  /** Curves' styles of their own (R11b), by curve key. */
  styles: Record<string, LineStyle>
  /** Each chart's marks and lines (R11c): by its card's lead id, `one` for the one graph. */
  pins: Record<string, Pins>
  /** What a cell of the interaction matrix shows (R6a, T285). */
  matrix: Rule
  /** The r, in nm, its coordination numbers are read at (T344). */
  matrixR: number | null
  /** How the fingerprints of several trajectories show (R6c), and the two of a difference, each by the ids of its RDFs: it stays while one of them is shown. */
  prints: Prints
  pair: [string[], string[]] | null
  /** How the one graph shows PMFs (R5a). */
  pmf: PmfView
}

export const DEFAULT_VIEW: View = { mode: 'each', colorBy: 'group', rep: 'ball & stick', rest: 'grey', arrange: 'side by side', labels: true, hydrogens: true, marks: 'both', link: false, hidden: [], selected: {}, focus: null, morphed: [], scale: 'own', ownScale: [], styles: {}, pins: {}, matrix: 'peak', matrixR: null, prints: 'all in one', pair: null, pmf: PMF_VIEW }

export function checkView(v: unknown): View | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Partial<View>, d = DEFAULT_VIEW, one = <T>(x: unknown, ok: readonly T[], def: T) => (ok.includes(x as T) ? (x as T) : def)
  const bool = (x: unknown, def: boolean) => (typeof x === 'boolean' ? x : def)
  const selected: Record<string, string[]> = {}
  for (const [k, l] of Object.entries(o.selected && typeof o.selected === 'object' ? o.selected : {})) if (Array.isArray(l)) selected[k] = l.filter(x => typeof x === 'string')
  const strs = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : [])
  const pair = (Array.isArray(o.pair) ? (o.pair as unknown[]) : []).map(p => strs(typeof p === 'string' ? [p] : p))
  const morphed = (Array.isArray(o.morphed) ? o.morphed : []).map(m => ({ ids: strs((m as Morph)?.ids), off: strs((m as Morph)?.off) })).filter(m => m.ids.length > 1)
  return {
    mode: one(o.mode, ['each', 'one'] as const, d.mode), colorBy: one(o.colorBy, ['group', 'job'] as const, d.colorBy),
    // A view saved before the one set of style names (R9b) said licorice and spacefill.
    rep: one(({ licorice: 'sticks', spacefill: 'spheres' } as Record<string, string>)[o.rep as string] ?? o.rep, ['ball & stick', 'sticks', 'spheres'] as const, d.rep), rest: one(o.rest, ['tinted', 'grey', 'ghost'] as const, d.rest),
    arrange: one(o.arrange, ['side by side', 'frame positions'] as const, d.arrange),
    labels: bool(o.labels, d.labels), hydrogens: bool(o.hydrogens, d.hydrogens), marks: one(o.marks, ['both', 'maximum', 'first shell', 'none'] as const, (o as { peaks?: boolean }).peaks === false ? 'none' : d.marks), link: bool(o.link, d.link),
    hidden: Array.isArray(o.hidden) ? o.hidden.filter(x => typeof x === 'string') : [], selected, focus: typeof o.focus === 'string' ? o.focus : null, morphed,
    scale: one(o.scale, ['own', 'x', 'y', 'both'] as const, d.scale), ownScale: strs(o.ownScale), styles: kit.cleanStyles(o.styles),
    pins: Object.fromEntries(Object.entries(o.pins && typeof o.pins === 'object' ? o.pins : {}).map(([k, p]) => [k, kit.cleanPins(p)])), matrix: one(o.matrix, ['peak', 'shell', 'number'] as const, d.matrix), matrixR: typeof o.matrixR === 'number' && o.matrixR > 0 && Number.isFinite(o.matrixR) ? o.matrixR : null,
    prints: one(o.prints, ['all in one', 'side by side', 'difference'] as const, d.prints), pair: pair.length === 2 && pair.every(p => p.length) ? [pair[0], pair[1]] : null, pmf: cleanPmfView(o.pmf),
  }
}

/** The view with only these sources' state (R14b, review): what a source removed since left behind is not saved. */
export function viewOf(v: View, ids: Set<string>): View {
  const keep = (id: string) => ids.has(id), only = <T>(o: Record<string, T>, ok: (k: string) => boolean) => Object.fromEntries(Object.entries(o).filter(([k]) => ok(k)))
  return {
    ...v, hidden: v.hidden.filter(keep), selected: only(v.selected, keep), focus: v.focus && keep(v.focus) ? v.focus : null,
    morphed: v.morphed.map(m => ({ ids: m.ids.filter(keep), off: m.off.filter(keep) })).filter(m => m.ids.length > 1), ownScale: v.ownScale.filter(keep), pair: v.pair?.every(p => p.some(keep)) ? [v.pair[0].filter(keep), v.pair[1].filter(keep)] : null,
    // A curve's style is keyed by its result's id, its group and its name; the one graph's marks by `one`.
    styles: only(v.styles, k => keep(k.split('|')[0])), pins: only(v.pins, k => k === 'one' || keep(k)),
    pmf: { ...v.pmf, minus: v.pmf.minus && keep(v.pmf.minus) ? v.pmf.minus : null, temps: only(v.pmf.temps, keep), called: only(v.pmf.called, keep) },
  }
}

/** The view without what it says of dropped files that are gone (`files`: those there are): their being a PMF, their typed temperature and the difference counted from them, which a new file of the same name would get (review). */
export function withoutFiles(v: View, files: string[]): View {
  const there = (k: string) => !k.startsWith('file:') || files.includes(k), only = <T>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).filter(([k]) => there(k)))
  return { ...v, pmf: { ...v.pmf, minus: v.pmf.minus && there(v.pmf.minus) ? v.pmf.minus : null, temps: only(v.pmf.temps), called: only(v.pmf.called) } }
}

/** The view as compare was left; one from before PMFs had a view of their own starts as a new one does. */
const lastView = () => load(VIEW, v => checkView({ pmf: PMF_VIEW, ...(v as object) })) ?? DEFAULT_VIEW

/** The overview's chosen PMFs on compare's one graph (R5a), which opens next: what compare holds already stays there, hidden, a dropped file called a PMF too. */
export function openGraph(sources: Pick<DecypherSources, 'refs' | 'add'>, records: string[], how: Correction, temps: Record<string, number>) {
  const refs = records.map((path): SourceRef => ({ kind: 'record', path })), ids = refs.map(refKey), v = lastView(), rest = (l: string[]) => l.filter(x => !ids.includes(x))
  save(VIEW, { ...v, mode: 'one', colorBy: 'job', focus: ids[0], hidden: rest([...new Set([...v.hidden, ...sources.refs.map(refKey), ...Object.keys(v.pmf.called)])]), selected: Object.fromEntries(rest(Object.keys(v.selected)).map(k => [k, v.selected[k]])),
    // The vertical lines were placed on the graph before: here they would give an integral nobody asked for.
    pins: v.pins.one ? { ...v.pins, one: { ...v.pins.one, lines: v.pins.one.lines.filter(l => l.axis !== 'x') } } : v.pins,
    pmf: { ...PMF_VIEW, called: v.pmf.called, how, temps: { ...v.pmf.temps, ...Object.fromEntries(Object.entries(temps).map(([p, t]) => ['record:' + p, t])) } } })
  sources.add(refs)
}

/** `files`: the dropped files there are, by their results' ids. */
export function useView(files: string[]) {
  const [view, setView] = React.useState<View>(() => withoutFiles(lastView(), files))
  React.useEffect(() => save(VIEW, view), [view])
  const patch = React.useCallback((p: Partial<View> | ((v: View) => Partial<View>)) => setView(v => ({ ...v, ...(typeof p === 'function' ? p(v) : p) })), [])
  return [view, patch] as const
}

/** `other` joins `lead`'s card (making one if it has none), its reference plotted; any card it was in loses it. */
export function joinMorph(list: Morph[], lead: string, other: string): Morph[] {
  if (lead === other) return list
  const rest = list.map(m => ({ ids: m.ids.filter(x => x !== other), off: m.off.filter(x => x !== other) })).filter(m => m.ids.length > 1)
  const own = rest.find(m => m.ids.includes(lead))
  if (own) return rest.map(m => (m === own ? { ids: [...m.ids, other], off: m.off } : m))
  return [...rest, { ids: [lead, other], off: [] }]
}

/** The morphs as they show: only RDFs that are shown, a card needs two, and one with no reference plotted plots them all. */
export function activeMorphs(list: Morph[], shown: string[]): ActiveMorph[] {
  const seen = new Set<string>()
  return list.flatMap(m => {
    const ids = m.ids.filter(x => shown.includes(x) && !seen.has(x))
    if (ids.length < 2) return []
    ids.forEach(x => seen.add(x))
    const on = ids.filter(x => !m.off.includes(x))
    return [{ ids, on: on.length ? on : ids }]
  })
}

/** After the references plotted in `lead`'s card are `on`: the others are off. */
export function setMorphRefs(list: Morph[], lead: string, on: string[]): Morph[] {
  return list.map(m => (m.ids.includes(lead) ? { ids: m.ids, off: m.ids.filter(x => !on.includes(x)) } : m))
}

/** Splitting `lead`'s card: its RDFs are shown one by one again. */
export const splitMorph = (list: Morph[], lead: string): Morph[] => list.filter(m => !m.ids.includes(lead))
