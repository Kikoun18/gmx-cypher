import * as React from 'react'
import { getJson } from '../api'
import type { BuildRun, StepLog, SystemRun, SystemStatus } from '../builds'
import { mdrunProgress, screenText, type MdrunProgress } from '../lib/build/mdrun'
import type { BuildPlan } from '../lib/build/plan'
import type { Level } from '../core/contract'
import { cn } from '../lib/utils'
import { Button } from '../ui/button'
import { Stat } from '../ui/card'
import { Status } from '../ui/status'
import type { UmbrellaRow } from './UmbrellaWindows'
import { WhatChanges } from './WhatChanges'
import { useChange } from './useChange'
import { WindowCard } from './WindowCard'

const Head = ({ label, n }: { label: string; n?: number }) => (
  <div className="flex items-center gap-2"><span className="text-label uppercase text-muted-foreground">{label}</span><span className="h-px flex-1 bg-border" />{n != null && <span className="text-control">{String(n).padStart(2, '0')}</span>}</div>
)
const Panel = ({ className, ...p }: React.ComponentProps<'section'>) => <section className={cn('flex flex-col gap-3 rounded-2xl border border-border bg-card p-4', className)} {...p} />

/** A system's state in words, and its status level (contract §4). */
const STATE: Record<SystemStatus, { level: Level; word: string }> = {
  waiting: { level: 'info', word: 'waiting' }, building: { level: 'info', word: 'building' }, built: { level: 'ok', word: 'built' },
  cluster: { level: 'info', word: 'cluster' }, failed: { level: 'error', word: 'failed' }, skipped: { level: 'warning', word: 'skipped' }, cancelled: { level: 'warning', word: 'cancelled' },
}
/** What a system waiting for the cluster waits for: the server's note (the review), else, in a run saved before it, by the last stage it built (R4b). */
const WAITS: Record<string, string> = { walkers: 'its walkers wait for the cluster', us: 'its umbrella windows wait for the cluster' }
const waitsFor = (s: SystemRun) => (s.notes.at(-1)?.startsWith('waits') ? s.notes.at(-1)! : WAITS[s.stage ?? ''] ?? 'awh and the pull wait for the cluster')
const when = (iso?: string) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '')

function SystemRow({ s, selected, onSelect }: { s: SystemRun; selected: boolean; onSelect: () => void }) {
  const st = STATE[s.status], pct = s.steps ? Math.round((100 * s.step) / s.steps) : 0
  return (
    <button onClick={onSelect} aria-current={selected ? 'true' : undefined} className={cn('grid w-full grid-cols-[minmax(0,1fr)_140px] items-center gap-3 border-b border-border px-4 py-2.5 text-left last:border-0', selected && 'bg-muted shadow-[inset_3px_0_0_var(--state)]')}>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-control"><b>{s.method} / {s.saccharide} / {s.sequence}</b>{s.stage && s.status === 'building' ? ' · ' + s.stage.toUpperCase() : ''}</span>
        <span className="truncate text-caption text-muted-foreground">{s.status === 'building' ? s.label + ' · step ' + (s.step + 1) + ' of ' + s.steps : s.status === 'failed' ? s.error?.split('\n')[0] : s.status === 'cluster' ? waitsFor(s) : s.steps ? s.step + ' of ' + s.steps + ' steps' : ''}</span>
      </span>
      <span className="flex flex-col items-end gap-1">
        <Status inline level={st.level} word={st.word} />
        {s.steps > 0 && <span role="progressbar" aria-label={'steps of ' + s.dir} aria-valuemin={0} aria-valuemax={s.steps} aria-valuenow={s.step} className="h-1.5 w-full overflow-hidden rounded-full bg-muted"><span className={cn('block h-full rounded-full', s.status === 'failed' ? 'bg-muted-foreground' : 'bg-[var(--state)]')} style={{ width: pct + '%' }} /></span>}
      </span>
    </button>
  )
}

/** A force as GROMACS prints it: 9.6e+02. */
const sci = (v: number) => { const [m, e] = v.toExponential(1).split('e'); return m + 'e' + (e[0] === '-' ? '-' : '+') + e.replace(/^[+-]/, '').padStart(2, '0') }
const secs = (s: number) => (s >= 3600 ? Math.floor(s / 3600) + ' h ' + Math.round((s % 3600) / 60) + ' min' : s >= 60 ? Math.floor(s / 60) + ' min ' + (s % 60) + ' s' : s + ' s')

/** mdrun's own progress (T232), from what it prints with -v: its step of all, the time left, a minimisation's force. */
export function MdrunBar({ p, label }: { p: MdrunProgress; label: string }) {
  const step = p.done ? p.done.steps : p.step, pct = p.done ? 100 : Math.min(100, Math.round((100 * step) / p.total))
  const text = p.done ? (p.kind === 'em' ? p.done.how + ' in ' + p.done.steps + ' steps' : p.done.how + ': ' + p.total + ' steps')
    : 'step ' + step + ' of ' + (p.kind === 'em' ? 'at most ' : '') + p.total
      + (p.left != null ? ' · ' + secs(p.left) + ' left' : p.finish ? ' · will finish ' + p.finish : '')
      + (p.fmax != null ? ' · Fmax ' + sci(p.fmax) + (p.tolerance != null ? ', converged below ' + sci(p.tolerance) : '') : '')
  return (
    <div className="flex flex-col gap-1">
      <span role="progressbar" aria-label={label + ': mdrun\'s steps'} aria-valuemin={0} aria-valuemax={p.total} aria-valuenow={step} aria-valuetext={text} className="h-2 w-full overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-[var(--state)]" style={{ width: pct + '%' }} /></span>
      <span className="text-caption tabular-nums text-muted-foreground">{text}</span>
    </div>
  )
}

/** A failed or cancelled system built anew, once qq says no job of it is there (8c R3). */
function Rebuild({ run, dir }: { run: string; dir: string }) {
  const { busy, send, said } = useChange('/api/build/')
  return <><Button size="sm" variant="outline" disabled={busy} onClick={() => send('retry', { run, dir, how: 'rebuild' }, () => {})}>rebuild it anew</Button>
    <span className="text-caption text-muted-foreground">rebuild moves its folder to failed/, with FAILED.txt, once qq jobs says no job of it waits or runs; nothing is deleted</span>{said('no job of it is running')}</>
}

/** symbuilder · progress (R5c): the last build, its systems one at a time, the step running and what it prints. */
export function ProgressView({ runs, plan, logs, loadLog, onCancel, onRetry }: {
  /** The build plan open now, which a built system can be compared with (8c R2). */
  plan?: BuildPlan
  runs: BuildRun[]; logs: Record<string, StepLog>; loadLog: (id: string) => void; onCancel: (id: string) => void
  /** R6: a failed system again, resumed in its folder or rebuilt after its folder moves to failed/. */
  onRetry?: (run: string, dir: string, how: 'resume' | 'rebuild') => Promise<unknown>
}) {
  const run = runs[0]
  const [picked, setPicked] = React.useState<string | null>(null), [retryError, setRetryError] = React.useState(''), [compared, setCompared] = React.useState<string | null>(null)
  const sel = run && (run.systems.find(s => s.dir === picked) ?? run.systems.find(s => s.status === 'building') ?? run.systems.find(s => s.status === 'failed') ?? run.systems[0])
  const job = sel?.job
  // mdrun's own bar, for an mdrun step (T232): what it printed, its head kept from the log's start.
  const mdrun = job && sel?.label?.startsWith('mdrun ') && logs[job] ? mdrunProgress(logs[job].text, logs[job].head ?? null) : null
  React.useEffect(() => { if (job && logs[job] == null) loadLog(job) }, [job, logs, loadLog])
  // Its umbrella windows' states (R4b), read again when a system of the build changes state; nothing runs on the cluster.
  const [windows, setWindows] = React.useState<{ key: string; read: string | null; rows: UmbrellaRow[]; long?: Record<string, string[]> } | null>(null), [turn, again] = React.useReducer((n: number) => n + 1, 0)
  const key = run ? run.id + ' ' + run.status + ' ' + run.systems.map(s => s.status).join(',') : ''
  React.useEffect(() => {
    if (!run) return
    let alive = true
    getJson<{ read: string | null; rows: UmbrellaRow[]; long: Record<string, string[]> }>('/api/build/runs/' + run.id + '/windows').then(w => alive && setWindows({ key, ...w }), () => {})
    return () => { alive = false }
  }, [key, turn]) // eslint-disable-line react-hooks/exhaustive-deps -- read again when the build's state changes, keyed by it, or a window is changed
  const umbrella = windows?.key === key ? windows.rows.find(r => r.dir === sel?.dir) : undefined
  if (!run) return <p className="m-0 text-control text-muted-foreground">nothing is building · plan a build in <a className="underline underline-offset-[3px]" href="#symbuilder/systems">systems</a></p>
  const count = (...k: SystemStatus[]) => run.systems.filter(s => k.includes(s.status)).length
  const failed = count('failed')
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1"><h2 className="m-0 text-title">progress</h2>
          <p className="m-0 text-caption text-muted-foreground">the build of {when(run.created)} · {run.plan} · in {run.base} · one system at a time{run.ended ? ' · ended ' + when(run.ended) : ''}</p></div>
        {run.status === 'running' && <Button variant="destructive" onClick={() => onCancel(run.id)}>cancel the build</Button>}
      </div>
      <div className="grid grid-cols-4 gap-3 max-[900px]:grid-cols-2">
        <Stat label="systems" value={run.systems.length} hint={count('waiting') + ' waiting'} />
        <Stat label="built" value={count('built', 'cluster')} hint={count('cluster') + ' wait for the cluster'} />
        <Stat label="building" value={count('building')} hint={run.status === 'running' ? 'now' : run.status} />
        <Stat label="failed" value={failed} hint={count('skipped', 'cancelled') + ' skipped or cancelled'} />
      </div>
      {run.status === 'interrupted' && <Status level="warning" word="check">gmx-cypher stopped while this build ran: what was building is marked cancelled; its folder is as it was left</Status>}
      {failed > 0 && <Status level="error" word="failed">{failed === 1 ? 'one system' : failed + ' systems'} stopped{run.systems.some(s => s.status === 'failed' && s.steps) ? ' at a step: the system, its stage and GROMACS\'s own text are below' : ' before the first step: why is below'}</Status>}
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] items-start gap-5 max-[1100px]:grid-cols-1">
        <div className="flex flex-col gap-2">
          <Head label="systems" n={run.systems.length} />
          <div className="overflow-hidden rounded-2xl border border-border bg-card">{run.systems.map(s => <SystemRow key={s.dir} s={s} selected={s === sel} onSelect={() => setPicked(s.dir)} />)}</div>
        </div>
        {sel && (
          <Panel aria-label={'the system ' + sel.dir}>
            <div className="flex items-center justify-between gap-3"><b className="text-heading">{sel.sequence}</b><Status inline level={STATE[sel.status].level} word={STATE[sel.status].word} /></div>
            <span className="text-caption text-muted-foreground">{sel.dir} · its record is build.json in that folder</span>
            {sel.error && <Status level="error" word="error"><span className="whitespace-pre-wrap">{sel.error}</span></Status>}
            {/* One that stopped before its first step left its folder as it was (G1): there is nothing to resume, and a rebuild would move its runs. */}
            {((sel.status === 'failed' && sel.steps > 0) || sel.status === 'cancelled') && onRetry && run.status !== 'running' && (sel.retried
              ? <span className="text-caption text-muted-foreground">retried in a later build</span>
              : <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" onClick={() => { setRetryError(''); onRetry(run.id, sel.dir, 'resume').catch(e => setRetryError((e as Error).message)) }}>resume at the step that stopped</Button>
                <Rebuild key={run.id + sel.dir} run={run.id} dir={sel.dir} />
              </div>)}
            {retryError && <Status level="error">{retryError}</Status>}
            {(sel.attempt ?? 1) > 1 && <span className="text-caption text-muted-foreground">try {sel.attempt}</span>}
            {sel.notes.map((n, i) => <Status key={i + ' ' + n} level="info" word="note">{n}</Status>)}
            {(windows?.key === key ? windows.long?.[sel.dir] : undefined)?.map(t => <Status key={t} level="warning" word="check">{t}</Status>)}
            {plan && run.status !== 'running' && sel.step > 0 && <>
              <Button size="sm" variant="outline" className="w-fit" aria-expanded={compared === sel.dir} onClick={() => setCompared(o => (o === sel.dir ? null : sel.dir))}>what would change</Button>
              {compared === sel.dir && <WhatChanges key={sel.dir} name={sel.dir} folder={run.base + '/' + sel.dir} plan={plan} />}
            </>}
            {sel.submit.length > 0 && <>
              <Head label="qq submit" n={sel.submit.length} />
              <span className="text-caption text-muted-foreground">nothing is submitted for you: run each where qq works, from the base folder</span>
              <pre className="m-0 overflow-x-auto rounded-xl border border-border bg-background px-3 py-2 text-caption">{sel.submit.join('\n')}</pre>
              <Button size="sm" variant="outline" className="w-fit" onClick={() => void navigator.clipboard?.writeText(sel.submit.join('\n'))}>copy the submit lines</Button>
            </>}
            {umbrella && <>
              <Head label="umbrella windows" n={umbrella.windows.length} />
              <WindowCard key={umbrella.dir} run={run.id} row={umbrella} read={windows!.read} onChanged={again} />
            </>}
            {job && <>
              <Head label={'log · ' + (sel.label ?? '')} />
              {mdrun && <MdrunBar p={mdrun} label={sel.label ?? 'mdrun'} />}
              <pre aria-live="off" className="m-0 max-h-[420px] overflow-auto whitespace-pre-wrap rounded-xl border border-border bg-background px-3 py-2 text-caption">{screenText(logs[job]?.text ?? '').split('\n').slice(-60).join('\n') || 'nothing printed yet'}</pre>
            </>}
          </Panel>
        )}
      </div>
    </div>
  )
}
