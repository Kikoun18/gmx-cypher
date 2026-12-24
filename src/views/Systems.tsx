import * as React from 'react'
import { X } from 'lucide-react'
import type { BuildLanding } from '../buildCheck'
import type { BuildDraft, IfExists } from '../buildDraft'
import type { PmfLanding } from '../lib/build/landing'
import type { AnswersCheck } from '../lib/build/pdb2gmx'
import { allFour, cellsOf, cleanOnly, END, endProblem, fourName, keepCells, methodVariant, nameAgainst, nameProblem, repeatClashes, repeatName, STAGES, systemsOf, tickCells, tickedCells, variantKey, variantName, variantProblems, VARIANTS, type Systems, type Variant } from '../lib/build/plan'
import { systemsFromProject, type ProjectLike } from '../lib/build/project'
import { orderProblems, planSystem } from '../lib/build/steps'
import { toneSolid, toneSoft, toneText, type Tone } from '../lib/tones'
import { TONES } from '../core'
import { cn } from '../lib/utils'
import { Button } from '../ui/button'
import { CellGrid } from './CellGrid'
import { Stat } from '../ui/card'
import { Input } from '../ui/input'
import { pressed } from '../lib/shortcuts'
import { Status } from '../ui/status'
import { NO_UMBRELLA_CHECK, type UmbrellaCheck } from '../lib/build/windows'
import { WindowChecks, WindowsTable } from './Windows'
import { ToggleGroup, ToggleGroupItem } from '../ui/toggle-group'

const Head = ({ label, n }: { label: string; n?: number }) => (
  <div className="flex items-center gap-2"><span className="text-label uppercase text-muted-foreground">{label}</span><span className="h-px flex-1 bg-border" />{n != null && <span className="text-control">{String(n).padStart(2, '0')}</span>}</div>
)
const Panel = ({ className, ...p }: React.ComponentProps<'section'>) => <section className={cn('flex flex-col gap-3 rounded-2xl border border-border bg-card p-4', className)} {...p} />
const HEAVY = [['min', 'minimise'], ['nvt', 'equilibrate nvt'], ['npt', 'equilibrate npt'], ['awh', 'awh'], ['pull', 'pull'], ['walkers', 'walker windows'], ['us', 'umbrella windows']] as const

/** One list of names, as chips: each removable, a new one typed and checked (it lands in folders and arguments). `more`: what stands beside each, a line of its own then. */
function Chips({ label, kind, items, tones, onChange, more }: { label: string; kind: 'method' | 'saccharide' | 'sequence'; items: string[]; tones: (i: number) => Tone; onChange: (v: string[]) => void; more?: (v: string) => React.ReactNode }) {
  const [text, setText] = React.useState(''), problem = text.trim() ? nameProblem(kind, text.trim()) : null
  const add = () => { const v = text.trim(); if (!v || problem || items.includes(v)) return; onChange([...items, v]); setText('') }
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-label uppercase text-muted-foreground">{label}</span>
      <div className="flex flex-wrap items-center gap-1.5">
        {items.map((v, i) => {
          const chip = <span key={v} className={cn('inline-flex items-center gap-1 rounded-md py-0.5 pl-2.5 pr-1 text-control font-bold', toneSolid[tones(i)])}>{v}
            <button aria-label={'leave out ' + v} onClick={() => onChange(items.filter(x => x !== v))} className="grid size-5 place-items-center rounded hover:bg-background/30"><X className="size-3" /></button></span>
          return more ? <div key={v} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-border pb-2">{chip}{more(v)}</div> : chip
        })}
        <Input size="sm" aria-label={'add a ' + kind} placeholder={'+ ' + kind} value={text} onChange={e => setText(e.target.value)} onKeyDown={e => pressed(e, 'enter') && add()} onBlur={add} className="w-[150px]" />
      </div>
      {problem && <Status inline level="error" word="not a name">{problem}</Status>}
    </div>
  )
}

/** A method's variant (8d R1): its hydrogen masses and its water, and what its name says of them. */
function VariantOf({ method, variant, onChange }: { method: string; variant: Variant; onChange: (v: Variant) => void }) {
  const { stop, note } = nameAgainst(method, variant)
  return (
    <>
      <span className="text-caption text-muted-foreground">{variantName(variant)}</span>
      <span className="flex basis-full flex-wrap gap-2">
        <ToggleGroup type="single" size="sm" value={variant.hmr ? 'hmr' : 'as'} onValueChange={v => v && onChange({ ...variant, hmr: v === 'hmr' })} aria-label={'hydrogen masses of ' + method}>
          <ToggleGroupItem value="as">masses as they are</ToggleGroupItem><ToggleGroupItem value="hmr">hmr</ToggleGroupItem>
        </ToggleGroup>
        <ToggleGroup type="single" size="sm" value={variant.fast ? 'fast' : 'plain'} onValueChange={v => v && onChange({ ...variant, fast: v === 'fast' })} aria-label={'water of ' + method}>
          <ToggleGroupItem value="plain">TIP3P</ToggleGroupItem><ToggleGroupItem value="fast">TIP3PF</ToggleGroupItem>
        </ToggleGroup>
      </span>
      {stop.map(w => <Status key={w} inline level="error" word="stops" className="basis-full">{w}</Status>)}
      {note.map(w => <Status key={w} inline level="info" word="note" className="basis-full">{w}</Status>)}
    </>
  )
}

/** The connected project's groups, columns and sequences (R8a): all of them, or only the cells with no runs. */
function FromProject({ project, set }: { project: ProjectLike | null; set: (s: Systems) => void }) {
  const from = React.useMemo(() => (project ? systemsFromProject(project) : null), [project])
  if (!project || !from) return <span className="text-caption text-muted-foreground">connect a project in settings → vault, and its groups, columns and sequences can be taken from it</span>
  const lacking = from.lacking.only.length, s = from.systems
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-background p-3">
      <span className="text-caption"><b>{project.name}</b> · {s.methods.length} {s.methods.length === 1 ? 'group' : 'groups'} × {s.saccharides.length} {s.saccharides.length === 1 ? 'column' : 'columns'} × {s.sequences.length} {s.sequences.length === 1 ? 'sequence' : 'sequences'} · {lacking} of {from.cells} cells with no runs</span>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={!from.cells} onClick={() => set(from.systems)}>take all from the project</Button>
        <Button size="sm" disabled={!lacking} onClick={() => set(from.lacking)}>build what the project lacks · {lacking}</Button>
      </div>
      {from.skipped.length > 0 && <Status inline level="warning" word="check">left out: {from.skipped.slice(0, 3).join(' · ')}{from.skipped.length > 3 ? ' · and ' + (from.skipped.length - 3) + ' more' : ''}</Status>}
    </div>
  )
}

/** Where one system's PMF would land (R8b): its first problem in words, or the row, column and run. */
export function InProject({ pmf }: { pmf: PmfLanding | null | undefined }) {
  if (pmf === undefined) return <span />
  if (!pmf) return <span className="text-muted-foreground">no pull or walkers in this build: no PMF</span>
  if (pmf.problems.length) return <Status inline level="error" word="elsewhere">{pmf.problems[0]}{pmf.problems.length > 1 ? ' · and ' + (pmf.problems.length - 1) + ' more' : ''}</Status>
  const text = pmf.row + (pmf.rowNew ? ' (new row)' : '') + ' · ' + pmf.col + (pmf.colNew ? ' (new column)' : '') + ' · run ' + pmf.run
  return pmf.replaces ? <Status inline level="warning" word="replaces">{text} · replaces the project's run {pmf.run}</Status> : <Status inline level="ok" word="lands">{text}</Status>
}

/** symbuilder · systems (R3c): methods × saccharides × sequences, repeats, and a preview of every system before anything runs. */
export function SystemsView({ draft, setDraft, missing = null, answers = null, timestep = [], umbrella = null, project = null, landing = null, build }: {
  draft: BuildDraft; setDraft: React.Dispatch<React.SetStateAction<BuildDraft>>; missing?: Record<string, string[]> | null; project?: ProjectLike | null; landing?: BuildLanding | null
  /** pdb2gmx's answers against the force field's menus (T230). */
  answers?: AnswersCheck | null
  /** Methods without hmr whose mdp has a time step over 2 fs (T231): said, not a reason to stop. */
  timestep?: string[]
  /** The umbrella windows' checks (R2b): the template's and the boxes', at the template's temperature; null before the build check answers. */
  umbrella?: UmbrellaCheck | null
  /** Starting a build (R5c): why it can't start now, or null. */
  build?: { blocked: string | null; start: () => Promise<void> }
}) {
  const [starting, setStarting] = React.useState(false), [failed, setFailed] = React.useState('')
  // The grid's ticks (T270): kept when the lists change, a new name's cells unticked; cells a list no longer has, dropped.
  const s = draft.systems, all = React.useMemo(() => systemsOf(s), [s])
  const set = (patch: Partial<Systems>) => setDraft(d => ({ ...d, systems: keepCells(d.systems, { ...d.systems, ...patch }) }))
  const tick = (cells: string[], on: boolean) => setDraft(d => ({ ...d, systems: tickCells(d.systems, cells, on) }))
  const [dropped] = React.useState(() => cleanOnly(draft.systems).dropped)
  React.useEffect(() => { if (dropped.length) setDraft(d => ({ ...d, systems: cleanOnly(d.systems).systems })) }, [dropped, setDraft])
  const cells = cellsOf(s), inGrid = tickedCells(s), ticked = cells.filter(c => inGrid.has(c)).length
  const sacTone = (c: string) => TONES[Math.max(0, s.saccharides.indexOf(c)) % TONES.length]
  const plan = draft.plan, end = draft.end ?? END, four = allFour(s, end), endWrong = endProblem(end)
  const rows = React.useMemo(() => all.slice(0, 200).map(sys => { const steps = planSystem(plan, sys, { base: '{base}' }); return { sys, steps, problems: orderProblems(steps) } }), [all, plan])
  const here = rows[0]?.steps.filter(x => x.where === 'here').length ?? 0, scripts = rows[0]?.steps.filter(x => x.where === 'cluster').length ?? 0
  const inProject = !!(project || landing)
  const short = missing ? Object.keys(missing).length : 0, ordered = rows.filter(r => r.problems.length).length
  const answerOf = (q: string) => answers?.sequences.find(x => x.sequence === q)?.problems[0]
  const picks = s.sequences.filter(q => answerOf(q)), general = answers?.general[0]
  const us = plan.stages.some(x => x.id === 'us' && x.on), usCheck = umbrella ?? NO_UMBRELLA_CHECK, usErrors = us ? usCheck.checks.filter(c => c.level === 'error').length : 0
  const cant = variantProblems(plan, s)[0]
  const why = !build ? 'building is not available here' : build.blocked ?? (!all.length ? 'no system yet' : cant ? cant : short ? (short === 1 ? 'one system misses' : short + ' systems miss') + ' a file: see files'
    : general ? 'pdb2gmx\'s answers: ' + general + ': see files' : picks.length ? (picks.length === 1 ? picks[0] + '\'s' : picks.length + ' sequences\'') + ' pdb2gmx answers pick another terminus: see files' : ordered ? 'a stack order can\'t work: see the check column'
    : usErrors ? (usErrors === 1 ? 'an umbrella window\'s check' : usErrors + ' umbrella windows\' checks') + ' would stop grompp: see umbrella windows' : timestep.length ? 'a time step is too long without hydrogen masses: see files' : null)
  return (
    <div className="grid grid-cols-[300px_minmax(0,1fr)_minmax(0,1.15fr)] items-start gap-5 max-[1180px]:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <Panel aria-label="where heavy steps run">
        <Head label="where heavy steps run" />
        <p className="m-0 text-caption text-muted-foreground">minimise, nvt and npt run here, with a progress bar, as in the notebook · awh, the pull, the walkers and each umbrella window get a qq script and its submit line · the next system starts while one waits for the cluster</p>
        <div role="img" aria-label="three systems: each prepared here, then its qq job on the cluster, then it goes on; the next system starts while the first waits" className="flex flex-col gap-1.5 rounded-lg border border-border bg-background p-3">
          {[[0, 8, 38], [8, 16, 46], [16, 24, 54]].map(([a, b, c], i) => (
            <div key={i} className="grid grid-cols-[52px_minmax(0,1fr)] items-center gap-2"><span className="text-[11px] text-muted-foreground">system {i + 1}</span>
              <div className="relative h-[18px] rounded-xs bg-card">{([[a, 8, 'bg-stone'], [b, 30, 'bg-butter'], [c, 8, 'bg-sky']] as const).map(([l, w, bg]) => <span key={bg} className={cn('absolute inset-y-0 rounded-xs', bg)} style={{ left: l + '%', width: w + '%' }} />)}</div></div>
          ))}
          <div className="flex flex-wrap gap-x-3.5 gap-y-1 pl-[60px] text-[10px] leading-[14px] text-muted-foreground">
            {([['bg-stone', 'prepare here'], ['bg-butter', 'qq job on the cluster'], ['bg-sky', 'goes on after the job']] as const).map(([bg, w]) => <span key={w}><span aria-hidden className={cn('mr-1.5 inline-block size-2 rounded-[2px]', bg)} />{w}</span>)}<span>time →</span>
          </div>
        </div>
        <Head label="heavy tiles" n={HEAVY.length} />
        {HEAVY.map(([id, name]) => {
          const cluster = id === 'awh' || id === 'pull' || id === 'walkers' || id === 'us', on = plan.stages.find(x => x.id === id)?.on
          return <div key={id} className={cn('flex justify-between border-t border-border pt-1.5 text-caption', !on && 'text-muted-foreground')}><b>{name}</b><span className={cluster ? toneText.butter : 'text-muted-foreground'}>{on ? (cluster ? 'cluster' : 'here') : 'left out'}</span></div>
        })}
      </Panel>
      <Panel aria-label="systems">
        <Head label="systems" n={all.length} />
        <Head label="from the project" />
        <FromProject project={project} set={v => setDraft(d => ({ ...d, systems: v }))} />
        <Chips label="{method}" kind="method" items={s.methods} tones={() => 'coral'} onChange={v => set({ methods: v, variants: Object.fromEntries(Object.entries(s.variants ?? {}).filter(([m]) => v.includes(m))) })}
          more={m => <VariantOf method={m} variant={methodVariant(s, m)} onChange={v => set({ variants: { ...s.variants, [m]: v } })} />} />
        <Chips label="{saccharide}" kind="saccharide" items={s.saccharides} tones={i => TONES[i % TONES.length]} onChange={v => set({ saccharides: v })} />
        <Chips label="{sequence}" kind="sequence" items={s.sequences} tones={() => 'coral'} onChange={v => set({ sequences: v })} />
        <span className="text-caption text-muted-foreground">a new method starts with what its name says: hmr · hydrogen masses by gromologist, fast · TIP3PF water · a method's repeats have its variant · sequences keep your spelling in folder names, upper-case for PyMOL</span>
        <div className="flex flex-wrap items-center gap-2 text-caption">
          <Button size="sm" disabled={!!endWrong || JSON.stringify(four) === JSON.stringify(s)} aria-describedby="four-names" onClick={() => setDraft(d => ({ ...d, systems: allFour(d.systems, end) }))}>all four variants of these systems</Button>
          <span id="four-names" className="text-muted-foreground">{endWrong ?? VARIANTS.map(v => fourName(variantKey(v), end)).join(', ') + ': a system ticked in one is ticked in all four · the end of the four names is in build'}</span>
        </div>
        {dropped.length > 0 && <Status inline level="warning" word="check">dropped {dropped.slice(0, 3).join(', ')}{dropped.length > 3 ? ' and ' + (dropped.length - 3) + ' more' : ''}: no longer in the lists</Status>}
        {cells.length > 0 && <>
          <Head label="which systems to build" />
          <div className="flex flex-wrap items-center gap-2 text-caption">
            <span>{ticked} of {cells.length} {cells.length === 1 ? 'cell' : 'cells'} · {all.length} {all.length === 1 ? 'system' : 'systems'}{s.repeats ? ' with ' + s.repeats + (s.repeats === 1 ? ' repeat' : ' repeats') : ''}</span>
            <span className="flex gap-2"><Button size="sm" variant="outline" disabled={ticked === cells.length} onClick={() => tick(cells, true)}>tick all</Button>
              <Button size="sm" variant="outline" disabled={!ticked} onClick={() => tick(cells, false)}>untick all</Button></span>
          </div>
          <CellGrid methods={s.methods} saccharides={s.saccharides} sequences={s.sequences} ticked={inGrid} onTick={tick} verb="build" words={m => variantName(methodVariant(s, m))} />
          <span className="text-caption text-muted-foreground">a name added adds its cells unticked · a cell's repeats are built with it</span>
        </>}
        <Head label="if a folder already exists" />
        <ToggleGroup type="single" size="sm" value={draft.ifExists} onValueChange={v => v && setDraft(d => ({ ...d, ifExists: v as IfExists }))} aria-label="if a folder already exists">
          <ToggleGroupItem value="continue">continue</ToggleGroupItem><ToggleGroupItem value="skip">skip</ToggleGroupItem><ToggleGroupItem value="repeat">repeat (r, r1 …)</ToggleGroupItem>
        </ToggleGroup>
        <span className="text-caption text-muted-foreground">{draft.ifExists === 'continue' ? 'a folder a gmx-cypher build made goes on from the first step that is new, changed or not done, and writes the files of that step and every later one again; an umbrella window\'s steps go by themselves, and the other windows stay as they are · it stops first, with nothing written, where one of them prepares a folder in which a cluster job already ran, runs or waits · a folder it did not make is left as it is' : draft.ifExists === 'skip' ? 'a system whose folder exists is left as it is' : 'a new folder tree beside it, with the next repeat\'s name'}</span>
        <Head label="repeats" />
        <label className="flex items-center gap-3 text-control">build every system again, as repeats
          <Input size="sm" type="number" min={0} max={9} value={s.repeats} onChange={e => set({ repeats: Math.max(0, Math.min(9, Number(e.target.value) || 0)) })} className="w-[64px]" /></label>
        {repeatClashes(s).map(c => <Status key={c} inline level="warning" word="check">{c}</Status>)}
        {s.methods[0] && (
          <div className="overflow-hidden rounded-xl border border-border text-caption">
            {Array.from({ length: s.repeats + 1 }, (_, r) => (
              <div key={r} className="flex gap-4 border-b border-border px-3 py-1.5 last:border-0"><span className="w-20 text-muted-foreground">{r ? 'repeat ' + r : 'original'}</span><b>solutions/{repeatName(s.methods[0], r)}/{s.saccharides[0] ?? '{saccharide}'}/{s.sequences[0] ?? '{sequence}'}</b></div>
            ))}
          </div>
        )}
      </Panel>
      <Panel aria-label="preview" className="max-[1180px]:col-span-2">
        <Head label="preview" n={all.length} />
        <div className="grid grid-cols-3 gap-2">
          <Stat label="systems" value={all.length} hint={s.only ? ticked + ' of ' + cells.length + (cells.length === 1 ? ' cell' : ' cells') + (s.repeats ? ' × ' + (s.repeats + 1) : '') : s.methods.length + ' × ' + s.saccharides.length + ' × ' + s.sequences.length + (s.repeats ? ' × ' + (s.repeats + 1) : '')} />
          <Stat label="qq scripts" value={all.length * scripts} hint={scripts + ' per system'} />
          <Stat label="steps here" value={all.length * here} hint={here + ' per system'} />
        </div>
        {!all.length && <p className="m-0 text-control text-muted-foreground">{s.only ? 'no cell is ticked in the grid' : 'add a method, a saccharide and a sequence: every combination is a system'}</p>}
        {all.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-border">
            <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-2 border-b border-border px-3 py-1.5 text-label uppercase text-muted-foreground"><span>system{inProject ? ' · in the project' : ''}</span><span>check</span></div>
            {rows.slice(0, 200).map(({ sys, problems }) => (
              <div key={sys.dir} className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] items-center gap-x-2 gap-y-0.5 border-b border-border px-3 py-1.5 text-caption last:border-0">
                <span className="truncate">{sys.method} / <span className={toneText[sacTone(sys.saccharide)]}>{sys.saccharide}</span> / <b>{sys.sequence}</b>{sys.variant.hmr && <span className={cn('ml-2 rounded px-1', toneSoft.sky)}>hmr</span>}{sys.variant.fast && <span className={cn('ml-1 rounded px-1', toneSoft.aqua)}>fast</span>}{variantName(sys.variant) === 'original' && <span className={cn('ml-2 rounded px-1', toneSoft.stone)}>original</span>}</span>
                {missing?.[sys.dir] ? <Status inline level="error" word="missing" className="w-full"><span className="block truncate" title={missing[sys.dir].join(', ')}>{missing[sys.dir].join(', ')}</span></Status>
                  : answerOf(sys.sequence) ? <Status inline level="error" word="pdb2gmx" className="w-full"><span className="block truncate" title={answerOf(sys.sequence)}>{answerOf(sys.sequence)}</span></Status>
                  : nameAgainst(sys.method, sys.variant).stop.length ? <Status inline level="error" word="variant" className="w-full"><span className="block truncate" title={nameAgainst(sys.method, sys.variant).stop.join(' · ')}>{nameAgainst(sys.method, sys.variant).stop[0]}</span></Status>
                  : problems.length ? <Status inline level="error" word="order" className="w-full"><span className="block truncate" title={problems[0]}>{problems[0]}</span></Status> : <Status inline level="ok" word="ready" />}
                {inProject && <div className="col-span-2 pl-3"><InProject pmf={landing ? landing.systems[sys.dir] : undefined} /></div>}
              </div>
            ))}
          </div>
        )}
        {timestep.length > 0 && <Status inline level="error" word="stops">{timestep[0]}{timestep.length > 1 ? ' · and ' + (timestep.length - 1) + ' more: see files' : ''}</Status>}
        {landing && <span className="text-caption text-muted-foreground">in the project: where each system's multiwalker PMF (gmx awh in 9.multiwalker/1) would land in {landing.project.name}, by the Matrix's own planBatch · name pattern {landing.project.pattern} · folder pattern {landing.project.pathPattern || 'none'}{landing.more ? ' · the first 200 systems are checked' : ''}</span>}
        <div className="flex flex-wrap items-center gap-2">
          <Button size="lg" disabled={!!why || starting} aria-describedby="build-why" onClick={() => { if (!build) return; setStarting(true); setFailed(''); build.start().catch(e => setFailed((e as Error).message)).finally(() => setStarting(false)) }}>build {all.length} {all.length === 1 ? 'system' : 'systems'}</Button>
          <span id="build-why" className="text-caption text-muted-foreground">{why ?? 'one system at a time, here · awh, the pull, the walkers and each umbrella window get their qq script and submit line · nothing is overwritten'}</span>
        </div>
        {failed && <Status level="error">{failed}</Status>}
        <Head label="stages" />
        <div className="flex flex-wrap gap-1.5">{STAGES.map(st => {
          const on = !!plan.stages.find(x => x.id === st.id)?.on
          return <button key={st.id} aria-pressed={on} onClick={() => setDraft(d => ({ ...d, plan: { ...d.plan, stages: d.plan.stages.map(x => (x.id === st.id ? { ...x, on: !on } : x)) } }))}
            className={cn('rounded-full border px-3 py-0.5 text-caption', on ? cn('border-mint-strong/60', toneSoft.mint) : 'border-border text-muted-foreground line-through')}>{st.name}</button>
        })}</div>
        <span className="text-caption text-muted-foreground">{plan.stages.filter(x => x.on).length} of {STAGES.length} stages in this build · like processes = [...] in the notebook · a stage left out reads what an earlier build left on disk</span>
        <Head label="when a system fails" />
        <ToggleGroup type="single" size="sm" value={draft.onFailure} onValueChange={v => v && setDraft(d => ({ ...d, onFailure: v as 'next' | 'stop' }))} aria-label="when a system fails">
          <ToggleGroupItem value="next">go on with the next system</ToggleGroupItem><ToggleGroupItem value="stop">stop the build</ToggleGroupItem>
        </ToggleGroup>
      </Panel>
      {us && (
        <Panel aria-label="umbrella windows" className="col-span-full">
          <Head label="umbrella windows" n={plan.science.umbrella.windows.length} />
          <span className="text-caption text-muted-foreground">each window's centre and force constant are the build plan's: change them on the umbrella windows tile in build · listed by centre, each with its own number, which its folder has too · each window starts from the pull's frame nearest its centre</span>
          <WindowsTable umbrella={plan.science.umbrella} temp={usCheck.temp} tempFrom={usCheck.tempFrom} />
          <WindowChecks windows={plan.science.umbrella.windows} temp={usCheck.temp} checks={usCheck.checks} />
        </Panel>
      )}
    </div>
  )
}
