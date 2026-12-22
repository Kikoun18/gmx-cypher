import * as React from 'react'
import { RefreshCw, TriangleAlert, X } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '../ui/alert'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Checkbox } from '../ui/checkbox'
import { Input } from '../ui/input'
import { FieldHint } from '../ui/label'
import { Section } from '../ui/separator'
import { getJson, postJson } from '../api'
import { ageText, etaOf, mergeJobs, nextPoll, type ClusterRow, type Ended, type EtaLine, type JobState, type QqTable } from '../lib/cluster'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select'
import { FORM } from './Batch'
import { afterPullWords } from '../lib/build/plan'
import { failedWindowText } from '../lib/build/windows'
import { jobSystemText } from '../lib/build/jobs'
import { cn } from '../lib/utils'
import { Status } from '../ui/status'
import type { ClusterSummary } from './Home'

/** What POST /api/cluster answers (server/cluster.ts): one read of qq jobs and gmx-eta -a. */
type Part<T> = ({ ok: true } & T) | { ok: false; error: string }
interface ClusterRead {
  at: string; finished: boolean; qq: Part<{ path: string; args: string[]; table: QqTable }>; eta: Part<{ path: string; sha256: string; lines: EtaLine[]; other: string[] }>
  /** The jobs seen to end since gmx-cypher started (R15), each with a batch offered on its input folder, or why not. */
  ended: (Ended & { at: string; offer: { root: string } | null; refused: string | null })[]
}

const hms = (s: number | null) => (s === null ? '' : [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':'))
/** A row's state: qq's; for a job only gmx-eta lists, none (it may have finished), or unknown when qq couldn't be read. */
const NOT_LISTED: JobState = { letter: '', word: 'not in qq jobs', tone: 'stone' }, UNREAD: JobState = { letter: '', word: 'unknown: qq unread', tone: 'stone' }
type Row = ClusterRow & { state: JobState }
const nameOf = (r: Row) => r.eta?.script ?? (r.qq ? r.qq.name + (r.qq.truncated ? '…' : '') : '')
const ORDER = ['R', 'Q', 'W', 'H', 'S', 'T', 'E', 'F', 'X']

type SortKey = 'job' | 'name' | 'state' | 'eta'
const SORTS: Record<SortKey, (a: Row, b: Row) => number> = {
  job: (a, b) => Number(a.key) - Number(b.key),
  name: (a, b) => nameOf(a).localeCompare(nameOf(b)),
  state: (a, b) => (ORDER.indexOf(a.state.letter) + 1 || 99) - (ORDER.indexOf(b.state.letter) + 1 || 99),
  // Jobs without an ETA last, whichever way.
  eta: (a, b) => (a.eta?.eta ?? Infinity) - (b.eta?.eta ?? Infinity),
}

/**
 * The reads, while this view is open and the page visible (section 1.3): one now, then every 60 s (question 5), longer
 * after failures; never two at once. `refresh` asks for a new one.
 */
function useCluster(finished: boolean) {
  const [read, setRead] = React.useState<ClusterRead | null>(null)
  const [error, setError] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [failed, setFailed] = React.useState(0)
  const refresh = React.useRef<() => void>(() => {})
  React.useEffect(() => {
    // `lastAt`: the time of the read last seen, so a reused read (the server keeps one 50 s) isn't counted as a new
    // failure; `due`: when the next read is, which a return to the page keeps (review).
    let alive = true, inFlight = false, failures = 0, lastAt = '', due = 0, timer: ReturnType<typeof setTimeout> | undefined
    const load = async (fresh: boolean) => {
      if (inFlight) return
      inFlight = true
      setBusy(true)
      clearTimeout(timer)
      try {
        const r = await postJson<ClusterRead>('/api/cluster', { finished, refresh: fresh })
        if (alive) { setRead(r); setError(''); if (r.at !== lastAt) { lastAt = r.at; failures = r.qq.ok ? 0 : failures + 1 } }
      } catch (e) { if (alive) { setError((e as Error).message); failures++ } }
      inFlight = false
      if (!alive) return
      setBusy(false)
      setFailed(failures)
      due = Date.now() + nextPoll(failures) * 1000
      if (document.visibilityState === 'visible') timer = setTimeout(() => load(false), due - Date.now())
    }
    refresh.current = () => { load(true) }
    load(false)
    // Hidden: no reads; back: the next one when it is due, now if that has passed.
    const onVisible = () => {
      clearTimeout(timer)
      if (document.visibilityState === 'visible') timer = setTimeout(() => load(false), Math.max(0, due - Date.now()))
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => { alive = false; clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible) }
  }, [finished])
  return { read, error, busy, failures: failed, refresh: () => refresh.current() }
}

/** The clock for "updated N min ago", ticking every 15 s. */
function useNow() {
  const [now, setNow] = React.useState(() => Date.now())
  React.useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15_000); return () => clearInterval(t) }, [])
  return now
}

/** A state as a mark: its hue, or for a failed job the status component's error (T241, the contract's `destructive`). */
const StateMark = ({ state, n }: { state: JobState; n?: number }) => (state.failed
  ? <Status inline level="error" word={state.word}>{n != null ? '· ' + n : undefined}</Status>
  : <Badge tone={state.tone}>{state.word}{n != null ? ' · ' + n : ''}</Badge>)

/**
 * A job seen to end (R15): "run <recipe> on <its input folder>" opens batch set-up filled with them, nothing more;
 * the folder is the one qq jobs -e printed, offered only inside the allowed folders. A build system's pull that ended
 * offers go on, which names what its plan has after the pull (R7b, T259).
 */
export function EndedJob({ e, recipes, onOffer, system, onGoOn }: { e: ClusterRead['ended'][number]; recipes: { id: string; name: string }[]; onOffer: (root: string, recipe: string) => void; system?: SystemOfJob | null; onGoOn?: GoOn }) {
  const [recipe, setRecipe] = React.useState(FORM), name = recipe === FORM ? 'the form' : recipes.find(r => r.id === recipe)?.name ?? recipe
  const [went, setWent] = React.useState(''), [goError, setGoError] = React.useState('')
  // What go on prepares, from the build's plan (T247); a run saved before batch 6 doesn't say, and the server decides.
  const after = system?.afterPull, what = after ? afterPullWords(after) : 'what its plan has after the pull'
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 text-control">
      <span className="font-bold">{e.name}</span>
      {system && <span className="text-caption text-muted-foreground">{jobSystemText(system)}</span>}
      {/* R7b: the pull's end, and the system waits for it: what its plan has after the pull is prepared only on this press. */}
      {system && system.stage === 'pull' && system.status === 'cluster' && e.word !== 'failed' && onGoOn && !went && (what
        ? <Button size="sm" onClick={() => { setGoError(''); onGoOn(system.run, system.dir).then(() => setWent(what + (after ? ' are' : ' is') + ' being prepared: see symbuilder · progress'), x => setGoError((x as Error).message)) }}>go on: prepare {what}</Button>
        : <span className="text-caption text-muted-foreground">its build plan has no stage after the pull</span>)}
      {went && <span className="text-caption text-muted-foreground">{went}</span>}
      {goError && <Status inline level="error">{goError}</Status>}
      <span className="tabular-nums text-muted-foreground">{e.key}</span>
      {e.word === 'failed' ? <Status inline level="error" word="failed" /> : <Badge tone={e.word === 'finished' ? 'mint' : 'stone'}>{e.word}</Badge>}
      <span className="text-caption text-muted-foreground">seen at {new Date(e.at).toLocaleTimeString()}</span>
      {e.offer ? (
        <>
          <Select value={recipe} onValueChange={setRecipe}>
            <SelectTrigger size="sm" className="w-56" aria-label={'recipe for ' + e.key}><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value={FORM}>the form, as it is</SelectItem>{recipes.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => onOffer(e.offer!.root, recipe)} title={'opens batch set-up with ' + e.offer.root + ' as its root: preview, then run; nothing runs before'}>run {name} on {e.offer.root.split('/').slice(-2).join('/')}</Button>
        </>
      ) : <span className="text-caption text-muted-foreground">{e.refused}</span>}
      {/* R4b: a window that failed says what to do in its folder; gmx-cypher neither clears nor submits it. */}
      {system?.window && e.word === 'failed' && <span className="basis-full text-caption text-muted-foreground">{failedWindowText(system.dir, system.window)}</span>}
    </li>
  )
}

/** A qq job as a system's (R7b): the build that made it, its folder, the stage (and an umbrella window's number, R4b), and where the system stands. */
export interface SystemOfJob { run: string; dir: string; stage: string; window?: number; status: string; afterPull?: string[] }
type GoOn = (run: string, dir: string) => Promise<unknown>

/** The cluster tab (R10c): your jobs from qq jobs, each with gmx-eta's time left; watch only. */
export function ClusterView({ onOffer, onRead, systemOf = () => null, onGoOn }: {
  onOffer: (root: string, recipe: string) => void; onRead?: (s: ClusterSummary) => void
  /** A job's system, by its input folder (R7b); go on with it once its pull ended. */
  systemOf?: (inputDir: string | null) => SystemOfJob | null; onGoOn?: GoOn
}) {
  const [finished, setFinished] = React.useState(false)
  const { read, error, busy, refresh, failures } = useCluster(finished)
  const now = useNow()
  const [name, setName] = React.useState('')
  const [hidden, setHidden] = React.useState<Set<string>>(new Set())
  const [sort, setSort] = React.useState<{ key: SortKey; dir: 1 | -1 } | null>(null)
  const [recipes, setRecipes] = React.useState<{ id: string; name: string }[]>([])
  React.useEffect(() => { getJson<{ id: string; name: string }[]>('/api/recipes').then(setRecipes, () => {}) }, [])
  const rows: Row[] = React.useMemo(() => (read ? mergeJobs(read.qq.ok ? read.qq.table.jobs : [], read.eta.ok ? read.eta.lines : []).map(r => ({ ...r, state: r.qq?.state ?? (read.qq.ok ? NOT_LISTED : UNREAD) })) : []), [read])
  const states = React.useMemo(() => {
    const m = new Map<string, { state: JobState; n: number }>()
    for (const { state } of rows) m.set(state.word, { state, n: (m.get(state.word)?.n ?? 0) + 1 })
    return [...m.values()]
  }, [rows])
  // The last read, handed up for home (T215): home never reads qq itself.
  React.useEffect(() => { if (read) onRead?.({ at: read.at, states: states.map(({ state, n }) => ({ word: state.word, tone: state.tone, n, ...(state.failed ? { failed: true as const } : {}) })) }) }, [read, states]) // eslint-disable-line react-hooks/exhaustive-deps -- onRead is the page's setter
  const shown = rows.filter(r => !hidden.has(r.state.word) && nameOf(r).toLowerCase().includes(name.trim().toLowerCase()))
  if (sort) shown.sort((a, b) => sort.dir * SORTS[sort.key](a, b))
  const at = read ? new Date(read.at) : null
  const header = (key: SortKey, label: string) => (
    <th scope="col" className="py-1.5 pr-4 font-normal" aria-sort={sort?.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="uppercase hover:text-foreground" onClick={() => setSort(s => (s?.key === key ? (s.dir === 1 ? { key, dir: -1 } : null) : { key, dir: 1 }))}>
        {label}{sort?.key === key ? (sort.dir === 1 ? ' ↑' : ' ↓') : ''}
      </button>
    </th>
  )
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button variant="outline" size="sm" onClick={refresh} disabled={busy}><RefreshCw className={cn(busy && 'animate-spin')} /> {busy ? 'reading…' : 'refresh'}</Button>
        <span className="text-caption text-muted-foreground" aria-live="polite">
          {read ? ageText(read.at, now) : busy ? 'reading qq jobs and gmx-eta -a…' : ''}{read && failures > 0 ? ' · next try in ' + nextPoll(failures) / 60 + ' min' : read ? ' · every minute while this tab is open' : ''}
        </span>
        <span className="flex-1" />
        <label className="flex items-center gap-2 text-control"><Checkbox checked={finished} onCheckedChange={c => setFinished(c === true)} /> show finished <span className="text-caption text-muted-foreground">qq jobs -a</span></label>
        <Input size="sm" className="w-56" value={name} onChange={e => setName(e.target.value)} placeholder="filter by name" aria-label="filter by name" />
      </div>
      {error && <Alert variant="destructive"><X /><AlertTitle>gmx-cypher didn't answer</AlertTitle><AlertDescription><p>{error}</p></AlertDescription></Alert>}
      {read && !read.qq.ok && <Alert variant="destructive"><X /><AlertTitle>can't read qq jobs</AlertTitle><AlertDescription><p className="whitespace-pre-line">{read.qq.error}</p></AlertDescription></Alert>}
      {read && !read.eta.ok && <Alert variant="warning"><TriangleAlert /><AlertTitle>no ETAs: gmx-eta -a didn't answer</AlertTitle><AlertDescription><p className="whitespace-pre-line">{read.eta.error}</p></AlertDescription></Alert>}
      {states.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="states shown">
          {states.map(({ state, n }) => {
            const on = !hidden.has(state.word)
            return (
              <button key={state.word} type="button" aria-pressed={on} onClick={() => setHidden(h => { const x = new Set(h); if (on) x.add(state.word); else x.delete(state.word); return x })} className="rounded-full" style={{ opacity: on ? 1 : 0.45 }}>
                <StateMark state={state} n={n} />
              </button>
            )
          })}
          {read?.qq.ok && Object.keys(read.qq.table.counts).length > 0 && <span className="text-caption text-muted-foreground">qq counts {Object.entries(read.qq.table.counts).map(([k, v]) => k + ' ' + v).join(' · ')}</span>}
        </div>
      )}
      {read && read.ended.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <Section label={'Ended since gmx-cypher started ' + String(read.ended.length).padStart(2, '0')} />
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0" aria-label="ended jobs">{read.ended.map(e => <EndedJob key={e.key} e={e} recipes={recipes} onOffer={onOffer} system={systemOf(e.inputDir)} onGoOn={onGoOn} />)}</ul>
          <FieldHint>a job running at one read and gone from qq jobs at the next is no longer running; finished only when qq jobs -a says so · the folder is the one qq jobs -e printed</FieldHint>
        </div>
      )}
      {read && (
        <div className="overflow-x-auto">
          <table className="w-full text-control">
            <caption className="sr-only">your cluster jobs, from qq jobs and gmx-eta -a</caption>
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                {header('job', 'job')}{header('name', 'name')}{header('state', 'state')}
                <th scope="col" className="pr-4 font-normal uppercase">cpus · gpus · nodes</th>
                <th scope="col" className="pr-4 font-normal uppercase">runtime / walltime</th>
                {header('eta', 'eta')}
                <th scope="col" className="pr-4 font-normal uppercase">finishes</th>
                <th scope="col" className="font-normal uppercase">node</th>
              </tr>
            </thead>
            <tbody>
              {shown.map(r => {
                const s = r.state, e = etaOf(r, at!), q = r.qq
                return (
                  <tr key={r.key} className="border-b border-border/60 align-top">
                    <td className="py-1.5 pr-4 tabular-nums">{q?.id ?? r.eta?.id}</td>
                    <td className="pr-4">{nameOf(r)}{q?.inputDir && <div className="max-w-96 truncate text-caption text-muted-foreground" title={q.inputDir}>{q.inputDir}</div>}
                      {(() => { const sy = systemOf(q?.inputDir ?? null); return sy && <><div className="text-caption">system {jobSystemText(sy)}</div>{sy.window && s.failed && <div className="max-w-96 text-caption text-muted-foreground">{failedWindowText(sy.dir, sy.window)}</div>}</> })()}</td>
                    <td className="pr-4"><StateMark state={s} /></td>
                    <td className="pr-4 tabular-nums">{q ? [q.cpus, q.gpus, q.nodes].map(x => x ?? '?').join(' · ') : ''}</td>
                    <td className="pr-4 tabular-nums">{q?.runtime != null ? hms(q.runtime) + ' / ' + hms(q.walltime) : q?.waiting != null ? 'waiting ' + hms(q.waiting) : ''}</td>
                    <td className="pr-4">
                      {e.left ?? '—'}
                      {e.why && <div className="max-w-80 text-caption text-muted-foreground">{e.why}</div>}
                      {e.warning && <Status level="warning">{e.warning}</Status>}
                    </td>
                    <td className="pr-4 tabular-nums">{e.finishes ?? ''}</td>
                    <td className="tabular-nums">{q?.node ?? (q?.planned ? 'planned: ' + q.planned : '')}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!shown.length && <p className="m-0 py-3 text-control text-muted-foreground">{rows.length ? 'no job matches the filters' : 'no jobs'}</p>}
        </div>
      )}
      {read && <Section label="As read" />}
      {read && (
        <FieldHint>
          {read.qq.ok ? read.qq.path + ' ' + read.qq.args.join(' ') : 'qq'} and {read.eta.ok ? read.eta.path + ' -a (sha256 ' + read.eta.sha256.slice(0, 12) + '…)' : 'gmx-eta -a'}, at {at!.toLocaleTimeString()}; finish times are that time plus gmx-eta's time left, in this browser's time zone · gmx-cypher never kills a job, and submits one only for a build, with submit them for me on
        </FieldHint>
      )}
      {read && ((read.qq.ok && read.qq.table.other.length > 0) || (read.eta.ok && read.eta.other.length > 0)) && (
        <details className="text-caption text-muted-foreground">
          <summary className="cursor-pointer">lines that are not jobs, kept as printed</summary>
          <pre className="m-0 mt-2 whitespace-pre-wrap">{[...(read.qq.ok ? read.qq.table.other : []), ...(read.eta.ok ? read.eta.other : [])].join('\n')}</pre>
        </details>
      )}
    </div>
  )
}

