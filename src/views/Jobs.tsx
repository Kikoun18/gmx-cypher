import * as React from 'react'
import { X } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '../ui/alert'
import { Button } from '../ui/button'
import { Checkbox } from '../ui/checkbox'
import { Kbd } from '../ui/kbd'
import { Section } from '../ui/separator'
import { getJson, postJson } from '../api'
import { clock, fraction, jobLine, progressText, statusOf, type Job, type Log, type useJobs } from '../jobs'
import { Status } from '../ui/status'
import { cn } from '../lib/utils'
import { RunResult } from './Result'
import type { RunRecord } from '../lib/record'
import type { Route } from '../lib/route'
import { modsOf, pickInList } from '../core/gestures'
import { filterJobs, type JobFilter } from '../lib/jobFilter'
import { JobFilters } from './JobFilters'
import { JobsDiff } from './RunDiff'
import { useArmed } from '../lib/armed'
import { canRerun, type Stale } from '../lib/stale'
import { useBatches } from '../batches'
import { useStale } from '../stale'

const WORD: Record<NonNullable<Stale['word']>, 'warning' | 'info'> = { 'out of date': 'warning', 'touched since': 'info', 'input gone': 'info', 'not checked': 'info' }
/** What became of a result's inputs since (8c R5), and the result it is a rerun of, or the one that is a rerun of it. */
function Since({ job, jobs, stale, onPair }: { job: Job; jobs: Job[]; stale?: Stale; onPair: (ids: string[]) => void }) {
  const of = jobs.find(j => j.id === job.meta?.again), by = jobs.find(j => j.meta?.again === job.id && j.status !== 'failed' && j.status !== 'cancelled')
  const pair = (words: string, other: Job, ids: string[]) => <p className="m-0 flex flex-wrap items-center gap-2 text-control">{words} {other.name ?? other.title}{other.status === 'done' && job.status === 'done' && <Button size="sm" variant="outline" onClick={() => onPair(ids)}>compare old and new</Button>}</p>
  return <>
    {stale?.word && <Status level={WORD[stale.word]} word={stale.word}>{stale.why.join(' · ')}</Status>}
    {by && pair('its rerun is', by, [job.id, by.id])}
    {of && pair('a rerun of', of, [of.id, job.id])}
  </>
}
/** The listed results whose inputs changed, rerun in one batch (8c R5): what it does first, then the press, and again. */
function RerunListed({ asked, jobs, stale, onStarted }: { asked: Job[]; jobs: Job[]; stale: Record<string, Stale>; onStarted: () => void }) {
  const batches = useBatches(), ids = asked.filter(j => canRerun(jobs, j.id, stale[j.id], batches)).map(j => j.id), all = asked.length
  // More of them may be found between the two presses: only those of the first are started.
  const [armed, press] = useArmed(), [first, setFirst] = React.useState<string[]>([]), [error, setError] = React.useState('')
  const go = () => { if (!armed) setFirst(ids); if (press()) postJson('/api/batches/again', { ids: first }).then(onStarted, e => setError((e as Error).message)) }
  return <div className="mb-1 flex flex-col gap-1 text-caption text-muted-foreground">
    <Button variant={armed ? 'destructive' : 'outline'} size="sm" className="justify-start" disabled={!ids.length} onClick={go}>{armed ? 'click again to start ' + first.length : 'rerun ' + ids.length + ' in a batch'}</Button>
    <span>the same commands, groups and options on the inputs as they are now; the old results stay{all > ids.length ? ' · ' + (all - ids.length) + ' not in it: an input isn\'t there, its groups are for set-up, or it was rerun, or waits to be' : ''}</span>
    {error && <Status level="error">{error}</Status>}
  </div>
}

/** The time now, every second while `on`: a running job's clock. */
function useNow(on: boolean) {
  const [now, setNow] = React.useState(() => Date.now())
  React.useEffect(() => { if (!on) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [on])
  return now
}

function JobDetail({ job, jobs, log, onAllLog, onRunAgain, vault, allow, onCompare, stale, onPair }: { stale?: Stale; onPair: (ids: string[]) => void; job: Job; jobs: Job[]; log: Log | undefined; onAllLog: () => void; onRunAgain: (r: RunRecord) => void; vault: string | null; allow: string[]; onCompare: () => void }) {
  const [armed, press] = useArmed()
  const cancel = () => { if (press()) postJson('/api/jobs/' + job.id + '/cancel', {}).catch(() => {}) }
  const s = statusOf(job), running = job.status === 'running', now = useNow(running), f = fraction(job)
  const took = job.started ? clock((job.ended ? Date.parse(job.ended) : now) - Date.parse(job.started)) : ''
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex items-center gap-3">
        <h2 className="m-0 text-title font-bold">{job.name ?? job.title}</h2>
        <Status inline level={s.level} word={s.word} className="text-control" />
      </div>
      {job.name && job.name !== job.title && <p className="-mt-3 m-0 text-caption text-muted-foreground">{job.title}</p>}
      <Since job={job} jobs={jobs} stale={stale} onPair={onPair} />
      {job.status === 'failed' && job.error && (
        <Alert variant="destructive"><X /><AlertTitle>gmx stopped with an error</AlertTitle><AlertDescription><p className="whitespace-pre-wrap">{job.error}</p></AlertDescription></Alert>
      )}
      {running && f != null && (
        <div role="progressbar" aria-label="frames read" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(f * 100)} className="h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-state transition-[width] duration-300" style={{ width: f * 100 + '%' }} />
        </div>
      )}
      {job.unfollowed && <p className="m-0 text-caption text-muted-foreground">gmx-cypher restarted while this job ran: it still runs (pid {job.pid}), but its output and its end are no longer read here, and its record is not completed</p>}
      {(running || job.progress.frame != null) && !job.unfollowed && <p className="m-0 text-control" aria-live="polite">{job.status === 'failed' || job.status === 'cancelled' ? 'stopped at ' : ''}{progressText(job)}{took && ' · ' + took}</p>}
      {job.status === 'interrupted' && <p className="m-0 text-caption text-muted-foreground">{job.error}</p>}
      <RunResult job={job} jobs={jobs} log={log?.text} logCut={log && log.from > 0 ? { from: log.from, size: log.size } : undefined} onAllLog={onAllLog} allow={allow} vault={vault} onRunAgain={onRunAgain} onCompare={onCompare}
        actions={job.status === 'running' && !job.unfollowed && <Button variant={armed ? 'destructive' : 'outline'} onClick={cancel}>{armed ? 'click again to cancel' : 'cancel'}</Button>} />
      <p className="m-0 text-caption text-muted-foreground">a job keeps running when this page is closed or reloaded · started {new Date(job.created).toLocaleString()}</p>
    </div>
  )
}

type ResultsRoute = Extract<Route, { view: 'results' | 'compare' }>

/**
 * Results (R9a): one jobs list with multi-select (click: one; ⌘/Ctrl-click or its box: one more or less; Shift-click: a
 * range), and a detail pane: the result for one job, compare for several. The selection is in the address.
 */
export function JobsView({ jobs: every, logs, loadLog, route, go, onRunAgain, vault, allow, compare, keyName }: ReturnType<typeof useJobs> & {
  route: ResultsRoute; go: (r: Route, o?: { replace?: boolean }) => void; onRunAgain: (r: RunRecord) => void; vault: string | null; allow: string[]; compare: React.ReactNode; keyName: string | null
}) {
  // The list as searched and filtered (R12b); the filter goes with every address the list writes.
  const filter = React.useMemo(() => route.filter ?? {}, [route.filter])
  // The archived jobs (R12c), read when the archive filter is on and after each unarchive.
  const archive = filter.archive === '1', [shelf, setShelf] = React.useState<Job[] | null>(null), [said, setSaid] = React.useState('')
  const readShelf = React.useCallback(() => { getJson<Job[]>('/api/jobs?archived=1').then(setShelf, () => setShelf([])) }, [])
  React.useEffect(() => { if (archive) readShelf() }, [archive, readShelf])
  // What became of the finished results' inputs (8c R5): asked for in the order listed, then the others. Not of the archived ones.
  const { inputs } = filter, order = React.useMemo(() => { if (archive) return []; const first = filterJobs(every, { ...filter, inputs: undefined }); return [...new Set([...first, ...every])].filter(j => j.status === 'done').map(j => j.id) }, [archive, every, filter])
  const [stale, look] = useStale(order), checked = order.filter(id => stale[id]).length
  const jobs = React.useMemo(() => every.map(j => (stale[j.id]?.word ? { ...j, stale: stale[j.id].word! } : j)), [every, stale])
  const listed = React.useMemo(() => filterJobs(archive ? shelf ?? [] : jobs, filter), [archive, shelf, jobs, filter])
  const job = route.view === 'results' && !archive ? jobs.find(j => j.id === route.job) || listed[0] : undefined
  // The one shown, or before the list is there the one the address names: what is seen of its files then holds for the list too.
  const shown = job ? (job.status === 'done' ? job.id : null) : route.view === 'results' && !archive ? route.job : null
  React.useEffect(() => { if (shown) look(shown) }, [shown, look])
  const selected = route.view === 'compare' ? route.jobs : job ? [job.id] : []
  const anchor = React.useRef<string | null>(selected[0] ?? null)
  React.useEffect(() => { if (job && !(job.id in logs)) loadLog(job.id) }, [job, logs, loadLog])
  // In compare, a change of selection stays in compare (in the diff while two are selected); elsewhere, two or more open it.
  const diffing = route.view === 'compare' && !!route.diff
  const pick = (id: string, m: { shift?: boolean; add?: boolean }) => {
    const next = pickInList(listed.map(j => j.id), selected, anchor.current, id, m)
    if (!m.shift) anchor.current = id
    const diff = diffing && next.length === 2 ? { diff: true } : {}
    go(route.view === 'compare' && (m.add || m.shift) ? { view: 'compare', jobs: next, filter, ...diff } : next.length > 1 ? { view: 'compare', jobs: next, filter } : { view: 'results', job: next[0] ?? null, filter })
  }
  // Archive (R12c) the selected jobs that have ended: their files move to the jobs folder's archive/.
  const toArchive = selected.filter(id => jobs.find(j => j.id === id)?.ended)
  const archiveSelected = async () => {
    const refused: string[] = []
    for (const id of toArchive) await postJson('/api/jobs/' + id + '/archive', {}).catch(e => refused.push((e as Error).message))
    setSaid(refused.length ? refused.join(' · ') : (toArchive.length === 1 ? '1 job' : toArchive.length + ' jobs') + ' archived · listed under "archived"')
    go({ view: 'results', job: null, filter })
  }
  const unarchive = (id: string) => postJson('/api/jobs/' + id + '/unarchive', {}).then(() => { setSaid('unarchived: back in the list'); readShelf() }, e => setSaid((e as Error).message))
  const onFilter = (f: JobFilter, typing?: boolean) => go(route.view === 'compare' ? { view: 'compare', jobs: route.jobs, filter: f, ...(diffing ? { diff: true } : {}) } : { view: 'results', job: route.job, filter: f }, { replace: typing })
  // The ones ticked, or all that the filter lists.
  const asked = selected.length > 1 ? listed.filter(j => selected.includes(j.id)) : listed
  const openCompare = <Button variant="outline" size="sm" className="mb-1 justify-between" onClick={() => go({ view: 'compare', jobs: selected, filter })} aria-current={route.view === 'compare' && !diffing ? 'page' : undefined}
    title={(keyName ? keyName + ' opens it too (settings → keyboard) · ' : 'set a key in settings → keyboard · ') + '⌘/Ctrl-click or tick jobs to compare them'}>
    <span>compare{selected.length > 1 ? ' · ' + String(selected.length).padStart(2, '0') : ''}</span>{keyName && <Kbd>{keyName}</Kbd>}
  </Button>
  return (
    <div className="grid grid-cols-[220px_minmax(0,1fr)] gap-5">
      <nav className="flex flex-col gap-1" aria-label="jobs">
        <Section label={'Jobs ' + String(jobs.length).padStart(2, '0')} />
        {/* Always there: with every job archived, the archived toggle is the way back (review). */}
        <JobFilters jobs={archive ? shelf ?? [] : jobs} filter={filter} onFilter={onFilter} shown={listed.length} allow={allow}
          checked={archive ? undefined : checked < order.length ? checked.toLocaleString('en') + ' of ' + order.length.toLocaleString('en') + ' checked' : 'all ' + order.length.toLocaleString('en') + ' checked'} />
        {!archive && openCompare}
        {!archive && selected.length === 2 && <Button variant="outline" size="sm" className="mb-1 justify-start" onClick={() => go({ view: 'compare', jobs: selected, filter, diff: true })} aria-current={diffing ? 'page' : undefined}
          title="what differs between the two jobs' records: options, inputs, groups, gmx, environment, frames">diff</Button>}
        {!archive && toArchive.length > 0 && <Button variant="ghost" size="sm" className="mb-1 justify-start" onClick={() => void archiveSelected()} title="their files move to the jobs folder's archive/; nothing is deleted, and unarchive brings them back">archive{toArchive.length > 1 ? ' · ' + String(toArchive.length).padStart(2, '0') : ''}</Button>}
        {(inputs === 'out of date' || inputs === 'touched since') && <RerunListed asked={asked} jobs={jobs} stale={stale} onStarted={() => go({ view: 'setup', step: 'inputs', batch: true })} />}
        {said && <p className="m-0 text-caption text-muted-foreground" aria-live="polite">{said}</p>}
        {!jobs.length && <p className="m-0 text-control text-muted-foreground">no jobs yet</p>}
        {jobs.length > 0 && !listed.length && <p className="m-0 text-control text-muted-foreground">no job matches · <button type="button" className="underline underline-offset-2" onClick={() => onFilter({})}>clear the filters</button></p>}
        {archive && listed.map(j => (
          <div key={j.id} className="flex items-start justify-between gap-1 rounded-lg py-2 pl-3 pr-1 hover:bg-muted">
            <span className="flex min-w-0 flex-col gap-0.5"><span className="text-control font-bold">{j.name ?? j.title}</span>
              <span className="truncate text-caption"><Status inline level={statusOf(j).level} word={statusOf(j).word} /> <span className="text-muted-foreground">· {jobLine(j)}</span></span></span>
            <Button variant="ghost" size="sm" onClick={() => void unarchive(j.id)}>unarchive</Button>
          </div>
        ))}
        {!archive && listed.map(j => {
          const on = selected.includes(j.id)
          return (
            <div key={j.id} className={cn('flex items-start gap-1 rounded-lg hover:bg-muted', on && 'bg-muted ring-1 ring-inset ring-border')}>
              <Checkbox className="ml-2.5 mt-[11px]" checked={on} onCheckedChange={() => pick(j.id, { add: true })} aria-label={'select ' + (j.name ?? j.title)} />
              <button onClick={e => pick(j.id, modsOf(e))} aria-current={on ? 'true' : undefined} className="flex min-w-0 flex-1 flex-col items-start gap-0.5 py-2 pl-1.5 pr-3 text-left">
                <span className="text-control font-bold">{j.name ?? j.title}</span>
                <span className="block w-full truncate text-caption"><Status inline level={statusOf(j).level} word={statusOf(j).word} /> <span className="text-muted-foreground">· {jobLine(j)}</span></span>
                {j.stale === 'out of date' && <Status inline level="warning" word="out of date" className="text-caption" />}
              </button>
            </div>
          )
        })}
      </nav>
      {archive ? <p className="m-0 text-control text-muted-foreground">archived jobs: their files are in the jobs folder's archive/, not read at start. Unarchive one to open its result again.</p>
        : diffing ? <JobsDiff ids={route.jobs} jobs={jobs} onCompare={() => go({ view: 'compare', jobs: route.jobs, filter })} />
        : route.view === 'compare' ? compare : job && <JobDetail key={job.id} job={job} jobs={jobs} log={logs[job.id]} onAllLog={() => loadLog(job.id, true)} onRunAgain={onRunAgain} vault={vault} allow={allow} onCompare={() => go({ view: 'compare', jobs: [job.id], filter })} stale={stale[job.id]} onPair={ids => go({ view: 'compare', jobs: ids, filter })} />}
    </div>
  )
}
