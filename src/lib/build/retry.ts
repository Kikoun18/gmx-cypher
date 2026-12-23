// Failures, retries, repeats and resume (R6), the parts that decide: the notebook's hint for the pull's box errors,
// on the real text (its own pattern misses the AWH one, "0.49 times the box size"); the name a failed folder is moved
// to (quarantine, its stamp); where a build resumes in a folder an earlier gmx-cypher build made; a repeat's name.

import { repeatName } from './plan'
import type { Step } from './steps'

/** The hint for a pull group farther apart, or wider, than the box allows; null for any other error. */
export function hint(text: string): string | null {
  if (/larger than 0\.49 times\s+the box size/.test(text)) return 'the pull groups are farther apart than 0.49 times the box: set pull-pbc-ref-prev-step-com = yes (or a pull group\'s pbcatom) in the mdp, or grow the box'
  if (/0\.5 times half the box size[\s\S]*?pbcatom/.test(text)) return 'a pull group is wider than half the box: choose a central atom as its pbcatom (pull-group1-pbcatom), or set pull-pbc-ref-prev-step-com = yes, in the mdp, or grow the box'
  return null
}

const two = (n: number) => String(n).padStart(2, '0')
/** The notebook's stamp, local time: 20260925_221403. */
export const stamp = (d: Date) => d.getFullYear() + two(d.getMonth() + 1) + two(d.getDate()) + '_' + two(d.getHours()) + two(d.getMinutes()) + two(d.getSeconds())
/** A failed folder's new name in failed/: the system's sequence, or a walker's number, and the stamp. */
export const quarantineName = (name: string, d: Date) => name + '_' + stamp(d)

/** Whether later steps need a file a step wrote: a trajectory or checkpoint gone is no reason to run a stage again (the review's finding 4). */
export const needed = (p: string) => !p.startsWith('scripts/') && !/\.(trr|cpt|xtc)$/.test(p)

/**
 * Where a build resumes in a folder an earlier build made (continue): the first step the record does not have as done,
 * or one of whose outputs is gone (`gone`: a file the record has, no longer there; a file a later step renamed is
 * not in the record). All done: steps.length.
 */
export function resumeAt(steps: Step[], done: { i: number; label: string; status: string }[], gone: (path: string) => boolean): number {
  const ok = new Set(done.filter(s => s.status === 'done').map(s => s.i + ' ' + s.label))
  const i = steps.findIndex((s, k) => !ok.has(k + ' ' + s.label) || s.writes.some(p => needed(p) && gone(p)))
  return i < 0 ? steps.length : i
}

/**
 * The steps a record has done, and with them the start frame of each walker rebuilt from a neighbour's: its own
 * could not be taken, and the copy (step −1 in the record's files) stands in for it while the plan asks for the same one.
 */
export const stepsDone = (steps: Step[], prev: { steps: { i: number; label: string; status: string }[]; files: Record<string, { step: number }> }) =>
  [...prev.steps, ...steps.flatMap((s, i) => (s.writes.some(p => p.endsWith('/start.gro') && prev.files[p]?.step === -1) && prev.steps.some(d => d.i === i && d.label === s.label) ? [{ i, label: s.label, status: 'done' }] : []))]

/**
 * The steps still to do in a folder an earlier build made, by their places: from the first one not done (resumeAt), but
 * each umbrella window's by themselves (T376), since no window reads another's files. A window goes on from its first
 * step whose newest record isn't that step, done after the one before it, or whose file isn't there; its start frame
 * comes after every stage before the windows but the walkers, which share only the pull with them. An mdp that isn't the
 * template's (one rerun with its own, or added with a neighbour's: its step's record names another source) stays (T397).
 */
export function stepsLeft(steps: Step[], prev: { steps: { i: number; stage: string; label: string; status: string; argv?: string[] }[]; files: Record<string, { step: number }> }, exists: (path: string) => boolean): number[] {
  const rest = steps.filter(s => s.stage !== 'us'), from = resumeAt(rest, stepsDone(rest, prev), p => p in prev.files && !exists(p)), left = rest.slice(from).map((_, k) => from + k)
  const reads = (x: { stage: string }) => x.stage !== 'us' && x.stage !== 'walkers', before = prev.steps.findLastIndex(reads), all = rest.slice(from).some(reads)
  // What a window's step does, whatever its centre and k: "window 3: 9.us.mdp".
  const what = (label: string) => label.split(',')[0], windows = new Map<string, number[]>()
  steps.forEach((s, i) => { if (s.stage === 'us') windows.set(s.cwd, [...(windows.get(s.cwd) ?? []), i]) })
  for (const own of windows.values()) {
    let at = before
    const k = all ? 0 : own.findIndex(i => {
      const s = steps[i], after = at, last = prev.steps[at = prev.steps.findLastIndex(x => x.stage === 'us' && what(x.label) === what(s.label))]
      // A start frame copied from a neighbour's (step −1 in the record's files) stands in for the window's own, which couldn't be taken.
      const done = last?.status === 'done' || s.writes.some(p => p.endsWith('/start.gro') && prev.files[p]?.step === -1)
      return at <= after || last.label !== s.label || !done || s.writes.some(p => needed(p) && !exists(p))
    })
    // Its mdp is written from the template, which may have been put right since its grompp failed: it is written again
    // before that grompp runs again (batch 6 review, finding 1).
    if (k < 0) continue
    const its = (i: number) => { const s = steps[i], last = prev.steps.findLast(x => x.stage === 'us' && what(x.label) === what(s.label)); return s.make === 'us-mdp' && last?.status === 'done' && last.label === s.label && !!last.argv && last.argv.join('\n') !== s.argv.join('\n') && s.writes.every(exists) }
    left.push(...own.slice(steps[own[k - 1]]?.make === 'us-mdp' ? k - 1 : k).filter(i => !its(i)))
  }
  return left.sort((a, b) => a - b)
}

/** The first repeat of a method whose folder is free (repeat): hmr+fast+6r, then hmr+fast+6r1, … */
export function freeRepeat(method: string, taken: (method: string) => boolean): string {
  for (let k = 1; ; k++) { const m = repeatName(method, k); if (!taken(m)) return m }
}
