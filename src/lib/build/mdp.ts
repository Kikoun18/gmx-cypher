// Values read from an mdp file, as grompp reads them: `key = value`, a `;` starts a comment, and `-` and `_` in a key
// are the same (ref-t is ref_t). Used to check what a stage's mdp sets before anything runs (T231).

import { repartitioned, type MadeStep } from './made'
import { STAGES, type StageId, type System } from './plan'
import { STEP_FOLDER } from './qq'
import type { Step } from './steps'

/** An mdp key's value as written (the last setting wins, as in grompp), or null when the file doesn't set it. */
export function mdpValue(text: string, key: string): string | null {
  const want = key.toLowerCase().replaceAll('-', '_')
  let out: string | null = null
  for (const raw of text.split(/\r?\n/)) {
    const m = /^\s*([\w-]+)\s*=\s*(.*)$/.exec(raw.replace(/;.*$/, ''))
    if (m && m[1].toLowerCase().replaceAll('-', '_') === want) out = m[2].trim()
  }
  return out
}

/**
 * An mdp's settings as grompp reads them, each with its line: the value ends at a `;`. A `#` before that is not a
 * comment to grompp, which reads it as part of the value (`hash`); the value given is the text before it.
 */
export function mdpSettings(text: string): { key: string; value: string; line: number; hash: boolean }[] {
  return text.split(/\r?\n/).flatMap((raw, i) => {
    const semi = raw.indexOf(';'), hash = raw.indexOf('#'), cut = Math.min(...[semi, hash].filter(x => x >= 0), raw.length)
    const m = /^\s*([\w-]+)\s*=\s*(.*)$/.exec(raw.slice(0, cut))
    return m ? [{ key: m[1].toLowerCase().replaceAll('-', '_'), value: m[2].trim(), line: i + 1, hash: hash >= 0 && (semi < 0 || hash < semi) }] : []
  })
}

/** Two mdps' settings that differ, and how many are the same: what comes after a `#` too, which grompp reads. */
export function mdpDifferences(now: string, then: string) {
  const set = (t: string) => new Map(mdpSettings(t).map(x => [x.key, mdpValue(t, x.key)!])), a = set(now), b = set(then), keys = [...new Set([...a.keys(), ...b.keys()])]
  const changes = keys.filter(k => a.get(k) !== b.get(k)).map(key => ({ key, now: a.get(key) ?? null, then: b.get(key) ?? null }))
  return { changes, same: keys.length - changes.length }
}

/** What files shows of an mdp (R6): its lines with a `#` in a value, and the settings that change a PMF. */
export interface MdpSummary { hashed: number[]; dt: number | null; nsteps: number | null; ns: number | null; pull: boolean; pullNstxout: string | null }

/** An mdp's # lines, dt (ps), nsteps and the run's length (ns; none for nsteps -1), whether it pulls, and pull-nstxout as set. */
export function mdpSummary(text: string): MdpSummary {
  const s = mdpSettings(text), get = (k: string) => s.filter(x => x.key === k).pop()?.value ?? null
  const num = (v: string | null) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v))
  const dt = num(get('dt')), nsteps = num(get('nsteps'))
  return {
    hashed: s.filter(x => x.hash).map(x => x.line), dt, nsteps, ns: dt != null && nsteps != null && nsteps >= 0 ? Number((dt * nsteps / 1000).toPrecision(12)) : null,
    pull: ['yes', 'true'].includes((get('pull') ?? '').toLowerCase()), pullNstxout: get('pull_nstxout'),
  }
}

/** The longest time step without hydrogen masses repartitioned, ps: 2 fs with h-bonds constrained. */
export const DT_WITHOUT_HMR = 0.002
/** A stage the time step counts for: a minimisation takes none. */
const TIMED: StageId[] = ['nvt', 'npt', 'awh', 'pull', 'walkers', 'us']
export const fs = (dt: number) => Number((dt * 1000).toPrecision(6)) + ' fs'

/** An mdp's time step, ps, when it is too long without hydrogen masses; else null. A `#` before a `;` hides nothing here. */
export const longStep = (text: string | null): number | null => { const dt = text == null ? null : mdpSummary(text).dt; return dt != null && dt > DT_WITHOUT_HMR ? dt : null }
/** Why a stage isn't prepared (8d R2a), and what to do. */
export const tooLong = (method: string, stage: string, file: string, dt: number) => STAGES.find(s => s.id === stage)!.name + ' of ' + method + ': ' + file + ' has a time step of ' + fs(dt) + ', which needs hydrogen masses (' + fs(DT_WITHOUT_HMR)
  + ' at most without them) · choose a ' + fs(DT_WITHOUT_HMR) + ' file for it in files, or build it with hmr'
/**
 * Every step among these that would make a run input for a longer time step than its system holds, in words, by the mdp
 * it reads: your 4 fs files hold only with the hydrogens' masses repartitioned (`masses`). A file one of them writes
 * first is made from one that is read here.
 */
export function longSteps(sys: Pick<System, 'method' | 'dir'>, steps: Step[], masses: boolean, text: (path: string) => string | null): string[] {
  const made = new Set(steps.flatMap(s => s.writes))
  return masses ? [] : [...new Set(steps.filter(s => TIMED.includes(s.stage) && s.tile !== 'charge').flatMap(s => s.reads.filter(p => p.endsWith('.mdp') && !made.has(p)).flatMap(p => {
    const dt = longStep(text(p))
    return dt == null ? [] : [tooLong(sys.method, s.stage, p.replace(sys.dir + '/', ''), dt)]
  })))]
}
/** A built system's run inputs with such a time step, from the text grompp wrote beside each (T459): by stage, in words. */
export function longRuns(steps: MadeStep[], files: string[], text: (path: string) => string | null): string[] {
  if (repartitioned(steps)) return []
  return TIMED.flatMap(stage => {
    const dir = STEP_FOLDER[stage], dts = files.filter(f => f.split('/')[0] === dir && f.endsWith('/' + dir + '_mdout.mdp')).flatMap(f => longStep(text(f)) ?? [])
    return dts.length ? [STAGES.find(s => s.id === stage)!.name + ': its run input' + (dts.length > 1 ? 's have' : ' has') + ' a time step of ' + fs(Math.max(...dts)) + ', without hydrogen masses repartitioned: ' + fs(DT_WITHOUT_HMR) + ' at most'] : []
  })
}
