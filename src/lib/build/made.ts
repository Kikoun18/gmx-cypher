// What a system was made from (8c R1): which value of a build plan each step uses, so that the plan in build.json is
// the one its steps ran with (T407), and a value that changed is said in words. The steps' labels are the planner's
// (steps.ts); a test changes every value and holds this table against what the planner and the texts make of it.

import { mdpAs, mdpAsked, NAMES, plannedWindows, STAGES, variantOf, type BuildPlan, type MdpStage, type Named, type Science } from './plan'

/** What names a step, planned or recorded. */
export interface StepName { stage: string; label: string; program: string; argv: string[] }
/** A step as its record has it: what it read, by SHA-256 (null: by its name only, T405), and the values it ran with where the record's plan has others since. */
export interface MadeStep extends StepName { i?: number; status?: string; reads?: Record<string, string | null>; under?: Record<string, unknown> }

/** Every value a step can use, but the walkers' distances (`walkers.0` …), which each walker has its own of, and the umbrella windows, whose labels name theirs. */
export const VALUES = ['forcefield', 'answers', 'shift', 'box', 'ionCharge', 'salt', 'waterMolarity', 'positive', 'negative', 'restraints',
  'mdp.min', 'mdp.nvt', 'mdp.npt', 'mdp.awh', 'mdp.pull', 'mdp.walkers', 'mdp.us', 'maxwarn']

/** The values a step uses. */
export function uses(s: StepName): string[] {
  const l = s.label, walker = /^walker (\d+): /.exec(l), own = walker ? ['walkers.' + (Number(walker[1]) - 1)] : []
  if (s.argv[0] === 'grompp') {
    const mdp = l.startsWith('grompp before') || l.startsWith('charge check') ? 'min' : s.stage
    return [...own, ...(s.stage === 'us' ? [] : ['mdp.' + mdp]), 'maxwarn']
  }
  if (walker) return own
  if (l.startsWith('pdb2gmx')) return ['forcefield', 'answers']
  if (l === 'write the topology') return ['forcefield']
  if (l.startsWith('shift and align')) return ['shift']
  if (l.startsWith('merge into')) return ['box']
  if (l === 'add salt') return ['ionCharge', 'salt', 'waterMolarity', 'positive', 'negative']
  if (l.startsWith('hydrogen masses')) return ['restraints']
  if (l.startsWith('mdp for 2 fs')) return ['mdp.' + s.stage]
  // A window's mdp made from the template; one with a source of its own (T397) names it in its arguments, and one copied is no write.
  return s.stage === 'us' && s.program === 'write' && s.argv.length === 1 ? ['mdp.us'] : []
}

/** What of a system a value of its build plan depends on. */
export type Whose = Pick<Named, 'method' | 'sequence' | 'variant'>
/** A value of a build plan, for one system: a sequence can have its own answers, a variant its own mdp file. */
export const at = (sc: Science, key: string, of: Whose): unknown => {
  const [group, name] = key.split('.')
  if (group === 'mdp') return mdpAsked(sc, name as MdpStage, variantOf(of))
  if (group === 'walkers') return sc.walkers[Number(name)]
  return key === 'answers' ? (sc.answersBySequence[of.sequence] ?? sc.answers).trim().replace(/\s+/g, ' ') : sc[key as keyof Science]
}
export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
/** The value a step ran with, as its record says. */
export const ranWith = (s: MadeStep, plan: BuildPlan, key: string, of: Whose) => (s.under && key in s.under ? s.under[key] : at(plan.science, key, of))

const SAID: Record<string, [string, string?]> = {
  forcefield: ['force field'], answers: ['pdb2gmx\'s answers'], shift: ['the saccharide\'s shift', 'nm'], box: ['box', 'nm'], ionCharge: ['ion charge', 'e'], salt: ['salt', 'M'],
  waterMolarity: ['water', 'M'], positive: ['positive ion'], negative: ['negative ion'], restraints: ['restraints'], maxwarn: ['-maxwarn'], walkers: ['walkers at', 'nm'],
}
const bare = (v: unknown): string => (Array.isArray(v) ? v.join(', ') : v && typeof v === 'object' ? Object.entries(v).map(([k, x]) => k + '=' + x).join(' ') : String(v))
/** What a value is called, and one in its unit: "salt", "0.15 M". */
export const said = (key: string) => SAID[key]?.[0] ?? 'the mdp of ' + (STAGES.find(s => s.id === key.slice(4))?.name ?? key)
export const text = (v: unknown, key: string) => bare(v) + (SAID[key]?.[1] ? ' ' + SAID[key][1] : '')
/** A value that changed, in words: "salt 0.15 → 0.3 M". */
export const changed = (key: string, was: unknown, now: unknown) => said(key) + ' ' + bare(was) + ' → ' + text(now, key)

/** What a step does, whatever values its label names: "window 3: 9.us.mdp, centre 0.6 nm, k 1000", "merge into a 7.0 nm box". */
export const work = (s: StepName) => s.stage + ' ' + s.label.split(/,| into /)[0]
/** Whether the topology a system has now has its hydrogens' masses repartitioned, whatever its variant or its name say: that step is done, after the topology was last written anew (T488). */
export function repartitioned(steps: MadeStep[]): boolean {
  const last = (label: RegExp) => steps.findLastIndex(s => label.test(s.label)), at = last(/^hydrogen masses/)
  return steps[at]?.status === 'done' && at > last(/^(pdb2gmx|write the topology)/)
}
/** The newest finished record of each step. */
export const newest = <S extends MadeStep>(steps: S[]) => new Map(steps.filter(s => s.status === 'done').map(s => [work(s), s]))

/**
 * The plan a continued system goes on with (T407): a value only its finished steps use stays the one they ran with, and
 * `not` says so; one the steps still to do (`left`) use is the asked plan's, and a finished step that ran with another
 * has it in its `under`. A step recorded before 8c is left as it is.
 */
export function continuedPlan<S extends MadeStep>(prev: { plan: BuildPlan; steps: S[]; system: Whose }, asked: BuildPlan, left: StepName[]): { plan: BuildPlan; steps: S[]; not: string[] } {
  const sys = prev.system, was = prev.plan.science, want = asked.science
  // An mdp made for a grompp still to do is made again with it, or isn't read any more.
  const redone = new Set(left.flatMap(s => (s.argv[0] === 'grompp' ? [work(s), s.stage + ' mdp for 2 fs'] : [work(s)]))), done = prev.steps.filter(s => s.status === 'done')
  // The newest record of each step that isn't done again.
  const kept = [...newest(prev.steps).values()].filter(s => !redone.has(work(s)))
  const old = (key: string) => kept.some(s => uses(s).includes(key)) && !left.some(s => uses(s).includes(key))
  let science: Science = { ...want, walkers: [] }
  const not: string[] = []
  // The plan of a record from before 8c is the last one it was continued with, applied or not.
  const say = (key: string, ran: unknown, now: unknown, known: boolean) => not.push(changed(key, ran, now) + (known ? '' : ' (' + bare(ran) + ' is what its build.json has: a gmx-cypher from before did not record what ran)'))
  for (const key of VALUES) {
    if (old(key)) {
      if (key === 'answers') Object.assign(science, { answers: was.answers, answersBySequence: was.answersBySequence })
      else if (key.startsWith('mdp.')) science = mdpAs(science, was, key.slice(4) as MdpStage)
      else Object.assign(science, { [key]: at(was, key, sys) })
    }
    // Whether grompp stops at a warning changes nothing it made (T410).
    const other = key === 'maxwarn' ? undefined : kept.find(s => uses(s).includes(key) && !same(ranWith(s, prev.plan, key, sys), at(want, key, sys)))
    if (other) say(key, ranWith(other, prev.plan, key, sys), at(want, key, sys), !!other.reads)
  }
  // Each walker's own distance. One the asked plan no longer has stays while the walkers' script, which has them all, was written.
  const script = done.some(s => s.stage === 'walkers' && s.label === 'qq script')
  for (let i = 0; i < Math.max(want.walkers.length, script ? was.walkers.length : 0); i++) {
    const x = old('walkers.' + i) ? was.walkers[i] : want.walkers[i]
    if (x == null) break
    science.walkers.push(x)
  }
  if (!same(science.walkers, want.walkers)) say('walkers', science.walkers, want.walkers, kept.some(s => s.stage === 'walkers' && !!s.reads))
  // The umbrella windows are the asked plan's, whose changes their steps' labels name, but where it has them off.
  if (!plannedWindows(asked) && done.some(s => s.stage === 'us')) science.umbrella = was.umbrella
  const plan = { ...asked, name: left.length ? asked.name : prev.plan.name, science }
  const steps = prev.steps.map(s => {
    if (!s.reads) return s
    const under = Object.fromEntries(uses(s).flatMap(key => { const ran = ranWith(s, prev.plan, key, sys); return same(ran, at(science, key, sys)) ? [] : [[key, ran]] }))
    const { under: _, ...rest } = s
    return (Object.keys(under).length ? { ...rest, under } : rest) as S
  })
  return { plan, steps, not }
}
/** Where a system keeps the mdp files it was built with (T402): `eq_nvt.mdp`, and an edited one as `eq_nvt_2.mdp`. */
export const keptMdp = (dir: string, name: string, n: number) => dir + '/' + NAMES.inputs + '/' + (n < 2 ? name : name.replace(/(\.[^.]*)?$/, '_' + n + '$1'))
