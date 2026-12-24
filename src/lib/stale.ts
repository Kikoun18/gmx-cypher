// What became of a finished result's inputs since it read them (8c R5). The server looks at the files (server/stale.ts).
export const STALE = ['out of date', 'touched since', 'input gone', 'not checked'] as const
export type StaleWord = typeof STALE[number]
/** `word`: null while every input is as it was; `why`, one per input; `rerun`: whether a batch can rerun it as it is. */
export interface Stale { word: StaleWord | null; why: string[]; rerun: boolean }

type Jobs = { status: string; meta?: Record<string, unknown> }[]
type Batches = { items: { status: string; again?: string }[] }[]
/** Whether a rerun of a result is queued in a batch, running or done. */
export const rerunOf = (jobs: Jobs, batches: Batches, id: string) => jobs.some(j => j.meta?.again === id && (j.status === 'running' || j.status === 'done')) || batches.some(b => b.items.some(i => i.again === id && (i.status === 'queued' || i.status === 'starting')))
/** Whether a batch is offered for a result: it has changed inputs, all there, and no rerun of it. */
export const canRerun = (jobs: Jobs, id: string, s: Stale | undefined, batches: Batches = []) => !!s?.rerun && (s.word === 'out of date' || s.word === 'touched since') && !rerunOf(jobs, batches, id)
