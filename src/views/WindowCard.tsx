// A built system's umbrella windows, a line each, with what can be done to one (8b): in progress, in the summary, and
// under the system's row in the overview. What a change would do is shown before the press, as the server works it out
// from the files; the press arms it and a second one does it.
import * as React from 'react'
import { ChevronDown } from 'lucide-react'
import { getJson, postJson } from '../api'
import { useChartPrefs } from '../core/chartPrefs'
import { isLow, LIMITS } from '../lib/wham'
import { useArmed } from '../lib/armed'
import { centreText, countText, neighbours, overlapText, readText, windowRows, type RerunAsk, type RerunPreview, type UmbrellaRow } from '../lib/build/windows'
import { cn, sizeText } from '../lib/utils'
import { Button } from '../ui/button'
import { Checkbox } from '../ui/checkbox'
import { Input } from '../ui/input'
import { Field, Label } from '../ui/label'
import { Status } from '../ui/status'
import { ToggleGroup, ToggleGroupItem } from '../ui/toggle-group'
import { FailedWindows, StateMark } from './UmbrellaWindows'

const TH = 'py-1 pr-3 text-left font-normal', TD = 'py-1 pr-3 align-baseline'
const HeadRow = ({ of }: { of: string[] }) => <thead><tr className="text-label uppercase text-muted-foreground">{of.map((h, i) => <th key={i} scope="col" className={TH}>{h}</th>)}</tr></thead>
/** A predicted overlap; one below your threshold says so. */
const Overlap = ({ value, limit }: { value: number; limit: number }) => (isLow(value, limit) ? <Status inline level="error" word="low">{overlapText(value)}</Status> : <>{overlapText(value)}</>)

/** What a rerun would do: the overlaps and the mdp's differences, now and then, and what is moved, prepared and submitted. */
export function RerunFacts({ p, limit = LIMITS.overlap }: { p: RerunPreview; limit?: number }) {
  const facts: [string, string][] = [
    ['moved', p.moved.from + '/ → ' + p.moved.to + '/ · ' + p.moved.files + ' file' + (p.moved.files === 1 ? '' : 's') + ', ' + sizeText(p.moved.size) + ', with its run input'],
    ['starts from', p.start], ['its mdp', p.mdp.from], ['prepared', p.prepared.join(', ')],
    ['untouched', 'every other window\'s folder, and your saved build plan'],
  ]
  return (
    <div className="flex flex-col gap-2 text-caption">
      {p.job && <Status level="warning" word="check">{p.job} · qq is read once more before anything is moved</Status>}
      <div className="grid grid-cols-2 gap-x-5 gap-y-2 max-[1240px]:grid-cols-1">
        <div className="flex min-w-0 flex-col gap-2">
          <table aria-label="predicted overlap" className="tabular-nums"><HeadRow of={['predicted overlap', 'now', 'then']} />
            <tbody>{p.overlaps.map(o => <tr key={o.n} className="border-t border-border/60"><td className={TD}>window {o.n} · {centreText(o.at)} nm</td><td className={TD}><Overlap value={o.now} limit={limit} /></td><td className={TD}><Overlap value={o.then} limit={limit} /></td></tr>)}</tbody></table>
          {p.mdp.changes.length > 0 && <table aria-label="its mdp, what changes" className="tabular-nums"><HeadRow of={['its mdp', 'now', 'then']} />
            <tbody>{p.mdp.changes.map(c => <tr key={c.key} className="border-t border-border/60"><td className={TD}>{c.key}</td><td className={TD}>{c.now ?? 'not set'}</td><td className={cn(TD, 'font-bold')}>{c.then ?? 'not set'}</td></tr>)}</tbody></table>}
          <span className="text-muted-foreground">{p.mdp.changes.length ? p.mdp.same + ' settings stay the same' : 'its mdp stays as it is, all ' + p.mdp.same + ' settings'} · predicted at {p.temp} K</span>
        </div>
        <dl className="m-0 grid grid-cols-[84px_minmax(0,1fr)] content-start gap-x-3 gap-y-1">{facts.map(([k, v]) => <React.Fragment key={k}><dt className="text-muted-foreground">{k}</dt><dd className="m-0 [overflow-wrap:anywhere]">{v}</dd></React.Fragment>)}
          <dt className="text-muted-foreground">{p.submits ? 'submitted for you' : 'to submit'}</dt><dd className="m-0"><pre className="m-0 whitespace-pre-wrap break-all rounded-lg border border-border bg-background px-2 py-1">{p.submit}</pre></dd></dl>
      </div>
      <span className="text-muted-foreground">nothing is deleted{p.submits ? '' : ', and nothing is submitted for you'}</span>
    </div>
  )
}

const WHY: Record<RerunAsk['why'], string> = { same: 'as it was', start: 'from another start frame', values: 'with another k or centre', template: 'after I changed the mdp template' }
const HINT: Record<RerunAsk['why'], string> = {
  same: 'the same start frame, centre and mdp; a new random seed only if its mdp draws one', start: 'the pull\'s frame nearest its centre, or a finished neighbour\'s last frame',
  values: 'its own mdp with these two values; another centre takes the pull\'s frame nearest it', template: 'the template in inputs/ as it is now, with its own centre and k',
}
const num = (t: string) => (t.trim() ? Number(t.trim().replace(',', '.')) : NaN)

/** One window rerun: why, what that would do, and the button, armed on the first press. */
function RerunPanel({ run, row, n, onDone, onClose }: { run: string; row: UmbrellaRow; n: number; onDone: (said: string) => void; onClose: () => void }) {
  const w = row.windows.find(x => x.n === n)!, id = React.useId(), [{ limits }] = useChartPrefs(), [armed, press] = useArmed()
  const [why, setWhy] = React.useState<RerunAsk['why']>('same'), [from, setFrom] = React.useState('pull'), [at, setAt] = React.useState(String(w.at)), [k, setK] = React.useState(String(w.k))
  const [seen, setSeen] = React.useState<{ key: string; p: RerunPreview | null; error: string } | null>(null), [busy, setBusy] = React.useState(false), [failed, setFailed] = React.useState(''), [unread, setUnread] = React.useState(false), [notRunning, setNotRunning] = React.useState(false)
  const ask: RerunAsk = why === 'start' ? { why, from: from === 'pull' ? 'pull' : Number(from) } : why === 'values' ? { why, at: num(at), k: num(k) } : { why }, key = JSON.stringify(ask)
  React.useEffect(() => {
    let alive = true
    const t = setTimeout(() => postJson<RerunPreview>('/api/build/window/preview', { run, dir: row.dir, window: n, ask: JSON.parse(key) }).then(p => alive && setSeen({ key, p, error: '' }), e => alive && setSeen({ key, p: null, error: (e as Error).message })), 250)
    return () => { alive = false; clearTimeout(t) }
  }, [run, row.dir, n, key])
  const ready = seen?.key === key && seen.p
  const go = () => {
    if (!press()) return
    setBusy(true); setFailed('')
    postJson<{ moved: string; submit: string; submitted: string | null }>('/api/build/window/rerun', { run, dir: row.dir, window: n, ask, notRunning }).then(
      r => onDone('window ' + n + ' is prepared again; its last files are in ' + r.moved + ' · ' + (r.submitted ?? 'submit it from the base folder: ' + r.submit)),
      e => { setBusy(false); setFailed((e as Error).message); if ((e as { status?: number }).status === 503) setUnread(true) })
  }
  return (
    <section aria-label={'rerun window ' + n} className="flex flex-col gap-3 rounded-xl border border-border bg-background/60 p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><b className="text-control">rerun window {n}</b><span className="text-caption text-muted-foreground">{centreText(w.at)} nm, k {w.k}</span></div>
      <div className="flex flex-col gap-1">
        <ToggleGroup type="single" size="sm" value={why} disabled={busy} onValueChange={v => v && setWhy(v as RerunAsk['why'])} aria-label={'why window ' + n + ' is rerun'} className="flex-wrap">
          {(Object.keys(WHY) as RerunAsk['why'][]).map(x => <ToggleGroupItem key={x} value={x}>{WHY[x]}</ToggleGroupItem>)}
        </ToggleGroup>
        <span className="text-caption text-muted-foreground">{HINT[why]}</span>
      </div>
      {why === 'start' && <ToggleGroup type="single" size="sm" value={from} disabled={busy} onValueChange={v => v && setFrom(v)} aria-label="its start frame" className="flex-wrap">
        <ToggleGroupItem value="pull">the pull&apos;s, nearest its centre</ToggleGroupItem>
        {neighbours(row.windows, n).map(x => <ToggleGroupItem key={x.n} value={String(x.n)}>window {x.n}&apos;s last</ToggleGroupItem>)}
      </ToggleGroup>}
      {why === 'values' && <div className="flex flex-wrap gap-3">
        <Field className="w-28"><Label htmlFor={id + 'at'}>centre · <span className="normal-case">nm</span></Label><Input id={id + 'at'} size="sm" inputMode="decimal" value={at} disabled={busy} onChange={e => setAt(e.target.value)} /></Field>
        <Field className="w-40"><Label htmlFor={id + 'k'}><span className="normal-case">k · kJ mol⁻¹ nm⁻²</span></Label><Input id={id + 'k'} size="sm" inputMode="decimal" value={k} disabled={busy} onChange={e => setK(e.target.value)} /></Field>
      </div>}
      {seen?.error && seen.key === key ? <Status level="error"><span className="whitespace-pre-wrap">{seen.error}</span></Status>
        : seen?.p ? <div className={cn(!ready && 'opacity-60')}><RerunFacts p={seen.p} limit={limits.overlap} /></div> : <span className="text-caption text-muted-foreground">reading its folder…</span>}
      {failed && <Status level="error"><span className="whitespace-pre-wrap [overflow-wrap:anywhere]">{failed}</span></Status>}
      {unread && <label className="flex items-center gap-2 text-caption"><Checkbox checked={notRunning} disabled={busy} onCheckedChange={v => setNotRunning(v === true)} />window {n} isn&apos;t running: I looked where qq works</label>}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant={armed ? 'destructive' : 'default'} disabled={!ready || busy} onClick={go}>{busy ? 'preparing window ' + n + '…' : armed ? 'press once more: move and prepare window ' + n : 'move and prepare window ' + n}</Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={onClose}>close</Button>
      </div>
    </section>
  )
}

/** What was changed of a window, the oldest first: where its start came from, and its reruns. */
const changesOf = (w: UmbrellaRow['windows'][number]) => [...(w.built?.donor != null && !w.built.last ? ['rebuilt from window ' + w.built.donor + '\'s start'] : []), ...w.said].join(' · ')

/** One system's windows by centre: state, predicted overlap with the next, changes, and a menu each. */
export function WindowCard({ run, row, read, onChanged }: { run: string; row: UmbrellaRow; read: string | null; onChanged: () => void }) {
  const [{ limits }] = useChartPrefs(), next = new Map(windowRows(row.windows, row.temp, limits.overlap).map(r => [r.n, r.next]))
  // One window's menu open at a time, below its line; what a finished change said stays until the next.
  const [open, setOpen] = React.useState<number | null>(null), [act, setAct] = React.useState<number | null>(null), [said, setSaid] = React.useState('')
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <table aria-label={'umbrella windows of ' + row.dir} className="w-full text-caption tabular-nums">
        <HeadRow of={['window', 'centre, nm', 'k', 'state', 'overlap', 'changes', '']} />
        <tbody>{row.windows.map(w => { const x = next.get(w.n); return (
          <React.Fragment key={w.n}>
            <tr className="border-t border-border/60">
              <td className={cn(TD, 'font-bold')}>{w.n}</td><td className={TD}>{centreText(w.at)}</td><td className={TD}>{w.k}</td><td className={TD}><StateMark w={w} /></td>
              <td className={TD}>{x ? <Overlap value={x.overlap} limit={limits.overlap} /> : '–'}</td><td className={cn(TD, 'text-muted-foreground')}>{changesOf(w)}</td>
              <td className="py-0.5 text-right">{w.state !== 'missing' && <Button size="sm" variant="outline" aria-expanded={open === w.n} aria-label={'change window ' + w.n} onClick={() => { setOpen(o => (o === w.n ? null : w.n)); setAct(null) }}>change<ChevronDown /></Button>}</td>
            </tr>
            {open === w.n && <tr><td colSpan={7} className="pb-3">
              {act === w.n ? <RerunPanel run={run} row={row} n={w.n} onClose={() => { setAct(null); setOpen(null) }} onDone={s => { setSaid(s); setAct(null); setOpen(null); onChanged() }} />
                : <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-xl border border-border bg-background/60 p-2"><Button size="sm" variant="outline" onClick={() => { setSaid(''); setAct(w.n) }}>rerun…</Button><span className="text-muted-foreground">as it was, from another start frame, with another k or centre, or after the mdp template changed</span></div>}
            </td></tr>}
          </React.Fragment>
        ) })}</tbody>
      </table>
      {said && <Status level="ok" word="done"><span className="[overflow-wrap:anywhere]">{said}</span></Status>}
      <FailedWindows row={row} />
      <span className="text-caption text-muted-foreground">{countText(row)} · overlap: with the next window by centre, predicted at {row.temp} K · {readText(read)}{row.aside.folders > 0 && ' · replaced: ' + row.aside.folders + ' folder' + (row.aside.folders === 1 ? '' : 's') + ' in 9.us/replaced/, ' + sizeText(row.aside.size) + ', yours to delete'}</span>
    </div>
  )
}

/** The overview: a system's windows by its folder, from the build that made it last. */
export function SystemWindowsCard({ folder }: { folder: string }) {
  const [got, setGot] = React.useState<{ run: string; read: string | null; rows: UmbrellaRow[] } | null>(null), [error, setError] = React.useState(''), [turn, again] = React.useReducer((n: number) => n + 1, 0)
  React.useEffect(() => {
    let alive = true
    getJson<{ run: string; read: string | null; rows: UmbrellaRow[] }>('/api/build/windows?system=' + encodeURIComponent(folder)).then(g => { if (alive) { setGot(g); setError('') } }, e => alive && setError((e as Error).message))
    return () => { alive = false }
  }, [folder, turn])
  if (error) return <Status level="info" word="note">{error}</Status>
  if (!got) return <span className="text-caption text-muted-foreground" aria-live="polite">reading its windows…</span>
  return got.rows[0] ? <WindowCard run={got.run} row={got.rows[0]} read={got.read} onChanged={again} /> : <span className="text-caption text-muted-foreground">no umbrella windows prepared here yet</span>
}
