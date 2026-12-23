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

/** `2kT`: the Matrix's own correction for a distance in space, y + 2kT ln r, with the mean of the last 10 % of the points at zero; `kT`: the same for a distance in a plane, y + kT ln r (T279). */
export type Correction = 'none' | '2kT' | 'kT'
export const CORRECTIONS: Record<Correction, string> = { none: 'none', '2kT': '+2kT ln r', kT: '+kT ln r' }
const TIMES = { '2kT': 2, kT: 1 }
export const corrected = (c: Curve, how: Correction, temp: number): Curve => (how === 'none' ? c : { x: c.x, y: correctCurve(c.x, c.y, { temperature: temp, f: TIMES[how] }) })

/**
 * Your formula, y' = f(x, y, kT, T), read into a tree of numbers, those four names and the rules below (T280). It is
 * data that others open in a view or an export: `valueOf` walks the tree, and nothing of it ever runs as code.
 */
export type Term = number | 'x' | 'y' | 'kT' | 'T' | { of: string; args: Term[] }
export interface Formula { text: string; tree: Term }
/** What a PMF is drawn after. */
export type How = Correction | Formula
const FUNCTIONS = new Map<string, (...v: number[]) => number>([['ln', Math.log], ['log10', Math.log10], ['exp', Math.exp], ['sqrt', Math.sqrt], ['abs', Math.abs], ['min', Math.min], ['max', Math.max]])
const RULES = new Map<string, (...v: number[]) => number>([...FUNCTIONS, ['+', (a, b) => a + b], ['-', (a, b) => a - b], ['*', (a, b) => a * b], ['/', (a, b) => a / b], ['^', (a, b) => a ** b], ['minus', a => -a]])
const NAMES = ['x', 'y', 'kT', 'T'] as const

export function parseFormula(raw: string): Formula | { error: string } {
  const text = raw.trim().replace(/[−–]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/')
  const tokens = text.slice(0, 201).match(/\d+(?:\.\d*)?(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?|[A-Za-z_]\w*|\S/gu) ?? []
  let i = 0, depth = 0
  const no = (why: string): never => { throw new Error(why) }, is = (...s: string[]) => s.includes(tokens[i])
  const junk = (t: string) => no(t === ')' ? 'a ")" has no "("' : t === ',' ? 'a comma stands only between the values of min and max: write 2.5, not 2,5' : /^(\.?\d|\w|\()/.test(t) ? 'an operator is missing before "' + t + '"' : '"' + t + '" is not allowed')
  /** What stands in parentheses: one value, or several with commas between them. */
  const inside = (several: boolean): Term[] => {
    if (++depth > 50) no('more than 50 levels of parentheses')
    const out = [sum()]
    while (several && is(',')) { i++; out.push(sum()) }
    if (i >= tokens.length) no('a parenthesis is not closed')
    if (!is(')')) junk(tokens[i])
    i++; depth--
    return out
  }
  const value = (): Term => {
    const t = tokens[i++]
    if (t == null) return no('it ends where a value should stand')
    if (/^\.?\d/.test(t)) return Number(t)
    if (t === '(') return inside(false)[0]
    if ((NAMES as readonly string[]).includes(t)) return t as Term
    if (/^\w/.test(t)) {
      if (!FUNCTIONS.has(t)) no('"' + t + '" is not known: ' + [...NAMES, ...FUNCTIONS.keys()].join(', '))
      if (!is('(')) no(t + ' needs parentheses: ' + t + '(…)')
      i++
      const args = inside(true), many = t === 'min' || t === 'max'
      return many === args.length > 1 ? { of: t, args } : no(t + (many ? ' takes two values or more' : ' takes one value'))
    }
    return no('+-*/^,)'.includes(t) ? 'a value is missing before "' + t + '"' : '"' + t + '" is not allowed')
  }
  // ^ before a sign, a sign before × and ÷, these before + and −; ^ from the right, the others from the left.
  const signed = (): Term => {
    if (is('-', '+')) { const minus = tokens[i++] === '-', a = signed(); return minus ? { of: 'minus', args: [a] } : a }
    const a = value()
    if (!is('^')) return a
    i++
    return { of: '^', args: [a, signed()] }
  }
  const row = (part: () => Term, ...ops: string[]) => (): Term => { let a = part(); while (is(...ops)) { const of = tokens[i++]; a = { of, args: [a, part()] } } return a }
  const product = row(signed, '*', '/'), sum = row(product, '+', '-')
  try {
    if (!text) no('no formula yet')
    if (text.length > 200) no('it is ' + text.length + ' characters long, and 200 is the most')
    const tree = sum()
    if (i < tokens.length) junk(tokens[i])
    // min(y, 2,5) would read as three values where 2.5 was meant.
    if (/\d,\d/.test(text)) no('a comma between two digits can be read two ways: write 2.5, or 2, 5 with a space')
    return { text, tree }
  } catch (e) { return { error: (e as Error).message } }
}

function valueOf(t: Term, at: Record<'x' | 'y' | 'kT' | 'T', number>): number {
  if (typeof t !== 'object') return typeof t === 'number' ? t : at[t]
  const rule = RULES.get(t.of)
  if (!rule) throw new Error('no such rule')
  return rule(...t.args.map(a => valueOf(a, at)))
}
const reads = (t: Term, names: string[]): boolean => (typeof t === 'object' ? t.args.some(a => reads(a, names)) : names.includes(String(t)))
/** Whether it changes with the temperature, which then must be known. */
export const needsTemp = (how: How) => (typeof how === 'string' ? how !== 'none' : reads(how.tree, ['kT', 'T']))

export interface PmfNumbers {
  /** The lowest point, kJ/mol, and where it is; `edge`: it is the first or the last point, so the range ends there and not the well. */
  min: number; at: number; edge: boolean
  /** The area below zero, kJ/mol times the coordinate's unit. */
  area: number
  /** The points that count, and the first and last of them; `lost`: how many of its file's have no number. */
  points: number; from: number; to: number; lost?: number
}
/** Points not counted, and why; none is nothing to say. */
export const leftOut = (n: number | undefined, why = 'its file has no number there') => (n ? [n + (n === 1 ? ' point' : ' points') + ' left out: ' + why] : [])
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

/** A correction's term alone, on the file's own zero: `corrected` before its tail is put at zero; or what your formula gives, without the points where it gives no number. */
export function uncentred(c: Curve, how: How, temp: number): Curve {
  if (how === 'none') return c
  const kT = BOLTZMANN * temp
  if (typeof how === 'string') return { x: c.x, y: c.y.map((v, i) => (c.x[i] > 0 ? v + TIMES[how] * kT * Math.log(c.x[i]) : v)) }
  return within({ x: c.x, y: c.x.map((x, i) => valueOf(how.tree, { x, y: c.y[i], kT, T: temp })) }, { from: -Infinity, to: Infinity })
}
export const shifted = (c: Curve, off: number): Curve => ({ x: c.x, y: c.y.map(v => v - off) })

/** A curve at x, straight between its two nearest points; null outside them. Its x is in order. */
export function valueAt({ x, y }: Curve, at: number): number | null {
  let i = 0, end = x.length
  while (i < end) { const mid = (i + end) >> 1; if (x[mid] >= at) end = mid; else i = mid + 1 }
  return i === x.length || (i === 0 && x[0] > at) ? null : x[i] === at ? y[i] : y[i - 1] + ((at - x[i - 1]) / (x[i] - x[i - 1])) * (y[i] - y[i - 1])
}

/** What is zero on a graph of several PMFs (T321): the file's own; each one's minimum; its tail, the last tenth of its points in the range they share; its value at a line. */
export type Zero = 'written' | 'minimum' | 'tail' | 'line'
/** What to take off a curve for that zero, or why there is none. */
export function zeroOf(c: Curve, zero: Zero, span: { from: number; to: number } | null, line: number | null): number | { error: string } {
  if (zero === 'written') return 0
  if (zero === 'minimum') return c.y.reduce((m, v) => Math.min(m, v), Infinity)
  if (zero === 'line') return (line == null ? null : valueAt(c, line)) ?? { error: 'the line at ' + line + ' is outside its points' }
  if (!span) return { error: 'they share no range, so there is no tail to put at 0' }
  const y = within(c, span).y, tail = y.slice(-Math.max(1, Math.round(0.1 * y.length)))
  if (!tail.length) return { error: 'it has no points in the range they share, so there is no tail to put at 0' }
  return tail.reduce((s, v) => s + v, 0) / tail.length
}

/** `other` minus `ref` (R5a): on ref's own points in a range, other straight between its points. `rms` and `max`, the largest with its sign, once the `mean` is taken out: each file has its own zero. */
export function differenceOf(ref: Curve, other: Curve, range: { from: number; to: number }): { curve: Curve; mean: number; rms: number; max: number; at: number } | { error: string } {
  const r = within(ref, range), at = r.x.flatMap((x, i) => { const v = valueAt(other, x); return v == null ? [] : [[x, v - r.y[i]]] }), n = at.length
  if (!n) return { error: 'no points in the range they share' }
  const mean = at.reduce((s, p) => s + p[1], 0) / n, off = at.map(p => p[1] - mean), k = off.reduce((b, v, i) => (Math.abs(v) > Math.abs(off[b]) ? i : b), 0)
  return { curve: { x: at.map(p => p[0]), y: at.map(p => p[1]) }, mean, rms: Math.sqrt(off.reduce((s, v) => s + v * v, 0) / n), max: off[k], at: at[k][0] }
}

/** ∫ y dx between two lines, smaller to larger whichever was placed first (T282): trapezoids over its points, straight to the lines themselves; above and below zero both count, unlike `wellArea`. */
export function integral(c: Curve, a: number, b: number, unit = 'nm'): number | { error: string } {
  const [from, to] = a < b ? [a, b] : [b, a], at = [from, to].map(v => valueAt(c, v)), out = at.indexOf(null)
  if (out >= 0) return { error: c.x.length ? [from, to][out] + ' ' + unit + ' is outside its points, ' + rangeText({ from: c.x[0], to: c.x[c.x.length - 1] }, unit) : 'it has no points' }
  const p = [[from, at[0]!], ...c.x.flatMap((x, i) => (x > from && x < to ? [[x, c.y[i]]] : [])), [to, at[1]!]]
  return p.reduce((s, q, i) => (i ? s + ((q[0] - p[i - 1][0]) * (q[1] + p[i - 1][1])) / 2 : 0), 0)
}

/** Repeats of one system, each already on the same zero, as their mean and a sample's standard deviation (n − 1), on the first one's points in the range all have, the others straight between theirs (T281). Never called bootstrap. */
export function bandOf(repeats: Curve[]): { curve: Curve; sd: number[]; said: string } | { error: string } {
  if (repeats.length < 2) return { error: 'one run gives no band' }
  const span = repeats.every(c => c.x.length) ? sharedRange(repeats.map(c => ({ from: c.x[0], to: c.x[c.x.length - 1] }))) : null, x = span ? within(repeats[0], span).x : [], n = repeats.length
  if (!x.length) return { error: 'the repeats share no range' }
  const all = x.map(v => repeats.map(c => valueAt(c, v)!)), mean = all.map(v => v.reduce((s, y) => s + y, 0) / n)
  return { curve: { x, y: mean }, sd: all.map((v, i) => Math.sqrt(v.reduce((s, y) => s + (y - mean[i]) ** 2, 0) / (n - 1))), said: '± one standard deviation over ' + n + ' repeats' }
}
