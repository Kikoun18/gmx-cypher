// A job's display name (R3c, T162): computed, never stored, from the folder it ran in and the connected project's
// path pattern (the Matrix's own parsePath), as "row · column · run · command". Today's title when there is no
// project or nothing matches. A label only: records, files and sends keep the job's own title and names.

import { fillTitle } from '../../../matrix/src/lib/exportPrefs'
import { parsePath } from '../../../matrix/src/lib/seq'
import type { Place } from '../core/kit'

/** The connected project's naming: its id and name, its path pattern and its columns (a folder name is shown as its column's label). */
export interface Naming { project: string; name?: string; pathPattern: string; columns: { k: string; label: string }[] }
export interface Nameable { id: string; title: string; kind: string; cwd: string; created: string; meta?: Record<string, unknown> }

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** The fields the project's pattern reads from a folder; none where it doesn't match. */
function folderFields(cwd: string, n: Naming | null): Record<string, string | undefined> {
  const m = n?.pathPattern ? parsePath(cwd, n.pathPattern) : null
  return m?.matched ? m.fields : {}
}

/**
 * The fields of a job's system (T312, T314). A job may lie above the folder the pattern ends at (9.us, for windows in
 * 9.us/<n>) or below it, and the pattern then reads its folders one off: the project's own columns say which reading
 * is right. The folder as it is comes first, then folders missing below it (`?`, never a field's value), then those above it.
 * Null when no reading names one of the project's columns.
 */
function systemFields(cwd: string, n: Naming | null): Record<string, string | undefined> | null {
  const dir = cwd.replace(/\/+$/, ''), up = (k: number) => dir.split('/').slice(0, -k).join('/')
  const read = (d: string): Record<string, string | undefined> => Object.fromEntries(Object.entries(folderFields(d, n)).filter(([, v]) => v !== '?'))
  return [dir, dir + '/?', dir + '/?/?', up(1), up(2)].map(read).find(f => f.col && (f.name || f.seq) && n!.columns.some(c => same(c.k, f.col!) || same(c.label, f.col!))) ?? null
}

/** A job's place in the connected project (for file names too, R6b): the project's name, the row, the column (its label) and the run; empty where nothing matches. */
export function nameFields(j: Nameable, n: Naming | null): { project: string; sequence: string; column: string; run: string } {
  const f = systemFields(j.cwd, n) ?? folderFields(j.cwd, n), row = f.name || f.seq || ''
  const col = row && f.col ? n!.columns.find(c => same(c.k, f.col!) || same(c.label, f.col!))?.label ?? f.col : ''
  return { project: n?.name ?? '', sequence: row, column: col, run: row ? f.run ?? '' : '' }
}

export function displayName(j: Nameable, n: Naming | null): string {
  const f = nameFields(j, n)
  if (!f.sequence) return j.title
  return [f.sequence, f.column, f.run && 'run ' + f.run, j.kind].filter(Boolean).join(' · ')
}

/** The local time a job started, for telling names apart: hours and minutes, with seconds when asked. */
const localTime = (iso: string, seconds: boolean) => new Date(iso).toTimeString().slice(0, seconds ? 8 : 5)

const distinct = (v: string[]) => new Set(v).size === v.length
/** The names of the nearest folder that differs between them all; with `several`, where there is none, of every folder that differs between some, until no two are alike. Null when nothing tells them apart. */
export function tellApart(cwds: string[], several = false): string[] | null {
  const segs = cwds.map(c => c.split('/').filter(Boolean).reverse()), at = Array.from({ length: Math.max(...segs.map(s => s.length)) }, (_, d) => segs.map(s => s[d] ?? ''))
  const one = at.find(v => distinct(v) && v.every(Boolean))
  if (one || !several) return one ?? null
  let names = cwds.map(() => '')
  for (const v of at) if (new Set(v).size > 1) { names = names.map((n, i) => [v[i], n].filter(Boolean).join('/')); if (distinct(names)) return names }
  return null
}

/**
 * Every job's display name; names that collide get the shortest part that tells them apart: the nearest folder
 * that differs between them all, else the time they started (with seconds if the minute is shared), else their
 * file stems (free within a folder by construction).
 */
export function displayNames(jobs: Nameable[], n: Naming | null, time = localTime): Map<string, string> {
  const names = new Map(jobs.map(j => [j.id, displayName(j, n)]))
  const byName = new Map<string, Nameable[]>()
  for (const j of jobs) byName.set(names.get(j.id)!, [...(byName.get(names.get(j.id)!) ?? []), j])
  for (const [name, group] of byName) {
    if (group.length < 2) continue
    let parts = tellApart(group.map(j => j.cwd))
    for (const seconds of [false, true]) if (!parts) { const t = group.map(j => time(j.created, seconds)); if (distinct(t)) parts = t }
    if (!parts) parts = group.map((j, i) => String(j.meta?.stem ?? i + 1))
    group.forEach((j, i) => names.set(j.id, name + ' · ' + parts![i]))
  }
  return names
}

/** The methods of a free energy by the code's names, and the one name each has on every page and in every export (T284). */
export const METHODS = { awh: 'AWH', 'multiwalker awh': 'multiwalker AWH', wham: 'umbrella' } as const
export type PmfKind = keyof typeof METHODS
/** Which method a command's PMF is by: gmx awh in the walkers' folder is the multiwalker one. */
export const methodKind = (command: string, folder: string): PmfKind => (command === 'wham' ? 'wham' : /(^|\/)9\.multiwalker(\/|$)/.test(folder) ? 'multiwalker awh' : 'awh')

/** What each gmx command's result shows, for a chart's title (T273). */
const ANALYSIS: Record<string, string> = {
  rdf: 'RDF', awh: 'PMF', wham: 'PMF', energy: 'energy', distance: 'distance', hbond: 'H-bonds', 'hbond-legacy': 'H-bonds', rms: 'RMSD', rmsf: 'RMSF',
  gyrate: 'radius of gyration', 'gyrate-legacy': 'radius of gyration', mindist: 'minimum distance', density: 'density', order: 'order parameters',
}

/** A result's place for its charts' titles and legends (R3b): its fields as the folders write them, not a column's label; no system unless its saccharide is a column of the project (T317). */
export function placeOf(j: Pick<Nameable, 'kind' | 'cwd'>, n: Naming | null): Place {
  const f = systemFields(j.cwd, n) ?? {}, sequence = f.name || f.seq || '', analysis = ANALYSIS[j.kind] ?? j.kind
  // A free energy is named after the quantity, with how it was computed (T302).
  const by = analysis === 'PMF' ? METHODS[methodKind(j.kind, j.cwd)] : ''
  return { analysis, by, project: n?.name ?? '', sequence, column: (sequence && f.col) || '', method: (sequence && f.group) || '', run: (sequence && f.run) || '' }
}

/** The title template as it is by default, and its fields as settings list them. */
export const TITLE = '{analysis} – {column}/{sequence}'
export const TITLE_FIELDS = ['analysis', 'project', 'method', 'column', 'sequence', 'run'] as const

/**
 * A chart's title from the template (R3b, T273): `places` are those of the results it draws, one or several, and only
 * what they share is written (T303). The Matrix fills it (8a R1): an empty field takes the separators before it with
 * it, a word stays (T501); `{a}/{b}` is one path, its empty parts left out. A result whose folder names no row of the
 * project keeps the title it has today.
 */
export function chartTitle(template: string, places: (Place | undefined)[], today: string): string {
  if (!places.length || places.some(p => !p?.sequence)) return today
  const shared = (k: keyof Place) => (places.every(p => p![k] === places[0]![k]) ? places[0]![k] : ''), fields: Record<string, string> = Object.fromEntries(TITLE_FIELDS.map(k => [k, shared(k)]))
  fields.analysis = [fields.analysis, shared('by')].filter(Boolean).join(' – ')
  // A path is one field to the Matrix, which writes the title: empty where all its parts are.
  const paths = template.replace(/\{\w+\}(?:\/\{\w+\})+/g, (all, at: number) => { fields['path' + at] = all.slice(1, -1).split('}/{').map(k => fields[k] ?? '{' + k + '}').filter(Boolean).join('/'); return '{path' + at + '}' })
  return fillTitle(paths, fields) ?? ''
}
