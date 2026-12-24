// A built system's umbrella windows on the cluster (R4b), for progress and the summary: each window's state in words
// (done by its 9.us.gro, running, queued, failed, prepared, missing), from its files and qq jobs as the cluster tab last
// read them. A failed window says what to do; gmx-cypher neither clears nor submits it.
import { centreText, failedWindowText, marksText, whamReady, windowsForWham, WINDOW_WORD, type UmbrellaRow, type WindowState } from '../lib/build/windows'
import { toneSoft, type Tone } from '../lib/tones'
import { cn } from '../lib/utils'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Status } from '../ui/status'
import type { OnGraph } from './FreeEnergy'
import type { OnWham } from './Summary'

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

/**
 * Set-up's WHAM over a system's windows as they are now (R5a, 8b R5): how they differ from those its newest PMF was made
 * of, which ones set-up ticks and why not the others, and its last two profiles on compare's one graph.
 */
export function WhamOffer({ row, onWham, onGraph }: { row: UmbrellaRow; onWham?: OnWham; onGraph?: OnGraph }) {
  const p = row.pmf, older = !!p?.since.length, { ticked, out } = windowsForWham(row)
  return (
    <div className="flex flex-col gap-1.5 text-caption">
      {older && <Status level="warning" word="older">this PMF, of {p!.when}, is older than its windows: {p!.since.join(' · ')}</Status>}
      <div className="flex flex-wrap items-center gap-2">
        {onWham && (!whamReady(row) ? <span className="text-muted-foreground">WHAM once two windows have 9.us_pullf.xvg: the cluster writes it as a window runs</span>
          : row.refused ? <Status inline level="warning" word="check">{row.refused}</Status>
          : <Button size="sm" variant={older ? 'default' : 'outline'} aria-label={'WHAM of ' + row.name + ' in set-up'} onClick={() => onWham(row.wham)}>WHAM in set-up</Button>)}
        {onGraph && p?.before && <Button size="sm" variant="outline" onClick={() => onGraph([p.record, p.before!], p.how, {})}>compare the last two profiles</Button>}
        {onWham && whamReady(row) && !row.refused && <span className="min-w-0 flex-1 basis-80 text-muted-foreground">{[ticked.length + ' of ' + row.windows.length + ' windows ticked', out, 'set-up finds them in 9.us/<n>/ and writes to 9.us/wham/', p ? 'this result stays' : ''].filter(Boolean).join(' · ')}</span>}
      </div>
    </div>
  )
}

/** A window's state in its hue and its word, and the job that says so. */
export const StateMark = ({ w }: { w: UmbrellaRow['windows'][number] }) => (
  <span className="inline-flex flex-wrap items-center gap-x-2">
    {w.state === 'failed' ? <Status inline level="error" word="failed" /> : <Badge tone={TONE[w.state] ?? undefined} className={TONE[w.state] ? undefined : 'bg-muted text-muted-foreground'}>{word(w)}</Badge>}
    {w.job && <span className="text-muted-foreground">job {w.job.key}</span>}
  </span>
)
