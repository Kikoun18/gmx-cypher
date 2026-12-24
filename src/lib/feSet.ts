// A free-energy result as the Matrix's set (8a R3a; matrix/docs/set-format.md): what its record, its run inputs and its
// build say, as the contents of set.json. Its files are found, checked and written by server/feSet.ts.

import { gromppHeader } from '../../../matrix/src/lib/setup'
import type { FreeEnergySet } from '../../../matrix/src/lib/set'
import type { Landing } from './landing'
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
/** Where the Matrix puts a set: its row, column and run, the types it files, which of its files are in the project already, and the runs of that cell. */
export type SetLanding = Pick<Landing, 'ok' | 'row' | 'rowNew' | 'twin' | 'seq' | 'group' | 'col' | 'run' | 'problems'> & { types: string[]; same: string[]; there: string[]; /** The runs its cell gives it and the sets after it, in turn. */ runs: number[] }
/** A .mdp file beside the run inputs of a system gmx-cypher didn't build (T502). */
export interface Offer { path: string; name: string; member?: number; ticked: boolean; why: string; /** It names someone, so it can't go along. */ out?: true }
/** What a set is called by: its row and column in the Matrix, and its folder. */
export type SetFields = Record<'group' | 'column' | 'sequence', string>
/** The send dialog's preview of a set (R3b). `id`: what send takes; `taken`: whether another set has its name; `from`: where its fields are from. */
export interface SetView {
  id: string; project: { id: string; name: string; dir: string }; name: string; taken: boolean; kind: string; method: string; temperature: number; tempFrom: string; gmx?: string
  files: { path: string; role: string; size: number; member?: number }[]; size: number; members: SetMember[]; notes: string[]; stale: string | null; offers: Offer[] | null
  fields: SetFields; from: string | null; lands: SetLanding | null; refused: string | null
}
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

/** What a set holds, a line for each part: what it is, its file, what is said of it, its size; an empty file and no size where there is none. */
export function holds(v: Pick<SetView, 'temperature' | 'tempFrom' | 'files' | 'size' | 'members' | 'kind'>): [string, string, string, number | null][] {
  const of = (...roles: string[]) => v.files.filter(f => roles.includes(f.role)), [pmf] = of('pmf'), [error] = of('error'), [hist] = of('histograms'), mdps = of('mdp', 'mdout', 'other'), wham = v.kind === 'umbrella', n = v.members.length
  const word = wham ? 'window' : 'walker', ns = v.members.flatMap(m => m.ns ?? []), [low, high] = [Math.min(...ns), Math.max(...ns)], known = (['centre', 'k', 'target', 'start'] as const).map(key => [key, v.members.filter(m => m[key] != null).length] as const).filter(([, c]) => c)
  const all = known.filter(([, c]) => c === n).map(([key]) => key), length = ns.length < n ? (ns.length ? 'the length of ' + ns.length : (n > 1 ? 'their lengths are' : 'its length is') + ' not known') : low === high ? (n > 1 ? n + ' × ' : '') + low + ' ns' : low + ' to ' + high + ' ns'
  // Whose the mdp files are: one that names no window or walker is everyone's.
  const own = mdps.filter(f => f.role !== 'other'), of1 = new Set(own.map(f => f.member)), whose = of1.has(undefined) ? n : of1.size
  const setup = whose < n ? (mdps.length === 1 ? 'of ' + word + ' ' + own[0].member + ' alone' : mdps.length + ' files, for ' + whose + ' of the ' + n + ' ' + word + 's') : mdps.length === 1 ? (n > 1 ? 'one for all ' + n + ' ' + word + 's' : 'its one file') : mdps.length + ' files' + (n > 1 && mdps.length === n ? ', one per ' + word : '')
  return [
    ['PMF', pmf.path, v.temperature + ' K, ' + v.tempFrom, pmf.size],
    error ? ['error', error.path, 'one standard deviation, by its bootstraps', error.size] : ['error', '', wham ? 'none: a WHAM job with bootstraps has one' : 'none: gmx awh gives none', null],
    ...(hist ? [['histograms', hist.path, n + ' windows', hist.size] as [string, string, string, number]] : wham ? [['histograms', '', 'none', null] as [string, string, string, null]] : []),
    mdps.length ? ['setup', mdps[0].path + (mdps.length > 1 ? ' … ' + mdps.at(-1)!.path.split('/').pop() : ''), setup, mdps.reduce((s, f) => s + f.size, 0)] : ['setup', '', 'no mdp file', null],
    [wham ? 'windows' : n > 1 ? 'walkers' : 'length', 'in set.json', [length, ...(all.length ? [all.join(', ').replace(/, (?=[^,]*$)/, ' and ') + (n > 1 ? ' of each' : '')] : []), ...known.filter(([, c]) => c < n).map(([key, c]) => key + ' of ' + c)].join(' · '), v.size],
  ]
}

/** What a set holds, in one line of the table of several (R4). */
export function held({ files }: Pick<SetView, 'files'>): string {
  const mdps = files.filter(f => !['pmf', 'error', 'histograms'].includes(f.role)).length
  return ['PMF', ...['error', 'histograms'].filter(r => files.some(f => f.role === r)), (mdps || 'no') + ' mdp'].join(' · ')
}
/** A set in that table: what the project or the inbox has of it, whether it starts ticked, and whether it can go. */
export function sendState(v: Pick<SetView, 'name' | 'taken' | 'stale' | 'refused' | 'notes' | 'lands'>): { level: 'ok' | 'info' | 'warning' | 'error'; word: string; why?: string; on: boolean; can: boolean } {
  const no = v.refused ?? v.lands!.problems[0], left = { on: false, can: true }
  return no ? { level: 'error', word: "can't be sent", why: no, on: false, can: false }
    : !v.lands!.ok ? { level: 'info', word: 'already there', why: v.lands!.same.join(' · '), ...left }
    : v.stale ? { level: 'warning', word: v.stale, why: v.notes[0].slice(v.notes[0].indexOf(': ') + 2), ...left }
    : v.taken ? { level: 'info', word: 'in the inbox', why: 'a set of that name is there: this one would be ' + v.name, ...left }
    : { level: 'ok', word: 'new', on: true, can: true }
}
/** Where each of several sets lands when the Matrix attaches them in this order: a cell's second takes the run after its first's. null: one that stays here. */
export function inTurn(views: (SetView | null)[]): ({ run: number | undefined; rowNew: boolean; colNew: boolean } | null)[] {
  const cells = new Map<string, number>(), had = new Set<string>(), first = (key: string) => !had.has(key) && !!had.add(key)
  return views.map(v => {
    if (!v?.lands) return null
    const l = v.lands, row = l.group + '\n' + l.row + '\n' + l.seq, cell = row + '\n' + l.col.label, n = cells.get(cell) ?? 0
    cells.set(cell, n + 1)
    return { run: l.runs[n], rowNew: first(row) && l.rowNew, colNew: first('column\n' + l.col.label) && l.col.isNew }
  })
}

/** The first line of an mdp that names someone (T500): a folder from the root or a home, or one of `who`, the user and the hosts, as a word. GROMACS's own example of an include isn't one. */
export function namesSomeone(text: string, who: string[]): string | null {
  const word = who.filter(w => w.length > 1).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), names = word ? new RegExp('(^|[^\\w-])(' + word + ')(?![\\w-])', 'i') : null
  for (const [i, raw] of text.split('\n').entries()) {
    const line = raw.replace('-I/home/joe/doe -I/home/mary/roe', '')
    if (/(^|[^\w./]|-I)(~([a-z_][^\s/;]*)?|\/[^\s/;]+|(?<!:)\/\/+[^\s/;]+)\/+[^\s/;]/i.test(line)) return 'line ' + (i + 1) + ' names a folder'
    if (names?.test(line)) return 'line ' + (i + 1) + ' names the user or a host'
  }
  return null
}

/** Differences of settings, as a set's notes say them: a value that names someone is left out, since a value can be a folder (T528). */
export const withoutNames = (said: string[], who: string[]) => said.map(t => t.split(' ').map(w => { const why = namesSomeone(w, who); return why ? '(left out, it' + why.slice(6) + ')' : w }).join(' '))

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
