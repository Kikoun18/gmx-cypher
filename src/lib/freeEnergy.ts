// A free energy as its job's record says it (R5a), whichever method gave it: one name per method, the curve, its
// temperature, coordinate and windows, the marks where its sampling is poor, and the numbers with what stands beside
// them. For the overview's card and compare; the arithmetic is correct.ts's.

import { quantityOf } from '../core/cards'
import { parseXvg } from '../decypher/parse'
import { corrected, numbersOf, rangeText, sharedRange, tailAtZero, umbrellaRange, within, type Correction, type Curve, type PmfNumbers, type PmfRange } from './correct'
import { GEOMETRY, type AwhUnit } from './awh'
import { lastFrame } from './build/pmf'
import { METHODS, methodKind, type PmfKind } from './displayName'
import type { PullCoord } from './gmxText'
import type { RunRecord } from './record'
import { centresUsed, parseHistograms, poorIntervals, whamWarnings, windowRows, type Interval, type Limits } from './wham'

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
  id: string; kind: PmfKind; name: string; made: string | null
  /** The frame's time, ps, for AWH. */
  time: number | null
  curve: Curve; unit: string
  /** Null when its record and its run input don't give it: `tempFrom` says why. */
  temp: number | null; tempFrom: string
  /** The windows' centres; empty for AWH. */
  centres: number[]
  /** Where the sampling is poor, as the WHAM result marks it, or why nothing is marked. */
  marks: Interval[]; unmarked?: string
  /** What its band means. */
  band: string
  correction: { how: Correction; why: string }
  problem: string | null
}

/** The correction a pull coordinate starts with (T325), and why: only a distance in space has +2kT ln r. */
export function suggested(geometry: string, dim: number[] | undefined, unknown = ''): { how: Correction; why: string } {
  const an = /^[aeiou]/.test(geometry) ? 'an ' : 'a '
  if (geometry && geometry !== 'distance') return { how: 'none', why: 'its pull coordinate is ' + an + geometry + ', not a distance in space' }
  if (!geometry || !dim) return { how: '2kT', why: (geometry ? 'a distance; whether in space or in a plane isn\'t known' : 'its pull coordinate isn\'t known') + (unknown ? ': ' + unknown : '') }
  const said = ' (dim ' + dim.join(' ') + ')', n = dim.filter(Boolean).length
  if (n === 3) return { how: '2kT', why: 'a distance in space' + said }
  return { how: 'none', why: n === 2 ? 'a distance in a plane' + said + ', where +2kT ln r is not the correction' : 'a distance along one axis' + said + ', which needs no correction' }
}

/** `kJ mol^{-1}`, `kJ/mol` and `kJ mol⁻¹` are one unit. */
export const energyUnit = (u: string) => u.replace(/\s*mol\s*(\^\{?-1\}?|⁻¹)/, '/mol')

export function pmfOf(f: PmfFiles, limits: Limits): Pmf {
  const r = f.record, kind = methodKind(r.analysis ?? '', f.folder), read = f.read && 'refT' in f.read ? f.read : null, why = f.read && 'why' in f.read ? f.read.why : ''
  const option = (flag: string) => r.options.find(o => o.flag === flag)?.value
  const base = { id: f.folder + '/' + f.name, kind, name: f.name, made: r.ended ?? null }
  let curve: Curve = { x: [], y: [] }, problem = f.problem
  if (f.xvg != null) {
    const x = parseXvg(f.xvg), u = energyUnit(quantityOf(x.ylabel).unit)
    if (u && u !== 'kJ/mol') problem = 'its energies are in ' + u + ', not kJ/mol'
    else curve = { x: x.x, y: x.ys[0] ?? [] }
  }
  if (kind === 'wham') {
    const coords = (r.windows ?? []).map(w => w.coord), known = coords.filter(c => c != null), first = known[0], temp = Number(option('temp')), n = Number(option('nBootstrap') ?? 0)
    const h = f.histo != null ? parseHistograms(f.histo) : null, rows = h ? windowRows(h, coords) : []
    return {
      ...base, time: null, curve, problem, unit: (first && GEOMETRY[first.geometry]) || 'nm', temp: temp > 0 ? temp : null, tempFrom: temp > 0 ? "the WHAM job's -temp" : 'no -temp in its record',
      centres: known.map(c => c.init).sort((a, b) => a - b),
      marks: h && rows.length ? poorIntervals(h, centresUsed(rows, coords).at, whamWarnings(r.log ?? '').empty, limits).intervals : [],
      ...(h ? {} : { unmarked: 'low overlap and poor sampling are not marked: ' + (f.histoProblem ?? 'its record names no histograms') }),
      band: n > 0 ? '± one standard deviation over ' + n + ' bootstraps' : 'none: no bootstraps',
      correction: suggested(first?.geometry ?? '', first?.dim ?? read?.coord?.dim, why || 'its record has none'),
    }
  }
  const frame = lastFrame(r)?.frame, of = (l?: AwhUnit[]) => l?.find(u => u.bias === (frame?.bias ?? 1)), kept = of(r.awhUnits), u = kept?.dim || !read ? kept : of(read.units) ?? kept
  const temp = r.refT?.[0] ?? read?.refT[0]
  return {
    ...base, time: frame?.time ?? null, curve, problem, unit: u?.unit ?? 'nm', temp: temp && temp > 0 ? temp : null, tempFrom: temp && temp > 0 ? 'the run input' : why || 'its run input sets none',
    centres: [], marks: [], band: 'none: one run', correction: suggested(u?.what.split(', ').pop() ?? '', u?.dim, why || 'its record has none'),
  }
}

export interface PmfRow { p: Pmf; temp: number | null; tempFrom: string; range: string; numbers: PmfNumbers | { error: string }; notes: string[] }

/** What stands beside a minimum: below the first window, where the chart is marked, or at the end of its range. */
export function minimumNotes(n: PmfNumbers, first: number | null, unit = 'nm', marks: Interval[] = []): string[] {
  const at = marks.filter(m => !m.quiet && n.at >= m.from && n.at <= m.to).map(m => m.word)
  return [
    ...(first != null && n.at < first ? ["its minimum lies below the first window's centre, " + first + ' ' + unit + ', where few or no samples may be'] : n.edge ? ['its minimum is at the edge of the range'] : []),
    ...(at.length ? ['its minimum lies where the chart is marked: ' + [...new Set(at)].join(', ')] : []),
  ]
}

/**
 * The card's rows (T320, T322, T325): each PMF's numbers over its own range (AWH's whole, umbrella's as `set`), or all
 * over the range they share, after the correction chosen, the tail at zero from those points. `temps`: typed, by id,
 * for one whose temperature isn't known.
 */
export function pmfRows(pmfs: Pmf[], o: { shared: boolean; set: PmfRange; how: Correction; temps: Record<string, number> }): PmfRow[] {
  const own = pmfs.map(p => { const r = p.kind === 'wham' ? umbrellaRange(p.centres, p.unit, o.set) : { from: -Infinity, to: Infinity, said: 'the whole PMF' }; return { said: r.said, curve: within(p.curve, r) } })
  const share = o.shared ? sharedRange(own.filter(r => r.curve.x.length).map(r => ({ from: r.curve.x[0], to: r.curve.x[r.curve.x.length - 1] }))) : null
  return pmfs.map((p, i) => {
    const temp = p.temp ?? o.temps[p.id] ?? null, c = share ? within(own[i].curve, share) : own[i].curve
    const numbers = p.problem ? { error: p.problem } : o.shared && !share ? { error: 'they share no range' } : o.how === '2kT' && temp == null ? { error: 'needs its temperature: ' + p.tempFrom }
      : numbersOf(tailAtZero(corrected(c, o.how, temp ?? 0)), p.unit)
    return {
      p, temp, tempFrom: p.temp == null && temp != null ? 'typed' : p.tempFrom, range: share ? 'the range they share, ' + rangeText(share, p.unit) : own[i].said, numbers,
      notes: 'error' in numbers ? [] : minimumNotes(numbers, p.centres[0] ?? null, p.unit, p.marks),
    }
  })
}

/** That the PMFs shown are at different temperatures, in words; null when they are not. */
export function temperatures(rows: { p: Pmf; temp: number | null }[]): string | null {
  const known = rows.filter(r => r.temp != null)
  return new Set(known.map(r => r.temp)).size > 1 ? 'these PMFs are at different temperatures: ' + known.map(r => METHODS[r.p.kind] + ' ' + r.temp + ' K').join(', ') : null
}
