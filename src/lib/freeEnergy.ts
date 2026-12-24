// A free energy as its job's record says it (R5a), whichever method gave it: one name per method, the curve, its
// temperature, coordinate and windows, the marks where its sampling is poor, and the numbers with what stands beside
// them. For the overview's card and compare; the arithmetic is the Matrix's correct.ts.

import { CORRECTIONS, leftOut, needsTemp, numbersOf, rangeText, sharedRange, shifted, umbrellaRange, uncentred, within, zeroOf, type Correction, type Curve, type How, type PmfNumbers, type PmfRange, type Zero } from '../../../matrix/src/lib/correct'
import type { Limits, Stretch } from '../../../matrix/src/lib/overlap'
import { quantityOf } from '../core/cards'
import { parseXvg } from '../decypher/parse'
import { whamUnit, type AwhUnit } from './awh'
import { lastFrame } from './build/pmf'
import { METHODS, methodKind, type PmfKind } from './displayName'
import type { PullCoord } from './gmxText'
import type { RunRecord } from './record'
import { centresUsed, ownNumbers, parseHistograms, poorStretches, whamWarnings, windowRows } from './wham'

/** What POST /api/pmf answers (server/pmf.ts): a PMF's record and files, each file as its job wrote it, or why not. */
export interface PmfFiles {
  record: RunRecord; folder: string
  /** The profile (AWH's last frame) and its text; null with `problem` when it is gone or changed. */
  name: string; xvg: string | null; problem: string | null
  /** WHAM's histograms; null with `histoProblem`. */
  histo: string | null; histoProblem?: string
  /** What the record lacks, from its own run input (T324), or why it could not be read. */
  read?: { refT: number[]; units?: AwhUnit[]; coord?: PullCoord | null } | { why: string }
}

export interface Pmf {
  /** Its file: what tells two apart. */
  id: string; kind: PmfKind | 'other'; /** Its method's one name (METHODS), or the name a dropped file was given. */ method: string; name: string; made: string | null
  /** The frame's time, ps, for AWH. */
  time: number | null
  curve: Curve; /** Points of its file without a number, not in `curve`. */ lost?: number; /** Its coordinate's; `unsure`: why it had to be taken for nm. */ unit: string; unsure?: string
  /** Null when its record and its run input don't give it: `tempFrom` says why. */
  temp: number | null; tempFrom: string
  /** The windows' centres; empty for AWH. */
  centres: number[]
  /** Where the sampling is poor, as the WHAM result marks it, or why nothing is marked. */
  marks: Stretch[]; unmarked?: string
  /** What its band means. */
  band: string
  correction: { how: Correction; why: string }
  problem: string | null
}

/** The correction a pull coordinate suggests (T279), and why: +2kT ln r for a distance in space, +kT ln r for one in a plane. The card and the summary start with the first alone (T325). */
export function suggested(geometry: string, dim: number[] | undefined, unknown = ''): { how: Correction; why: string } {
  const an = /^[aeiou]/.test(geometry) ? 'an ' : 'a '
  if (geometry && geometry !== 'distance') return { how: 'none', why: 'its pull coordinate is ' + an + geometry + ', not a distance in space' }
  if (!geometry || !dim) return { how: '2kT', why: (geometry ? 'a distance; whether in space or in a plane isn\'t known' : 'its pull coordinate isn\'t known') + (unknown ? ': ' + unknown : '') }
  const said = ' (dim ' + dim.join(' ') + ')', n = dim.filter(Boolean).length
  if (n === 3) return { how: '2kT', why: 'a distance in space' + said }
  return n === 2 ? { how: 'kT', why: 'a distance in a plane' + said } : { how: 'none', why: 'a distance along one axis' + said + ', which needs no correction' }
}

/** The correction the card and the summary start with (T325): +2kT ln r where the pull suggests it, none elsewhere; and that in words. */
export const startsWith = (c: { how: Correction; why: string }): { how: Correction; said: string } => ({ how: c.how === '2kT' ? '2kT' : 'none', said: (c.how === '2kT' ? '+2kT ln r' : 'no correction') + ': ' + c.why + (c.how === 'kT' ? ', where +kT ln r is the one suggested' : '') })
/** An AWH coordinate's, from what its record read in the run input. */
export const awhCorrection = (u: AwhUnit | undefined, unknown: string): { how: Correction; why: string } => (u?.unit === 'lambda state' ? { how: 'none', why: 'its coordinate is ' + u.what + ', not a distance in space' } : suggested(u?.what.split(', ').pop() ?? '', u?.dim, unknown))

/** A PMF file's columns; null for one without points, which its caller names. */
function tableOf(xvg: string) { try { return parseXvg(xvg) } catch { return null } }
/** A curve without the points at `gaps`. */
export function without(c: Curve, gaps: number[] = []): Curve {
  const out = new Set(gaps)
  return out.size ? { x: c.x.filter((_, i) => !out.has(i)), y: c.y.filter((_, i) => !out.has(i)) } : c
}

export function pmfOf(f: PmfFiles, limits: Limits): Pmf {
  const r = f.record, kind = methodKind(r.analysis ?? '', f.folder), read = f.read && 'refT' in f.read ? f.read : null, why = f.read && 'why' in f.read ? f.read.why : ''
  const option = (flag: string) => r.options.find(o => o.flag === flag)?.value
  const base = { id: f.folder + '/' + f.name, kind, method: METHODS[kind], name: f.name, made: r.ended ?? null }
  let curve: Curve = { x: [], y: [] }, problem = f.problem, axis = '', lost = 0
  const x = f.xvg == null ? null : tableOf(f.xvg)
  if (f.xvg != null && !x) problem ??= f.name + ' holds no points: it is empty, or could not be read'
  if (x) {
    const u = quantityOf(x.ylabel).unit, y = x.ys[0]
    axis = quantityOf(x.xlabel).unit
    if (u && u !== 'kJ/mol') problem = 'its energies are in ' + u + ', not kJ/mol'
    else { lost = x.gaps[0].length; curve = without({ x: x.x, y }, x.gaps[0]) }
  }
  if (kind === 'wham') {
    const coords = (r.windows ?? []).map(w => w.coord), known = coords.filter(c => c != null), first = known[0], temp = Number(option('temp')), n = Number(option('nBootstrap') ?? 0)
    const h = f.histo != null ? parseHistograms(f.histo) : null, rows = h ? windowRows(h, coords) : [], unit = whamUnit(coords, axis)
    return {
      ...base, time: null, curve, lost, problem, unit, temp: temp > 0 ? temp : null, tempFrom: temp > 0 ? "the WHAM job's -temp" : 'no -temp in its record',
      centres: known.map(c => c.init).sort((a, b) => a - b),
      marks: h && rows.length ? poorStretches(h, centresUsed(rows, coords).at, whamWarnings(r.log ?? '').empty, limits, unit, ownNumbers(r.windows)).intervals : [],
      ...(h ? {} : { unmarked: 'low overlap and poor sampling are not marked: ' + (f.histoProblem ?? 'its record names no histograms') }),
      band: n > 0 ? '± one standard deviation over ' + n + ' bootstraps' : 'none: no bootstraps',
      correction: suggested(first?.geometry ?? '', first?.dim ?? read?.coord?.dim, why || 'its record has none'),
    }
  }
  const frame = lastFrame(r)?.frame, of = (l?: AwhUnit[]) => l?.find(u => u.bias === (frame?.bias ?? 1)), kept = of(r.awhUnits), u = kept?.dim || !read ? kept : of(read.units) ?? kept
  const temp = r.refT?.[0] ?? read?.refT[0]
  return {
    ...base, time: frame?.time ?? null, curve, lost, problem, unit: u?.unit ?? 'nm', ...(u?.unit ? {} : { unsure: "its coordinate's unit isn't known, and is taken to be nm: " + (u?.why || why || 'its record has none') }), temp: temp && temp > 0 ? temp : null, tempFrom: temp && temp > 0 ? 'the run input' : why || 'its run input sets none',
    centres: [], marks: [], band: 'none: one run', correction: awhCorrection(u, why || 'its record has none'),
  }
}

export interface PmfRow { p: Pmf; temp: number | null; tempFrom: string; range: string; numbers: PmfNumbers | { error: string }; notes: string[]
  /** Its curve as a graph draws it: corrected, its zero moved; the points its numbers are of, or all of them. `span`: the range every PMF of its unit with numbers has points in. */
  curve: Curve; span: { from: number; to: number } | null }

/** What stands beside a minimum: below the first window, where the chart is marked, or at the end of its range. */
export function minimumNotes(n: PmfNumbers, first: number | null, unit = 'nm', marks: Stretch[] = []): string[] {
  const at = marks.filter(m => !m.quiet && n.at >= m.from && n.at <= m.to).map(m => m.word)
  return [
    ...(first != null && n.at < first ? ["its minimum lies below the first window's centre, " + first + ' ' + unit + ', where few or no samples may be'] : n.edge ? ['its minimum is at the edge of the range'] : []),
    ...(at.length ? ['its minimum lies where the chart is marked: ' + [...new Set(at)].join(', ')] : []),
  ]
}

/**
 * The card's rows (T320, T322, T325): each PMF's numbers over its own range (AWH's whole, umbrella's as `set`), or all
 * over the range those of one unit share, after the correction chosen, the tail at zero from those points. `temps`: typed, by id,
 * for one whose temperature isn't known. `graph` (T321): compare's zero, whose tail is that of the range they share, and
 * whether a curve is drawn whole.
 */
export function pmfRows(pmfs: Pmf[], o: { shared: boolean; set: PmfRange; how: How; temps: Record<string, number>; graph?: { zero: Zero; line: number | null; whole: boolean } }): PmfRow[] {
  const own = pmfs.map(p => { const r = p.kind === 'wham' ? umbrellaRange(p.centres, p.unit, o.set) : { from: -Infinity, to: Infinity, said: 'the whole PMF' }; return { said: r.said, curve: within(p.curve, r) } })
  const said = pmfs.map(p => p.problem ?? (needsTemp(o.how) && p.temp == null && !(p.id in o.temps) ? 'needs its temperature: ' + p.tempFrom : null))
  const temp = pmfs.map(p => p.temp ?? o.temps[p.id] ?? null), of = (c: Curve, i: number) => uncentred(c, o.how, temp[i] ?? 0), done = own.map((r, i) => (said[i] ? { x: [], y: [] } : of(r.curve, i)))
  // A range in nm and one in degrees have nothing in common: those of one unit share theirs (review).
  const units = [...new Set(pmfs.map(p => p.unit))], spans = units.map(u => sharedRange(done.filter((c, i) => pmfs[i].unit === u && c.x.length).map(c => ({ from: c.x[0], to: c.x[c.x.length - 1] }))))
  return pmfs.map((p, i) => {
    const span = spans[units.indexOf(p.unit)], alone = units.length > 1 && pmfs.every((q, k) => k === i || q.unit !== p.unit), share = o.shared && !alone ? span : null
    const from = share ? within(own[i].curve, share) : own[i].curve, c = share ? within(done[i], share) : done[i]
    const lost = [...leftOut(p.lost), ...(said[i] ? [] : leftOut(from.x.length - c.x.length, 'the formula gives no number there'))], error = said[i] ?? (o.shared && !share && !alone ? (units.length > 1 ? 'those in ' + p.unit : 'they') + ' share no range' : null)
    const off = error ? { error } : zeroOf(c, o.graph?.zero ?? 'tail', o.graph ? span : { from: -Infinity, to: Infinity }, o.graph?.line ?? null)
    const n = typeof off === 'number' ? numbersOf(shifted(c, off), p.unit) : off, numbers = 'error' in n ? { error: [n.error + (off === n || from.x.length ? '' : ' ' + own[i].said), ...lost].join(' · ') } : n
    return {
      p, temp: temp[i], tempFrom: p.temp == null && temp[i] != null ? 'typed' : p.tempFrom, range: share ? 'the range they share, ' + rangeText(share, p.unit) : own[i].said + (o.shared && alone ? '; no other in ' + p.unit + ' to share a range with' : ''), numbers,
      notes: [...('error' in numbers ? [] : minimumNotes(numbers, p.centres[0] ?? null, p.unit, p.marks)), ...lost, ...(p.unsure ? [p.unsure] : [])],
      curve: typeof off === 'number' ? shifted(o.graph?.whole ? of(p.curve, i) : c, off) : { x: [], y: [] }, span,
    }
  })
}

/** What the PMFs' pull coordinates suggest, in words, each said once; nothing for a file that says nothing of it. */
export function suggestions(pmfs: Pmf[]): string[] {
  const words = pmfs.filter(p => p.correction.why).map(p => ({ p, say: (p.correction.how === 'none' ? 'no correction' : CORRECTIONS[p.correction.how]) + ', ' + p.correction.why })), all = [...new Set(words.map(w => w.say))]
  return all.map(say => 'suggested' + (all.length > 1 ? ' for ' + words.filter(w => w.say === say).map(w => w.p.method).join(' and ') : '') + ': ' + say)
}

/** That the PMFs shown are at different temperatures, in words; null when they are not. */
export function temperatures(rows: { p: Pmf; temp: number | null }[]): string | null {
  const known = rows.filter(r => r.temp != null)
  return new Set(known.map(r => r.temp)).size > 1 ? 'these PMFs are at different temperatures: ' + known.map(r => r.p.method + ' ' + r.temp + ' K').join(', ') : null
}
