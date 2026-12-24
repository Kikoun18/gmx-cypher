// The overview (R2a, T271): any systems in one table, built here or found. The server lists each folder a path
// template takes and the names in it (no file contents, nothing written); these functions turn that listing into
// rows: which stages are done, what is missing in words, the system's cluster jobs and the PMFs found in it.

import type { JobState } from '../cluster'
import { METHODS, type PmfKind } from '../displayName'
import type { SetFields } from '../feSet'
import { jobSystem } from './jobs'
import { NAMES, STAGES, switches, variantKey, VARIANTS, type StageId, type VariantKey } from './plan'
import { STEP_FOLDER } from './qq'

/** The base folder's systems, as the notebook names their folders under solutions/. */
export const OVERVIEW_TEMPLATE = '{method}/{column}/{seq}'
/** At most this many systems are listed; the listing says when there were more. */
export const OVERVIEW_MAX = 2000

/** A PMF a gmx-cypher job wrote in a system's folder (its run record, finished): awh in 7.awh, the walkers' awh, or WHAM over the windows. */
export interface FoundPmf { kind: PmfKind; path: string; /** Its job's record, as `path` below the system's folder. */ record: string; job: string; ended: string | null }

export const newestFirst = (a: FoundPmf, b: FoundPmf) => (b.ended ?? '').localeCompare(a.ended ?? '') || b.path.localeCompare(a.path)
/** The newest PMF of each method. */
export const newestOf = (found: FoundPmf[]) => (Object.keys(METHODS) as PmfKind[]).flatMap(k => found.filter(p => p.kind === k).sort(newestFirst).slice(0, 1))

/** One folder the template takes, as the server lists it: names only. */
export interface ListedFolder {
  /** Its path below the root, as the template matched it. */
  rel: string
  method: string; saccharide: string; sequence: string
  /** Its build.json is gmx-cypher's (readRecord): the stages its plan has; null when it has none or another's. */
  plan: StageId[] | null
  /** The variant its record has (8d R4). */
  variant?: VariantKey | null
  /** The umbrella windows' numbers in that plan; null without a build.json of gmx-cypher's or with the stage off. */
  windows: number[] | null
  /** Its run inputs whose time step is too long for it, in words (T459). */
  long?: string[]
  /** The file names in the folder itself. */
  files: string[]
  /** Each stage folder there (4.minim … 9.us): its file names. */
  stages: Record<string, string[]>
  /** The walkers' and windows' numbered folders (9.multiwalker/1, 9.us/1 …): their file names. */
  parts: Record<string, Record<string, string[]>>
  pmfs: FoundPmf[]
}

export interface OverviewListing {
  root: string; template: string
  /** The root's last folder (solutions/ for the base folder): a cluster job's input folder ends with it and a row's path. */
  at: string
  folders: ListedFolder[]
  /** What could not be looked into, in words. */
  unread: string[]
  /** True when more than OVERVIEW_MAX systems were there. */
  more: boolean
}

/** A cluster job as the last answered qq jobs -e listed it. */
export interface OverviewJob { id: string; state: JobState; inputDir: string | null }

export type StageState = 'done' | 'started' | 'none'
export interface StageMark {
  id: StageId; folder: string; state: StageState
  /** False when the system's own plan leaves the stage out (built here only). */
  planned: boolean
  /** The walkers' or windows' numbered folders, and how many of them are done. */
  done?: number; of?: number
}

export interface OverviewRow {
  rel: string; method: string; saccharide: string; sequence: string
  /** The method its folder repeats (R1's grid row) and which repeat: 0 for the method itself, 1 for `r`, 2 for `r1` … */
  base: string; repeat: number
  origin: 'built here' | 'found'
  /** Its variant by its record; of one found, what its name says; null where neither says one. */
  variant: { key: VariantKey; by: 'record' | 'name' } | null
  stages: StageMark[]
  findings: string[]
  long: string[]
  /** The windows' folders its build plan doesn't have (9.us/4): not counted, and named (T356). */
  notInPlan: string[]
  jobs: (OverviewJob & { stage: StageId; window?: number })[]
  pmfs: FoundPmf[]
}
/** The newest PMF of each method of these systems, for *send PMFs* (8a R4); a system without one is a row that says so. */
export interface ToSend { known: SetFields; kind?: PmfKind; record?: string }
export const toSend = (rows: OverviewRow[], root: string): ToSend[] => rows.flatMap((r): ToSend[] => {
  const at = { known: { group: r.method, column: r.saccharide, sequence: r.sequence } }, of = newestOf(r.pmfs)
  return of.length ? of.map(p => ({ ...at, kind: p.kind, record: root + '/' + r.rel + '/' + p.record })) : [at]
})

/** The file a stage leaves when it is done: <folder>/<folder>.gro, the solution builder's 3.salted.gro. */
const doneFile = (folder: string) => folder + '.gro'
const SOLUTION = [NAMES.conf, NAMES.solvated, NAMES.preSalted, NAMES.salted, NAMES.pre]
const numbered = (parts: Record<string, string[]> | undefined) => Object.keys(parts ?? {}).filter(n => /^[1-9]\d*$/.test(n)).sort((a, b) => Number(a) - Number(b))

const inPlan = (f: ListedFolder, n: string) => !f.windows || f.windows.includes(Number(n))

function stageMark(f: ListedFolder, id: StageId): StageMark {
  const folder = STEP_FOLDER[id], planned = !f.plan || f.plan.includes(id)
  if (id === 'sb') {
    const state = f.files.includes(NAMES.salted) ? 'done' : SOLUTION.some(n => f.files.includes(n)) ? 'started' : 'none'
    return { id, folder: 'solution builder', state, planned }
  }
  if (!(folder in f.stages)) return { id, folder, state: 'none', planned }
  if (id === 'walkers' || id === 'us') {
    const ns = numbered(f.parts[folder]).filter(n => id === 'walkers' || inPlan(f, n)), done = ns.filter(n => f.parts[folder][n].includes(doneFile(folder))).length
    return { id, folder, state: ns.length && done === ns.length ? 'done' : 'started', planned, done, of: ns.length }
  }
  return { id, folder, state: f.stages[folder].includes(doneFile(folder)) ? 'done' : 'started', planned }
}

/** What is missing, in words: a started stage with no .gro, the walkers or windows not all done. */
function findingsOf(marks: StageMark[]): string[] {
  return marks.flatMap(m => {
    if (m.state !== 'started') return []
    if (m.id === 'sb') return ['no ' + NAMES.salted]
    if (m.of === 0) return [m.folder + ': no ' + (m.id === 'walkers' ? 'walker' : 'window') + ' folder']
    if (m.of != null) return [m.folder + ': ' + m.done + ' of ' + m.of + ' ' + (m.id === 'walkers' ? 'walkers' : 'windows') + ' done']
    return [m.folder + ': no .gro']
  })
}

/** A method folder as R1's grid names it: `mr1` is m's repeat 2 when m is there too (repeatName), else its own method. */
export function repeatOf(method: string, methods: Set<string>): { base: string; repeat: number } {
  const r = /^(.+)r(\d*)$/.exec(method)
  if (r && methods.has(r[1]) && (r[2] === '' || /^[1-9]\d*$/.test(r[2]))) return { base: r[1], repeat: r[2] === '' ? 1 : Number(r[2]) + 1 }
  return { base: method, repeat: 0 }
}

/**
 * The listing as rows, by saccharide and sequence, a system's variants together (8d R4), then method and repeat. A folder with nothing of a system (no build.json of
 * gmx-cypher's, none of the solution builder's files, no stage folder) is skipped, with why. A job is a row's by the
 * input folder qq printed for it (jobSystem: the folder ends with the root's last folder, the row's path and a stage).
 */
export function overviewRows(l: OverviewListing, jobs: OverviewJob[] = []): { rows: OverviewRow[]; skipped: { rel: string; why: string }[] } {
  const skipped: { rel: string; why: string }[] = [], kept = l.folders.filter(f => {
    const any = f.plan || SOLUTION.some(n => f.files.includes(n)) || Object.keys(f.stages).length
    if (!any) skipped.push({ rel: f.rel, why: 'not a system: no build.json, no ' + NAMES.salted + ', no stage folder' })
    return any
  })
  const methods = new Set(kept.map(f => f.method))
  const rows = kept.map((f): OverviewRow => {
    const stages = STAGES.map(s => stageMark(f, s.id)), dir = l.at + '/' + f.rel, named = variantKey(switches(f.method))
    return {
      rel: f.rel, method: f.method, saccharide: f.saccharide, sequence: f.sequence, ...repeatOf(f.method, methods),
      origin: f.plan ? 'built here' : 'found', variant: f.variant ? { key: f.variant, by: 'record' } : named === 'original' ? null : { key: named, by: 'name' }, stages, findings: findingsOf(stages), long: f.long ?? [], notInPlan: numbered(f.parts[NAMES.us]).filter(n => !inPlan(f, n)).map(n => NAMES.us + '/' + n),
      jobs: jobs.flatMap(j => { const s = jobSystem(j.inputDir, [{ dir }]); return s ? [{ ...j, stage: s.stage, ...(s.window ? { window: s.window } : {}) }] : [] }),
      pmfs: f.pmfs,
    }
  })
  const order = (r: OverviewRow) => (r.variant ? VARIANTS.findIndex(v => variantKey(v) === r.variant!.key) : VARIANTS.length)
  rows.sort((a, b) => a.saccharide.localeCompare(b.saccharide) || a.sequence.localeCompare(b.sequence) || order(a) - order(b) || a.base.localeCompare(b.base) || a.repeat - b.repeat)
  return { rows, skipped }
}

/** The rows, sorted as they are, of one saccharide and sequence each. */
export function groupsOf(rows: OverviewRow[]): { key: string; rows: OverviewRow[] }[] {
  const by = new Map<string, OverviewRow[]>()
  for (const r of rows) { const key = r.saccharide + ' / ' + r.sequence; by.set(key, [...(by.get(key) ?? []), r]) }
  return [...by].map(([key, of]) => ({ key, rows: of }))
}
/** What a group is: variants where each row is another one, else systems. */
export const groupText = (rows: OverviewRow[]) => rows.length + (rows.every(r => r.variant) && new Set(rows.map(r => r.variant!.key)).size === rows.length ? ' variant' : ' system') + (rows.length === 1 ? '' : 's')
/** Each system built here, and the first built here of its group, which it is compared with. */
export const firstOf = (rows: OverviewRow[]): Record<string, string> => Object.fromEntries(groupsOf(rows).flatMap(g => { const [first, ...others] = g.rows.filter(r => r.origin === 'built here'); return others.map(r => [r.rel, first.rel]) }))

/** A row's stages in a few words: "5 of 7 stages done" for a system built here, "5 stages done" for one found. */
export function stagesText(r: OverviewRow): string {
  const counted = r.stages.filter(s => s.planned), done = counted.filter(s => s.state === 'done').length
  return r.origin === 'built here' ? done + ' of ' + counted.length + ' stages done' : done + ' stage' + (done === 1 ? '' : 's') + ' done'
}

/** The cells R1's grid shows for the rows: method (the repeated one) / saccharide / sequence. */
export const rowCell = (r: OverviewRow) => r.base + '/' + r.saccharide + '/' + r.sequence

/** Tokens that touch, many in one name, or ** beside one in a name, make the Matrix's parsePath try every way to split it, for minutes (the review of 7a): a problem in words, or null. A token is what parsePath takes for one: anything between { and }, a / too. Batch's templates are held to it too (L2). */
export function tokenProblem(template: string): string | null {
  const s = template.replace(/\\/g, '/'), touching = /(\{[^}]*\})(\{[^}]*\})/.exec(s)
  if (touching) return 'two tokens touch in ' + touching[0] + ': put a character between them'
  for (const seg of s.match(/(?:\{[^}]*\}|[^/])+/g) ?? []) {
    const n = (seg.match(/\{[^}]*\}/g) ?? []).length
    if (n > 3) return 'a folder name in the template has ' + n + ' tokens: at most 3'
    if (n && seg.replace(/\{[^}]*\}/g, '').includes('**')) return '** in ' + seg + ' is not a folder name of its own: write it between two /'
  }
  return null
}

/** A template the overview walks: a fixed depth (no `**`) with {method}, {column} and {seq}; a problem in words, or null. */
export function overviewTemplateProblem(t: string): string | null {
  const s = t.trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '')
  if (!s) return 'the template is empty'
  if (s.includes('**')) return 'the template has **: the overview walks a fixed number of folders down'
  const missing = ['{method}', '{column}', '{seq}'].filter(k => !s.includes(k))
  if (missing.length) return 'the template needs ' + missing.join(', ') + ': a row is a method, a saccharide and a sequence'
  if (s.split('/').length > 8) return 'the template is deeper than 8 folders'
  return tokenProblem(s)
}
