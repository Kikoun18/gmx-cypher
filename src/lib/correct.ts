// What a PMF's numbers rest on (R5): which of its points count, the correction, and the minimum and area that follow.
// Pure functions on plain arrays, importing nothing but the Matrix's own pmf.ts, so that they can move into the Matrix.

import { correctCurve, runStats, wellArea } from '../../../matrix/src/lib/pmf'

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

/** The mean of the last tenth of the points at zero, as the Matrix's correction puts it. */
export function tailAtZero(c: Curve): Curve {
  const n = Math.max(1, Math.round(0.1 * c.y.length)), tail = c.y.slice(-n).reduce((s, v) => s + v, 0) / n
  return { x: c.x, y: c.y.map(v => v - tail) }
}

/** The range every one of them has points in; null when they share none. */
export function sharedRange(ranges: { from: number; to: number }[]): { from: number; to: number } | null {
  const from = Math.max(...ranges.map(r => r.from)), to = Math.min(...ranges.map(r => r.to))
  return from < to ? { from, to } : null
}
