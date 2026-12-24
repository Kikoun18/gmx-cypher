// What would change in a system gmx-cypher built, against the build plan open now (8c R2): each difference and the first
// step it touches, then stage by stage what would run again. Then the change itself (R3): another system beside it, or in
// its own folder after a second press; one stage done again is the same, without a change.
import * as React from 'react'
import { postJson } from '../api'
import { useArmed } from '../lib/armed'
import { fateText, setAside as moves, stageName, type PlanWord, type StageFate, type StageRow, type SystemComparison } from '../lib/build/compare'
import type { BuildPlan, StageId } from '../lib/build/plan'
import type { Tone } from '../lib/tones'
import { cn, sizeText } from '../lib/utils'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Field, Label } from '../ui/label'
import { Section } from '../ui/separator'
import { Status } from '../ui/status'
import { BuildAgain } from './BuildAgain'
import { useChange } from './useChange'
import { Facts, panel } from './WindowCard'

const TH = 'py-1 pr-4 text-left font-normal', TD = 'py-1 pr-4 align-baseline [overflow-wrap:anywhere]'
const HeadRow = ({ of }: { of: string[] }) => <thead><tr className="text-label uppercase text-muted-foreground">{of.map(h => <th key={h} scope="col" className={TH}>{h}</th>)}</tr></thead>
/** A mark in its hue; a quiet one where nothing happens. */
const Mark = ({ tone, children }: { tone?: Tone; children: React.ReactNode }) => (tone ? <Badge tone={tone} className="whitespace-nowrap">{children}</Badge> : <Badge variant="outline" className="whitespace-nowrap text-muted-foreground">{children}</Badge>)
const WORD: Record<PlanWord, Tone | undefined> = { 'as the plan': 'mint', differs: 'butter', 'not known': undefined }
export const PlanMark = ({ word }: { word: PlanWord }) => <Mark tone={WORD[word]}>{word}</Mark>
const FATE: Record<StageFate['fate'], Tone | undefined> = { stays: undefined, again: 'butter', submit: 'sky', after: 'lilac', aside: 'stone', windows: undefined, todo: undefined }

const files = (s: StageRow) => (s.folder ? s.folder + '/' : s.files + ' files') + ', ' + sizeText(s.size)

const HERE = ['sb', 'min', 'nvt', 'npt'], and = (x: string[]) => x.join(', ').replace(/, ([^,]*)$/, ' and $1')
const HOW = { beside: ['build it beside', 'this system and its results stay as they are'], here: ['change it here', 'what the change replaces moves to replaced/ in its folder'] } as const

/** The change done: a system beside it, the default since this one has results (T403), or here, on the second press. */
function ChangeIt({ c, name, folder, plan, from, onStarted }: { c: SystemComparison; name: string; folder: string; plan: BuildPlan; from?: StageId; onStarted?: () => void }) {
  const id = React.useId(), [how, setHow] = React.useState<keyof typeof HOW>(from ? 'here' : 'beside'), [method, setMethod] = React.useState(c.beside), { busy, send, said } = useChange('/api/build/'), [armed, press] = useArmed(how)
  const gone = c.stages.filter(moves), sb = gone.find(s => s.stage === 'sb'), [of, saccharide, sequence] = name.split('/').slice(-3), first = sb ? 'step ' + sb.from : gone.length ? stageName(gone[0].stage) : '', stay = c.stages.filter(s => !moves(s) && s.fate !== 'todo').map(s => stageName(s.stage)), results = gone.reduce((n, s) => n + s.results, 0)
  const on = plan.stages.filter(s => s.on).map(s => s.id), named = (ids: StageId[], what: (id: string) => boolean) => and(ids.filter(what).map(stageName)), local = (x: string) => x !== 'sb' && HERE.includes(x), later = (x: string) => x === 'walkers' || x === 'us'
  const yours = (ids: StageId[]) => { const now = named(ids, x => x === 'awh' || x === 'pull'), then = named(ids, later); return [now && now + (c.submits ? ': prepared, and submitted for you' : ': prepared, for you to submit'), then && then + (ids.includes('pull') ? ': after the new pull, with go on' : c.submits ? ': prepared, and submitted for you' : ': prepared, for you to submit')].filter(Boolean).join(' · ') || 'nothing' }
  const again = gone.filter(s => s.fate !== 'aside').map(s => s.stage), runs = (steps: string, ids: StageId[]) => [steps, named(ids, local) && named(ids, local) + ', with mdrun on this computer'].filter(Boolean).join(', then ') || 'nothing'
  const go = (body: object) => send('change', { folder, plan, from, how, ...body }, () => onStarted?.())
  return (
    <section aria-label={'change ' + name} className={panel}>
      <b className="text-control">{from ? stageName(from) + ' again' : 'change it'}</b>
      {!from && <div className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-3">{(['beside', 'here'] as const).map(h => (
        <button key={h} type="button" aria-pressed={how === h} disabled={busy} onClick={() => setHow(h)} className={cn('flex flex-col items-start gap-0.5 rounded-xl border px-3 py-2 text-left', how === h ? 'border-ring' : 'border-border hover:bg-accent')}>
          <b>{HOW[h][0]}</b><span className="text-muted-foreground">{HOW[h][1]}{h === 'beside' && ' · recommended'}</span></button>))}</div>}
      {how === 'beside' ? <>
        <div className="flex flex-wrap items-end gap-3"><Field className="w-72"><Label htmlFor={id}>the new system&apos;s method</Label><Input id={id} size="sm" value={method} disabled={busy} onChange={e => setMethod(e.target.value)} /></Field>
          <span className="pb-1 text-muted-foreground">keep hmr and fast as they are: gmx-cypher reads the hydrogen masses and the water from this name</span></div>
        <Facts of={[['built', 'solutions/' + (method.trim() || '…') + '/' + saccharide + '/' + sequence + '/: ' + runs('the solution builder', on)], ['then', yours(on)], ['untouched', of + '/' + saccharide + '/' + sequence + '/, every file of it']]} />
        <div className="flex flex-wrap items-center gap-3"><Button size="sm" disabled={busy || !method.trim()} onClick={() => go({ method: method.trim() })}>build it beside</Button></div>
      </> : !gone.length ? <span className="text-muted-foreground">nothing here would be done again: windows that differ are changed from their own card</span> : <>
        {c.job && <Status level="warning" word="check">{c.job}</Status>}
        {c.stuck && <Status level="error">{c.stuck}</Status>}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(420px,100%),1fr))] gap-x-5 gap-y-3">
          <div className="flex min-w-0 flex-col gap-1"><Section label="set aside, never deleted" />
            <table aria-label="set aside" className="w-full tabular-nums"><tbody>{gone.map(s => <tr key={s.stage} className="border-t border-border/60 first:border-0"><td className={TD}>{files(s)}</td><td className={cn(TD, 'text-muted-foreground')}>→ replaced/{s.folder ?? s.stage}_&lt;date&gt;_&lt;time&gt;/</td></tr>)}</tbody></table>
            <span className="text-muted-foreground">{sizeText(gone.reduce((n, s) => n + s.size, 0))} in all, with build.json as it was · on the same disk: nothing is copied, and it is yours to delete</span></div>
          <div className="flex min-w-0 flex-col gap-1"><Section label="what happens" />
            <Facts of={[['first', 'qq jobs is read: while a job of these stages waits or runs, nothing is moved'], ['runs here', runs(sb ? 'steps ' + sb.from + ' to ' + sb.of + ' of the solution builder' : '', again)], ['then', yours(again)],
              ['stays', [sb && sb.from! > 1 ? 'steps 1 to ' + (sb.from! - 1) : '', ...stay, results ? (results === 1 ? 'the result' : 'the ' + results + ' results') + ' in these folders' : ''].filter(Boolean).join(', ') || 'nothing']]} /></div>
        </div>
        <div className="flex flex-wrap items-center gap-3"><Button size="sm" variant={armed ? 'destructive' : 'outline'} disabled={busy || !!c.stuck} onClick={() => { if (press()) go({ seen: c.seen }) }}>{armed ? 'press once more: set ' + (gone.length === 1 ? 'it' : 'all ' + gone.length) + ' aside and build from ' + first : from ? 'do ' + stageName(from) + ' again' : 'change it here'}</Button>
          <span className="text-muted-foreground">nothing is deleted{!c.submits && ', and nothing is submitted for you'}</span></div>
      </>}
      {said('no job of these stages is running')}
    </section>
  )
}

export function WhatChanges({ name, folder, plan, onStarted }: { name: string; folder: string; plan: BuildPlan; /** Once a build has started from here. */ onStarted?: () => void }) {
  const [c, setC] = React.useState<SystemComparison | null>(null), [error, setError] = React.useState(''), [from, setFrom] = React.useState<StageId>()
  // The button pressed goes with the comparison it was in: the keyboard goes on from the panel.
  const top = React.useRef<HTMLElement>(null), turn = (to?: StageId) => { setC(null); setFrom(to); top.current?.focus() }
  React.useEffect(() => {
    let alive = true
    postJson<SystemComparison>('/api/build/compare/system', { folder, plan, from }).then(x => { if (alive) { setC(x); setError('') } }, e => { if (alive) setError((e as Error).message) })
    return () => { alive = false }
  }, [folder, plan, from])
  const results = c?.stages.filter(moves).reduce((n, s) => n + s.results, 0) ?? 0
  return (
    <section ref={top} tabIndex={-1} aria-label={'what would change in ' + name} className="flex flex-col gap-3 text-caption outline-none">
      <div className="flex flex-col gap-0.5"><b className="text-control">what would change</b>
        <span className="text-muted-foreground">{name} {from ? <> · {stageName(from)} again and what comes of it, by its own plan and the input files as they are now · <button type="button" className="underline underline-offset-2 hover:text-foreground" onClick={() => turn()}>against the build plan again</button></> : <> · against the build plan open now, <b>{plan.name}</b></>}</span></div>
      {error && <Status level="error">{error}</Status>}
      {!c ? !error && <span className="text-muted-foreground">reading its record and its input files…</span> : <>
        {c.differs.length > 0 ? <>
          <Section label="differences" />
          <table aria-label="differences" className="w-full tabular-nums"><HeadRow of={['what', 'made with', from ? 'now' : 'the plan now', 'first step it touches']} />
            <tbody>{c.differs.map(d => <tr key={d.what} className="border-t border-border/60"><td className={cn(TD, 'font-bold')}>{d.what}</td><td className={TD}>{d.was}</td><td className={cn(TD, 'font-bold')}>{d.now}</td><td className={TD}>{d.step}</td></tr>)}</tbody></table>
        </> : c.word === 'as the plan' && <Status level="ok" word="as the plan">every value and every input file, by SHA-256</Status>}
        {c.unknown.length > 0 && <Status level="warning" word={'not\u00a0known'}>what its steps read of these was not recorded, so whether they changed since can&apos;t be said: {c.unknown.join(', ')}</Status>}
        {c.nothing.length > 0 && <span className="text-muted-foreground">also different, and no step is done again for it: {c.nothing.join(' · ')}</span>}
        <span className="text-muted-foreground">the force field is compared by its name only: a file edited in it isn&apos;t noticed</span>
        <Section label="stage by stage" />
        <table aria-label="stage by stage" className="w-full tabular-nums"><HeadRow of={['stage', 'what would happen', 'why', 'set aside', 'ran on the cluster', '']} />
          <tbody>{c.stages.flatMap(s => [...(s.from && s.from > 1 ? [{ ...s, fate: 'stays' as const, kept: s.from - 1 }] : []), { ...s, kept: 0 }]).map(s => (
            <tr key={s.stage + s.fate} className={cn('border-t border-border/60', !moves(s) && 'text-muted-foreground')}>
              <td className={cn(TD, 'whitespace-nowrap', moves(s) && 'font-bold')}>{s.folder ?? stageName(s.stage)}</td>
              <td className={TD}><Mark tone={FATE[s.fate]}>{s.kept ? (s.kept > 1 ? 'steps 1 to ' + s.kept + ' stay' : 'step 1 stays') : fateText(s)}</Mark></td>
              <td className={cn(TD, 'text-muted-foreground')}>{s.kept ? '' : s.why}</td>
              <td className={TD}>{moves(s) ? files(s) : '–'}</td>
              <td className={TD}>{s.ran ?? '–'}</td>
              <td className={TD}>{s.fate !== 'todo' && !s.kept && s.stage !== from && <Button size="sm" variant="outline" aria-label={'do ' + stageName(s.stage) + ' of ' + name + ' again'} onClick={() => turn(s.stage)}>again…</Button>}</td>
            </tr>))}</tbody></table>
        {results > 0 && <span className="text-muted-foreground">{results === 1 ? 'one result in these folders stays where it is, and would be out of date' : results + ' results in these folders stay where they are, and would be out of date'}</span>}
        {(from || c.differs.length > 0) && <ChangeIt key={(from ?? '') + c.beside} c={c} name={name} folder={folder} plan={plan} from={from} onStarted={onStarted} />}
        <BuildAgain name={name} folder={folder} onStarted={onStarted} />
      </>}
    </section>
  )
}
