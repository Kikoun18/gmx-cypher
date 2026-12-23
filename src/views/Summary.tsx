import * as React from 'react'
import { getJson } from '../api'
import type { BuildRun } from '../builds'
import { useChartPrefs } from '../core/chartPrefs'
import type { Level } from '../core/contract'
import type { SummaryRow, WalkerMark } from '../lib/build/report'
import { timedelta } from '../lib/build/report'
import { leftOut, rangeText, type PmfNumbers } from '../lib/correct'
import { analyseOffer, ANALYSE } from '../lib/build/analyse'
import { toneSoft } from '../lib/tones'
import { cn } from '../lib/utils'
import { Button } from '../ui/button'
import { Stat } from '../ui/card'
import { Status } from '../ui/status'
import { readText, whamReady, type UmbrellaRow } from '../lib/build/windows'
import { FailedWindows, WindowMarks } from './UmbrellaWindows'
import { WindowCard } from './WindowCard'

/** What GET /api/build/runs/:id/report answers (server/build-report.ts). */
export interface BuildReport {
  summary: string; rows: SummaryRow[]; log: string | null
  pull: string; pullRows: { name: string; charge: number | null; min: number | null; max: number | null }[]
  walkers: string; walkerRows: { name: string; marks: WalkerMark[] }[]
  termini: string; terminiRows: { name: string; line: string; odd: boolean; missing?: boolean }[]
  pmfRows: PmfRow[]
  /** Each system's umbrella windows (R4b), and when qq jobs were last read (null: not since gmx-cypher started). */
  umbrellaRows: UmbrellaRow[]; clusterRead: string | null
}
/** A system's multiwalker PMF (server/build-report.ts). */
export interface PmfRow {
  name: string; dir: string; edr: string | null; tpr: string | null; refused: string | null
  pmf: { file: string; time: number; job: string; temp: number; tempFrom: string; correction: string; unit: string; numbers: PmfNumbers | null; problem: string | null } | null
}
/** Set-up on a system's walker 1: its energy file and run input, and the system's name. */
export type OnPmf = (edr: string, tpr: string, name: string) => void
/** Set-up's WHAM on a system's umbrella windows (R5a): its 9.us folder, the template, the pull forces. */
export type OnWham = (offer: UmbrellaRow['wham']) => void
/** The build whose windows a card changes (8b), when qq was last read, and what to do after a change. */
type ChangeWindows = { run: string; read: string | null; onChanged: () => void }
/** A job's result, by its id (R5b: the WHAM job a system's umbrella PMF comes from). */
export type OnResult = (job: string) => void

const Head = ({ label, n }: { label: string; n?: number }) => (
  <div className="flex items-center gap-2"><span className="text-label uppercase text-muted-foreground">{label}</span><span className="h-px flex-1 bg-border" />{n != null && <span className="text-control">{String(n).padStart(2, '0')}</span>}</div>
)
const LEVEL: Record<SummaryRow['status'], Level> = { OK: 'ok', FAILED: 'error', SKIPPED: 'warning', RETRIED: 'info' }
const MARK: Record<WalkerMark, { tone: string; word: string }> = { x: { tone: toneSoft.mint, word: 'output' }, o: { tone: toneSoft.butter, word: 'tpr ready' }, '-': { tone: 'bg-muted text-muted-foreground', word: 'missing' } }
const f2 = (v: number | null) => (v == null ? '–' : v.toFixed(2))

/** Each system's multiwalker PMF (R8c, R8d): set-up on walker 1's files, and the newest PMF's numbers by the Matrix's code. */
export function PmfReport({ rows, onPmf }: { rows: PmfRow[]; onPmf?: OnPmf }) {
  return (
    <section aria-label="PMF" className="flex flex-col gap-2">
      <Head label="PMF · multiwalker" n={rows.length} />
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full text-caption">
          <thead><tr className="border-b border-border text-left text-label uppercase text-muted-foreground">{['system', 'min kJ/mol', 'at', 'area', 'range', 'from', ''].map((h, i) => <th key={i} scope="col" className="px-3 py-1.5 font-normal">{h}</th>)}</tr></thead>
          <tbody>{rows.map(p => {
            const n = p.pmf?.numbers
            return (
              <tr key={p.dir} className="border-b border-border/60 last:border-0">
                <td className="px-3 py-1.5"><b>{p.name}</b></td>
                <td className="px-3 tabular-nums">{n ? n.min.toFixed(2) : ''}</td>
                <td className="whitespace-nowrap px-3 tabular-nums">{n ? n.at.toFixed(2) + ' ' + p.pmf!.unit : ''}</td>
                <td className="px-3 tabular-nums">{n ? n.area.toFixed(2) : ''}</td>
                <td className="whitespace-nowrap px-3 tabular-nums">{n ? rangeText(n, p.pmf!.unit) : ''}</td>
                <td className="px-3">{p.pmf ? (p.pmf.problem ? <Status inline level="warning" word="check">{p.pmf.problem}</Status> : <span className="text-muted-foreground">{p.pmf.file.split('/').pop()} · {p.pmf.temp} K, {p.pmf.tempFrom} · {[p.pmf.correction, ...(n?.edge ? ['its minimum is at the edge of the range'] : []), ...leftOut(n?.lost)].join(' · ')}</span>) : <span className="text-muted-foreground">{p.edr ? 'no PMF from set-up yet' : 'the walkers have not made 9.multiwalker/1/9.multiwalker.edr'}</span>}</td>
                <td className="px-3 py-1 text-right">{p.edr && p.tpr && (p.refused ? <Status inline level="warning" word="check">{p.refused}</Status>
                  : onPmf && <Button size="sm" variant="outline" aria-label={'PMF of ' + p.name + ' in set-up'} onClick={() => onPmf(p.edr!, p.tpr!, p.name)}>PMF in set-up</Button>)}</td>
              </tr>
            )
          })}</tbody>
        </table>
      </div>
      <span className="text-caption text-muted-foreground">the walkers share one bias, so gmx awh on walker 1&apos;s energy file gives the PMF · set-up runs it in 9.multiwalker/1, and its result sends the last frame to the vault by the project&apos;s name pattern · min, at and area with the correction named beside them and the tail at zero, by the Matrix&apos;s own code</span>
    </section>
  )
}

const f3 = (v: number | null | undefined) => (v == null ? '–' : v.toFixed(3))

/**
 * One system's umbrella windows (R4b), its WHAM (R5a) and its PMF (R5b): a mark per window, the newest WHAM job's
 * numbers linked to its result, set-up's WHAM, a failed window's line, and each window as the build prepared it.
 */
function UmbrellaSystem({ row: u, onWham, onResult, change }: { row: UmbrellaRow; onWham?: OnWham; onResult?: OnResult; change?: ChangeWindows }) {
  const p = u.pmf, n = p?.numbers
  return (
    <div className="flex flex-col gap-1.5 border-b border-border px-3 py-2 text-caption last:border-0">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"><b className="truncate">{u.name}</b><WindowMarks row={u} /></div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {!p ? <span className="text-muted-foreground">no WHAM job in 9.us/wham/ yet</span>
          : <>
            {n ? <span className="tabular-nums">min <b>{n.min.toFixed(2)}</b> kJ/mol at <b>{n.at.toFixed(2)}</b> {p.unit} · area <b>{n.area.toFixed(2)}</b> · over {rangeText(n, p.unit)}</span> : <Status inline level="warning" word="check">{p.problem}</Status>}
            <span className="text-muted-foreground">{p.file.split('/').pop()} · {p.temp} K, {p.tempFrom}</span>
            {onResult && <Button size="sm" variant="outline" className="ml-auto" aria-label={'the WHAM result of ' + u.name} onClick={() => onResult(p.job)}>result</Button>}
          </>}
      </div>
      {n && <span className="text-muted-foreground">{p.correction} · {p.range}{p.below != null ? " · its minimum lies below the first window's centre, " + p.below + ' ' + p.unit + ', where few or no samples may be' : n.edge ? ' · its minimum is at the edge of the range' : ''}{leftOut(n.lost).map(s => ' · ' + s)}</span>}
      {onWham && (!whamReady(u) ? <span className="text-muted-foreground">WHAM once two windows have 9.us_pullf.xvg: the cluster writes it as a window runs</span>
        : u.refused ? <Status inline level="warning" word="check">{u.refused}</Status>
        : <div className="flex flex-wrap items-center gap-2"><Button size="sm" variant="outline" aria-label={'WHAM of ' + u.name + ' in set-up'} onClick={() => onWham(u.wham)}>WHAM in set-up</Button>
          <span className="text-muted-foreground">{u.windows.filter(w => w.tpr && w.pullf).length} of {u.windows.length} windows with their pull forces · set-up finds them in 9.us/&lt;n&gt;/ and writes to 9.us/wham/</span></div>)}
      {change ? <details><summary className="w-fit cursor-pointer text-muted-foreground">its windows, and changing one</summary><div className="mt-1"><WindowCard {...change} row={u} /></div></details> : <FailedWindows row={u} />}
      <details className="text-muted-foreground">
        <summary className="w-fit cursor-pointer">its {u.windows.length} windows as the build prepared them</summary>
        <div className="mt-1 overflow-x-auto">
          <table className="text-caption tabular-nums" aria-label={'the windows of ' + u.name + ' as the build prepared them'}>
            <thead><tr className="text-left text-label uppercase">{['#', 'centre nm', 'k', 'frame ps', 'pullx nm', 'grompp nm', ''].map((h, i) => <th key={i} scope="col" className="py-1 pr-4 font-normal">{h}</th>)}</tr></thead>
            <tbody>{u.windows.map(w => (
              <tr key={w.n} className="border-t border-border/60 text-foreground">
                <td className="py-0.5 pr-4">{w.n}</td><td className="pr-4">{f3(w.at)}</td><td className="pr-4">{w.built ? w.built.k : '–'}</td>
                <td className="pr-4">{w.built ? w.built.time : '–'}</td><td className="pr-4">{f3(w.built?.pullx)}</td><td className="pr-4">{f3(w.built?.start)}</td>
                <td className="text-muted-foreground">{!w.built ? 'not prepared' : w.built.donor != null ? (w.built.last ? 'from window ' + w.built.donor + "'s last frame" : 'rebuilt from window ' + w.built.donor + "'s start") : ''}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <span className="block pt-1">frame: the pull's frame each window starts from, and its distance in 8.pull/pullx.xvg · grompp: the distance grompp read at the start (build.json)</span>
      </details>
    </div>
  )
}

/** The reports of one build (R9): as the page shows them, and as the notebook printed them. */
export function SummaryReport({ report, onPmf, onWham, onResult, change }: { report: BuildReport; onPmf?: OnPmf; onWham?: OnWham; onResult?: OnResult; change?: ChangeWindows }) {
  const r = report.rows, n = (s: SummaryRow['status']) => r.filter(x => x.status === s).length
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-4 gap-3 max-[900px]:grid-cols-2">
        <Stat label="systems" value={r.length} hint={n('OK') + ' ok'} /><Stat label="failed" value={n('FAILED')} hint="the stage and GROMACS's text below" />
        <Stat label="skipped" value={n('SKIPPED')} hint="left as they were, or cancelled" /><Stat label="retried" value={n('RETRIED')} hint="taken again by a later build" />
      </div>
      <section aria-label="build summary" className="flex flex-col gap-2">
        <Head label="build summary" n={r.length} />
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full text-caption">
            <thead><tr className="border-b border-border text-left text-label uppercase text-muted-foreground">{['system', 'charge', 'ions', 'min', 'time', 'status', 'warnings by stage'].map(h => <th key={h} scope="col" className="px-3 py-1.5 font-normal">{h}</th>)}</tr></thead>
            <tbody>{r.map(x => (
              <React.Fragment key={x.name + x.status + x.elapsed}>
                <tr className="border-b border-border/60 last:border-0">
                  <td className="px-3 py-1.5"><b>{x.name}</b></td>
                  <td className="px-3 tabular-nums">{x.charge == null ? '' : (x.charge >= 0 ? '+' : '') + x.charge.toFixed(1)}</td>
                  <td className="px-3 tabular-nums">{x.ions ? x.ions.join('/') : ''}</td>
                  <td className="px-3 tabular-nums">{x.min == null ? '' : x.min.toFixed(2)}</td>
                  <td className="px-3 tabular-nums">{timedelta(x.elapsed)}</td>
                  <td className="px-3"><Status inline level={LEVEL[x.status]} word={x.status.toLowerCase()} /></td>
                  <td className="px-3">{x.warn.map(([k, v]) => k + ' ' + v).join(' · ')}</td>
                </tr>
                {x.note && <tr><td colSpan={7} className="px-3 pb-2"><span className="whitespace-pre-wrap text-muted-foreground">{x.note}</span></td></tr>}
              </React.Fragment>
            ))}</tbody>
          </table>
        </div>
        <span className="text-caption text-muted-foreground">warnings by stage are GROMACS's WARNING and NOTE lines, counted as the notebook counts them · {report.log ? 'written to ' + report.log + ' in the base folder' : 'written to logs/ in the base folder when the build ends'}</span>
      </section>
      <PmfReport rows={report.pmfRows} onPmf={onPmf} />
      <div className="grid grid-cols-2 items-start gap-5 max-[1100px]:grid-cols-1">
        <section aria-label="pull report" className="flex flex-col gap-2">
          <Head label="pull report" n={report.pullRows.length} />
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="grid grid-cols-[minmax(0,1fr)_70px_60px_60px] gap-2 border-b border-border px-3 py-1.5 text-label uppercase text-muted-foreground"><span>system</span><span>charge</span><span>min</span><span>max</span></div>
            {report.pullRows.map(p => <div key={p.name} className="grid grid-cols-[minmax(0,1fr)_70px_60px_60px] gap-2 border-b border-border px-3 py-1.5 text-caption tabular-nums last:border-0"><span className="truncate">{p.name}</span><span>{p.charge == null ? '–' : (p.charge >= 0 ? '+' : '') + p.charge.toFixed(2)}</span><span>{f2(p.min)}</span><span>{f2(p.max)}</span></div>)}
          </div>
          <span className="text-caption text-muted-foreground">charge from grompp on 6.eqnpt.gro · the shortest and longest distance in 8.pull/pullx.xvg, once the cluster made it</span>
        </section>
        <section aria-label="walker report" className="flex flex-col gap-2">
          <Head label="walker report" n={report.walkerRows.length} />
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            {report.walkerRows.map(w => (
              <div key={w.name} className="flex items-center justify-between gap-3 border-b border-border px-3 py-1.5 text-caption last:border-0">
                <span className="truncate">{w.name}</span>
                <span className="flex gap-1">{w.marks.map((m, i) => <span key={i} title={'walker ' + (i + 1) + ': ' + MARK[m].word} aria-label={'walker ' + (i + 1) + ': ' + MARK[m].word} className={cn('grid size-5 place-items-center rounded font-mono text-[11px]', MARK[m].tone)}>{m}</span>)}</span>
              </div>
            ))}
          </div>
          <span className="text-caption text-muted-foreground">x the walker has output · o its run input is ready · – missing · the walkers share one bias (awh-share-multisim), so a single walker can&apos;t be rerun, added or taken out</span>
        </section>
      </div>
      {report.umbrellaRows.length > 0 && (
        <section aria-label="PMF · umbrella" className="flex flex-col gap-2">
          <Head label="PMF · umbrella" n={report.umbrellaRows.length} />
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            {report.umbrellaRows.map(u => <UmbrellaSystem key={u.dir} row={u} onWham={onWham} onResult={onResult} change={change} />)}
          </div>
          <span className="text-caption text-muted-foreground">{readText(report.clusterRead)} · min, at and area with the correction named beside them and the tail at zero, by the Matrix&apos;s own code, at the WHAM job&apos;s temperature · which points count: settings → charts</span>
        </section>
      )}
      <section aria-label="termini" className="flex flex-col gap-2">
        <Head label="termini" n={report.terminiRows.length} />
        {report.terminiRows.some(t => t.odd) && <Status level="warning" word="check">{report.terminiRows.filter(t => t.odd).length} not NH3+/COO-, or a peptide charge off the ions' 0.75 e (a proline start is PRO-NH2+, as the notebook shows)</Status>}
        {report.terminiRows.some(t => t.missing) && <Status level="info" word="note">{report.terminiRows.filter(t => t.missing).length} with no Protein moleculetype in its topology, so no termini to read</Status>}
        <pre className="m-0 overflow-x-auto rounded-xl border border-border bg-background px-3 py-2 text-caption">{report.termini}</pre>
      </section>
      <section aria-label="the summary as text" className="flex flex-col gap-2">
        <Head label="as the notebook prints it" />
        <pre className="m-0 overflow-x-auto rounded-xl border border-border bg-background px-3 py-2 text-caption">{report.summary}</pre>
        <Button size="sm" variant="outline" className="w-fit" onClick={() => void navigator.clipboard?.writeText(report.summary)}>copy the summary</Button>
      </section>
    </div>
  )
}

/** symbuilder · summary (R9): the last build's reports, read when it opens and again when that build changes. */
export function SummaryView({ runs, onAnalyse, onPmf, onWham, onResult }: { runs: BuildRun[]; onAnalyse?: (root: string, template: string) => void; onPmf?: OnPmf; onWham?: OnWham; onResult?: OnResult }) {
  const run = runs[0], [{ pmf }] = useChartPrefs(), [read, setRead] = React.useState<{ key: string; report: BuildReport } | null>(null), [error, setError] = React.useState(''), [turn, again] = React.useReducer((n: number) => n + 1, 0)
  // Read again whenever a system of it changes state, not only when the build ends (the review).
  const key = run ? run.id + ' ' + run.status + ' ' + run.systems.map(s => s.status).join(',') + ' ' + (run.ended ?? '') + ' ' + pmf.from + ' ' + pmf.to : ''
  React.useEffect(() => {
    if (!run) return
    let alive = true
    getJson<BuildReport>('/api/build/runs/' + run.id + '/report?from=' + pmf.from + (pmf.to != null ? '&to=' + pmf.to : '')).then(r => { if (alive) { setRead({ key, report: r }); setError('') } }, e => alive && setError((e as Error).message))
    return () => { alive = false }
  }, [key, turn]) // eslint-disable-line react-hooks/exhaustive-deps -- read again when the build's state changes, keyed by it, or a window is changed
  if (!run) return <p className="m-0 text-control text-muted-foreground">no build yet · its summary, pull and walker reports, umbrella windows and termini come here</p>
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1"><h2 className="m-0 text-title">summary</h2>
        <p className="m-0 text-caption text-muted-foreground">the build of {new Date(run.created).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })} · {run.plan} · read from solutions/{'{method}'}/{'{saccharide}'}/{'{sequence}'}{run.status === 'running' ? ' · still building' : ''}</p></div>
      {onAnalyse && run.systems.some(s => s.status === 'built' || s.status === 'cluster') && (
        <div className="flex flex-wrap items-center gap-2">
          {(['walkers', 'awh'] as const).map(w => { const o = analyseOffer(run.base, w); return <Button key={w} size="sm" variant={w === 'walkers' ? 'default' : 'outline'} onClick={() => onAnalyse(o.root, o.template)}>analyse {ANALYSE[w].label} in set-up</Button> })}
          <span className="text-caption text-muted-foreground">set-up's batch mode, its root this build's solutions/ and a path template by the notebook's names · a preview first; nothing runs until you press run</span>
        </div>
      )}
      {error && <Status level="error">{error}</Status>}
      {read?.key === key ? <SummaryReport report={read.report} onPmf={onPmf} onWham={onWham} onResult={onResult} change={{ run: run.id, read: read.report.clusterRead, onChanged: again }} /> : !error && <p className="m-0 text-caption text-muted-foreground" aria-live="polite">reading the reports…</p>}
    </div>
  )
}
