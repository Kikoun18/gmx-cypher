// A free-energy result as the Matrix's set (8a R3a; matrix/docs/set-format.md): what its record, its run inputs and its
// build say, as the contents of set.json. Its files are found, checked and written by server/feSet.ts.

import { gromppHeader } from '../../../matrix/src/lib/setup'
import type { FreeEnergySet } from '../../../matrix/src/lib/set'
import type { SetMember } from '../../../matrix/src/lib/types'
import { neighbourOverlaps, type Limits } from '../../../matrix/src/lib/overlap'
import { lastFrame } from './build/pmf'
import { mdpDifferences, mdpValue } from './build/mdp'
import type { PmfKind } from './displayName'
import type { Pmf, PmfFiles } from './freeEnergy'
import type { Dump, PullCoord } from './gmxText'
import { bhistCaveat, binNotes, centresUsed, overlapNotes, ownNumbers, parseHistograms, poorStretches, whamWarnings, windowRows } from './wham'

/** set.json as it is written: the Matrix's own type, and what tells the format. */
export type SetJson = { format: 'matrix free-energy set'; version: 1 } & FreeEnergySet
/** The Matrix's key of each method. */
export const SET_KIND: Record<PmfKind, string> = { awh: 'awh', 'multiwalker awh': 'multiwalker', wham: 'umbrella' }

/** A window or walker: its run input as gmx read it (null: not read), a window's pull coordinate, and what the build says of its start. */
export interface Member { n: number; dump: Dump | null; coord?: PullCoord | null; target?: number; start?: number }
/** The set's members, with what is known of each: a centre only in nm and at rest, the length as the run input has it. */
export const membersOf = (all: Member[], unit: string): SetMember[] => all.map(({ n, dump, coord, target, start }) => {
  const at = unit === 'nm' && !coord?.rate ? coord : null, ns = dump?.dt && dump.nsteps != null && dump.nsteps >= 0 ? Number((dump.nsteps * dump.dt / 1000).toPrecision(12)) : undefined
  return { n, ...Object.fromEntries(Object.entries({ centre: at?.init, k: at?.k, target, start, ns }).filter(([, v]) => Number.isFinite(v))) }
})

/** What the result page says of a PMF, for the set's notes: a WHAM's overlaps, bins, error and range, an AWH's frame and bias. */
export function resultNotes(f: PmfFiles, p: Pmf, limits: Limits): string[] {
  const r = f.record, unit = p.unit === 'nm' ? [] : ['its coordinate is in ' + p.unit + ', not nm: the windows are without centre and k']
  if (p.kind !== 'wham') {
    const frame = lastFrame(r)?.frame, biases = r.awhUnits?.length ?? 1
    return [...(p.time != null ? ['the PMF at ' + p.time + ' ps, the last one gmx awh wrote' + (biases > 1 ? ', of bias ' + (frame?.bias ?? 1) + ' of ' + biases : '')] : []), ...unit.map(u => u.split(':')[0])]
  }
  const given = r.options.filter(o => !o.isDefault && ['min', 'max', 'b', 'e'].includes(o.flag)).map(o => '-' + o.flag + ' ' + o.value), option = (flag: string) => r.options.find(o => o.flag === flag)?.value
  const range = given.length ? ['gmx wham was given ' + given.join(', ')] : []
  if (f.histo == null) return ['without the histograms: ' + (f.histoProblem ?? 'its record names none'), ...range, ...unit]
  const h = parseHistograms(f.histo), own = ownNumbers(r.windows), coords = (r.windows ?? []).map(w => w.coord), { at, by } = centresUsed(windowRows(h, coords), coords)
  const poor = poorStretches(h, at, whamWarnings(r.log ?? '').empty, limits, p.unit, own), caveat = bhistCaveat(h, Number(option('nBootstrap') ?? 0), String(option('bs-method') ?? 'b-hist'))
  return [...overlapNotes(neighbourOverlaps(h).pairs, limits.overlap, own).map(n => n.text), ...binNotes(poor, [Math.min(...at), Math.max(...at)], by, p.unit).map(n => n.text), ...(caveat ? [caveat] : []), ...range, ...unit]
}

/** The first line of an mdp that names someone (T500): a folder from the root or a home, or one of `who`, the user and the hosts, as a word. GROMACS's own example of an include isn't one. */
export function namesSomeone(text: string, who: string[]): string | null {
  const word = who.filter(w => w.length > 1).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), names = word ? new RegExp('(^|[^\\w-])(' + word + ')(?![\\w-])', 'i') : null
  for (const [i, raw] of text.split('\n').entries()) {
    const line = raw.replace('-I/home/joe/doe -I/home/mary/roe', '')
    if (/(^|[^\w./]|-I)(~|\/[^\s/;]+)\/[^\s/;]/.test(line)) return 'line ' + (i + 1) + ' names a folder'
    if (names?.test(line)) return 'line ' + (i + 1) + ' names the user or a host'
  }
  return null
}

/** Whether a text is what grompp made of an mdp, by its header or its name. */
export const isMdout = (name: string, text: string) => !!gromppHeader(text) || /mdout/i.test(name)
/**
 * An mdp's settings that aren't what the run had, in words: by what grompp wrote beside the run input, which prints every
 * setting it read, and by the run input itself. Two numbers are the same whatever their digits.
 */
export function otherThanRun(text: string, mdout: string, run?: Dump | null): string[] {
  const same = (a: string, b: string) => { const [x, y] = [a, b].map(v => v.toLowerCase().split(/\s+/)); return x.length === y.length && x.every((v, i) => v === y[i] || (v !== '' && Math.abs(Number(v) - Number(y[i])) <= 1e-5 * Math.abs(Number(v)))) }
  const at = run?.pull, says: [string, number | undefined][] = [['dt', run?.dt], ['nsteps', run?.nsteps], ['ref_t', run?.refT?.[0]], ['pull_coord1_init', at?.start ? undefined : at?.init], ['pull_coord1_k', at?.k]]
  const off = new Map(mdpDifferences(text, mdout).changes.flatMap(c => (c.now != null && c.then != null && !same(c.now, c.then) ? [[c.key, [c.now, c.then]] as const] : [])))
  for (const [key, v] of says) { const now = mdpValue(text, key)?.split(/\s+/)[0]; if (now && v != null && !off.has(key) && !same(now, String(v))) off.set(key, [now, String(v)]) }
  return [...off].map(([key, [now, then]]) => key + ' ' + now + ', the run input has ' + then)
}
