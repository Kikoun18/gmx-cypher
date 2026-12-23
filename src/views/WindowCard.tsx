// A built system's umbrella windows, a line each, with what can be done to one (8b): in progress, in the summary, and
// under the system's row in the overview. What a change would do is shown before the press, as the server works it out
// from the files; the press arms it and a second one does it.
import * as React from 'react'
import { ChevronDown } from 'lucide-react'
import { getJson, postJson } from '../api'
import { useChartPrefs } from '../core/chartPrefs'
import { isLow, LIMITS } from '../lib/wham'
import { useArmed } from '../lib/armed'
import { centreText, countText, neighbours, offers, overlapIn, overlapText, readText, type AddAsk, type AddPreview, type RerunAsk, type RerunPreview, type UmbrellaRow } from '../lib/build/windows'
import { cn, sizeText } from '../lib/utils'
import { Button } from '../ui/button'
import { Checkbox } from '../ui/checkbox'
import { Input } from '../ui/input'
import { Field, Label } from '../ui/label'
import { Status } from '../ui/status'
import { ToggleGroup, ToggleGroupItem } from '../ui/toggle-group'
import type { OnGraph } from './FreeEnergy'
import type { OnWham } from './Summary'
import { FailedWindows, StateMark, WhamOffer } from './UmbrellaWindows'
import { PredictedOverlap } from './Windows'

const TH = 'py-1 pr-3 text-left font-normal', TD = 'py-1 pr-3 align-baseline'
const HeadRow = ({ of }: { of: string[] }) => <thead><tr className="text-label uppercase text-muted-foreground">{of.map((h, i) => <th key={i} scope="col" className={TH}>{h}</th>)}</tr></thead>
/** A predicted overlap; one below your threshold says so. */
const Overlap = ({ value, limit }: { value: number; limit: number }) => (isLow(value, limit) ? <Status inline level="error" word="low">{overlapText(value)}</Status> : <>{overlapText(value)}</>)

/** Two mdps' settings that differ, side by side. */
const Changes = ({ name, of, changes }: { name: string; of: string[]; changes: RerunPreview['mdp']['changes'] }) => (
  <table aria-label={name} className="tabular-nums"><HeadRow of={of} />
    <tbody>{changes.map(c => <tr key={c.key} className="border-t border-border/60"><td className={TD}>{c.key}</td><td className={TD}>{c.now ?? 'not set'}</td><td className={cn(TD, 'font-bold')}>{c.then ?? 'not set'}</td></tr>)}</tbody></table>
)
/** What a press would do, a line each, and the submit line. */
const Facts = ({ of, p }: { of: [string, string][]; p: { submit: string; submits: boolean } }) => (
  <dl className="m-0 grid grid-cols-[84px_minmax(0,1fr)] content-start gap-x-3 gap-y-1">{of.map(([k, v]) => <React.Fragment key={k}><dt className="text-muted-foreground">{k}</dt><dd className="m-0 [overflow-wrap:anywhere]">{v}</dd></React.Fragment>)}
    <dt className="text-muted-foreground">{p.submits ? 'submitted for you' : 'to submit'}</dt><dd className="m-0"><pre className="m-0 whitespace-pre-wrap break-all rounded-lg border border-border bg-background px-2 py-1">{p.submit}</pre></dd></dl>
)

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
          {p.mdp.changes.length > 0 && <Changes name="its mdp, what changes" of={['its mdp', 'now', 'then']} changes={p.mdp.changes} />}
          <span className="text-muted-foreground">{p.mdp.changes.length ? p.mdp.same + ' settings stay the same' : 'its mdp stays as it is, all ' + p.mdp.same + ' settings'} · predicted at {p.temp} K</span>
        </div>
        <Facts of={facts} p={p} />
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
/** The preview of what is asked, read 0.25 s after the last change; `now`: whether it answers what is asked at this moment. Null: nothing to ask yet. */
function usePreview<P>(path: string, body: object | null) {
  const key = JSON.stringify(body), [seen, setSeen] = React.useState<{ key: string; p: P | null; error: string } | null>(null)
  React.useEffect(() => {
    if (key === 'null') return
    let alive = true
    const t = setTimeout(() => postJson<P>('/api/build/window/' + path, JSON.parse(key)).then(p => alive && setSeen({ key, p, error: '' }), e => alive && setSeen({ key, p: null, error: (e as Error).message })), 250)
    return () => { alive = false; clearTimeout(t) }
  }, [path, key])
  return { p: seen?.p ?? null, now: seen?.key === key, error: seen?.key === key ? seen.error : '' }
}
/** One change sent: busy, why it was refused, and, once qq gave no answer, your word that the window isn't running. */
function useChange() {
  const [busy, setBusy] = React.useState(false), [failed, setFailed] = React.useState(''), [unread, setUnread] = React.useState(false), [notRunning, setNotRunning] = React.useState(false)
  const send = <T,>(path: string, body: object, then: (r: T) => void) => {
    setBusy(true); setFailed('')
    postJson<T>('/api/build/window/' + path, { ...body, notRunning }).then(r => { setBusy(false); setUnread(false); setNotRunning(false); then(r) }, e => { setBusy(false); setFailed((e as Error).message); if ((e as { status?: number }).status === 503) setUnread(true) })
  }
  const said = (n: number) => <>
    {failed && <Status level="error"><span className="whitespace-pre-wrap [overflow-wrap:anywhere]">{failed}</span></Status>}
    {unread && <label className="flex items-center gap-2 text-caption"><Checkbox checked={notRunning} disabled={busy} onCheckedChange={v => setNotRunning(v === true)} />window {n} isn&apos;t running: I looked where qq works</label>}
  </>
  return { busy, send, said }
}
interface Prepared { submit: string; submitted: string | null }
const next = (r: Prepared) => r.submitted ?? 'submit it from the base folder: ' + r.submit
const panel = 'flex flex-col gap-3 rounded-xl border border-border bg-background/60 p-3'

/** A centre and a k, as typed. */
function Values({ at, k, setAt, setK, disabled }: { at: string; k: string; setAt: (v: string) => void; setK: (v: string) => void; disabled: boolean }) {
  const id = React.useId()
  return (
    <div className="flex flex-wrap gap-3">
      <Field className="w-28"><Label htmlFor={id + 'at'}>centre · <span className="normal-case">nm</span></Label><Input id={id + 'at'} size="sm" inputMode="decimal" value={at} disabled={disabled} onChange={e => setAt(e.target.value)} /></Field>
      <Field className="w-40"><Label htmlFor={id + 'k'}><span className="normal-case">k · kJ mol⁻¹ nm⁻²</span></Label><Input id={id + 'k'} size="sm" inputMode="decimal" value={k} disabled={disabled} onChange={e => setK(e.target.value)} /></Field>
    </div>
  )
}

/** One window rerun: why, what that would do, and the button, armed on the first press. */
function RerunPanel({ run, row, n, onDone, onClose }: { run: string; row: UmbrellaRow; n: number; onDone: (said: string) => void; onClose: () => void }) {
  const w = row.windows.find(x => x.n === n)!, [{ limits }] = useChartPrefs(), { busy, send, said } = useChange()
  const [why, setWhy] = React.useState<RerunAsk['why']>('same'), [from, setFrom] = React.useState('pull'), [at, setAt] = React.useState(String(w.at)), [k, setK] = React.useState(String(w.k))
  const ask: RerunAsk = why === 'start' ? { why, from: from === 'pull' ? 'pull' : Number(from) } : why === 'values' ? { why, at: num(at), k: num(k) } : { why }, body = { run, dir: row.dir, window: n, ask }, as = why === 'values' && num(at) === w.at && num(k) === w.k, seen = usePreview<RerunPreview>('preview', as ? null : body), [armed, press] = useArmed(JSON.stringify(ask))
  const go = () => { if (press()) send<Prepared & { moved: string }>('rerun', body, r => onDone('window ' + n + ' is prepared again; its last files are in ' + r.moved + ' · ' + next(r))) }
  return (
    <section aria-label={'rerun window ' + n} className={panel}>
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
      {why === 'values' && <Values at={at} k={k} setAt={setAt} setK={setK} disabled={busy} />}
      {as ? <span className="text-caption text-muted-foreground">type another centre or another k</span>
        : seen.error ? <Status level="error"><span className="whitespace-pre-wrap">{seen.error}</span></Status>
        : seen.p ? <div className={cn(!seen.now && 'opacity-60')}><RerunFacts p={seen.p} limit={limits.overlap} /></div> : <span className="text-caption text-muted-foreground">reading its folder…</span>}
      {said(n)}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant={armed ? 'destructive' : 'default'} disabled={!seen.now || !seen.p || busy} onClick={go}>{busy ? 'preparing window ' + n + '…' : armed ? 'press once more: move and prepare window ' + n : 'move and prepare window ' + n}</Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={onClose}>close</Button>
      </div>
    </section>
  )
}

/** Where an overlap comes from, in a word: the predicted curves, WHAM's histograms, or one of each. */
const FROM = { both: 'sampled', one: 'half sampled' } as const
const source = (s: 'both' | 'one' | null) => (s ? FROM[s] : 'predicted')

/** What adding a window would do: its start frame, its mdp and how the neighbours' differ from it, what is prepared, the submit line. */
export function AddFacts({ p, onTake }: { p: AddPreview; onTake?: (mdp: number | null) => void }) {
  const facts: [string, string][] = [['starts from', p.start], ['its mdp', p.mdp.from], ['prepared', '9.us/' + p.window.n + '/: ' + p.prepared.join(', ')], ['untouched', 'every other window\'s folder, and your saved build plan']]
  return (
    <div className="flex flex-col gap-2 text-caption">
      {p.mdp.differs.map(d => <div key={d.n} className="flex flex-col items-start gap-1">
        <Status level="warning" word="check">window {d.n} has other settings than this one would</Status>
        <Changes name={'settings of window ' + d.n + ' that differ'} of={['setting', 'window ' + d.n, 'this window']} changes={d.changes} />
        {onTake && <Button size="sm" variant="outline" onClick={() => onTake(d.n)}>take window {d.n}&apos;s settings instead</Button>}
      </div>)}
      {!p.mdp.from.startsWith('inputs/') && onTake && <Button size="sm" variant="outline" className="w-fit" onClick={() => onTake(null)}>take the template&apos;s settings instead</Button>}
      <Facts of={facts} p={p} />
    </div>
  )
}

/** A window added: where the overlap is low one is offered; a centre and a k, the overlap with both neighbours as they are typed, what is prepared. */
export function AddPanel({ run, row, onDone, onClose }: { run: string; row: UmbrellaRow; onDone: (said: string) => void; onClose: () => void }) {
  const [{ limits }] = useChartPrefs(), low = offers(row.windows, row.temp, limits.overlap, row.sampled), { busy, send, said } = useChange()
  const [at, setAt] = React.useState(low[0] ? String(low[0].at) : ''), [k, setK] = React.useState(String(low[0]?.k ?? row.windows[0].k)), [mdp, setMdp] = React.useState<number | null>(null)
  const typed = { n: 0, at: num(at), k: num(k) }, usable = typed.at > 0 && typed.k > 0, ask: AddAsk = { at: typed.at, k: typed.k, ...(mdp != null ? { mdp } : {}) }, body = { run, dir: row.dir, ask }, seen = usePreview<AddPreview>('preview-add', usable ? body : null)
  const all = React.useMemo(() => [...row.windows, ...(usable ? [{ n: 0, at: typed.at, k: typed.k }] : [])], [row.windows, usable, typed.at, typed.k]), by = usable ? neighbours(all, 0).map(x => ({ ...x, ...overlapIn(typed, x, row.temp, row.sampled) })) : []
  const n = seen.p?.window.n
  return (
    <section aria-label="add a window" className={panel}>
      <div className="flex flex-col"><b className="text-control">add a window</b><span className="text-caption text-muted-foreground">{n ? 'it will be window ' + n + ', in 9.us/' + n + '/: no other window\'s number changes' : 'the others keep their numbers'}</span></div>
      {low.length > 0 && <div className="flex flex-col items-start gap-1 text-caption">
        <span className="text-muted-foreground">offered where two neighbours overlap below {limits.overlap}: the centre whose overlaps with both are equal, with the smaller k of the two</span>
        <span className="flex flex-wrap gap-1.5">{low.map(o => <Button key={o.a} size="sm" variant="outline" disabled={busy} aria-pressed={typed.at === o.at && typed.k === o.k} onClick={() => { setAt(String(o.at)); setK(String(o.k)); setMdp(null) }}><b>{centreText(o.at)} nm, k {o.k}</b>between {o.a} and {o.b}: {overlapText(o.overlap)} {source(o.sampled)}</Button>)}</span>
      </div>}
      <Values at={at} k={k} setAt={v => { setAt(v); setMdp(null) }} setK={setK} disabled={busy} />
      {by.length > 0 && <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-caption" aria-live="polite">{by.map(x => <span key={x.n} className="inline-flex items-baseline gap-1.5"><Overlap value={x.overlap} limit={limits.overlap} /><span className="text-muted-foreground">with window {x.n}, {centreText(x.at)} nm, {source(x.sampled)}</span></span>)}</span>}
      {by.some(x => x.sampled) && <span className="text-caption text-muted-foreground">half sampled: this window&apos;s predicted curve against its neighbour&apos;s histogram, as WHAM read it</span>}
      {usable && <PredictedOverlap windows={all} temp={row.temp} limit={limits.overlap} fresh={0} />}
      {!usable ? <span className="text-caption text-muted-foreground">type a centre and a k, both above 0</span>
        : seen.error ? <Status level="error"><span className="whitespace-pre-wrap">{seen.error}</span></Status>
        : seen.p ? <div className={cn(!seen.now && 'opacity-60')}><AddFacts p={seen.p} onTake={busy ? undefined : setMdp} /></div> : <span className="text-caption text-muted-foreground">reading the system&apos;s folder…</span>}
      {said(n ?? 0)}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={!seen.now || !seen.p || busy} onClick={() => send<Prepared & { window: number }>('add', body, r => onDone('window ' + r.window + ' is added and prepared · ' + next(r)))}>{busy ? 'preparing it…' : 'add window' + (n ? ' ' + n : '')}</Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={onClose}>close</Button>
        {seen.p && !seen.p.submits && <span className="text-caption text-muted-foreground">nothing is submitted for you</span>}
      </div>
    </section>
  )
}

/** A window's menu: rerun it, leave it out of WHAM (or put it back there), take it out, each with what it does. */
function Menu({ run, row, w, onRerun, onDone }: { run: string; row: UmbrellaRow; w: UmbrellaRow['windows'][number]; onRerun: () => void; onDone: (said: string) => void }) {
  const [armed, press] = useArmed(), { busy, send, said } = useChange(), body = { run, dir: row.dir, window: w.n }, line = 'flex flex-wrap items-baseline gap-x-3 gap-y-1', why = 'min-w-0 flex-1 basis-60 text-muted-foreground'
  return (
    <div role="group" aria-label={'change window ' + w.n} className={cn(panel, 'gap-2')}>
      <div className={line}><Button size="sm" variant="outline" disabled={busy} onClick={onRerun}>rerun…</Button><span className={why}>as it was, from another start frame, with another k or centre, or after the mdp template changed</span></div>
      <div className={line}>{w.leftOut
        ? <><Button size="sm" variant="outline" disabled={busy} onClick={() => send('put-back', body, () => onDone('window ' + w.n + ' is ticked in set-up\'s WHAM again'))}>put it back in WHAM</Button><span className={why}>its files never moved</span></>
        : <><Button size="sm" variant="outline" disabled={busy} onClick={() => send('leave-out', body, () => onDone('window ' + w.n + ' is left out of set-up\'s WHAM; nothing moved'))}>leave it out of WHAM</Button><span className={why}>its files stay where they are; set-up names it, unticked</span></>}</div>
      <div className={line}><Button size="sm" variant="destructive" disabled={busy || row.windows.length < 2} onClick={() => { if (press()) send<{ moved: string }>('take-out', body, r => onDone('window ' + w.n + ' is taken out: its folder is ' + r.moved)) }}>{busy ? 'reading qq…' : armed ? 'press once more: take out window ' + w.n : 'take it out'}</Button><span className={why}>{row.windows.length < 2 ? 'it is the only one left' : 'its folder moves to 9.us/removed/, and this system\'s plan is without it; its number is not given again; it can be put back'}</span></div>
      {said(w.n)}
    </div>
  )
}

/** What was changed of a window, the oldest first: where its start came from, and what was done to it on the page. */
const changesOf = (w: UmbrellaRow['windows'][number]) => [...(w.built?.donor != null && !w.built.last ? ['rebuilt from window ' + w.built.donor + '\'s start'] : []), ...w.said].join(' · ')

/** One system's windows by centre: state, overlap with the next, changes, and a menu each; a window added; those taken out, to put back. */
export function WindowCard({ run, row, read, onChanged }: { run: string; row: UmbrellaRow; read: string | null; onChanged: () => void }) {
  const [{ limits }] = useChartPrefs(), { busy, send, said: refused } = useChange()
  // One window's menu open at a time, below its line, or the one added (0); what a finished change said stays until the next.
  const [open, setOpen] = React.useState<number | null>(null), [act, setAct] = React.useState(false), [said, setSaid] = React.useState('')
  const show = (n: number | null) => { setOpen(n); setAct(false); if (n != null) setSaid('') }, done = (s: string) => { setSaid(s); show(null); onChanged() }
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <table aria-label={'umbrella windows of ' + row.dir} className="w-full text-caption tabular-nums">
        <HeadRow of={['window', 'centre, nm', 'k', 'state', 'overlap', 'changes', '']} />
        <tbody>{row.windows.map((w, i) => { const y = row.windows[i + 1], o = y && overlapIn(w, y, row.temp, row.sampled), changes = changesOf(w); return (
          <React.Fragment key={w.n}>
            <tr className="border-t border-border/60">
              <td className={cn(TD, 'font-bold')}>{w.n}</td><td className={TD}>{centreText(w.at)}</td><td className={TD}>{w.k}</td><td className={TD}><StateMark w={w} /></td>
              <td className={TD}>{o ? <><Overlap value={o.overlap} limit={limits.overlap} />{o.sampled && <span className="text-muted-foreground"> {source(o.sampled)}</span>}</> : '–'}</td>
              <td className={cn(TD, 'text-muted-foreground')}>{w.leftOut && <Status inline level="info" word="left out of WHAM" className="mr-2" />}{changes}</td>
              <td className="py-0.5 text-right">{w.state !== 'missing' && <Button size="sm" variant="outline" aria-expanded={open === w.n} aria-label={'change window ' + w.n} onClick={() => show(open === w.n ? null : w.n)}>change<ChevronDown /></Button>}</td>
            </tr>
            {open === w.n && <tr><td colSpan={7} className="pb-3">
              {act ? <RerunPanel run={run} row={row} n={w.n} onClose={() => show(null)} onDone={done} /> : <Menu run={run} row={row} w={w} onRerun={() => setAct(true)} onDone={done} />}
            </td></tr>}
          </React.Fragment>
        ) })}</tbody>
      </table>
      {row.removed.map(r => <span key={r.n} className="flex flex-wrap items-center gap-2 text-caption"><span className="text-muted-foreground">window {r.n}, {centreText(r.at)} nm, k {r.k}: {r.said}</span><Button size="sm" variant="outline" disabled={busy} aria-label={'put back window ' + r.n} onClick={() => { setSaid(''); send('put-back', { run, dir: row.dir, window: r.n }, () => done('window ' + r.n + ' is put back, with its folder as it was')) }}>put back</Button></span>)}
      {refused(0)}
      {open === 0 ? <AddPanel run={run} row={row} onClose={() => show(null)} onDone={done} /> : <Button size="sm" variant="outline" className="w-fit" onClick={() => show(0)}>add a window…</Button>}
      {said && <Status level="ok" word="done"><span className="[overflow-wrap:anywhere]">{said}</span></Status>}
      <FailedWindows row={row} />
      <span className="text-caption text-muted-foreground">{countText(row)} · overlap: with the next window by centre, predicted at {row.temp} K{row.sampled ? '; sampled: by the histograms of the newest WHAM result' : ''} · {readText(read)}{row.aside.folders > 0 && ' · replaced or taken out: ' + row.aside.folders + ' folder' + (row.aside.folders === 1 ? '' : 's') + ' in 9.us/, ' + sizeText(row.aside.size) + ', yours to delete'}</span>
    </div>
  )
}

/** The overview: a system's windows by its folder, from the build that made it last. */
export function SystemWindowsCard({ folder, onWham, onGraph }: { folder: string; onWham?: OnWham; onGraph?: OnGraph }) {
  const [got, setGot] = React.useState<{ run: string; read: string | null; rows: UmbrellaRow[] } | null>(null), [error, setError] = React.useState(''), [turn, again] = React.useReducer((n: number) => n + 1, 0)
  React.useEffect(() => {
    let alive = true
    getJson<{ run: string; read: string | null; rows: UmbrellaRow[] }>('/api/build/windows?system=' + encodeURIComponent(folder)).then(g => { if (alive) { setGot(g); setError('') } }, e => alive && setError((e as Error).message))
    return () => { alive = false }
  }, [folder, turn])
  if (error) return <Status level="info" word="note">{error}</Status>
  if (!got) return <span className="text-caption text-muted-foreground" aria-live="polite">reading its windows…</span>
  return got.rows[0] ? <div className="flex flex-col gap-3"><WhamOffer row={got.rows[0]} onWham={onWham} onGraph={onGraph} /><WindowCard run={got.run} row={got.rows[0]} read={got.read} onChanged={again} /></div> : <span className="text-caption text-muted-foreground">no umbrella windows prepared here yet</span>
}
