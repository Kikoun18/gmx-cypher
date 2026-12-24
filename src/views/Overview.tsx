import * as React from 'react'
import { RefreshCw, TriangleAlert, X } from 'lucide-react'
import { postJson } from '../api'
import type { JobState } from '../lib/cluster'
import { firstOf, groupsOf, groupText, OVERVIEW_TEMPLATE, overviewRows, rowCell, stagesText, toSend, type OverviewJob, type OverviewListing, type OverviewRow, type StageMark, type ToSend } from '../lib/build/overview'
import { METHODS, type PmfKind } from '../lib/displayName'
import { cn } from '../lib/utils'
import { Alert, AlertDescription, AlertTitle } from '../ui/alert'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Field, FieldHint, Label } from '../ui/label'
import { Section } from '../ui/separator'
import { Status } from '../ui/status'
import { ToggleGroup, ToggleGroupItem } from '../ui/toggle-group'
import { LENGTHS } from '../lib/build/syscheck'
import { ANALYSE, ANALYSE_BELOW, overviewOffer, type AnalyseWhat } from '../lib/build/analyse'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select'
import { CellGrid } from './CellGrid'
import { FreeEnergyCard, type OnGraph } from './FreeEnergy'
import { SendMany } from './SendMany'
import type { OnWham } from './Summary'
import type { Besides, PlanWord } from '../lib/build/compare'
import { VARIANTS, variantKey, variantName, type BuildPlan } from '../lib/build/plan'
import { PlanMark, WhatChanges } from './WhatChanges'
import { SystemWindowsCard } from './WindowCard'

/** What POST /api/build/overview answers (server/overview.ts): the listing, and the cluster's jobs as last read. */
export interface OverviewAnswer extends OverviewListing { read: string | null; jobs: OverviewJob[] }
/** What POST /api/build/overview/check answers (server/syscheck.ts): its report's place in the base folder and each system's findings. */
export interface CheckAnswer { log: string; systems: { rel: string; findings: string[] }[] }
/** Each built system against the build plan open now (8c R2), by its path below the root; why there is none. */
export interface AgainstPlan { plan: BuildPlan; words: Record<string, { word: PlanWord; text: string } | null>; /** Against the first built here of its group (8d R4). */ besides?: Record<string, Besides | null>; error: string }
/** The check as the page holds it: running, its answer, or why it gave none. */
export interface CheckState { busy: boolean; answer: CheckAnswer | null; error: string; run: (rels: string[]) => void }

// The marks in the strong inks (3:1 against the card), squares so they are not read as a status's dot.
const MARK: Record<StageMark['state'], string> = { done: 'bg-mint-strong', started: 'bg-butter-strong', none: 'border border-muted-foreground' }
const UNPLANNED = 'border border-dashed border-muted-foreground opacity-60'
const markWord = (s: StageMark) => (!s.planned && s.state === 'none' ? 'not in its plan' : s.state === 'done' ? 'done' : s.state === 'started' ? 'started, no ' + (s.id === 'sb' ? '3.salted.gro' : '.gro') + ' yet' : s.id === 'sb' ? 'none of its files' : 'no folder')
const hm = (iso: string) => new Date(iso).toTimeString().slice(0, 5)

/** A job's state as a mark: its hue, or for a failed job the status component's error (T241). */
const JobMark = ({ id, state, where }: { id: string; state: JobState; where: string }) => (state.failed
  ? <Status inline level="error" word={state.word}>{id + ' · ' + where}</Status>
  : <span className="inline-flex items-center gap-1"><Badge tone={state.tone}>{state.word}</Badge><span className="tabular-nums">{id}</span><span className="text-muted-foreground">{where}</span></span>)

/** A row's stages as eight marks, the solution builder first, each said in words to a screen reader and on hover. */
function StageMarks({ row }: { row: OverviewRow }) {
  return (
    <span className="flex flex-col items-start gap-1">
      <span className="flex gap-0.5">{row.stages.map(s => {
        const text = s.folder + ': ' + markWord(s) + (s.of != null ? ' (' + s.done + ' of ' + s.of + ')' : '')
        return <span key={s.id} role="img" aria-label={text} title={text} className={cn('size-3.5 rounded-[3px]', !s.planned && s.state === 'none' ? UNPLANNED : MARK[s.state])} />
      })}</span>
      <span className="whitespace-nowrap text-muted-foreground">{stagesText(row)}</span>
    </span>
  )
}

/** A row's findings in words: what is missing (the overview's), then the check's when it has run (R2b); last, the windows' folders its plan doesn't have (T356). */
function Findings({ row, checked }: { row: OverviewRow; checked: string[] | null }) {
  const all = [...row.long, ...(checked ?? row.findings)], extra = row.notInPlan.length > 0 && <Status inline level="info" word="not in the plan">{row.notInPlan.join(', ')}</Status>
  if (!all.length && !extra) return checked ? <Status inline level="ok" word="checked">nothing found</Status> : <span className="text-muted-foreground">–</span>
  return <span className="flex flex-col gap-0.5">{all.map(f => <Status key={f} inline level="warning" word={row.findings.includes(f) ? 'missing' : 'check'}>{f}</Status>)}{extra}</span>
}

/** A row's variant, by its record; of a system found, what its name says of it. */
function VariantMark({ of }: { of: OverviewRow['variant'] }) {
  if (!of) return <span className="text-muted-foreground">variant not known</span>
  const v = VARIANTS.find(x => variantKey(x) === of.key)!, name = variantName(v)
  return of.by === 'record' ? <Badge tone={v.hmr ? 'sky' : undefined}>{name}</Badge> : <span className="text-muted-foreground">{name}, by its name</span>
}
/** What else differs from the first of its group, or that nothing else does; what isn't known is said. */
const Also = ({ of, found }: { of?: Besides | null; found: boolean }) => (!of || (!of.differs.length && !of.unknown.length) ? <span className="text-muted-foreground">{found ? 'not known' : '–'}</span>
  : <span className="flex flex-col gap-0.5">{of.differs.map(d => <span key={d} className="break-words">{d}</span>)}{of.unknown.length > 0 && <span className="text-muted-foreground">not known: {of.unknown.join(', ')}</span>}</span>)

/** What a group's heading says of it: that nothing else differs, only when that is known of each, or which one the rows are compared with. */
function groupSaid(rows: OverviewRow[], besides: Record<string, Besides | null>): string {
  const of = rows.flatMap(r => besides[r.rel] ?? [])
  if (!of.length) return ''
  if (of.some(b => b.differs.length || b.unknown.length)) return ' · compared with ' + of[0].from
  return ' · nothing else differs' + (of.some(b => b.todo) ? ' so far' : '') + (rows.some(r => r.origin === 'found') ? ' between those built here' : '')
}

/** The rows the grid shows, in a table, a system's variants together: system, repeat, origin, stages, cluster jobs, PMFs found, what is missing. */
export function OverviewTable({ rows, root, read, checked = null, against = null, onGraph, onWham, onBuild, onAnalyse, onSend }: { rows: OverviewRow[]; /** The newest PMFs of these into the vault (8a R4). */ onSend?: (rows: OverviewRow[]) => void; /** These systems in batch (8d R4). */ onAnalyse?: (rels: string[]) => void; against?: AgainstPlan | null; onBuild?: () => void; onGraph?: OnGraph; onWham?: OnWham; /** The folder the rows' paths are below. */ root: string; read: string | null
  /** The check's findings by system (R2b): the overview's, then the run inputs'; a system checked shows them in place of the overview's. */
  checked?: Map<string, string[]> | null }) {
  // One system's free-energy card (R5a), under its row.
  const [open, setOpen] = React.useState<string | null>(null)
  // One built system's umbrella windows (8b), under its row too.
  const [windows, setWindows] = React.useState<string | null>(null)
  // What would change in one built system (8c R2), under its row too.
  const [changes, setChanges] = React.useState<string | null>(null)
  // One group's free energies, a method each, under its heading (8d R4).
  const [several, setSeveral] = React.useState<string | null>(null)
  // By its method, or its path where two have one.
  const groups = groupsOf(rows).map(g => ({ ...g, name: (r: OverviewRow) => (g.rows.some(x => x !== r && x.method === r.method) ? r.rel : r.method) })), besides = against?.besides ?? {}, also = rows.some(r => besides[r.rel])
  const columns = ['system', 'repeat', 'origin', ...(also ? ['also different'] : []), ...(against ? ['plan'] : []), 'stages', 'cluster', 'PMFs', 'findings'], wide = columns.length
  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table aria-label="systems" className="w-full text-caption">
          <thead><tr className="border-b border-border text-left text-label uppercase text-muted-foreground">{columns.map(h => <th key={h} scope="col" className="px-2.5 py-1.5 font-normal">{h}</th>)}</tr></thead>
          {groups.map(({ key, rows, name }) => <tbody key={key} className="border-t border-border first-of-type:border-t-0">
            <tr className="border-b border-border bg-muted/40"><th scope="rowgroup" colSpan={wide} className="px-2.5 py-1.5 text-left font-normal">
              <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1"><b>{key}</b><span className="text-muted-foreground">{groupText(rows)}{groupSaid(rows, besides)}</span>
                {rows.length > 1 && <span className="flex flex-wrap gap-2">
                  {onAnalyse && <Button size="sm" variant="outline" aria-label={'analyse these ' + rows.length + ' of ' + key} onClick={() => onAnalyse(rows.map(r => r.rel))}>analyse these {rows.length}</Button>}
                  {rows.filter(r => r.pmfs.length).length > 1 && <Button size="sm" variant="outline" aria-expanded={several === key} aria-label={'free energy of these ' + rows.length + ' of ' + key} onClick={() => setSeveral(o => (o === key ? null : key))}>free energy of these {rows.length}</Button>}
                </span>}</span></th></tr>
            {several === key && <tr className="border-b border-border bg-muted/40"><td colSpan={wide} className="px-3 py-3"><FreeEnergyCard key={root + '/' + key} name={key + ', ' + groupText(rows)} folder={root} systems={rows.map(name)} onGraph={onGraph} onSend={onSend && (() => onSend(rows))}
              found={rows.flatMap(r => r.pmfs.map(p => ({ ...p, system: name(r), path: r.rel + '/' + p.path, record: r.rel + '/' + p.record })))} /></td></tr>}
            {rows.map(r => (<React.Fragment key={r.rel}>
            <tr className="border-b border-border/60 align-top last:border-0">
              <td className="whitespace-nowrap py-1.5 pl-5 pr-2.5"><b>{r.base}</b><br /><VariantMark of={r.variant} /></td>
              <td className="px-2.5 py-1.5 tabular-nums">{r.repeat ? r.method.slice(r.base.length) : '–'}</td>
              <td className="px-2.5 py-1.5">{r.origin === 'built here' ? <Badge variant="secondary">built here</Badge> : <Badge>found</Badge>}</td>
              {also && <td className="min-w-[110px] px-2.5 py-1.5"><Also of={besides[r.rel]} found={r.origin === 'found'} /></td>}
              {against && <td className="min-w-[130px] px-2.5 py-1.5">{against.words[r.rel] ? <span className="flex flex-col items-start gap-0.5"><PlanMark word={against.words[r.rel]!.word} />{against.words[r.rel]!.text && <span className="text-muted-foreground">{against.words[r.rel]!.text}</span>}
                <Button size="sm" variant="outline" className="mt-0.5" aria-expanded={changes === r.rel} aria-label={'what would change in ' + r.rel} onClick={() => setChanges(o => (o === r.rel ? null : r.rel))}>what would change</Button></span> : <span className="text-muted-foreground">–</span>}</td>}
              <td className="px-2.5 py-1.5"><StageMarks row={r} />{r.origin === 'built here' && r.stages.some(s => s.id === 'us' && s.of) && <Button size="sm" variant="outline" className="mt-1" aria-expanded={windows === r.rel} aria-label={'windows of ' + r.rel} onClick={() => setWindows(o => (o === r.rel ? null : r.rel))}>windows</Button>}</td>
              <td className="px-2.5 py-1.5">{r.jobs.length ? <span className="flex flex-col gap-1">{r.jobs.map(j => <JobMark key={j.id} id={j.id} state={j.state} where={j.window ? 'window ' + j.window : j.stage} />)}</span> : <span className="text-muted-foreground">–</span>}</td>
              <td className="px-2.5 py-1.5">{r.pmfs.length ? <span className="flex flex-col items-start gap-0.5">
                {(Object.keys(METHODS) as PmfKind[]).flatMap(k => { const of = r.pmfs.filter(p => p.kind === k); return of.length ? [<span key={k} className="whitespace-nowrap" title={of.map(p => p.path).join(' · ')}>{METHODS[k]}{of.length > 1 ? ' ' + of.length : ''}</span>] : [] })}
                <Button size="sm" variant="outline" className="mt-0.5" aria-expanded={open === r.rel} aria-label={'free energy of ' + r.rel} onClick={() => setOpen(o => (o === r.rel ? null : r.rel))}>free energy</Button>
              </span> : <span className="text-muted-foreground">–</span>}</td>
              <td className="min-w-[200px] px-2.5 py-1.5"><Findings row={r} checked={checked?.get(r.rel) ?? null} /></td>
            </tr>
            {against && changes === r.rel && <tr className="border-b border-border bg-muted/40 last:border-0"><td colSpan={wide} className="px-3 py-3"><WhatChanges key={root + '/' + r.rel} name={r.rel} folder={root + '/' + r.rel} plan={against.plan} onStarted={onBuild} /></td></tr>}
            {windows === r.rel && <tr className="border-b border-border bg-muted/40 last:border-0"><td colSpan={wide} className="px-3 py-3"><SystemWindowsCard key={root + '/' + r.rel} folder={root + '/' + r.rel} onWham={onWham} onGraph={onGraph} /></td></tr>}
            {open === r.rel && <tr className="border-b border-border bg-muted/40 last:border-0"><td colSpan={wide} className="px-3 py-3"><FreeEnergyCard key={root + '/' + r.rel} name={r.rel} folder={root + '/' + r.rel} found={r.pmfs} onGraph={onGraph} onSend={onSend && (() => onSend([r]))} /></td></tr>}
          </React.Fragment>))}</tbody>)}
        </table>
      </div>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted-foreground">
        <span>stages, in order: solution builder, 4.minim, 5.eqnvt, 6.eqnpt, 7.awh, 8.pull, 9.multiwalker, 9.us</span>
        <span className="flex items-center gap-1"><span className={cn('size-3 rounded-[3px]', MARK.done)} />done (its .gro)</span>
        <span className="flex items-center gap-1"><span className={cn('size-3 rounded-[3px]', MARK.started)} />started</span>
        <span className="flex items-center gap-1"><span className={cn('size-3 rounded-[3px]', MARK.none)} />no folder, or none of its files</span>
        <span className="flex items-center gap-1"><span className={cn('size-3 rounded-[3px]', UNPLANNED)} />not in its plan</span>
        <span>· cluster: {read ? 'qq jobs -e as the cluster tab last read it, at ' + hm(read) : 'no qq jobs read since gmx-cypher started: open the cluster tab'}</span>
        {also && <span>· also different: apart from the variant, from the first built here of the same saccharide and sequence, by what each one&apos;s steps ran with and read</span>}
        {against && <span>· plan: a system built here, against the build plan open now, <b>{against.plan.name}</b>: every value and every input file, by SHA-256, the force field by its name only{against.error && ' · not compared: ' + against.error}</span>}
        <span>· PMFs: set-up&apos;s finished awh and WHAM jobs in the system&apos;s folders</span>
      </span>
    </div>
  )
}

/** The answer as the grid and the table: every cell found is shown until its box is unticked. */
export function OverviewBody({ answer, hidden, onTick, check = null, against = null, onOpen, onGraph, onWham, onBuild, vault }: { vault?: string | null; against?: AgainstPlan | null; onBuild?: () => void; onGraph?: OnGraph; onWham?: OnWham; answer: OverviewAnswer; hidden: Set<string>; onTick: (cells: string[], on: boolean) => void; check?: CheckState | null
  /** R2c: batch with the systems shown and the analysis's template; nothing runs until batch's run is pressed. */
  onOpen?: (what: AnalyseWhat, rels: string[]) => void }) {
  const [what, setWhat] = React.useState<AnalyseWhat>('walkers'), [sending, setSending] = React.useState<ToSend[] | null>(null), send = (rows: OverviewRow[]) => setSending(toSend(rows, answer.root))
  const { rows, skipped } = React.useMemo(() => overviewRows(answer, answer.jobs), [answer])
  const uniq = (xs: string[]) => [...new Set(xs)].sort((a, b) => a.localeCompare(b))
  const methods = uniq(rows.map(r => r.base)), saccharides = uniq(rows.map(r => r.saccharide)), sequences = uniq(rows.map(r => r.sequence))
  const cells = new Set(rows.map(rowCell)), ticked = new Set([...cells].filter(c => !hidden.has(c))), shown = rows.filter(r => ticked.has(rowCell(r)))
  const built = rows.filter(r => r.origin === 'built here').length
  const checkAnswer = check?.answer ?? null, checked = React.useMemo(() => (checkAnswer ? new Map(checkAnswer.systems.map(x => [x.rel, x.findings])) : null), [checkAnswer])
  return (
    <div className="flex flex-col gap-4">
      {answer.unread.length > 0 && (
        <Alert variant="warning"><TriangleAlert /><AlertTitle>{answer.unread.length === 1 ? 'one place was not looked into' : answer.unread.length + ' places were not looked into'}</AlertTitle>
          <AlertDescription>{answer.unread.map(u => <p key={u} className="break-all">{u}</p>)}</AlertDescription></Alert>
      )}
      {answer.more && <Status level="warning" word="more">more folders than the overview reads: choose a root further down, or a template with more fixed folder names</Status>}
      {skipped.length > 0 && <Status level="info" word="skipped">{skipped.length === 1 ? skipped[0].rel + ': ' + skipped[0].why : skipped.length + ' folders are not systems (no build.json, no 3.salted.gro, no stage folder): ' + skipped.map(s => s.rel).join(', ')}</Status>}
      {!rows.length ? <p className="m-0 text-control text-muted-foreground">no system under {answer.root} by {answer.template}</p> : <>
        <Section label="which systems to show">
          <span className="text-caption text-muted-foreground" aria-live="polite">{shown.length} of {rows.length} systems · {built} built here, {rows.length - built} found</span>
        </Section>
        <CellGrid methods={methods} saccharides={saccharides} sequences={sequences} ticked={ticked} onTick={onTick} verb="show" exists={c => cells.has(c)} />
        <span className="text-caption text-muted-foreground">a cell is a method, a saccharide and a sequence, with its repeats (the method&apos;s folder with r, r1 …) · built here: its build.json is gmx-cypher&apos;s · found: built elsewhere, shown and never claimed</span>
        <Section label="systems">
          <span className="text-control">{String(shown.length).padStart(2, '0')}</span>
          {check && <Button size="sm" disabled={check.busy || !shown.length} onClick={() => check.run(shown.map(r => r.rel))}>{check.busy ? 'checking…' : 'check ' + shown.length + ' system' + (shown.length === 1 ? '' : 's')}</Button>}
          {vault && <Button size="sm" variant="outline" disabled={!shown.some(r => r.pmfs.length)} onClick={() => send(shown)}>send PMFs…</Button>}
        </Section>
        {check && <span className="text-caption text-muted-foreground">check: each stage&apos;s run input read by gmx dump -s (its temperature, its pull coordinate, its planned length), the report written once to the base folder&apos;s logs/ · {LENGTHS}</span>}
        {check?.error && <Status level="error" word="not checked">{check.error}</Status>}
        {check?.answer && <Status level="ok" word="checked">{check.answer.systems.length} system{check.answer.systems.length === 1 ? '' : 's'} · the report: {check.answer.log} in the base folder</Status>}
        {shown.length ? <OverviewTable rows={shown} root={answer.root} read={answer.read} checked={checked} against={against} onBuild={onBuild} onGraph={onGraph} onWham={onWham} onAnalyse={onOpen && (rels => onOpen(what, rels))} onSend={vault ? send : undefined} /> : <p className="m-0 text-control text-muted-foreground">no cell is ticked in the grid</p>}
        {onOpen && <>
          <Section label="analyse" />
          <div className="flex flex-wrap items-end gap-3">
            <Field>
              <Label htmlFor="ov-analysis">trajectories</Label>
              <Select value={what} onValueChange={v => setWhat(v as AnalyseWhat)}>
                <SelectTrigger id="ov-analysis" size="sm" className="w-fit max-w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{(Object.keys(ANALYSE) as AnalyseWhat[]).map(k => <SelectItem key={k} value={k}>{ANALYSE[k].label} · {ANALYSE_BELOW[k]}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Button size="sm" disabled={!shown.length} onClick={() => onOpen(what, shown.map(r => r.rel))}>open {shown.length} system{shown.length === 1 ? '' : 's'} in batch</Button>
          </div>
          <span className="text-caption text-muted-foreground">batch opens with the root {answer.root} and the template {overviewOffer(answer.root, answer.template, what).template}, only these systems&apos; matches ticked · choose the recipe there · nothing runs until you press run</span>
        </>}
        {vault && <SendMany rows={sending} onClose={() => setSending(null)} />}
      </>}
    </div>
  )
}

/** symbuilder · overview (R2a, T271): any systems in one table, the base folder's or another root's, built here or found. Read only. */
export function OverviewView({ vault, base, plan, onAnalyse, onGraph, onWham, onBuild }: { vault?: string | null; base: string | null | undefined; /** Once a build has started from here (8c R3). */ onBuild?: () => void; /** The build plan open now, which the systems built here are compared with (8c R2). */ plan?: BuildPlan; onGraph?: OnGraph; onWham?: OnWham; onAnalyse?: (root: string, template: string, systems: string[]) => void }) {
  const [source, setSource] = React.useState<'base' | 'other'>('base')
  const [root, setRoot] = React.useState(''), [template, setTemplate] = React.useState(OVERVIEW_TEMPLATE)
  const [answer, setAnswer] = React.useState<OverviewAnswer | null>(null), [error, setError] = React.useState(''), [busy, setBusy] = React.useState(!!base)
  const [hidden, setHidden] = React.useState<Set<string>>(new Set())
  const [checking, setChecking] = React.useState(false), [checkAnswer, setCheckAnswer] = React.useState<CheckAnswer | null>(null), [checkError, setCheckError] = React.useState('')
  // Only the latest listing's and the latest check's answers are shown: one that arrives after a newer request, or
  // after the listing it checked is gone, is dropped (the review of 7a). The ticks start again for another root or template.
  const listings = React.useRef(0), checks = React.useRef(0), shownFor = React.useRef('')
  // The answer, or why there is none; state is set only once the server answers.
  const show = React.useCallback((from: 'base' | 'other', r = '', t = '') => {
    const n = ++listings.current
    return postJson<OverviewAnswer>('/api/build/overview', from === 'base' ? {} : { root: r, template: t }).then(a => {
      if (n !== listings.current) return
      const key = a.root + '\n' + a.template
      if (key !== shownFor.current) { shownFor.current = key; setHidden(new Set()) }
      setAnswer(a); setError(''); setBusy(false)
    }, e => { if (n === listings.current) { setAnswer(null); setError((e as Error).message); setBusy(false) } })
  }, [])
  // A new listing, or none: what is in flight no longer counts.
  const forget = () => { checks.current++; setChecking(false); setCheckAnswer(null); setCheckError('') }
  const list = (from: 'base' | 'other', r = '', t = '') => { setBusy(true); setError(''); forget(); void show(from, r, t) }
  // The check (R2b) of the systems shown, over the root and template of the listing they came from.
  const runCheck = (rels: string[]) => {
    if (!answer) return
    const n = ++checks.current
    setChecking(true); setCheckError('')
    postJson<CheckAnswer>('/api/build/overview/check', { root: answer.root, template: answer.template, rels }).then(
      a => { if (n === checks.current) { setCheckAnswer(a); setChecking(false) } },
      e => { if (n === checks.current) { setCheckAnswer(null); setCheckError((e as Error).message); setChecking(false) } })
  }
  React.useEffect(() => { if (base) void show('base') }, [base, show])
  // The listed systems against the plan: once their rows are there, since every record and input file is read for it.
  const [against, setAgainst] = React.useState<(AgainstPlan & { of: OverviewAnswer }) | null>(null)
  React.useEffect(() => {
    const rels = answer?.folders.filter(f => f.plan).map(f => f.rel) ?? []
    if (!answer || !plan || !rels.length) return
    let alive = true
    postJson<{ systems: AgainstPlan['words']; besides: AgainstPlan['besides'] }>('/api/build/compare', { root: answer.root, rels, plan, first: firstOf(overviewRows(answer).rows) }).then(
      a => alive && setAgainst({ of: answer, plan, words: a.systems, besides: a.besides, error: '' }), e => alive && setAgainst({ of: answer, plan, words: {}, error: (e as Error).message }))
    return () => { alive = false }
  }, [answer, plan])
  const tick = (cells: string[], on: boolean) => setHidden(h => { const n = new Set(h); for (const c of cells) if (on) n.delete(c); else n.add(c); return n })
  const choose = (v: string) => {
    if (v !== 'base' && v !== 'other') return
    setSource(v); setAnswer(null); setError(''); forget(); listings.current++; setBusy(false); setHidden(new Set()); shownFor.current = ''
    if (v === 'base' && base) list('base')
  }
  return (
    <div className="flex flex-col gap-5">
      <Section label="overview" />
      <div className="flex flex-wrap items-end gap-3">
        <Field>
          <Label id="ov-source">systems from</Label>
          <ToggleGroup type="single" size="sm" value={source} onValueChange={choose} aria-labelledby="ov-source">
            <ToggleGroupItem value="base">the base folder&apos;s solutions/</ToggleGroupItem>
            <ToggleGroupItem value="other">a root and template</ToggleGroupItem>
          </ToggleGroup>
        </Field>
        {source === 'other' && <>
          <Field className="min-w-[220px] flex-1">
            <Label htmlFor="ov-root">root</Label>
            <Input id="ov-root" size="sm" value={root} onChange={e => setRoot(e.target.value)} />
          </Field>
          <Field className="min-w-[220px] flex-1">
            <Label htmlFor="ov-template">path template</Label>
            <Input id="ov-template" size="sm" value={template} onChange={e => setTemplate(e.target.value)} />
          </Field>
        </>}
        <Button variant="outline" size="sm" disabled={busy || (source === 'base' ? !base : !root || !template)} onClick={() => list(source, root, template)}><RefreshCw />{busy ? 'looking…' : answer ? 'list again' : 'list'}</Button>
      </div>
      <FieldHint>{source === 'base' ? (base ? base.replace(/\/+$/, '') + '/solutions/{method}/{saccharide}/{sequence}' : 'no base folder yet: set it in settings → SymBuilder, or choose a root and template') : 'a folder inside the allowed ones · the template a fixed number of folders down, with {method}, {column} (the saccharide) and {seq}, and {*} for any one folder'} · names only: nothing is written in a system&apos;s folder</FieldHint>
      {error && <Alert variant="destructive"><X /><AlertTitle>no overview</AlertTitle><AlertDescription><p className="whitespace-pre-line">{error}</p></AlertDescription></Alert>}
      {answer && <OverviewBody vault={vault} onBuild={onBuild} onGraph={onGraph} onWham={onWham} answer={answer} hidden={hidden} onTick={tick} against={against?.of === answer ? against : null} check={{ busy: checking, answer: checkAnswer, error: checkError, run: runCheck }}
        onOpen={onAnalyse && ((what, rels) => { const o = overviewOffer(answer.root, answer.template, what); onAnalyse(o.root, o.template, rels) })} />}
    </div>
  )
}
