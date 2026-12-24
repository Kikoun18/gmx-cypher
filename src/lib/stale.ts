// What became of a finished result's inputs since it read them (8c R5). The server looks at the files (server/stale.ts).
export const STALE = ['out of date', 'touched since', 'input gone', 'not checked'] as const
export type StaleWord = typeof STALE[number]
/** `word`: null while every input is as it was; `why`, one per input; `rerun`: whether a batch can rerun it as it is. */
export interface Stale { word: StaleWord | null; why: string[]; rerun: boolean }

/** Whether a batch is offered for a result: it has changed inputs, all there, and no rerun of it is running or done. */
export const canRerun = (jobs: { status: string; meta?: Record<string, unknown> }[], id: string, s: Stale | undefined) =>
  !!s?.rerun && (s.word === 'out of date' || s.word === 'touched since') && !jobs.some(j => j.meta?.again === id && (j.status === 'running' || j.status === 'done'))
