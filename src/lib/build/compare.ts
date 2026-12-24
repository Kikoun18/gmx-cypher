// What would change (8c R2): a finished system's record against a build plan, step by step: the values each step ran
// with (made.ts), its arguments where an older record has nothing else, and its input files by SHA-256. Then, stage by
// stage, what would run again: a stage and what depends on it, not everything after it (T411). Pure: the server reads.

import { at, changed, newest, ranWith, repartitioned, said, same, text, uses, work, type MadeStep } from './made'
import { forTwoFs, longSteps, mdpDifferences } from './mdp'
import { alone, BASE, FOR_2FS, madeFor2fs, NO_HMR_TILE, STAGES, systemsOf, type BuildPlan, type Named, type StageId, type System } from './plan'
import { STEP_FOLDER } from './qq'
import { planSystem, type Step } from './steps'
import { ionCounts, waters } from './text'
import { windowsInOrder } from './windows'

export interface ComparedRecord { plan: BuildPlan; system: Named & { dir: string }; steps: (MadeStep & { stdin?: string })[]; values?: Record<string, string>; windowsChanged?: string }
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
  /** Why what is set aside could not be done again, so nothing is moved. */
  stuck?: string
}

/** A stage's row on the page: its folder, what is in it, the results among it, and how long the cluster ran it. The solution builder's `files` are those its steps from `from` on write. */
export interface StageRow extends StageFate { folder: string | null; files: number; size: number; results: number; ran: string | null }
export interface SystemComparison extends Omit<PlanComparison, 'stages'> { stages: StageRow[];
  /** The method a system built beside it would have (T408), the job of a stage set aside in the last read of qq, in words, and whether gmx-cypher submits what it prepares. */
  beside: string; job: string | null; submits: boolean
  /** The record and the files this was made from: the press sends it back, and anything else there by then is refused. */
  seen: string }
/** What POST /api/build/change takes: the system's folder and the plan; built beside it as `method`, or changed here; `from`: that stage again, by the system's own plan; `seen`: the comparison's own. */
export interface ChangeAsk { folder: string; plan: BuildPlan; from?: StageId; method?: string; seen?: string }

/** The stages that read what a stage makes. */
const AFTER: Record<StageId, StageId[]> = {
  sb: ['min', 'nvt', 'npt', 'awh', 'pull', 'walkers', 'us'], min: ['nvt', 'npt', 'awh', 'pull', 'walkers', 'us'], nvt: ['npt', 'awh', 'pull', 'walkers', 'us'],
  npt: ['awh', 'pull', 'walkers', 'us'], awh: [], pull: ['walkers', 'us'], walkers: [], us: [],
}
/** A stage the plan has off that one it has on needs, in words; null when a new system can be built with it. */
export function offNeeded(plan: BuildPlan): string | null {
  const on = (id: string) => plan.stages.some(s => s.id === id && s.on), off = STAGES.find(s => !on(s.id) && AFTER[s.id].some(on))
  return off ? 'the plan has ' + off.name + ' off, which ' + stageName(AFTER[off.id].find(on)!) + ' needs in a new system: turn it on' : null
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

/** Every step a system's stages can have, whatever its plan has off; the solution builder's, those that ran: what it holds. */
export function everyStep(rec: Pick<ComparedRecord, 'plan' | 'steps'>, sys: System): Step[] {
  const all = { ...rec.plan, stages: STAGES.map(s => ({ id: s.id, on: true, tiles: (rec.plan.stages.find(x => x.id === s.id)?.tiles ?? []).map(t => ({ ...t, on: true })) })) }, ran = new Set(rec.steps.map(work))
  return planSystem(all, sys).filter(s => s.stage !== 'sb' || ran.has(work(s)))
}
/**
 * Where the solution builder starts again for its step `i`: back to the step that writes anew every file read from there
 * on that a step from there on made or changed, now or then (`had`), since what that step read of it is gone (T411).
 */
function restart(sb: Step[], had: Step[], i: number): number {
  for (let from = i; ;) {
    const gone = new Set([...sb.slice(from), ...had.slice(from)].flatMap(s => [...s.writes, ...s.replaces]))
    const needs = sb.slice(from).flatMap((s, k) => (s.make === 'topology' ? s.reads : [...s.reads, ...s.replaces]).filter(f => gone.has(f)).map(f => sb.findLastIndex((x, j) => j < from + k && (x.writes.includes(f) || x.replaces.includes(f)))))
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
  const [sys] = systemsOf(alone(rec.system)) as [System]
  // Windows changed on the page are the system's own (T366).
  const plan = rec.windowsChanged ? { ...asked, science: { ...asked.science, umbrella: rec.plan.science.umbrella } } : asked, want = plan.science, was = rec.plan.science
  const done = newest(rec.steps), has = (id: StageId) => [...done.values()].some(s => s.stage === id), on = (id: string) => plan.stages.some(s => s.id === id && s.on)
  // A stage it has that the plan has off is compared too.
  const steps = planSystem({ ...plan, stages: plan.stages.map(s => ({ ...s, on: s.on || has(s.id) })) }, sys), had = everyStep(rec, sys)
  /** A step of it failed, or was cancelled, and wasn't done since. */
  const part = (id: StageId) => rec.steps.some(s => s.stage === id && s.status && s.status !== 'done' && !done.has(work(s)))
  const differs: PlanDifference[] = [], unknown = new Set<string>(), nothing = new Set<string>(), touched = new Set<number>()
  /** Something that differs, said once, at the first step it touches: the planned step `i`. */
  const differ = (i: number, what: string, before: string, after: string, step = stepName(done.get(work(steps[i])) ?? steps[i])) => { touched.add(i); if (!differs.some(d => d.what === what)) differs.push({ what, was: before, now: after, step }) }

  /** An input file a step read, or the system's own copy of it (8c R4), `name` when the plan now has another: by its text, whatever its name. */
  const file = (i: number, path: string, name: { key: string; ran: unknown; next: unknown } | null) => {
    // The stage's step that makes its mdp for 2 fs read the file, not its grompp (8d R3).
    const r = done.get(work(steps[i]))!, reads = name ? Object.assign({}, ...[...done.values()].filter(s => s.stage === r.stage).map(s => s.reads), r.reads) : r.reads ?? {}
    const had = name ? BASE.inputs + '/' + String(name.ran).replace(FOR_2FS, '') : path, ran = reads[had] ?? reads[rec.system.dir + '/' + had], is = now.sha(path), [what, before] = name ? [said(name.key), String(name.ran)] : [path, AS_READ], file = name ? String(name.next) : path.split('/').pop()!
    if (!ran) { if (name) differ(i, what, before, file); else unknown.add(path); return }
    if (is == null) return differ(i, what, before, name ? file + ', ' + GONE : GONE)
    if (is === ran && !name) return
    const as = (t: string | null, v: unknown) => (t != null && madeFor2fs(String(v)) ? forTwoFs(t).text : t), alike = is === ran && madeFor2fs(before) === madeFor2fs(file)
    const old = path.endsWith('.mdp') ? as(is === ran ? now.text(path) : now.kept(had, ran), before) : null, text = as(now.text(path), file), changes = alike ? [] : old != null && text != null ? mdpDifferences(old, text).changes : null
    if (changes && !changes.length) return nothing.add(name ? changed(name.key, name.ran, file) + ', with the same settings' : path + ' edited since, none of its settings')
    const words = changes?.slice(0, 4).map(c => c.key + ' ' + (c.now ?? 'not set') + ' → ' + (c.then ?? 'not set')) ?? []
    differ(i, what, before, [name ? file : 'edited since', ...words, ...(changes && changes.length > 4 ? ['and ' + (changes.length - 4) + ' more'] : [])].join(' · '))
  }

  steps.forEach((s, i) => {
    const r = done.get(work(s))
    // The charge check makes nothing; what a window's own mdp says is on its card (T397).
    if (!r || s.tile === 'charge' || (s.stage === 'us' && (r.program === 'copy' || r.argv.length === 2))) return
    const read = s.reads.filter(p => p.startsWith('inputs/') || p.startsWith('molecules/')), known = !!r.reads
    for (const key of uses(s)) {
      if (key === 'maxwarn' || key.startsWith('walkers.')) continue
      const ran = known ? ranWith(r, rec.plan, key, rec.system) : given(r, key, now.top), next = at(want, key, rec.system)
      if (key.startsWith('mdp.')) { if (ran !== undefined && !same(ran, next)) { file(i, BASE.inputs + '/' + String(next).replace(FOR_2FS, ''), { key, ran, next }); read.shift() } continue }
      if (!known && ['salt', 'ionCharge', 'waterMolarity'].includes(key)) continue
      if (ran === undefined) unknown.add(UNKNOWN[key] ?? said(key))
      // Its label has the box to 0.1 nm.
      else if (!known && key === 'box' && ran === Number(want.box.toFixed(1))) unknown.add('the box beyond 0.1 nm')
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
  // One after its last step counts once the solution builder was whole.
  const whole = planSystem(rec.plan, sys).every(s => s.stage !== 'sb' || done.has(work(s)))
  const tile = has('sb') ? Array.from({ length: Math.max(order.length, of.length) }).findIndex((_, i) => (order[i] ? order[i] !== (of[i] && work(of[i])) : whole && i >= order.length)) : -1
  if (tile >= 0) differ(Math.min(tile, of.length - 1), 'the solution builder\'s tiles', order[tile]?.slice(3) ?? 'no such step', of[tile]?.label ?? 'no such step', stepName({ stage: 'sb', label: of[tile]?.label ?? order[tile].slice(3) }))

  // The walkers share one bias: a distance, or their number, changes them all. An older record has only their number.
  const made = [...done.values()].filter(s => /^walker \d+: grompp$/.test(s.label)), known = made.every(s => s.reads), next = want.walkers
  if (made.length && steps.some(s => s.stage === 'walkers')) {
    const other = known ? Array.from({ length: Math.max(was.walkers.length, next.length) }).findIndex((_, i) => was.walkers[i] !== next[i]) : made.length === next.length ? -1 : Math.min(made.length, next.length)
    if (other >= 0) differ(steps.findIndex(s => s.stage === 'walkers'), 'walkers', known ? list(was.walkers) : made.length + ' walkers', list(next), 'multiwalker: walker ' + (other + 1))
    else if (!known) unknown.add('the walkers\' distances')
  }
  // The windows' centres and k, which their steps' labels name; each is changed from its own card.
  if (has('us') && want.umbrella) {
    const [a, b] = [was, want].map(x => windowsInOrder(x.umbrella.windows)), not = (x: typeof a, y: typeof a) => x.filter(w => !y.some(v => same(v, w))), say = (x: typeof a) => x.map(w => 'window ' + w.n + ': ' + w.at + ' nm, k ' + w.k).join(' · ') || 'none', others = [...not(b, a), ...not(a, b)]
    if (others.length) differ(steps.findIndex(s => s.stage === 'us'), 'umbrella windows', say(not(a, b)), say(not(b, a)), 'umbrella: window ' + others[0].n)
  }
  const windows = [...touched].some(i => steps[i].stage === 'us')

  if (rec.plan.name !== asked.name) nothing.add('the plan\'s name')
  if (was.maxwarn !== want.maxwarn) nothing.add(changed('maxwarn', was.maxwarn, want.maxwarn))
  if (was.strict !== want.strict) nothing.add('strict ' + (was.strict ? 'on → off' : 'off → on'))

  const sb = steps.filter(s => s.stage === 'sb'), stages = onward ? [onward] : [...touched].map(i => steps[i].stage).filter(id => id !== 'us' && on(id)), again = new Set<StageId>(stages.flatMap(id => [id, ...AFTER[id]])), unlike = new Set([...touched].map(i => steps[i].stage))
  // The step that writes the file anew for the first one touched; both are said when they differ.
  const first = onward ? 0 : Math.min(...[...touched].filter(i => steps[i].stage === 'sb')), from = again.has('sb') ? restart(sb, had, first) : 0
  const rows = STAGES.flatMap(({ id }): StageFate[] => {
    const planned = on(id) && steps.some(s => s.stage === id), made = has(id)
    if (!planned && !made) return []
    if (!made || (planned && part(id) && !again.has(id))) return [{ stage: id, fate: 'todo', why: made ? 'not finished' : '' }]
    if (!again.has(id)) return [id === 'us' && windows && planned && !onward ? { stage: id, fate: 'windows', why: 'each window is rerun, added or taken out there' } : { stage: id, fate: 'stays', why: !unlike.has(id) ? '' : onward ? 'what differs in it isn\'t applied' : planned ? '' : 'the plan has it off, so what differs in it isn\'t applied' }]
    if (!planned) return [{ stage: id, fate: 'aside', why: 'the plan has it off, and what it was made from runs again' }]
    if (id === 'sb') return [{ stage: id, fate: 'again', from: from + 1, of: sb.length, why: from < first ? 'from ' + sb[from].label + ': a file it writes is changed in place by a later step' : 'from ' + sb[from].label }]
    if (id === 'walkers' || id === 'us') return [{ stage: id, fate: again.has('pull') && on('pull') ? 'after' : 'submit', why: '' }]
    return [{ stage: id, fate: id === 'awh' || id === 'pull' ? 'submit' : 'again', why: '' }]
  })
  // What the steps done again read has to be there: an input, and what a stage that is set aside and off made.
  const moves = rows.filter(setAside), doing = steps.filter((s, i) => on(s.stage) && moves.some(r => r.stage === s.stage) && (s.stage !== 'sb' || i >= from))
  // What goes on after them counts too: the build would stop at it.
  const coming = moves.length ? [...doing, ...steps.filter(s => on(s.stage) && rows.some(r => r.stage === s.stage && r.fate === 'todo'))] : []
  const stuck = sys.variant.hmr && doing.some(s => s.stage === 'sb') && !steps.some(s => s.tile === 'hmr') ? NO_HMR_TILE : longSteps(rec.system, coming, repartitioned(rec.steps) || steps.some(s => s.tile === 'hmr' && on(s.stage)), now.text)[0] ?? doing.flatMap(s => s.reads.flatMap(f => {
    const off = moves.find(r => r.fate === 'aside' && f.startsWith(rec.system.dir + '/' + STEP_FOLDER[r.stage] + '/')), needs = ', and ' + stepName(s) + ' needs it: '
    return off ? [f.slice(rec.system.dir.length + 1) + ' would be set aside with ' + stageName(off.stage) + ', which the plan has off' + needs + 'turn ' + stageName(off.stage) + ' on']
      : /^(inputs|molecules)\//.test(f) && now.sha(f) == null ? [f + ' is ' + GONE + needs + 'put it back first'] : []
  }))[0]
  return { word: differs.length ? 'differs' : unknown.size || !done.size ? 'not known' : 'as the plan', differs, unknown: [...unknown], nothing: [...nothing], stages: rows, ...(stuck ? { stuck } : {}) }
}
const ionText = (a: string[]) => { const of = (f: string) => a[a.indexOf(f) + 1]; return of('-np') + ' ' + of('-pname') + ' and ' + of('-nn') + ' ' + of('-nname') }

/** What differs between two built systems of one saccharide and sequence apart from their variant (8d R4): the method of the first, `from`; in lines; what isn't known; whether the first has stages still to do, which nothing is said of. */
export interface Besides { from: string; differs: string[]; unknown: string[]; todo: boolean }
export const besidesText = (c: PlanComparison): string[] => c.differs.map(d => differText({ ...d, was: d.was.replace(/ · [\w ]+ added$/, ''), now: d.now.replace(/^edited since/, 'another text') }))

/** The overview's line for a system: its word, and what differs or isn't known. */
export function planLine(c: PlanComparison): { word: PlanWord; text: string } {
  const todo = c.stages.filter(s => s.fate === 'todo').map(s => stageName(s.stage))
  if (c.stages.every(s => s.fate === 'todo' && !s.why)) return { word: c.word, text: 'no step of it is done' }
  const why = c.word === 'differs' ? c.differs.map(d => d.what.split('/').pop()).join(', ') : c.word === 'not known' ? 'what its steps read was not recorded' : ''
  return { word: c.word, text: [why, todo.length ? 'still to do: ' + todo.join(', ') : ''].filter(Boolean).join(' · ') }
}
