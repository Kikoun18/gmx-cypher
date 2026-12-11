// The *check* (R2b, T272, T294): the chosen systems' run inputs as `gmx dump -s` prints them (stopped at natoms, as
// set-up reads them), turned into findings in words and a report. What a stage left is the overview's (R2a); the check
// adds each run input's temperature, its pull coordinate and its planned length. A trajectory's length from mdrun's
// .log waits for a real md .log (sample 7), so until then the report says no length was read.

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
}
export interface CheckedSystem { rel: string; origin: OverviewRow['origin']; inputs: CheckedInput[]; findings: string[] }

/** The stages whose run input must have a pull coordinate. */
const PULLED: StageId[] = ['awh', 'pull', 'walkers', 'us']
export const NO_LENGTH = 'the trajectories\' lengths: not read yet (reading them from mdrun\'s .log waits for a sample .log)'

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

/** A pull coordinate in words: its geometry, its reference at t = 0, its rate and its force constant. */
export const pullText = (p: PullCoord) => p.geometry + ', init ' + num(p.init) + ' nm, rate ' + num(p.rate) + ' nm/ps, k ' + num(p.k)

/**
 * A system's findings: what the overview found missing, then each run input's: not there, not read by gmx dump, no pull
 * coordinate where the stage pulls, and a temperature (ref-t) that differs between the stages (the minimisation left out).
 */
export function checkFindings(row: OverviewRow, inputs: CheckedInput[]): string[] {
  // A message several walkers or windows of one stage share is one line: "9.us/6, 7, 8: its run input has no pull coordinate".
  const said = new Map<string, { folder: string; parts: string[]; text: string }>()
  for (const i of inputs) {
    const text = !i.tpr ? 'no ' + i.folder + '.tpr' : i.error || !i.dump ? 'gmx dump -s ' + i.tpr.split('/').pop() + ': ' + (i.error ?? 'nothing read') : PULLED.includes(i.stage) && !i.dump.pull ? 'its run input has no pull coordinate' : null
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
  const lines = [bar, 'CHECK  ' + o.day + ' ' + o.hm + '  ·  gmx ' + o.gmx + '  ·  ' + o.systems.length + ' system' + (o.systems.length === 1 ? '' : 's'), 'root: ' + o.root + '  ·  template: ' + o.template, NO_LENGTH, bar]
  for (const s of o.systems) {
    lines.push('', s.rel + '  (' + s.origin + ')', pad('  RUN INPUT', 28) + pad('REF-T (K)', 12) + pad('PLANNED', 14) + 'PULL', '  ' + dash.slice(2))
    if (!s.inputs.length) lines.push('  no stage folder with a run input')
    for (const i of s.inputs) {
      const t = i.dump?.refT?.length ? [...new Set(i.dump.refT)].map(num).join(', ') : '–'
      lines.push(pad('  ' + (i.tpr ?? where(i) + ' (none)'), 28) + pad(i.tpr && i.dump && !i.error ? t : '–', 12) + pad((i.dump && plannedText(i)) ?? '–', 14) + (i.dump?.pull ? pullText(i.dump.pull) : '–'))
    }
    lines.push(s.findings.length ? '  findings:' : '  findings: none', ...s.findings.map(f => '    ' + f))
  }
  return lines.join('\n') + '\n'
}

/** The run inputs a system's folders hold, by the notebook's names: <folder>/<folder>.tpr, or each walker's and window's. */
export function inputsOf(f: { stages: Record<string, string[]>; parts: Record<string, Record<string, string[]>> }, row: OverviewRow): Omit<CheckedInput, 'dump'>[] {
  return row.stages.filter(s => s.id !== 'sb' && s.folder in f.stages).flatMap((s): Omit<CheckedInput, 'dump'>[] => {
    const tpr = s.folder + '.tpr'
    if (s.id === 'walkers' || s.id === 'us') {
      const ns = Object.keys(f.parts[s.folder] ?? {}).filter(n => /^[1-9]\d*$/.test(n)).sort((a, b) => Number(a) - Number(b))
      return ns.map(n => ({ stage: s.id, folder: s.folder, part: n, tpr: f.parts[s.folder][n].includes(tpr) ? s.folder + '/' + n + '/' + tpr : null }))
    }
    return [{ stage: s.id, folder: s.folder, tpr: f.stages[s.folder].includes(tpr) ? s.folder + '/' + tpr : null }]
  })
}
