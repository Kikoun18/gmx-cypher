// A built system's umbrella windows on the cluster (R4b), for progress and the summary: each window's state in words
// (done by its 9.us.gro, running, queued, failed, prepared, missing), from its files and qq jobs as the cluster tab last
// read them. A failed window says what to do; gmx-cypher neither clears nor submits it.
import { centreText, countText, failedWindowText, marksText, readText, WINDOW_WORD, type UmbrellaRow, type WindowState } from '../lib/build/windows'
import { toneSoft, type Tone } from '../lib/tones'
import { cn } from '../lib/utils'
import { Badge } from '../ui/badge'
import { Status } from '../ui/status'

export type { UmbrellaRow }

/** Each state's hue: qq's own for queued and running (the cluster tab's), the walker report's for prepared; failed is said by a status line. */
const TONE: Record<WindowState, Tone | null> = { done: 'mint', running: 'sky', queued: 'lilac', failed: 'stone', prepared: 'butter', missing: null }

const word = (w: UmbrellaRow['windows'][number]) => WINDOW_WORD[w.state] + (w.job && w.job.word !== WINDOW_WORD[w.state] ? ' (' + w.job.word + ')' : '')

/** One system's windows as a row of numbered marks, each window's state in its name, and each state's windows in words. */
export function WindowMarks({ row }: { row: UmbrellaRow }) {
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="flex gap-1">{row.windows.map(w => (
        <span key={w.n} title={'window ' + w.n + ', ' + centreText(w.at) + ' nm: ' + word(w)} aria-label={'window ' + w.n + ': ' + word(w)}
          className={cn('grid size-5 place-items-center rounded font-mono text-[11px] tabular-nums', TONE[w.state] ? toneSoft[TONE[w.state]!] : 'bg-muted text-muted-foreground', w.state === 'failed' && 'line-through')}>{w.n}</span>
      ))}</span>
      <span className="text-caption text-muted-foreground">{marksText(row)}</span>
    </span>
  )
}

/** Each failed window's own line: its job, and what to do in its folder. */
export function FailedWindows({ row }: { row: UmbrellaRow }) {
  return <>{row.windows.filter(w => w.state === 'failed').map(w => (
    <Status key={w.n} level="error" word="failed">{'window ' + w.n + (w.job ? ', qq job ' + w.job.key : '') + ' · ' + failedWindowText(row.dir, w.n)}</Status>
  ))}</>
}

/** progress: one system's windows, a line each (its centre, its state and the job that says so), then the failed ones' lines. */
export function WindowList({ row, read }: { row: UmbrellaRow; read: string | null }) {
  return (
    <div className="flex flex-col gap-2">
      <ul aria-label={'umbrella windows of ' + row.dir} className="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-1 p-0 text-caption max-[640px]:grid-cols-1">
        {row.windows.map(w => (
          <li key={w.n} className="flex items-center gap-2">
            <span className="w-16 tabular-nums">window {w.n}</span>
            <span className="w-16 tabular-nums text-muted-foreground">{centreText(w.at)} nm</span>
            {w.state === 'failed' ? <Status inline level="error" word="failed" /> : <Badge tone={TONE[w.state] ?? undefined} className={TONE[w.state] ? undefined : 'bg-muted text-muted-foreground'}>{word(w)}</Badge>}
            {w.job && <span className="tabular-nums text-muted-foreground">job {w.job.key}</span>}
          </li>
        ))}
      </ul>
      <FailedWindows row={row} />
      <span className="text-caption text-muted-foreground">{countText(row)} · {readText(read)}</span>
    </div>
  )
}
