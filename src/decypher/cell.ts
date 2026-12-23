// A cell of the interaction matrix, opened (R6b): what is ringed and why not, the H-bond occupancy a finished job gives,
// and the batch of gmx hbond jobs that would make it (T287). Nothing here runs anything.

import type { Analysis, Sel, Struct } from '../core/kit'
import { toRanges } from '../core/index'
import { matchTrajectory } from '../lib/batch'
import type { Group } from '../lib/groups'
import { hbondGroupProblems } from '../lib/hbond'
import type { Options } from '../lib/rdf'
import { parseXvg, type RecordLike } from './parse'

/** The atoms a cell rings: its reference's and its selection's. */
export const cellRing = (a: Analysis, g: Sel) => [...(a.ref?.atoms ?? []), ...g.atoms]
/** Why a cell's atoms are not ringed, or null when they are. */
export const ringWhy = (a: Analysis, g: Sel) => (a.ref?.atoms.length && g.atoms.length ? null : 'nothing is ringed: the atoms of these groups are not known (' + a.structNote + ')')

// ---------- the occupancy ----------
/** A finished gmx hbond job, for the cell it measures: `y` its H-bonds in each frame, when already read; `how`, its options that weren't gmx's defaults. */
export interface BondRun { id: string; title: string; trajectory: string | null; groups: [number[], number[]]; y?: number[]; how?: string }

/** A record's options that weren't gmx's defaults, as its command had them: what an occupancy rests on. */
export const optionsSaid = (r: RecordLike) => (r.options ?? []).filter(o => o.isDefault === false && o.value != null && o.value !== '').map(o => (typeof o.value === 'boolean' ? '-' + (o.value ? '' : 'no') + o.flag : '-' + o.flag + ' ' + o.value)).join(' ')

/** The jobs of a cell: on its RDF's trajectory, between its two groups, whichever of them was the reference. */
export function findBonds(a: Analysis, g: Sel, runs: BondRun[]): BondRun[] {
  const at = a.run?.trajectory
  if (!at || ringWhy(a, g)) return []
  const pair = (x: number[], y: number[]) => [toRanges(x), toRanges(y)].sort().join('|'), want = pair(a.ref!.atoms, g.atoms)
  return runs.filter(r => r.trajectory === at && pair(...r.groups) === want)
}

/** The share of frames with at least one H-bond, of gmx hbond's -num. */
export function bonded(y: number[]): { frames: number; bonded: number; mean: number } {
  return { frames: y.length, bonded: y.filter(n => n > 0).length, mean: y.reduce((s, n) => s + n, 0) / y.length }
}
export const occupancy = (num: string) => bonded(parseXvg(num).ys[0])

/** Groups without a nitrogen or an oxygen: gmx hbond's own donors and acceptors (-de and -ae, both N O) find nothing in them. Null too where the structure doesn't tell an element. */
export function noBondWhy(a: Analysis, g: Sel, s: Struct | undefined): string | null {
  if (!s || ringWhy(a, g)) return null
  const at = new Map(s.nr.map((n, i) => [n, s.el[i]])), none = [a.ref!, g].filter(x => x.atoms.every(n => at.get(n) && !['N', 'O'].includes(at.get(n)!)))
  return none.length ? none.map(x => x.name).join(' and ') + (none.length > 1 ? ' have' : ' has') + ' no N or O atom, and gmx hbond takes only those as donors and acceptors unless its command step says otherwise: these runs would find no H-bond' : null
}

// ---------- the batch ----------
/** A batch set-up opens with: gmx hbond with two groups, over the trajectories of the RDFs compared; `left`, the RDFs whose trajectory it can't reach. */
export interface HbondOffer { root: string; template: string; only: string[]; groups: Group[]; options: Options; name: string; left: number }

/**
 * The deepest folder that holds every trajectory, and a path template that takes them all: what they share as it is,
 * `{*}` for the rest. The Matrix's templates match the end of a path and need one token at least, so one trajectory
 * alone is `{*}.xtc` in its own folder.
 */
export function batchPlace(paths: string[]): { root: string; template: string; only: string[] } {
  const parts = paths.map(p => p.split('/')), shortest = Math.min(...parts.map(p => p.length))
  let n = 0
  while (n < shortest - 1 && parts.every(p => p[n] === parts[0][n])) n++
  const rest = parts.map(p => p.slice(n)), only = rest.map(p => p.join('/')), last = rest.map(p => p[p.length - 1])
  // A name with a template's own signs in it can't be written as itself.
  const one = (l: string[]) => (l.every(s => s === l[0]) && !/[{}*]/.test(l[0]) ? l[0] : '{*}'), level = rest.every(p => p.length === rest[0].length) ? rest[0].map((_, i) => one(rest.map(p => p[i]))).join('/') : ''
  const template = [level, ...(paths.length === 1 ? ['{*}.' + last[0].split('.').pop()] : []), '{*}/' + one(last)].find(t => t && only.every(r => matchTrajectory(r, t))) ?? '{*}'
  return { root: parts[0].slice(0, n).join('/') || '/', template, only }
}

const under = (path: string, folder: string) => path === folder || path.startsWith(folder.replace(/\/+$/, '') + '/')

/** The batch that would give a cell its occupancy, or why none can be offered. */
export function hbondOffer(a: Analysis, g: Sel, rdfs: Analysis[], allow: string[]): HbondOffer | { why: string } {
  if (ringWhy(a, g)) return { why: 'the atoms of these groups are not known, so gmx hbond can\'t be given them' }
  const ref = a.ref!, shared = hbondGroupProblems({}, [], [ref.name, g.name], [ref.atoms, g.atoms])
  if (shared.length) return { why: shared[0] }
  const known = [...new Set(rdfs.flatMap(r => r.run?.trajectory ?? []))], near = known.filter(p => allow.some(f => under(p, f)))
  if (!known.length) return { why: 'no record of the RDFs compared names its trajectory' }
  if (!near.length) return { why: (known.length > 1 ? 'the trajectories of the RDFs compared are' : 'the trajectory of the RDFs compared is') + ' in none of the allowed folders (settings)' }
  const place = batchPlace(near)
  if (!allow.some(f => under(place.root, f))) return { why: 'the trajectories of the RDFs compared are in different allowed folders, and a batch has one root' }
  // The groups as their record's steps select them, so that they fit another system too; by their atoms where it has none.
  const group = (role: Group['role'], x: { name: string; atoms: number[]; tone: Group['tone'] }): Group => {
    const atoms = toRanges(x.atoms), of = a.run?.groups.find(r => r.role === role && r.name === x.name)
    return { role, name: x.name, tone: x.tone, steps: of?.steps?.length ? of.steps : [{ op: 'add', rule: { kind: 'atoms', atoms } }] }
  }
  const plain = (s: string) => s.replace(/[{}]/g, '')
  return { ...place, groups: [group('reference', ref), group('selection', g)], options: { ...a.run?.frames }, name: '{analysis}_{trajectory}_' + plain(ref.name) + '_' + plain(g.name), left: rdfs.filter(r => !r.run?.trajectory || !near.includes(r.run.trajectory)).length }
}
