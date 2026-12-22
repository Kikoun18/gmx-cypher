// What a PMF's numbers rest on (R5): which of its points count, the correction, and the minimum and area that follow.
// Pure functions on plain arrays, importing nothing but the Matrix's own pmf.ts, so that they can move into the Matrix.

import { BOLTZMANN, correctCurve, runStats, wellArea } from '../../../matrix/src/lib/pmf'

export interface Curve { x: number[]; y: number[] }

/** The range of an umbrella PMF that counts, in nm, as set in settings → charts; `to` null: the last window's centre (T320). */
export interface PmfRange { from: number; to: number | null }
/** From where your AWH starts to the last window's centre. */
export const PMF_RANGE: PmfRange = { from: 0.25, to: null }
/** A stored or sent range made valid: a start of 0 nm or more, and an end only after it. */
export function cleanRange(raw: unknown): PmfRange {
  const o = (raw ?? {}) as { from?: unknown; to?: unknown }, ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
  const from = ok(o.from) && o.from >= 0 ? o.from : PMF_RANGE.from
  return { from, to: ok(o.to) && o.to > from ? o.to : null }
}

/** Which points of an umbrella PMF count, and that in words. `centres`: its windows', in any order. The range set is in nm: another coordinate counts between its first and last window's centre. */
export function umbrellaRange(centres: number[], unit: string, set: PmfRange = PMF_RANGE): { from: number; to: number; said: string } {
  const first = Math.min(...centres), last = Math.max(...centres), none = 'its record has no window\'s centre'
  if (unit !== 'nm') return centres.length ? { from: first, to: last, said: "between the first and last window's centre, " + first + ' and ' + last + ' ' + unit } : { from: -Infinity, to: Infinity, said: 'the whole profile: ' + none }
  const said = 'from ' + set.from + ' nm to '
  if (set.to != null) return { from: set.from, to: set.to, said: said + set.to + ' nm' }
  return centres.length ? { from: set.from, to: last, said: said + "the last window's centre, " + last + ' nm' } : { from: set.from, to: Infinity, said: said + "the profile's end: " + none }
}

/** A curve's points from `from` to `to`, both ends in; one without a number is left out. */
export function within(c: Curve, r: { from: number; to: number }): Curve {
  const keep = c.x.flatMap((x, i) => (x >= r.from - 1e-9 && x <= r.to + 1e-9 && Number.isFinite(c.y[i]) ? [i] : []))
  return { x: keep.map(i => c.x[i]), y: keep.map(i => c.y[i]) }
}

/** `2kT`: the Matrix's own correction for a distance in space, y + 2kT ln r, with the mean of the last 10 % of the points at zero. */
export type Correction = 'none' | '2kT'
export const CORRECTIONS: Record<Correction, string> = { none: 'none', '2kT': '+2kT ln r' }
export const corrected = (c: Curve, how: Correction, temp: number): Curve => (how === 'none' ? c : { x: c.x, y: correctCurve(c.x, c.y, { temperature: temp }) })

export interface PmfNumbers {
  /** The lowest point, kJ/mol, and where it is; `edge`: it is the first or the last point, so the range ends there and not the well. */
  min: number; at: number; edge: boolean
  /** The area below zero, kJ/mol times the coordinate's unit. */
  area: number
  /** The points that count, and the first and last of them. */
  points: number; from: number; to: number
}
/** A range as written beside a number: "0.257–0.697 nm". */
export const rangeText = (r: { from: number; to: number }, unit = 'nm') => r.from.toFixed(3) + '–' + r.to.toFixed(3) + ' ' + unit

/** A PMF's minimum and area by the Matrix's code (runStats, wellArea), over the points given; a reason when they are too few. */
export function numbersOf({ x, y }: Curve, unit = 'nm'): PmfNumbers | { error: string } {
  const last = x.length - 1
  if (x.length < 4) return { error: 'fewer than four points' + (x.length ? ' from ' + x[0].toFixed(3) + ' to ' + x[last].toFixed(3) + ' ' + unit : '') }
  const s = runStats(y)
  return { min: s.min, at: x[s.at], edge: s.at === 0 || s.at === last, area: wellArea(x, y), points: x.length, from: x[0], to: x[last] }
}

/** The range every one of them has points in; null when they share none. */
export function sharedRange(ranges: { from: number; to: number }[]): { from: number; to: number } | null {
  const from = Math.max(...ranges.map(r => r.from)), to = Math.min(...ranges.map(r => r.to))
  return from < to ? { from, to } : null
}

/** A correction's term alone, on the file's own zero: `corrected` before its tail is put at zero. */
export const uncentred = (c: Curve, how: Correction, temp: number): Curve => (how === 'none' ? c : { x: c.x, y: c.y.map((v, i) => (c.x[i] > 0 ? v + 2 * BOLTZMANN * temp * Math.log(c.x[i]) : v)) })
export const shifted = (c: Curve, off: number): Curve => ({ x: c.x, y: c.y.map(v => v - off) })

/** A curve at x, straight between its two nearest points; null outside them. */
export function valueAt({ x, y }: Curve, at: number): number | null {
  const i = x.findIndex(v => v >= at)
  return i < 0 || (i === 0 && x[0] > at) ? null : x[i] === at ? y[i] : y[i - 1] + ((at - x[i - 1]) / (x[i] - x[i - 1])) * (y[i] - y[i - 1])
}

/** What is zero on a graph of several PMFs (T321): the file's own; each one's minimum; its tail, the last tenth of its points in the range they share; its value at a line. */
export type Zero = 'written' | 'minimum' | 'tail' | 'line'
/** What to take off a curve for that zero, or why there is none. */
export function zeroOf(c: Curve, zero: Zero, span: { from: number; to: number } | null, line: number | null): number | { error: string } {
  if (zero === 'written') return 0
  if (zero === 'minimum') return Math.min(...c.y)
  if (zero === 'line') return (line == null ? null : valueAt(c, line)) ?? { error: 'the line at ' + line + ' is outside its points' }
  if (!span) return { error: 'they share no range, so there is no tail to put at 0' }
  const y = within(c, span).y, tail = y.slice(-Math.max(1, Math.round(0.1 * y.length)))
  return tail.reduce((s, v) => s + v, 0) / tail.length
}

/** `other` minus `ref` (R5a): on ref's own points in a range, other straight between its points. `rms` and `max`, the largest with its sign, once the `mean` is taken out: each file has its own zero. */
export function differenceOf(ref: Curve, other: Curve, range: { from: number; to: number }): { curve: Curve; mean: number; rms: number; max: number; at: number } | { error: string } {
  const r = within(ref, range), at = r.x.flatMap((x, i) => { const v = valueAt(other, x); return v == null ? [] : [[x, v - r.y[i]]] }), n = at.length
  if (!n) return { error: 'no points in the range they share' }
  const mean = at.reduce((s, p) => s + p[1], 0) / n, off = at.map(p => p[1] - mean), k = off.reduce((b, v, i) => (Math.abs(v) > Math.abs(off[b]) ? i : b), 0)
  return { curve: { x: at.map(p => p[0]), y: at.map(p => p[1]) }, mean, rms: Math.sqrt(off.reduce((s, v) => s + v * v, 0) / n), max: off[k], at: at[k][0] }
}
