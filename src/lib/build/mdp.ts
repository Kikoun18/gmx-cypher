// Values read from an mdp file, as grompp reads them: `key = value`, a `;` starts a comment, a key's `-` and `_` don't
// count at all (ref-t is ref_t is reft), and a line without a value sets nothing (T490). Used to check what a stage's
// mdp sets before anything runs (T231).

import { repartitioned, type MadeStep } from './made'
import { BASE, MADE, madeFor2fs, mdpAsked, mdpFile, STAGES, type MdpStage, type Science, type StageId, type System, type Variant } from './plan'
import { STEP_FOLDER } from './qq'
import type { Step } from './steps'

/** What the 2 fs rule doubles: the run's length and every output interval, counted in steps (the last is nstxout-compressed's older name). */
const IN_STEPS = ['nsteps', 'nstlog', 'nstenergy', 'nstxout_compressed', 'nstxout', 'nstvout', 'nstfout', 'pull_nstxout', 'pull_nstfout', 'awh_nstout', 'awh_nstsample', 'nstxtcout']
/** A key as grompp compares it. */
const plain = (key: string) => key.toLowerCase().replace(/[-_]/g, '')
const ASKED = new Map([...IN_STEPS, 'dt', 'integrator', 'pull', 'awh', 'pull_coord1_k', 'pull_coord1_init'].map(k => [plain(k), k]))
/** A key by the name it is asked for here, however the file spells it; any other as written, with `_`. */
const named = (key: string) => ASKED.get(plain(key)) ?? key.toLowerCase().replaceAll('-', '_')

/** An mdp key's value as written (the last setting wins), or null when the file doesn't set it. */
export function mdpValue(text: string, key: string): string | null {
  let out: string | null = null
  for (const raw of text.split(/\r?\n/)) {
    const m = /^\s*([\w-]+)\s*=\s*(.*)$/.exec(raw.replace(/;.*$/, ''))
    if (m && m[2].trim() && plain(m[1]) === plain(key)) out = m[2].trim()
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
    return m ? [{ key: named(m[1]), value: m[2].trim(), line: i + 1, hash: hash >= 0 && (semi < 0 || hash < semi) }] : []
  })
}

/**
 * An mdp line by line with other values (`value`: by the key, normalised, and the value it has), and on every setting a
 * `#` that starts its comment written as `;`, which is grompp's only comment mark (a value runs to the `;`, so grompp
 * would read `1000 # words` as the value). Every other byte is kept.
 */
export function withValues(text: string, value: (key: string, was: string) => string): string {
  return text.split('\n').map(raw => {
    const cr = raw.endsWith('\r') ? '\r' : '', line = cr ? raw.slice(0, -1) : raw
    const semi = line.indexOf(';'), hash = line.indexOf('#'), cut = Math.min(...[semi, hash].filter(x => x >= 0), line.length)
    const m = /^(\s*)([\w-]+)(\s*=\s*)(.*?)(\s*)$/.exec(line.slice(0, cut)), rest = line.slice(cut)
    return m ? m[1] + m[2] + m[3] + value(named(m[2]), m[4]) + m[5] + (hash >= 0 && hash === cut ? ';' + rest.slice(1) : rest) + cr : raw
  }).join('\n')
}

/** Whether a line sets anything to grompp. */
const isSet = (s: { value: string; hash: boolean }) => s.value !== '' || s.hash
/** Two mdps' settings that differ, and how many are the same: what comes after a `#` too, which grompp reads. */
export function mdpDifferences(now: string, then: string) {
  const set = (t: string) => new Map(mdpSettings(t).filter(isSet).map(x => [plain(x.key), { key: x.key, value: mdpValue(t, x.key)! }])), a = set(now), b = set(then), keys = [...new Set([...a.keys(), ...b.keys()])]
  const changes = keys.filter(k => a.get(k)?.value !== b.get(k)?.value).map(k => ({ key: (a.get(k) ?? b.get(k)!).key, now: a.get(k)?.value ?? null, then: b.get(k)?.value ?? null }))
  return { changes, same: keys.length - changes.length }
}

/** What files shows of an mdp (R6): its lines with a `#` in a value, and the settings that change a PMF. */
export interface MdpSummary { hashed: number[]; dt: number | null; nsteps: number | null; ns: number | null; pull: boolean; pullNstxout: string | null }

/** An mdp's # lines, dt (ps), nsteps and the run's length (ns; none for nsteps -1), whether it pulls, and pull-nstxout as set. */
export function mdpSummary(text: string): MdpSummary {
  const s = mdpSettings(text), get = (k: string) => s.filter(x => x.key === k && isSet(x)).pop()?.value ?? null
  const num = (v: string | null) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v))
  const dt = num(get('dt')), nsteps = num(get('nsteps'))
  return {
    hashed: s.filter(x => x.hash).map(x => x.line), dt, nsteps, ns: dt != null && nsteps != null && nsteps >= 0 ? Number((dt * nsteps / 1000).toPrecision(12)) : null,
    pull: ['yes', 'true'].includes((get('pull') ?? '').toLowerCase()), pullNstxout: get('pull_nstxout'),
  }
}

/** The longest time step without hydrogen masses repartitioned, ps: 2 fs with h-bonds constrained. */
export const DT_WITHOUT_HMR = 0.002
/** A stage the time step counts for. A minimisation takes none, by its file's integrator. */
const TIMED: StageId[] = ['min', 'nvt', 'npt', 'awh', 'pull', 'walkers', 'us']
const STILL = ['steep', 'cg', 'lbfgs', 'nm', 'tpi', 'tpic']
export const fs = (dt: number) => Number((dt * 1000).toPrecision(6)) + ' fs'

/** An mdp's time step, ps, when it is too long without hydrogen masses; else null. A `#` before a `;` hides nothing here. */
export const longStep = (text: string | null): number | null => { const dt = text == null ? null : mdpSummary(text).dt; return dt != null && dt > DT_WITHOUT_HMR && !STILL.includes(plain(mdpValue(text!, 'integrator') ?? '')) ? dt : null }
/** Those GROMACS gives a number of steps to when a file sets none, where this one is on: left out, the interval would be half as long. */
const DEFAULTS: [string, number, string?][] = [['nstlog', 1000], ['nstenergy', 1000], ['pull_nstxout', 50, 'pull'], ['pull_nstfout', 50, 'pull'], ['awh_nstout', 100000, 'awh'], ['awh_nstsample', 10, 'awh']]
/** Every other setting counted in steps: how often something is worked out, which stays, and is said (T453). */
const LEFT = /(^|_)nst|^(init_step|delta_lambda|mts_level2_factor|swap_frequency)$/
/** A text made for 2 fs: what changed (`added`: the file didn't set it, and `was` is GROMACS's own), what is left as it was though counted in steps, or why it can't be made. */
export interface TwoFs { text: string; changes: { key: string; was: string; now: string; added?: true }[]; left: { key: string; value: string }[]; why?: string }
/**
 * An mdp for 2 fs, made from one with a longer time step (8d R3): the same length and the same spacing in ps, with every
 * other byte kept. One of 2 fs or less, or without a dt (GROMACS's 1 fs), is returned as it is.
 */
export function forTwoFs(text: string): TwoFs {
  const made: TwoFs = { text, changes: [], left: [] }, dt = longStep(text), set = mdpSettings(text).filter(isSet), yes = (k: string) => /^(yes|true)$/i.test(set.findLast(s => s.key === k)?.value ?? ''), name = (k: string) => k.replaceAll('_', '-')
  if (dt == null) return made
  const times = Number((dt / DT_WITHOUT_HMR).toPrecision(9)), odd = set.find(s => IN_STEPS.includes(s.key) && !/^-?\d+$/.test(s.value))
  if (!Number.isInteger(times)) return { ...made, why: 'its time step of ' + fs(dt) + ' isn\'t a whole number of ' + fs(DT_WITHOUT_HMR) + ' steps' }
  if (odd) return { ...made, why: name(odd.key) + ' = ' + odd.value + ' is not a whole number' }
  // Never (0) and without an end (-1) stay, and so does a line without a value.
  const next = (k: string, v: string) => (k === 'dt' && v ? String(DT_WITHOUT_HMR) : IN_STEPS.includes(k) && Number(v) > 0 ? String(Number(v) * times) : v)
  const changes = set.filter(s => next(s.key, s.value) !== s.value).map(s => ({ key: name(s.key), was: s.value, now: next(s.key, s.value) }))
  const added = DEFAULTS.filter(([k, , of]) => !set.some(s => s.key === k) && (!of || yes(of))).map(([k, was]) => ({ key: name(k), was: String(was), now: String(was * times), added: true as const }))
  const out = withValues(text, next), eol = text.includes('\r\n') ? '\r\n' : '\n'
  return {
    text: added.length ? out + (out.endsWith('\n') ? '' : eol) + added.map(a => a.key + ' = ' + a.now + ' ; GROMACS\'s ' + a.was + ' steps at ' + fs(dt) + eol).join('') : out,
    changes: [...changes, ...added], left: set.filter(s => !IN_STEPS.includes(s.key) && LEFT.test(s.key)).map(s => ({ key: name(s.key), value: s.value })),
  }
}
/** A stage's file in a variant, by the build check's rows: `asked` to be made for 2 fs, `made` where its step is longer, `long` where a step it has isn't one the variant holds. */
export function stageFile<R extends { path: string; summary: { dt: number | null } | null }>(sc: Science, stage: MdpStage, v: Variant, rows: R[] = []) {
  const path = BASE.inputs + '/' + mdpFile(sc, stage, v), asked = madeFor2fs(mdpAsked(sc, stage, v)), row = rows.find(r => r.path === path), dt = row?.summary?.dt ?? 0, over = stage !== 'min' && dt > DT_WITHOUT_HMR
  const why = asked && over ? forTwoFs('dt = ' + dt).why : undefined, made = asked && over && !why
  return { path, asked, row, why, made, long: over && !made && !v.hmr }
}
/** The same in lines, for the record and the export. */
export const madeText = (m: TwoFs): string[] => [...m.changes.map(c => c.key + ' ' + (c.added ? 'not set, GROMACS\'s ' : '') + c.was + ' → ' + c.now), ...(m.left.length ? ['left as they are, counted in steps: ' + m.left.map(l => l.key + ' ' + l.value).join(' · ')] : [])]
/** Why a stage isn't prepared (8d R2a), and what to do. */
export const tooLong = (method: string, stage: string, file: string, dt: number, todo = (MADE.includes(stage) ? 'make it for ' + fs(DT_WITHOUT_HMR) + ' or ' : '') + OTHER) => STAGES.find(s => s.id === stage)!.name + ' of ' + method + ': ' + file + ' has a time step of ' + fs(dt) + ', which needs hydrogen masses (' + fs(DT_WITHOUT_HMR)
  + ' at most without them) · ' + todo
const OTHER = 'choose a ' + fs(DT_WITHOUT_HMR) + ' file for it in files, or build it with hmr'
/**
 * Every step among these that would make a run input for a longer time step than its system holds, in words, by the mdp
 * it reads: your 4 fs files hold only with the hydrogens' masses repartitioned (`masses`). A file one of them writes
 * first is made from one that is read here; one made for 2 fs (8d R3) stops it only where it can't be.
 */
export function longSteps(sys: Pick<System, 'method' | 'dir'>, steps: Step[], masses: boolean, text: (path: string) => string | null): string[] {
  const made = new Set(steps.flatMap(s => s.writes))
  return masses ? [] : [...new Set(steps.filter(s => TIMED.includes(s.stage) && s.tile !== 'charge').flatMap(s => s.reads.filter(p => p.endsWith('.mdp') && !made.has(p)).flatMap(p => {
    const was = text(p), why = s.for2fs && was != null ? forTwoFs(was).why : null, dt = s.for2fs ? null : longStep(was)
    if (why) return [STAGES.find(x => x.id === s.stage)!.name + ' of ' + sys.method + ': ' + p.replace(sys.dir + '/', '') + ' can\'t be made for ' + fs(DT_WITHOUT_HMR) + ': ' + why + ' · ' + OTHER]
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
