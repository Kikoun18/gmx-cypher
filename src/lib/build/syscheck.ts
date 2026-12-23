// The *check* (R2b, T272, T294): the chosen systems' run inputs as `gmx dump -s` prints them (stopped at natoms, as
// set-up reads them), turned into findings in words and a report. What a stage left is the overview's (R2a); the check
// adds each run input's temperature, its pull coordinate and its planned length, and how far its run got, from the end
// of mdrun's .log (L1). Only a finished run's end is read: one cut short waits for a sample of it (sample 7).

import type { Dump, PullCoord } from '../gmxText'
import type { OverviewRow } from './overview'
import { NAMES, type StageId } from './plan'

/** One run input of a system: a stage folder's <folder>.tpr, or a walker's or window's; tpr null when it is not there. */
export interface CheckedInput {
  stage: StageId; folder: string
  /** The walker's or window's number. */
  part?: string
  /** Its path below the system's folder. */
  tpr: string | null
  dump: Dump | null
  /** Why gmx dump gave nothing, in words. */
  error?: string
  /** Its run's .log below the system's folder; null when there is none, and for the minimisation. `trajectory`: its run wrote one. */
  log: string | null; trajectory: boolean
  /** How far that run got; absent for the minimisation, and until its .log is read. */
  reached?: Reached
}
/** The steps a finished run's .log ends with, or what there is not: a .log, an end in it, a number of steps at its end; or why it could not be read. */
export type Reached = { steps: number } | { no: 'log' | 'end' | 'steps' } | { error: string }
export interface CheckedSystem { rel: string; origin: OverviewRow['origin']; inputs: CheckedInput[]; findings: string[] }

/** The stages whose run input must have a pull coordinate. */
const PULLED: StageId[] = ['awh', 'pull', 'walkers', 'us']
export const LENGTHS = 'how far each trajectory got: from the end of mdrun\'s .log; one still running, or cut short, is named without its length'
/** A .log is read from its end, this far at most: its averages and accounting take a few kB. */
export const LOG_TAIL = 64 * 1024

/**
 * What the end of mdrun's .log says of a finished run: "Statistics over N steps", which counts step 0. mdrun continued
 * from a checkpoint writes on in the same file, so only an end with nothing after it is one.
 */
export function logEnd(tail: string): Reached {
  const parts = tail.split(/^Finished mdrun on rank \d+ .*$/m)
  if (parts.length < 2 || parts.at(-1)!.trim()) return { no: 'end' }
  const n = [...parts.at(-2)!.matchAll(/^\s*Statistics over (\d+) steps using \d+ frames\s*$/gm)].at(-1)?.[1]
  return n ? { steps: Number(n) - 1 } : { no: 'steps' }
}

/** Numbers in order, consecutive ones as a range: 1–5, 7, 9–10. */
export function runs(ns: number[]): string {
  const out: string[] = []
  for (let k = 0; k < ns.length; k++) {
    let j = k
    while (j + 1 < ns.length && ns[j + 1] === ns[j] + 1) j++
    out.push(j - k >= 2 ? ns[k] + '–' + ns[j] : j > k ? ns[k] + ', ' + ns[j] : String(ns[k]))
    k = j
  }
  return out.join(', ')
}
const where = (i: CheckedInput) => i.folder + (i.part ? '/' + i.part : '')
const num = (v: number) => String(Number(v.toPrecision(6)))

/** A run input's planned length: its steps for the minimisation, else nsteps × dt in ns; null when the dump has neither. */
export function plannedText(i: CheckedInput): string | null {
  const d = i.dump
  if (d?.nsteps == null) return null
  if (i.stage === 'min' || d.dt == null) return d.nsteps + ' steps'
  return num((d.nsteps * d.dt) / 1000) + ' ns'
}

/** Steps as a length: in ns by the run input's dt. */
const lengthOf = (steps: number, dt: number | undefined) => (dt == null ? steps + ' steps' : num((steps * dt) / 1000) + ' ns')
/** The number of a run's later part (mdrun -noappend), whose .log counts its own steps alone (review); null for the first, or a run in one file. */
const laterPart = (i: CheckedInput) => { const n = Number(/\.part(\d{4})\.log$/.exec(i.log ?? '')?.[1]); return n > 1 ? n : null }
/** How far a run got, for the report's column. */
const reachedText = (i: CheckedInput) => { const r = i.reached, later = laterPart(i); return !r ? '–' : 'steps' in r ? lengthOf(r.steps, i.dump?.dt) + (later ? ', part ' + later : '') : 'no' in r ? (r.no === 'log' ? 'no .log' : 'no ' + r.no + ' in .log') : 'not read' }
/** Why a run's length needs a look: shorter than its run input asks, or not known though it wrote a trajectory or a .log; else null. */
function shortText(i: CheckedInput): string | null {
  const r = i.reached, name = i.log?.split('/').pop(), planned = i.dump?.nsteps, unknown = 'how far it got is not known'
  if (!r) return null
  if ('error' in r) return name + ': ' + r.error
  if ('steps' in r) {
    if (planned == null || planned < 0 || r.steps >= planned) return null
    if (laterPart(i)) return name + ' counts only the ' + lengthOf(r.steps, i.dump!.dt) + ' of its own part: how far it got in all is not known'
    const [a, b] = [r.steps, planned].map(n => lengthOf(n, i.dump!.dt))
    return a === b || !b.endsWith(' ns') ? r.steps + ' of ' + planned + ' steps' : a.replace(/ ns$/, '') + ' of ' + b
  }
  if (r.no === 'log') return i.trajectory ? 'no ' + i.folder + '.log: ' + unknown : null
  return r.no === 'end' ? name + ' does not end as a finished mdrun\'s does: still running, or cut short; how far it got is not read' : 'the end of ' + name + ' gives no number of steps: ' + unknown
}

/** A pull coordinate in words: its geometry, its reference at t = 0, its rate and its force constant. */
export const pullText = (p: PullCoord) => p.geometry + ', init ' + num(p.init) + ' nm, rate ' + num(p.rate) + ' nm/ps, k ' + num(p.k)

/** What is wrong with a run input, in words; null when it reads and pulls where its stage does. */
const inputText = (i: CheckedInput) => (!i.tpr ? 'no ' + i.folder + '.tpr' : i.error || !i.dump ? 'gmx dump -s ' + i.tpr.split('/').pop() + ': ' + (i.error ?? 'nothing read') : PULLED.includes(i.stage) && !i.dump.pull ? 'its run input has no pull coordinate' : null)

/**
 * A system's findings: what the overview found missing, then each run input's: not there, not read by gmx dump, no pull
 * coordinate where the stage pulls, a run shorter than it asks (L1), and a temperature (ref-t) that differs between the
 * stages (the minimisation left out).
 */
export function checkFindings(row: OverviewRow, inputs: CheckedInput[]): string[] {
  // A message several walkers or windows of one stage share is one line: "9.us/6, 7, 8: its run input has no pull coordinate".
  const said = new Map<string, { folder: string; parts: string[]; text: string }>()
  for (const i of inputs) for (const text of [inputText(i), shortText(i)]) {
    if (!text) continue
    const key = i.folder + '\n' + text, at = said.get(key)
    if (at && i.part) at.parts.push(i.part); else said.set(key, { folder: i.folder, parts: i.part ? [i.part] : [], text })
  }
  const partsOf = (folder: string) => inputs.filter(i => i.folder === folder && i.part).length
  const named = (x: { folder: string; parts: string[] }) => !x.parts.length ? x.folder
    : x.parts.length > 1 && x.parts.length === partsOf(x.folder) ? x.folder + ', all ' + x.parts.length + ' ' + (x.folder === NAMES.walkers ? 'walkers' : 'windows')
    : x.folder + '/' + runs(x.parts.map(Number))
  const out = [...row.findings, ...[...said.values()].map(x => named(x) + ': ' + x.text)]
  // Each temperature with the stages at it; a stage's walkers or windows at one temperature named as above.
  const temps = new Map<string, Map<string, { folder: string; parts: string[] }>>()
  for (const i of inputs) if (i.stage !== 'min' && i.dump?.refT?.length) {
    const t = [...new Set(i.dump.refT)].map(num).join(', ') + ' K', at = temps.get(t) ?? new Map<string, { folder: string; parts: string[] }>()
    const x = at.get(i.folder) ?? { folder: i.folder, parts: [] }
    if (i.part) x.parts.push(i.part)
    at.set(i.folder, x); temps.set(t, at)
  }
  if (temps.size > 1) out.push('ref-t differs: ' + [...temps].map(([t, at]) => t + ' in ' + [...at.values()].map(named).join(', ')).join('; '))
  return out
}

const pad = (s: string, n: number) => (s.length >= n ? s + ' ' : s.padEnd(n))

/** The check's report, as written to <base>/logs/check_<YYYYMMDD_HHMM>.log: a block per system, a line per run input, then its findings. */
export function checkReport(o: { day: string; hm: string; gmx: string; root: string; template: string; systems: CheckedSystem[] }): string {
  const bar = '='.repeat(96), dash = '-'.repeat(96)
  const lines = [bar, 'CHECK  ' + o.day + ' ' + o.hm + '  ·  gmx ' + o.gmx + '  ·  ' + o.systems.length + ' system' + (o.systems.length === 1 ? '' : 's'), 'root: ' + o.root + '  ·  template: ' + o.template, LENGTHS, bar]
  for (const s of o.systems) {
    const named = (i: CheckedInput) => '  ' + (i.tpr ?? where(i) + ' (none)'), w = Math.max(28, ...s.inputs.map(i => named(i).length + 1))
    lines.push('', s.rel + '  (' + s.origin + ')', pad('  RUN INPUT', w) + pad('REF-T (K)', 12) + pad('PLANNED', 14) + pad('REACHED', 16) + 'PULL', '  ' + dash.slice(2))
    if (!s.inputs.length) lines.push('  no stage folder with a run input')
    for (const i of s.inputs) {
      const t = i.dump?.refT?.length ? [...new Set(i.dump.refT)].map(num).join(', ') : '–'
      lines.push(pad(named(i), w) + pad(i.tpr && i.dump && !i.error ? t : '–', 12) + pad((i.dump && plannedText(i)) ?? '–', 14) + pad(reachedText(i), 16) + (i.dump?.pull ? pullText(i.dump.pull) : '–'))
    }
    lines.push(s.findings.length ? '  findings:' : '  findings: none', ...s.findings.map(f => '    ' + f))
  }
  return lines.join('\n') + '\n'
}

/** The run inputs a system's folders hold, by the notebook's names: <folder>/<folder>.tpr, or each walker's and window's; and beside each its run's .log, the newest where mdrun -noappend wrote parts. */
export function inputsOf(f: { stages: Record<string, string[]>; parts: Record<string, Record<string, string[]>> }, row: OverviewRow): Omit<CheckedInput, 'dump'>[] {
  return row.stages.filter(s => s.id !== 'sb' && s.folder in f.stages).flatMap((s): Omit<CheckedInput, 'dump'>[] => {
    const of = (names: string[], dir: string, part?: string) => {
      // Its files by their ending, as mdrun names them, or in parts: <folder>.log, <folder>.part0002.log.
      const own = (end: RegExp) => (s.id === 'min' ? [] : names.filter(n => n.startsWith(s.folder + '.') && end.test(n) && /^(part\d{4}\.)?\w+$/.test(n.slice(s.folder.length + 1))).sort()), log = own(/\.log$/).at(-1)
      return { stage: s.id, folder: s.folder, ...(part ? { part } : {}), tpr: names.includes(s.folder + '.tpr') ? dir + s.folder + '.tpr' : null, log: log ? dir + log : null, trajectory: own(/\.(xtc|trr)$/).length > 0, ...(log || s.id === 'min' ? {} : { reached: { no: 'log' as const } }) }
    }
    if (s.id !== 'walkers' && s.id !== 'us') return [of(f.stages[s.folder], s.folder + '/')]
    const ns = Object.keys(f.parts[s.folder] ?? {}).filter(n => /^[1-9]\d*$/.test(n)).sort((a, b) => Number(a) - Number(b))
    return ns.map(n => of(f.parts[s.folder][n], s.folder + '/' + n + '/', n))
  })
}
