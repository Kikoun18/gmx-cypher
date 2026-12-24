// What would change (8c R2): a finished system's record against a build plan, step by step: the values each step ran
// with (made.ts), its arguments where an older record has nothing else, and its input files by SHA-256. Then, stage by
// stage, what would run again: a stage and what depends on it, not everything after it (T411). Pure: the server reads.

import { at, changed, newest, ranWith, said, same, text, uses, work, type MadeStep } from './made'
import { mdpDifferences } from './mdp'
import { plannedWindows, STAGES, switches, systemsOf, type BuildPlan, type StageId, type System } from './plan'
import { planSystem, type Step } from './steps'
import { ionCounts, waters } from './text'
import { windowsInOrder } from './windows'

export interface ComparedRecord { plan: BuildPlan; system: { dir: string; method: string; saccharide: string; sequence: string }; steps: (MadeStep & { stdin?: string })[]; values?: Record<string, string>; windowsChanged?: string }
/** What the files say now: an input's SHA-256 (null: not there) and text, the text kept of one a step read (T402), and the system's topology. */
export interface FilesNow { sha: (path: string) => string | null; text: (path: string) => string | null; kept: (path: string, sha: string) => string | null; top: string | null }

/** One difference: what, as the system was made and as the plan has it, and the first step it touches. */
export interface PlanDifference { what: string; was: string; now: string; step: string }
/**
 * What would happen to a stage: it stays; it runs again here, the solution builder `from` a step of `of`; it is prepared
 * again for the cluster; it waits for the new pull; it is set aside, since the plan has it off and what it was made from
 * runs again; its windows are rerun from their own card (8b); or it was never done.
 */
export interface StageFate { stage: StageId; fate: 'stays' | 'again' | 'submit' | 'after' | 'aside' | 'windows' | 'todo'; from?: number; of?: number; why: string }
export type PlanWord = 'as the plan' | 'differs' | 'not known'
export interface PlanComparison {
  word: PlanWord; differs: PlanDifference[]
  /** What an older record doesn't say, so it can't be compared. */
  unknown: string[]
  /** What differs too, for which nothing runs again. */
  nothing: string[]
  stages: StageFate[]
}

/** A stage's row on the page: its folder, what is in it, the results among it, and how long the cluster ran it. The solution builder's `files` are those its steps from `from` on write. */
export interface StageRow extends StageFate { folder: string | null; files: number; size: number; results: number; ran: string | null }
export interface SystemComparison extends Omit<PlanComparison, 'stages'> { stages: StageRow[];
  /** The method a system built beside it would have (T408), the job of a stage set aside in the last read of qq, in words, and whether gmx-cypher submits what it prepares. */
  beside: string; job: string | null; submits: boolean }
/** What POST /api/build/change takes: the system's folder and the plan; built beside it as `method`, or changed here; `from`: that stage again, by the system's own plan; `seen`: what the panel said is set aside (asideText). */
export interface ChangeAsk { folder: string; plan: BuildPlan; from?: StageId; method?: string; seen?: string }

/** The stages that read what a stage makes. */
const AFTER: Record<StageId, StageId[]> = {
  sb: ['min', 'nvt', 'npt', 'awh', 'pull', 'walkers', 'us'], min: ['nvt', 'npt', 'awh', 'pull', 'walkers', 'us'], nvt: ['npt', 'awh', 'pull', 'walkers', 'us'],
  npt: ['awh', 'pull', 'walkers', 'us'], awh: [], pull: ['walkers', 'us'], walkers: [], us: [],
}
export const fateText = (s: StageFate): string => ({
  stays: 'stays', again: s.from ? 'steps ' + s.from + ' to ' + s.of + ' of ' + s.of : 'again, here', submit: 'prepared, then yours to submit', after: 'after the new pull',
  aside: 'set aside', windows: 'from its own card', todo: 'still to do',
})[s.fate]

export const stageName = (id: StageId) => STAGES.find(s => s.id === id)!.name
/** Whether what a stage has is set aside. */
export const setAside = (s: StageFate) => ['again', 'submit', 'after', 'aside'].includes(s.fate)
export const asideText = (stages: StageFate[]) => stages.filter(setAside).map(s => stageName(s.stage) + (s.from! > 1 ? ' from step ' + s.from : '')).join(', ')
const AS_READ = 'as it was when its step ran'
export const GONE = 'not there now'
/** A difference in one line: "salt 0.15 M → 0.3 M", "inputs/eq_nvt.mdp edited since · dt 0.002 → 0.004". */
export const differText = (d: PlanDifference) => d.what + ' ' + (d.was === AS_READ ? '' : d.was + ' → ') + d.now
/** The name of a system built beside one of `method`, made from what differs (T408): hmr+fast+6_salt0.3. */
export function besideName(method: string, differs: PlanDifference[], taken: (method: string) => boolean): string {
  const tags = differs.map(d => (d.what === 'walkers' ? parseInt(d.now) + 'walkers' : /\.mdp$|^the mdp of/.test(d.what) ? d.step.split(':')[0] : d.what.split('/').pop()!.replace(/\..*$/, '') + (/^-?[\d.]+(?= \S+$)/.exec(d.now)?.[0] ?? '')).replace(/[^\w.-]/g, ''))
  const name = [method, ...new Set(tags.slice(0, 3))].join('_')
  for (let n = 1; ; n++) if (!taken(name + (n > 1 ? '_' + n : ''))) return name + (n > 1 ? '_' + n : '')
}
/** A step in words: "nvt: grompp 5.eqnvt", "multiwalker: walker 9". */
const stepName = (s: { stage: string; label: string }) => stageName(s.stage as StageId) + ': ' + (/^(walker|window) \d+/.exec(s.label)?.[0] ?? s.label)

/**
 * Where the solution builder starts again for its step `i`: back to the step that writes anew every file read from there
 * on that a later step changes in place, since what that step read of it is gone (T411).
 */
function restart(sb: Step[], i: number): number {
  for (let from = i; ;) {
    const inPlace = new Set(sb.slice(from).flatMap(s => s.replaces))
    const needs = sb.slice(from).flatMap((s, k) => (s.make === 'topology' ? s.reads : [...s.reads, ...s.replaces]).filter(f => inPlace.has(f)).map(f => sb.findLastIndex((x, j) => j < from + k && (x.writes.includes(f) || x.replaces.includes(f)))))
    const back = Math.min(from, ...needs.filter(j => j >= 0))
    if (back === from) return from
    from = back
  }
}

/** A value from a step's own arguments, all an older record has of it; undefined where they don't say. */
function given(s: MadeStep & { stdin?: string }, key: string, top: string | null): unknown {
  const arg = (flag: string, n = 1) => { const i = s.argv.indexOf(flag); return i < 0 ? undefined : s.argv.slice(i + 1, i + 1 + n) }
  if (key.startsWith('mdp.')) return s.argv[0] === 'grompp' ? arg('-f')?.[0].split('/').pop() : undefined
  switch (key) {
    case 'answers': return s.stdin?.trim().replace(/\s+/g, ' ')
    case 'positive': return arg('-pname')?.[0]
    case 'negative': return arg('-nname')?.[0]
    case 'shift': return arg('-translate', 3)?.map(Number)
    case 'restraints': return Object.fromEntries(s.argv.slice(3).map(x => x.split('=')).map(([k, v]) => [k, Number(v)]))
    case 'box': { const m = /into a ([\d.]+) nm/.exec(s.label); return m ? Number(m[1]) : undefined }
    case 'forcefield': return /ff\/([^/"]+)\.ff\/forcefield\.itp/.exec(top ?? '')?.[1]
    default: return undefined
  }
}
const UNKNOWN: Record<string, string> = { salt: 'the salt', forcefield: 'the force field\'s name' }
const list = (x: number[]) => x.length + ': ' + x.join(', ') + ' nm'

/** `onward`: that stage again, with what depends on it, whatever differs. */
export function comparePlans(rec: ComparedRecord, asked: BuildPlan, now: FilesNow, onward?: StageId): PlanComparison {
  const q = rec.system.sequence, { hmr } = switches(rec.system.method), [sys] = systemsOf({ methods: [rec.system.method], saccharides: [rec.system.saccharide], sequences: [q], repeats: 0 }) as [System]
  // Windows changed on the page are the system's own (T366).
  const plan = rec.windowsChanged ? { ...asked, science: { ...asked.science, umbrella: rec.plan.science.umbrella } } : asked, want = plan.science, was = rec.plan.science
  const steps = planSystem(plan, sys), done = newest(rec.steps), has = (id: StageId) => [...done.values()].some(s => s.stage === id)
  const differs: PlanDifference[] = [], unknown = new Set<string>(), nothing = new Set<string>(), touched = new Set<number>()
  /** Something that differs, said once, at the first step it touches: the planned step `i`. */
  const differ = (i: number, what: string, before: string, after: string, step = stepName(done.get(work(steps[i])) ?? steps[i])) => { touched.add(i); if (!differs.some(d => d.what === what)) differs.push({ what, was: before, now: after, step }) }

  /** An input file a step read, or the system's own copy of it (8c R4), `name` when the plan now has another: by its text, whatever its name. */
  const file = (i: number, path: string, name: { key: string; ran: unknown } | null) => {
    const r = done.get(work(steps[i]))!, had = name ? path.replace(/[^/]*$/, String(name.ran)) : path, ran = r.reads?.[had] ?? r.reads?.[rec.system.dir + '/' + had], is = now.sha(path), [what, before] = name ? [said(name.key), String(name.ran)] : [path, AS_READ], file = path.split('/').pop()!
    if (!ran) { if (name) differ(i, what, before, file); else unknown.add(path); return }
    if (is == null) return differ(i, what, before, name ? file + ', ' + GONE : GONE)
    if (is === ran && !name) return
    const old = path.endsWith('.mdp') ? now.kept(had, ran) : null, text = is === ran ? old : now.text(path), changes = is === ran ? [] : old != null && text != null ? mdpDifferences(old, text).changes : null
    if (changes && !changes.length) return nothing.add(name ? changed(name.key, name.ran, file) + ', with the same settings' : path + ' edited since, none of its settings')
    const words = changes?.slice(0, 4).map(c => c.key + ' ' + (c.now ?? 'not set') + ' → ' + (c.then ?? 'not set')) ?? []
    differ(i, what, before, [name ? file : 'edited since', ...words, ...(changes && changes.length > 4 ? ['and ' + (changes.length - 4) + ' more'] : [])].join(' · '))
  }

  steps.forEach((s, i) => {
    const r = done.get(work(s))
    // The charge check makes nothing; what a window's own mdp says is on its card (T397).
    if (!r || s.tile === 'charge' || (s.stage === 'us' && (r.program === 'copy' || r.argv.length === 2))) return
    const read = s.reads.filter(p => p.startsWith('inputs/') || p.startsWith('molecules/')), known = !!r.reads
    for (const key of uses(s, hmr)) {
      if (key === 'maxwarn' || key.startsWith('walkers.')) continue
      const ran = known ? ranWith(r, rec.plan, key, q) : given(r, key, now.top), next = at(want, key, q)
      if (key.startsWith('mdp.')) { if (ran !== undefined && !same(ran, next)) { file(i, read[0], { key, ran }); read.shift() } continue }
      if (!known && ['salt', 'ionCharge', 'waterMolarity'].includes(key)) continue
      if (ran === undefined) unknown.add(UNKNOWN[key] ?? said(key))
      else if (!same(ran, next)) {
        const ions = key === 'salt' && r.argv.includes('-np') ? ' · ' + ionText(r.argv) + ' added' : ''
        differ(i, said(key), text(ran, key) + ions, text(next, key))
      }
    }
    // An older record's salt and ion charge, by the ions they gave: those, the waters they replaced and the net charge are known.
    if (!known && s.label === 'add salt') {
      const n = (flag: string) => Number(r.argv[r.argv.indexOf(flag) + 1]), top = now.top == null ? 0 : waters(now.top), net = rec.values?.net
      if (!top || net == null) unknown.add(UNKNOWN.salt)
      else {
        const c = ionCounts(Number(net), top + n('-np') + n('-nn'), want)
        if (c.positive !== n('-np') || c.negative !== n('-nn')) differ(i, 'ions', ionText(r.argv), c.positive + ' ' + want.positive + ' and ' + c.negative + ' ' + want.negative + ', at ' + want.salt + ' M')
      }
    }
    for (const p of read) file(i, p, null)
  })

  // A tile of the solution builder turned on or off since: its steps are others from there on.
  const order = rec.steps.reduce<string[]>((o, s) => { if (s.stage === 'sb' && s.status === 'done') o[s.i ?? o.length] = work(s); return o }, []), of = steps.filter(s => s.stage === 'sb')
  const tile = of.length ? Array.from({ length: Math.max(order.length, of.length) }).findIndex((_, i) => order[i] && order[i] !== (of[i] && work(of[i]))) : -1
  if (tile >= 0) differ(Math.min(tile, of.length - 1), 'the solution builder\'s tiles', order[tile].slice(3), of[tile]?.label ?? 'no such step', stepName({ stage: 'sb', label: of[tile]?.label ?? order[tile].slice(3) }))

  // The walkers share one bias: a distance, or their number, changes them all. An older record has only their number.
  const made = [...done.values()].filter(s => /^walker \d+: grompp$/.test(s.label)), known = made.every(s => s.reads), next = want.walkers
  if (made.length && steps.some(s => s.stage === 'walkers')) {
    const other = known ? Array.from({ length: Math.max(was.walkers.length, next.length) }).findIndex((_, i) => was.walkers[i] !== next[i]) : made.length === next.length ? -1 : Math.min(made.length, next.length)
    if (other >= 0) differ(steps.findIndex(s => s.stage === 'walkers'), 'walkers', known ? list(was.walkers) : made.length + ' walkers', list(next), 'multiwalker: walker ' + (other + 1))
    else if (!known) unknown.add('the walkers\' distances')
  }
  // The windows' centres and k, which their steps' labels name; each is changed from its own card.
  if (has('us') && plannedWindows(plan)) {
    const [a, b] = [was, want].map(x => windowsInOrder(x.umbrella.windows)), not = (x: typeof a, y: typeof a) => x.filter(w => !y.some(v => same(v, w))), say = (x: typeof a) => x.map(w => 'window ' + w.n + ': ' + w.at + ' nm, k ' + w.k).join(' · ') || 'none', others = [...not(b, a), ...not(a, b)]
    if (others.length) differ(steps.findIndex(s => s.stage === 'us'), 'umbrella windows', say(not(a, b)), say(not(b, a)), 'umbrella: window ' + others[0].n)
  }
  const windows = [...touched].some(i => steps[i].stage === 'us')

  if (rec.plan.name !== asked.name) nothing.add('the plan\'s name')
  if (was.maxwarn !== want.maxwarn) nothing.add(changed('maxwarn', was.maxwarn, want.maxwarn))
  if (was.strict !== want.strict) nothing.add('strict ' + (was.strict ? 'on → off' : 'off → on'))

  const sb = steps.filter(s => s.stage === 'sb'), stages = onward ? [onward] : [...touched].filter(i => steps[i].stage !== 'us').map(i => steps[i].stage), again = new Set<StageId>(stages.flatMap(id => [id, ...AFTER[id]])), unlike = new Set([...touched].map(i => steps[i].stage))
  // The step that writes the file anew for the first one touched; both are said when they differ.
  const first = onward ? 0 : Math.min(...[...touched].filter(i => steps[i].stage === 'sb')), from = again.has('sb') ? restart(sb, first) : 0
  const rows = STAGES.flatMap(({ id }): StageFate[] => {
    const planned = steps.some(s => s.stage === id), made = has(id)
    if (!planned && !made) return []
    if (!made) return [{ stage: id, fate: 'todo', why: '' }]
    if (!again.has(id)) return [id === 'us' && windows && planned && !onward ? { stage: id, fate: 'windows', why: 'each window is rerun, added or taken out there' } : { stage: id, fate: 'stays', why: onward && unlike.has(id) ? 'what differs in it isn\'t applied' : '' }]
    if (!planned) return [{ stage: id, fate: 'aside', why: 'the plan has it off, and what it was made from runs again' }]
    if (id === 'sb') return [{ stage: id, fate: 'again', from: from + 1, of: sb.length, why: from < first ? 'from ' + sb[from].label + ': a file it writes is changed in place by a later step' : 'from ' + sb[from].label }]
    if (id === 'walkers' || id === 'us') return [{ stage: id, fate: again.has('pull') && steps.some(s => s.stage === 'pull') ? 'after' : 'submit', why: '' }]
    return [{ stage: id, fate: id === 'awh' || id === 'pull' ? 'submit' : 'again', why: '' }]
  })
  return { word: differs.length ? 'differs' : unknown.size || !done.size ? 'not known' : 'as the plan', differs, unknown: [...unknown], nothing: [...nothing], stages: rows }
}
const ionText = (a: string[]) => { const of = (f: string) => a[a.indexOf(f) + 1]; return of('-np') + ' ' + of('-pname') + ' and ' + of('-nn') + ' ' + of('-nname') }

/** The overview's line for a system: its word, and what differs or isn't known. */
export function planLine(c: PlanComparison): { word: PlanWord; text: string } {
  const todo = c.stages.filter(s => s.fate === 'todo').map(s => stageName(s.stage))
  if (todo.length === c.stages.length) return { word: c.word, text: 'no step of it is done' }
  const why = c.word === 'differs' ? c.differs.map(d => d.what.split('/').pop()).join(', ') : c.word === 'not known' ? 'what its steps read was not recorded' : ''
  return { word: c.word, text: [why, todo.length ? 'still to do: ' + todo.join(', ') : ''].filter(Boolean).join(' · ') }
}
