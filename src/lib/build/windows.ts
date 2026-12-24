// The umbrella windows (R2b, T234, T253): each window's width on a flat profile, the spacing to the next, the predicted
// overlap of neighbours and how it is calculated, in words; the checks of the windows' template; the box's limit; and
// once built, each window's state on the cluster (R4b). Pure: the preview, the tile, progress, the summary and the
// server read them. kB is the Matrix's own (its PMF correction's).

import type { Correction, PmfNumbers } from '../../../../matrix/src/lib/correct'
import { isLow, LIMITS, pairBand, type Stretch } from '../../../../matrix/src/lib/overlap'
import { BOLTZMANN } from '../../../../matrix/src/lib/pmf'
import type { JobState } from '../cluster'
import { mdpSettings } from './mdp'
import { numberWindows, SCIENCE, type Umbrella, type Window } from './plan'

/** The temperature the windows are read at while the template's ref_t is not known: yours. */
export const UMBRELLA_TEMP = 310.15

/** The windows a plan can start from: the walkers' distances (the default), and 0.40 to 1.10 nm, 0.10 nm apart; numbered from 1 (T367). */
export const PRESETS: ({ name: string } & Umbrella)[] = [
  { name: 'the walkers\' distances, k 1000', ...SCIENCE.umbrella },
  { name: '0.40 to 1.10 nm, 0.10 apart, k 1000', ...numberWindows(Array.from({ length: 8 }, (_, i) => ({ at: +(0.4 + 0.1 * i).toFixed(2), k: 1000 }))) },
]

/** erfc(x), to a relative error below 1.2 × 10⁻⁷ (Numerical Recipes' erfcc, a Chebyshev fit). */
export function erfc(x: number): number {
  const z = Math.abs(x), t = 1 / (1 + 0.5 * z)
  const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))))
  return x >= 0 ? r : 2 - r
}

/** A window's width on a flat profile, nm: σ = √(kT/k), k in kJ mol⁻¹ nm⁻². */
export const sigma = (k: number, temp: number) => Math.sqrt((BOLTZMANN * temp) / k)
/** The normal distribution's cumulative probability below x. */
const below = (x: number, m: number, s: number) => 0.5 * erfc((m - x) / (s * Math.SQRT2))

/**
 * Two windows' predicted overlap: the area their Gaussians share, ∫ min(p₁, p₂) dx, on a flat profile (1 for one
 * window twice, 0 for none), as `neighbourOverlaps` measures WHAM's histograms. With one k it is erfc(d / (2√2 σ)).
 */
export function overlap(a: Pick<Window, 'at' | 'k'>, b: Pick<Window, 'at' | 'k'>, temp: number): number {
  const sa = sigma(a.k, temp), sb = sigma(b.k, temp), d = Math.abs(b.at - a.at)
  // An area of shared probability: at most 1, which erfc's fit can pass by 3 × 10⁻⁸ near 0.
  if (Math.abs(sa - sb) <= 1e-12 * Math.max(sa, sb)) return Math.min(1, erfc(d / (2 * Math.SQRT2 * sa)))
  // Two widths: the curves cross at the roots of a quadratic. Between them the narrow one is the higher; beyond them,
  // the wide one; the shared area is the lower curve's, piece by piece.
  const [n, w] = sa < sb ? [{ m: a.at, s: sa }, { m: b.at, s: sb }] : [{ m: b.at, s: sb }, { m: a.at, s: sa }]
  const A = 1 / (2 * n.s ** 2) - 1 / (2 * w.s ** 2), B = w.m / w.s ** 2 - n.m / n.s ** 2, C = n.m ** 2 / (2 * n.s ** 2) - w.m ** 2 / (2 * w.s ** 2) - Math.log(w.s / n.s)
  const root = Math.sqrt(B * B - 4 * A * C), x1 = (-B - root) / (2 * A), x2 = (-B + root) / (2 * A)
  return Math.min(1, below(x1, n.m, n.s) + 1 - below(x2, n.m, n.s) + below(x2, w.m, w.s) - below(x1, w.m, w.s))
}

/** What a WHAM job sampled (T371): its histograms' x, nm, and each window's own by number, a share of 1. */
export interface Sampled { job: string; x: number[]; of: Record<number, number[]> }
/**
 * Two windows' overlap where WHAM may have sampled them (8b R4): their histograms', as `neighbourOverlaps` measures them;
 * one's histogram against the other's predicted curve when only one has one; else the predicted overlap.
 */
export function overlapIn(a: Window, b: Window, temp: number, s: Sampled | null): { overlap: number; sampled: 'both' | 'one' | null } {
  if (!s || s.x.length < 2 || !(s.of[a.n] || s.of[b.n])) return { overlap: overlap(a, b, temp), sampled: null }
  const dx = s.x[1] - s.x[0], of = (w: Window) => s.of[w.n] ?? s.x.map(z => { const g = sigma(w.k, temp); return (dx * Math.exp(-((z - w.at) ** 2) / (2 * g ** 2))) / (g * Math.sqrt(2 * Math.PI)) }), p = of(a), q = of(b)
  return { overlap: Math.min(1, p.reduce((n, v, i) => n + Math.min(v, q[i]), 0)), sampled: s.of[a.n] && s.of[b.n] ? 'both' : 'one' }
}
/** For each two neighbours whose overlap is low, the window that would sit between them: where its overlaps with both are equal, with the smaller k, whose curve is the wider. */
export function offers(windows: Window[], temp: number, limit = LIMITS.overlap, s: Sampled | null = null): { a: number; b: number; overlap: number; sampled: 'both' | 'one' | null; at: number; k: number }[] {
  const w = windowsInOrder(windows)
  return w.slice(1).flatMap((b, i) => {
    const a = w[i], o = overlapIn(a, b, temp, s), k = Math.min(a.k, b.k)
    if (!isLow(o.overlap, limit)) return []
    let lo = a.at, hi = b.at
    for (let j = 0; j < 40; j++) {
      const at = (lo + hi) / 2, c = { n: 0, at, k }, d = overlapIn(a, c, temp, s).overlap - overlapIn(c, b, temp, s).overlap
      if (Math.abs(d) < 1e-9) { lo = hi = at; break }
      if (d > 0) lo = at; else hi = at
    }
    return [{ a: a.n, b: b.n, ...o, at: +((lo + hi) / 2).toFixed(3), k }]
  })
}

/** The windows in order of centre, as the page lists them; each keeps its number (T356). */
export const windowsInOrder = (windows: Window[]) => [...windows].sort((a, b) => a.at - b.at)
/** One window more, as far beyond the last as that one is from its neighbour, with the next number never given (T356). */
export function addWindow(u: Umbrella): Umbrella {
  const w = windowsInOrder(u.windows), end = w[w.length - 1], step = w.length > 1 ? end.at - w[w.length - 2].at : 0.1
  return { windows: [...w, { n: u.last + 1, at: +(end.at + step).toFixed(3), k: end.k }], last: u.last + 1 }
}
/** The windows without one: the others keep their numbers, and its own is not given again. */
export const leaveOut = (u: Umbrella, n: number): Umbrella => ({ ...u, windows: u.windows.filter(w => w.n !== n) })

export interface WindowRow {
  n: number; at: number; k: number; sigma: number
  /** To the next window by centre: its number, its distance, nm, and in the pair's mean σ; the predicted overlap; below the threshold. */
  next: { n: number; d: number; inSigma: number; overlap: number; low: boolean } | null
}
/** Each window in order of centre, with its width and what it shares with the next; low below `limit`, the threshold of settings → charts (T303). */
export function windowRows(windows: Window[], temp: number, limit = LIMITS.overlap): WindowRow[] {
  const w = windowsInOrder(windows)
  return w.map((x, i) => {
    const s = sigma(x.k, temp), y = w[i + 1]
    if (!y) return { n: x.n, at: x.at, k: x.k, sigma: s, next: null }
    const d = y.at - x.at, o = overlap(x, y, temp)
    return { n: x.n, at: x.at, k: x.k, sigma: s, next: { n: y.n, d, inSigma: d / ((s + sigma(y.k, temp)) / 2), overlap: o, low: isLow(o, limit) } }
  })
}

/** Each window's predicted distribution on a flat profile (R4b), nm⁻¹: its Gaussian. All on one grid, 4 σ beyond the first and the last, 8 points to the narrowest σ, at most 2000. */
export function predictedCurves(windows: Window[], temp: number): { n: number; at: number; x: number[]; y: number[] }[] {
  const w = windowsInOrder(windows).map(v => ({ n: v.n, at: v.at, s: sigma(v.k, temp) })), x0 = Math.min(...w.map(v => v.at - 4 * v.s)), x1 = Math.max(...w.map(v => v.at + 4 * v.s))
  if (!w.length) return []
  const n = Math.min(2000, Math.ceil((8 * (x1 - x0)) / Math.min(...w.map(v => v.s))) + 1), x = Array.from({ length: n }, (_, i) => x0 + ((x1 - x0) * i) / (n - 1))
  return w.map(v => ({ n: v.n, at: v.at, x, y: x.map(z => Math.exp(-((z - v.at) ** 2) / (2 * v.s ** 2)) / (v.s * Math.sqrt(2 * Math.PI))) }))
}
/** The pairs predicted low, as the stretches a chart marks (T303). */
export const predictedLow = (windows: Window[], temp: number, limit = LIMITS.overlap): Stretch[] =>
  windowRows(windows, temp, limit).flatMap(r => (r.next?.low ? [{ ...pairBand(r.at, r.at + r.next.d), word: 'predicted ' + overlapText(r.next.overlap), more: 'windows ' + r.n + ' and ' + r.next.n }] : []))

/** A centre as the page writes it: two decimals, up to four when it has them (0.40, 0.425), never rounded to two (batch 6 review, finding 6). */
export function centreText(at: number): string {
  const t = at.toFixed(4).replace(/0+$/, '')
  return t.split('.')[1].length < 2 ? at.toFixed(2) : t
}

/** An overlap as the page writes it: three decimals, or two digits when it is smaller than that. */
export const overlapText = (o: number) => (o >= 0.001 ? o.toFixed(3) : o.toPrecision(2))

const WIDEN = ' · a window between them, or a smaller k, widens it'
/**
 * Neighbours whose predicted overlap is below the threshold, in words: said, and the build goes on (T234). One line a
 * pair, or, for more than two, one line naming them all (the table marks each).
 */
export function lowPairs(windows: Window[], temp: number, limit = LIMITS.overlap): string[] {
  const low = windowRows(windows, temp, limit).filter(r => r.next?.low)
  if (low.length > 2) return [low.length + ' of ' + (windows.length - 1) + ' pairs predicted below ' + limit + ', marked in the table: windows ' + low.map(r => r.n + ' and ' + r.next!.n).join(', ') + WIDEN]
  return low.map(r => 'windows ' + r.n + ' and ' + r.next!.n + ': ' + r.next!.d.toFixed(2) + ' nm apart (' + r.next!.inSigma.toFixed(1) + ' σ), predicted overlap ' + overlapText(r.next!.overlap) + ', below ' + limit + WIDEN)
}

/** How the predicted overlap is calculated, in words, with the numbers of a pair of each kind among the windows. */
export function overlapHow(windows: Window[], temp: number, tempFrom: string, limit = LIMITS.overlap): string[] {
  const kT = BOLTZMANN * temp, rows = windowRows(windows, temp), ks = [...new Set(rows.map(r => r.k))]
  const out = [
    'σ = √(kT/k) is a window\'s width on a flat profile: kT = ' + BOLTZMANN + ' kJ mol⁻¹ K⁻¹ × ' + temp + ' K = ' + kT.toFixed(3) + ' kJ/mol (' + tempFrom + ')',
    ks.slice(0, 3).map((k, i) => 'at k = ' + k + (i ? '' : ' kJ mol⁻¹ nm⁻²') + ', σ = √(' + kT.toFixed(3) + ' / ' + k + ') = ' + sigma(k, temp).toFixed(4) + ' nm').join(' · ') + (ks.length > 3 ? ' · …' : ''),
    'two neighbours\' overlap is the area their two Gaussians share, ∫ min(p₁, p₂) dx: 1 for one window twice, 0 for none',
  ]
  const one = rows.find((r, i) => r.next && rows[i + 1].k === r.k), two = rows.find((r, i) => r.next && rows[i + 1].k !== r.k)
  if (one) out.push('windows ' + one.n + ' and ' + one.next!.n + ', one k: erfc(d / (2√2 σ)) = erfc(' + one.next!.d.toFixed(3) + ' / (2√2 × ' + one.sigma.toFixed(4) + ')) = erfc('
    + (one.next!.d / (2 * Math.SQRT2 * one.sigma)).toFixed(3) + ') = ' + overlapText(one.next!.overlap))
  if (two) out.push('windows ' + two.n + ' and ' + two.next!.n + ', two k: the two Gaussians cross twice, and the shared area is summed between and beyond the crossings = ' + overlapText(two.next!.overlap))
  out.push('an estimate for a flat profile: where the PMF slopes, a window\'s histogram moves off its centre, and WHAM\'s own histograms show the real overlap · pairs below ' + limit + ' are named, and the build goes on')
  return out
}

export interface Check { level: 'ok' | 'info' | 'warning' | 'error'; text: string }
/** The umbrella windows' checks, as the build check answers them: the temperature the widths are worked out at, where it comes from, and what is said. */
export interface UmbrellaCheck { temp: number; tempFrom: string; checks: Check[] }
/** Before the build check has answered: the temperature of the user's template (T234), and why. */
export const NO_UMBRELLA_CHECK: UmbrellaCheck = { temp: UMBRELLA_TEMP, tempFrom: UMBRELLA_TEMP + ' K until the build check reads the template', checks: [] }
const key = (k: string) => k.toLowerCase().replaceAll('-', '_')
/** Each setting of an mdp file as grompp reads its line: the value up to a ; (or a #, which grompp would keep), its line, and whether a # follows. */
const words = (n: number[]) => (n.length < 2 ? String(n[0]) : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1])
const thousands = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
const timeText = (ns: number) => (ns < 1000 ? (Number.isInteger(ns) ? ns : ns.toFixed(1)) + ' ns' : (ns / 1000).toFixed(1) + ' µs')
const yes = (v: string | null) => v != null && ['yes', 'true'].includes(v.toLowerCase())

/**
 * The windows' template, checked before anything runs: errors first (what each window's mdp needs set once, an
 * umbrella potential, centres as given), then what it carries that grompp would refuse or that changes a PMF.
 */
export function templateChecks(text: string, file: string, windows: number): Check[] {
  const s = mdpSettings(text), get = (k: string) => s.filter(x => x.key === key(k)).pop()?.value ?? null, count = (k: string) => s.filter(x => x.key === key(k)).length
  const errors: string[] = [], warnings: string[] = [], infos: string[] = []
  for (const [k, what] of [['pull-coord1-k', 'force constant'], ['pull-coord1-init', 'centre']]) {
    const n = count(k)
    if (!n) errors.push(file + ' sets no ' + k + ': each window\'s mdp sets its own ' + what + ' there')
    else if (n > 1) errors.push(file + ' sets ' + k + ' ' + n + ' times: grompp takes the last one; set it once')
  }
  const type = get('pull-coord1-type'), start = get('pull-coord1-start'), coords = get('pull-ncoords')
  if (type != null && type.toLowerCase() !== 'umbrella') errors.push(file + ': pull-coord1-type = ' + type + '; the windows are umbrella potentials')
  if (start != null && !['no', 'false'].includes(start.toLowerCase())) errors.push(file + ': pull-coord1-start = ' + start + ' adds each centre to the distance the window starts at; set it to no, so that each centre is the window\'s')
  if (coords != null && coords !== '1') errors.push(file + ': pull-ncoords = ' + coords + '; the windows use one pull coordinate')
  const hashed = s.filter(x => x.hash).map(x => x.line)
  if (hashed.length) infos.push(file + ', line' + (hashed.length > 1 ? 's ' : ' ') + words(hashed) + ': a # comment, which grompp would read as part of the value · each window\'s mdp writes it with ; instead')
  const gen = get('gen-vel')
  if (yes(get('continuation')) && !yes(gen)) infos.push('each window starts from its frame without velocities: continuation = yes and ' + (gen == null ? 'gen_vel not set' : 'gen_vel = ' + gen) + ', as your template says')
  const nsteps = Number(get('nsteps')), dt = Number(get('dt'))
  if (nsteps > 0 && dt > 0) {
    const ns = (nsteps * dt) / 1000, out = [get('pull-nstxout'), get('pull-nstfout')].map(v => (v == null ? null : Number(v)))
    let pull: string
    if (out.every(v => v == null)) pull = 'pull-nstxout and pull-nstfout not set: every 50 steps, ' + thousands(Math.floor(nsteps / 50)) + ' lines per window in each pull file'
    else {
      const n = out.map(v => v ?? 50)
      pull = 'pull-nstxout ' + (out[0] ?? '50 (not set)') + ' and pull-nstfout ' + (out[1] ?? '50 (not set)') + ': ' + n.map(v => (v > 0 ? thousands(Math.floor(nsteps / v)) : 'no')).join(' and ') + ' lines per window in the pull files'
      if (n[0] === 0) warnings.push(file + ': pull-nstxout = 0 writes no pullx file, which WHAM reads with -ix')
    }
    infos.push(timeText(ns) + ' per window (nsteps ' + nsteps + ' × dt ' + dt + ' ps), ' + timeText(ns * windows) + ' for ' + windows + ' windows · ' + pull)
  }
  const said = [...errors.map(text => ({ level: 'error' as const, text })), ...warnings.map(text => ({ level: 'warning' as const, text })), ...infos.map(text => ({ level: 'info' as const, text }))]
  return errors.length ? said : [...said, { level: 'ok', text: 'pull-coord1-k and pull-coord1-init set once each · type umbrella, start no, one pull coordinate' }]
}

const LEVELS: Check['level'][] = ['error', 'warning', 'info', 'ok']
/** Checks in the order they are read: errors, warnings, notes, then what is fine; in their own order within a level. */
export const byLevel = (checks: Check[]) => [...checks].sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level))

/** The longest distance grompp takes for a periodic 3-D pull: 0.49 × the smallest edge of a .gro's box (its last line); null without one. */
export function boxLimit(gro: string): number | null {
  const v = gro.trim().split('\n').pop()!.trim().split(/\s+/).slice(0, 3).map(Number)
  return v.length === 3 && v.every(x => Number.isFinite(x) && x > 0) ? 0.49 * Math.min(...v) : null
}
/** The windows whose centre is past a system's limit, in words (grompp: "larger than 0.49 times the box size"). */
export function boxProblems(windows: Window[], limit: number, system: string): string[] {
  return windowsInOrder(windows).flatMap(w => (w.at > limit ? [system + ': window ' + w.n + ' at ' + w.at + ' nm is past 0.49 × the smallest box edge of 6.eqnpt.gro (' + limit.toFixed(3) + ' nm): grompp refuses a longer distance'] : []))
}

/** A built window on the cluster (R4b): its run input missing or ready, its job queued, running or failed, or done. */
export type WindowState = 'missing' | 'prepared' | 'queued' | 'running' | 'done' | 'failed'
/** qq's letters as a window's state: a job exiting still runs; held, suspended, waiting and moving have not started. */
const BY_LETTER: Record<string, WindowState> = { R: 'running', E: 'running', Q: 'queued', W: 'queued', H: 'queued', S: 'queued', T: 'queued', X: 'failed' }
/**
 * A window's state: done once its 9.us.gro exists; else its newest job's (by number) in qq's list, where a cycle that
 * finished without 9.us.gro counts for nothing, as qq submits it again; else failed when a job of it was seen to fail
 * since gmx-cypher started; else prepared once its run input exists.
 */
export function windowState(o: { gro: boolean; tpr: boolean; jobs: { key: string; state: JobState }[]; failed: string[] }): { state: WindowState; job: { key: string; word: string } | null } {
  if (o.gro) return { state: 'done', job: null }
  const newest = o.jobs.filter(j => BY_LETTER[j.state.letter]).sort((a, b) => Number(b.key) - Number(a.key))[0]
  if (newest) return { state: BY_LETTER[newest.state.letter], job: { key: newest.key, word: newest.state.word } }
  const failed = [...o.failed].sort((a, b) => Number(b) - Number(a))[0]
  if (failed) return { state: 'failed', job: { key: failed, word: 'failed' } }
  return { state: o.tpr ? 'prepared' : 'missing', job: null }
}
/** What to do about a window that failed on the cluster, in words; gmx-cypher runs neither (it never clears or submits on its own). */
export const failedWindowText = (dir: string, n: number) => 'qq refuses a folder that holds another job\'s runtime files: run qq clear in ' + dir + '/9.us/' + n + ', then submit its script there again · gmx-cypher runs neither'
/** Each state in words. */
export const WINDOW_WORD: Record<WindowState, string> = { done: 'done', running: 'running', queued: 'queued', failed: 'failed', prepared: 'prepared', missing: 'missing' }
/** A system's built umbrella windows (R4b), as GET /api/build/runs/:id/windows and the build report give them. */
export interface UmbrellaRow {
  name: string; dir: string
  /**
   * Each window: its state, and whether its run input (9.us.tpr) and its pull forces (9.us_pullf.xvg) are there, for
   * WHAM; as the build prepared it (R5b, build.json): k, the pull's frame time (ps) and distance, grompp's distance at
   * start, the window its start came from when it was rebuilt, or whose last frame it is (`last`); null when it was not
   * prepared. `said`: what was changed on the page (8b R2), the newest last.
   */
  windows: { n: number; at: number; k: number; said: string[]; leftOut?: boolean; state: WindowState; job: { key: string; word: string } | null; tpr: boolean; pullf: boolean; built: { k: number; time: number | null; pullx: number | null; start: number | null; donor: number | null; last?: boolean } | null }[]
  /** The temperature its overlaps are predicted at: ref_t of its first window's mdp, or yours. */
  temp: number
  /** The folders in 9.us/replaced/ and 9.us/removed/, yours to delete, and their size in bytes (T364). */
  aside: { folders: number; size: number }
  /** The windows taken out whose folder is still in 9.us/removed/ (8b R4): each can be put back. */
  removed: { n: number; at: number; k: number; said: string }[]
  /** What the newest WHAM job sampled; a window's only while its folder is the one WHAM read. */
  sampled: Sampled | null
  /** Set-up's WHAM over these windows (R5a), and why it is not offered when the folder is outside the allowed ones. */
  wham: { root: string; glob: string; pull: 'pullf' }; refused: string | null
  /** The newest finished WHAM job in 9.us/wham/ (R5b): its profile's numbers by the Matrix's code, or why not. */
  pmf: UmbrellaPmf | null
}
/** Why a window is rerun (8b R2): as it was; from another start frame, the pull's or a neighbour's last; with another k or centre; after its mdp template changed. */
export interface RerunAsk { why: 'same' | 'start' | 'values' | 'template'; from?: 'pull' | number; at?: number; k?: number }
/** What a rerun would do, before the press. */
export interface RerunPreview {
  was: Window; window: Window
  /** Its folder, where it goes, how many files and bytes; and how many results stay where they are (T409). */
  moved: { from: string; to: string; files: number; size: number; stay?: number }
  prepared: string[]
  /** Where its start frame comes from, in words. */
  start: string
  mdp: { from: string; changes: { key: string; now: string | null; then: string | null }[]; same: number }
  /** With its neighbours by centre, as it is and as it would be; at `temp`. */
  overlaps: { n: number; at: number; now: number; then: number }[]
  temp: number
  /** Its submit line, and whether it is submitted for you. */
  submit: string; submits: boolean
  /** Its job as qq last said, when it waited or ran: qq is read again on the press. */
  job: string | null
}
/** A window added to a built system (8b R4): its centre and k, and the window whose settings it takes in place of the template's (T369). */
export interface AddAsk { at: number; k: number; mdp?: number }
/** What adding it would do, before the press. */
export interface AddPreview {
  window: Window; start: string; prepared: string[]; submit: string; submits: boolean; temp: number
  /** `differs`: each neighbour's settings that are not this mdp's, its own centre and k aside. */
  mdp: { from: string; differs: { n: number; changes: { key: string; now: string | null; then: string | null }[] }[] }
}
/** The windows next to one, by centre. */
export function neighbours(windows: Window[], n: number): Window[] {
  const w = windowsInOrder(windows), i = w.findIndex(x => x.n === n)
  return [w[i - 1], w[i + 1]].filter(Boolean)
}
export interface UmbrellaPmf {
  file: string; job: string; temp: number; tempFrom: string; numbers: PmfNumbers | null; problem: string | null
  /** The correction its numbers have, and why (T330). */ correction: string; /** Its coordinate's. */ unit: string
  /** Which points count, in words (T320); `below`: the first window's centre, when the minimum lies below it. */
  range: string; below: number | null
  /** When its job started, and how the windows differ from those it read (8b R5): empty when they are the same. */
  when: string; since: string[]
  /** Its record, and the finished WHAM job's before it, for compare; `how`: the correction its numbers have. */
  record: string; before: string | null; how: Correction
}
/** WHAM needs at least two windows, each with its run input and its pull forces. */
export const whamReady = (row: UmbrellaRow) => row.windows.filter(w => w.tpr && w.pullf).length >= 2
/** The windows set-up's WHAM ticks (`ticked`, T368), and in words why each other one isn't. */
export function windowsForWham(row: UmbrellaRow): { ticked: number[]; out: string } {
  const why = (w: UmbrellaRow['windows'][number]) => (w.leftOut ? 'left out by you' : w.state !== 'done' ? WINDOW_WORD[w.state] : !w.tpr || !w.pullf ? 'no pull forces' : '')
  const out = new Map<string, number[]>()
  for (const w of row.windows) out.set(why(w), [...(out.get(why(w)) ?? []), w.n])
  const ticked = out.get('') ?? []
  out.delete('')
  return { ticked, out: out.size ? 'not ticked: ' + [...out].map(([k, n]) => n.join(', ') + ' (' + k + ')').join(' · ') : '' }
}
/** The windows counted by state, in words: "1 done · 2 running · 5 prepared". */
export const countText = (row: UmbrellaRow) => (Object.keys(WINDOW_WORD) as WindowState[]).flatMap(s => { const n = row.windows.filter(w => w.state === s).length; return n ? [n + ' ' + WINDOW_WORD[s]] : [] }).join(' · ')
/**
 * Each state with its windows by number, beside the marks, so a window's state is in words and not in its hue alone
 * (contract §4; the review): "all 9 done", or "done 1 · running 2 · queued 4, 5 · failed 3".
 */
export const marksText = (row: UmbrellaRow) => (Object.keys(WINDOW_WORD) as WindowState[]).flatMap(s => {
  const n = row.windows.filter(w => w.state === s).map(w => w.n)
  return !n.length ? [] : n.length === row.windows.length && n.length > 1 ? ['all ' + n.length + ' ' + WINDOW_WORD[s]] : [WINDOW_WORD[s] + ' ' + n.join(', ')]
}).join(' · ')
/** Where the queued, running and failed states come from: the cluster tab's last read of qq jobs (its time, in your locale), or none yet. */
export const readText = (read: string | null) => (read
  ? 'queued, running and failed as qq jobs said at ' + new Date(read).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) + ', when the cluster tab last read them; done once 9.us.gro exists'
  : 'qq jobs not read since gmx-cypher started: open the cluster tab to read them; until then a window shows done, prepared or missing')
