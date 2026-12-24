// Compare's one graph of free energies (R5a, T321–T323): which PMFs it draws, from where each has its zero, the
// correction, the points, and one PMF's difference from the others; each of these in words. The page, its figures, its
// CSV and the HTML page all draw what oneGraph says, so none can leave out what another names. The arithmetic is correct.ts's.

import { CORRECTIONS, differenceOf, integral, leftOut, needsTemp, parseFormula, rangeText, within, type Correction, type How, type PmfRange, type Zero } from '../../../matrix/src/lib/correct'
import type { Limits } from '../../../matrix/src/lib/overlap'
import { likeOf } from '../core/cards'
import { kit, TONES } from '../core/index'
import type { Analysis, Pins } from '../core/kit'
import { pmfOf, pmfRows, suggested, suggestions, temperatures, without, type PmfFiles, type PmfRow } from '../lib/freeEnergy'
import { facts } from './parse'
import type { VaultPmf } from './vaultTypes'

/** How the graph shows PMFs, kept with the view: `zero` null: the one it starts with (T321); `minus`: the result the others are shown minus; `temps`: typed, by result; `called`: dropped files called a PMF, with their names. */
export interface PmfView { how: Correction | 'formula'; /** Yours, as typed (T280): read by parseFormula wherever it comes from. */ formula: string; zero: Zero | null; points: 'own' | 'shared' | 'whole'; minus: string | null; temps: Record<string, number>; called: Record<string, string> }
export const PMF_VIEW: PmfView = { how: 'none', formula: '', zero: null, points: 'own', minus: null, temps: {}, called: {} }
/** As a view saved before batch 7c drew them: whole curves, as their files have them. */
export const WRITTEN: PmfView = { ...PMF_VIEW, zero: 'written', points: 'whole' }
export function cleanPmfView(raw: unknown): PmfView {
  if (!raw || typeof raw !== 'object') return WRITTEN
  const o = raw as Record<string, unknown>, one = <T>(x: unknown, ok: readonly T[], def: T) => (ok.includes(x as T) ? (x as T) : def)
  const only = <T>(x: unknown, ok: (v: unknown) => boolean) => Object.fromEntries(Object.entries(x && typeof x === 'object' ? x : {}).filter(([, v]) => ok(v))) as Record<string, T>
  return { how: one(o.how, ['none', '2kT', 'kT', 'formula'], 'none'), formula: typeof o.formula === 'string' ? o.formula.slice(0, 201) : '', zero: one(o.zero, ['written', 'minimum', 'tail', 'line'], null), points: one(o.points, ['own', 'shared', 'whole'], 'own'),
    minus: typeof o.minus === 'string' ? o.minus : null, temps: only(o.temps, v => typeof v === 'number' && v > 0), called: only(o.called, v => typeof v === 'string') }
}

const AXES = (unit: string) => ({ xlabel: 'ξ (' + unit + ')', ylabel: 'PMF (kJ/mol)' })
/** Its PMF is its first column: without the rows where that has no number, which a chart would draw at 0. */
function whole(a: Analysis): Analysis {
  const gaps = a.sels[0]?.gaps
  return gaps ? { ...a, x: without({ x: a.x, y: a.x }, gaps).x, sels: a.sels.map(s => ({ ...s, gaps: undefined, y: without({ x: a.x, y: s.y }, gaps).y })) } : a
}
/** A result with its PMF as its record says it: the axes named, the marks, and beside its facts its temperature; one that could not be read so says why. */
export function asPmf(a: Analysis, files: PmfFiles | { error: string } | undefined, limits: Limits): Analysis {
  if (!files) return a
  const p = 'error' in files ? null : pmfOf(files, limits), why = 'error' in files ? files.error : p!.problem ?? p!.unsure
  if (!p || why) return { ...a, sub: facts([a.sub, 'not read as a PMF: ' + why]) }
  return { ...whole(a), ...AXES(p.unit), ...(a.sels.length > 1 ? { ylabel: 'PMF and other columns (kJ/mol)' } : {}), pmf: p, plot: { ...a.plot!, bands: p.marks }, sub: facts([a.sub, p.temp != null ? p.temp + ' K' : 'temperature not known: ' + p.tempFrom, 'the whole curve as written, no correction', ...leftOut(p.lost)]) }
}
/** A dropped file called a PMF (T323), in nm and kJ/mol: its first two columns, from the smallest x to the largest. */
export function calledPmf(given: Analysis, name: string): Analysis {
  const lost = given.sels[0].gaps?.length, b = whole({ ...given, sels: given.sels.slice(0, 1) }), at = b.x.map((_, i) => i).sort((i, k) => b.x[i] - b.x[k])
  const a = { ...b, x: at.map(i => b.x[i]), sels: b.sels.map(s => ({ ...s, y: at.map(i => s.y[i]) })) }, method = name.trim() || a.label
  return { ...a, ...AXES('nm'), label: method, command: 'pmf', ref: null, sels: a.sels.map(s => ({ ...s, peak: null, shell: null })), plot: { y: 'data', rule: null }, place: { analysis: 'PMF', by: method, project: '', method: '', column: '', sequence: '', run: '' }, sub: facts([a.sub, 'called a PMF, in nm and kJ/mol']),
    pmf: { id: a.id, kind: 'other', method, name: a.title, made: null, time: null, curve: { x: a.x, y: a.sels[0].y }, lost, unit: 'nm', temp: null, tempFrom: 'a file has none', centres: [], marks: [], band: 'none', correction: { how: 'none', why: '' }, problem: null } }
}
/** A PMF of the vault (8a), as the Matrix reads it, with its own error as the band. */
export function ofVault(id: string, title: string, slot: string, source: string, p: VaultPmf): Analysis {
  const band = p.band ? '± ' + p.band : 'none'
  return { id, kind: 'vault', title, label: title + ' · ' + slot, x: p.x, ...AXES('nm'), command: 'pmf', ref: null, struct: null, structNote: 'a PMF of the vault has no atom groups, so no structure', plot: { y: 'data', rule: null },
    sels: [{ name: 'PMF', atoms: [], tone: TONES[0], y: p.y, peak: null, shell: null, ...(p.sd ? { err: p.sd } : {}) }], sub: facts([source, p.method, p.temp + ' K', p.band && 'band: ' + band, ...p.notes]),
    pmf: { id, kind: p.kind === 'umbrella' ? 'wham' : 'other', method: p.method, name: p.file, made: null, time: null, curve: { x: p.x, y: p.y }, unit: 'nm', temp: p.temp, tempFrom: 'the Matrix', centres: p.centres, marks: [], band, correction: suggested('', undefined, 'the vault doesn\'t say'), problem: null } }
}

/** The zero a graph starts with (T321): each one's minimum; the tail with a correction; what your formula gives, which would else undo a "y - 2.5". */
export const startZero = (how: How): Zero => (typeof how === 'object' ? 'written' : how === 'none' ? 'minimum' : 'tail')
export const pmfLabel = (how: How) => (typeof how === 'object' ? 'PMF by your formula' : how === 'none' ? 'PMF' : 'PMF ' + CORRECTIONS[how].replace('+', '+ '))
/** The correction, or your formula, as every title and export names it, with the temperature, whether or not it changes with that. */
export const correctionWords = (how: How, at: string) => (typeof how === 'object' ? 'your formula: ' + how.text : how === 'none' ? 'no correction' : CORRECTIONS[how]) + (at ? (needsTemp(how) ? ' at ' : ', at ') + at : '')
/** Names no two of which are the same: those given twice also by their files', then by a number. */
function apart(names: string[], files: string[]): string[] {
  const twice = (l: string[], n: string) => l.indexOf(n) !== l.lastIndexOf(n), by = names.map((n, i) => (twice(names, n) ? n + ' (' + files[i] + ')' : n))
  return by.map((n, i) => (by.indexOf(n) === i ? n : n + ' ' + by.slice(0, i + 1).filter(m => m === n).length))
}

export interface OneGraph {
  /** What is drawn, `focus` first; `count`: how many results it is made of. */
  focus: Analysis; plotted: Analysis[]; selected: string[]; refused: { a: Analysis; why: string }[]; count: number
  /** For PMFs: the correction, the zero and the points in one line; `over`: each one's range, for a figure, which has no table; `integral`: between two vertical lines (T282); `notes`: different temperatures and the differences; `said`: these and each one's numbers; the table's rows; `start`: the zero it starts with; `suggested`: what their pull coordinates suggest; and by result, each point drawn as its place in the file. */
  pmf?: { brief: string; over: string; integral: string | null; notes: string[]; said: string[]; rows: PmfRow[]; start: Zero; suggested: string[]; cuts: Record<string, number[]> }
}

/** The one graph (R10a): like quantities only, and PMFs (R5a) as `v` asks. `lines`: the vertical ones, as placed: with the zero *equal at a line* the first is the zero's; the next two have the integral between them. */
export function oneGraph(focus: Analysis, shown: Analysis[], selected: string[], v: PmfView, set: PmfRange, lines: number[]): OneGraph {
  const { plotted, refused } = likeOf(focus, shown)
  // An AWH file may have more columns (-more): with its PMF among those selected, the PMFs are drawn, and the others named.
  if (!focus.pmf || !selected.includes(focus.sels[0].name)) return { focus: focus.pmf && selected.length ? { ...focus, ylabel: selected.join(', ') } : focus, plotted, selected, refused, count: plotted.length }
  const others = selected.filter(n => n !== focus.sels[0].name), told = kit.resultNames(plotted), named = plotted.map((a, k) => a.sels[0].label ?? (told.length > 1 && new Set(told).size === told.length ? told[k] : a.pmf!.method)), names = apart(named, plotted.map(a => a.title)), read = v.how === 'formula' && v.formula.trim() ? parseFormula(v.formula) : null, how: How = v.how !== 'formula' ? v.how : read && !('error' in read) ? read : 'none'
  const line = v.zero === 'line' ? lines[0] ?? null : null, [a, b] = v.zero === 'line' ? lines.slice(1) : lines, start = startZero(how), bad = read && 'error' in read ? 'your formula is not read: ' + read.error : null, zero = v.zero === 'line' && line == null ? start : v.zero ?? start
  const shared = v.points === 'shared' && plotted.length > 1, rows = pmfRows(plotted.map((a, k) => ({ ...a.pmf!, id: a.id, method: names[k], problem: a.pmf!.problem ?? bad })), { shared, set, how, temps: v.temps, graph: { zero, line, whole: v.points === 'whole' } })
  const ok = rows.flatMap((r, k) => ('error' in r.numbers ? [] : [{ r, n: r.numbers, a: plotted[k], name: names[k] }])), one = ok.length === 1, ref = one ? undefined : ok.find(o => o.a.id === v.minus)
  const span = ok[0]?.r.span ?? null, unit = focus.pmf.unit, over = span ? rangeText(span, unit) : ''
  // Each curve drawn: a PMF, or its difference from the reference on the reference's points.
  const drawn = ok.filter(o => o !== ref).flatMap(o => {
    const d = ref && span ? differenceOf(ref.r.curve, o.r.curve, span) : null
    if (ref && (!d || 'error' in d)) return []
    return [{ ...o, d: d as Exclude<typeof d, { error: string }>, curve: d && 'curve' in d ? d.curve : o.r.curve, label: ref ? o.name + ' − ' + ref.name : o.name, file: (ref ?? o).a }]
  })
  // The umbrella PMFs' marks, where their points are drawn; whose they are, when several have any.
  const marked = ok.filter(o => o.r.p.marks.length), bands = marked.flatMap(o => {
    const { x } = ref ? drawn[0]?.curve ?? { x: [] } : o.r.curve
    return o.r.p.marks.flatMap(m => { const from = Math.max(m.from, x[0]), to = Math.min(m.to, x[x.length - 1]); return from < to ? [{ ...m, from, to, word: m.word + (marked.length > 1 ? ' · ' + o.name : '') }] : [] })
  })
  // Its error, at the points drawn: a correction only moves a PMF; a difference and a formula make another curve, which has none.
  const errAt = ({ a, curve }: (typeof drawn)[number]) => { const err = ref || typeof how === 'object' ? undefined : a.sels[0].err, at = new Map(a.x.map((x, i) => [x, i])); return { err: err && curve.x.map(x => err[at.get(x)!]) } }
  const ylabel = (ref ? 'difference in PMF' : pmfLabel(how)) + ' (kJ/mol)', out = drawn.map((o, k): Analysis => ({ ...o.a, ylabel, x: o.curve.x, ...(ref && o.a.place ? { place: { ...o.a.place, by: o.label } } : {}),
    sels: [{ ...o.a.sels[0], ...(ref ? { name: '− ' + ref.name } : {}), label: o.label, y: o.curve.y, ...errAt(o) }], plot: { y: 'data', rule: zero === 'written' ? null : 0, ...(!k && bands.length ? { bands } : {}) } }))
  const cold = ok.filter(o => o.r.temp == null).map(o => o.name), at = [...new Set(ok.flatMap(o => (o.r.temp == null ? [] : [o.r.temp + ' K']))), ...(cold.length ? ['a temperature not known' + (one ? '' : ' for ' + cold.join(', '))] : [])].join(' and '), f = (n: number) => n.toFixed(3)
  const ZERO: Record<Zero, string> = { written: typeof how === 'object' ? 'the zero it gives' : one ? 'the zero its file has' : "each file's own zero", minimum: (one ? 'its' : "each one's") + ' minimum at 0', tail: 'tail at 0 over ' + over, line: (one ? '0' : 'equal') + ' at ' + line + ' ' + unit }
  const own = (one ? '' : 'each ') + 'over its own range', POINTS = { own, shared: shared ? 'over the range they share' + (zero === 'tail' ? '' : ', ' + over) : own, whole: one ? 'the whole curve, its numbers over its own range' : "whole curves, each one's numbers over its own range" }
  const differ = temperatures(ok.map(o => o.r)), warm = differ ? [differ] : []
  const minus = drawn.flatMap(({ d, label, curve: { x } }) => (d ? [label + ': on ' + ref!.name + "'s " + x.length + ' points, ' + rangeText({ from: x[0], to: x[x.length - 1] }, unit) + ' · RMS ' + f(d.rms) + ' kJ/mol, largest ' + f(Math.abs(d.max)) + ' at ' + f(d.at) + ' ' + unit + ', once their mean difference, ' + f(d.mean) + ', is taken out'] : []))
  // Of what is drawn, over the points that count.
  const parts = b == null ? [] : drawn.map(o => ({ label: o.label, v: integral(o.d ? o.curve : within(o.curve, o.n), a, b, unit) }))
  const between = parts.length ? '∫ from ' + Math.min(a, b) + ' to ' + Math.max(a, b) + ' ' + unit + ', in kJ/mol·' + unit + ': ' + parts.map(p => p.label + (typeof p.v === 'number' ? ' ' + f(p.v) : ' has none: ' + p.v.error)).join(', ') : null
  const left = others.length ? ['only the PMFs are drawn here, not ' + others.join(', ')] : []
  return {
    focus: out[0] ?? focus, plotted: out, selected: [out[0]?.sels[0].name ?? selected[0]], refused: [...refused, ...rows.flatMap((r, k) => ('error' in r.numbers ? [{ a: plotted[k], why: names[k] + ': ' + r.numbers.error }] : []))], count: ok.length,
    pmf: {
      rows, start, cuts: Object.fromEntries(drawn.map(o => { const at = new Map(o.file.x.map((x, i) => [x, i])); return [o.a.id, o.curve.x.map(x => at.get(x)!)] })), suggested: suggestions(ok.map(o => o.a.pmf!).map((p, k) => ({ ...p, method: ok[k].name }))), integral: between,
      brief: [correctionWords(how, at), ...(ok.length ? [ZERO[zero], ref ? 'minus ' + ref.name + ', on its points in ' + over : POINTS[v.points]] : [])].join(' · '),
      over: 'range: ' + ok.map(({ n, name }) => (one ? '' : name + ' ') + rangeText(n, unit)).join(', '),
      notes: [...warm, ...minus, ...left],
      said: [...warm, ...ok.map(({ r, n, a, name }) => name + ': ' + [r.temp != null ? r.temp + ' K (' + r.tempFrom + ')' : 'temperature not known', rangeText(n, unit) + ', ' + n.points + ' points, ' + r.range, 'minimum ' + n.min.toFixed(2) + ' kJ/mol at ' + f(n.at) + ' ' + unit + ', area ' + f(n.area), ...r.notes, ...(a.sels[0].err && !ref && typeof how !== 'object' ? ['band: ' + r.p.band] : []), ...(r.p.unmarked ? [r.p.unmarked] : [])].join(' · ')), ...minus, ...left, ...(between ? [between] : [])],
    },
  }
}

/** What a figure of it says besides `brief`: the ranges its numbers are of, and the integral. */
export const alsoOf = (p: NonNullable<OneGraph['pmf']>) => [p.over, ...(p.integral ? [p.integral] : [])]
/** Where the vertical lines stand, as placed. */
export const linesOf = (p?: Pins) => p?.lines.flatMap(l => (l.axis === 'x' ? [l.v] : [])) ?? []
/** Marks as the graph draws them, and back as the view keeps them, by their place in the file: a mark on a point that isn't drawn stands past every curve's end, so it is left out and not lost. */
const FAR = 1e9
const moved = (p: Pins, cuts: Record<string, number[]>, by: (i: number, cut: number[]) => number): Pins => ({ ...p, points: p.points.map(m => { const id = Object.keys(cuts).find(k => m.key.startsWith(k + '|')); return id ? { ...m, i: by(m.i, cuts[id]) } : m }) })
export const pinsOn = (p: Pins, cuts: Record<string, number[]>) => moved(p, cuts, (i, cut) => { const k = cut.indexOf(i); return k < 0 ? i + FAR : k })
export const pinsBack = (p: Pins, cuts: Record<string, number[]>) => moved(p, cuts, (i, cut) => (i >= FAR ? i - FAR : cut[i] ?? i))
