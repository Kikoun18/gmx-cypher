import * as React from 'react'
import { getJson } from '../api'
import type { BuildCheck } from '../buildCheck'
import type { BuildDraft } from '../buildDraft'
import { DT_WITHOUT_HMR, forTwoFs, fs } from '../lib/build/mdp'
import type { AnswersCheck } from '../lib/build/pdb2gmx'
import { FOR_2FS, MADE, madeFor2fs, mdpAsked, mdpFile, methodVariant, STAGES, variantKey, variantName, VARIANTS, withMdp, type MdpStage, type Science, type Variant } from '../lib/build/plan'
import { STEP_FOLDER } from '../lib/build/qq'
import { toneSoft } from '../lib/tones'
import { cn } from '../lib/utils'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Status } from '../ui/status'

const Head = ({ label, n }: { label: string; n?: number }) => (
  <div className="flex items-center gap-2"><span className="text-label uppercase text-muted-foreground">{label}</span><span className="h-px flex-1 bg-border" />{n != null && <span className="text-control">{String(n).padStart(2, '0')}</span>}</div>
)
const Found = ({ found, path }: { found: boolean | undefined; path: string }) => (found == null ? <span className="text-caption text-muted-foreground">{path}</span> : <Status inline level={found ? 'ok' : 'error'} word={found ? 'found' : 'missing'}>{path}</Status>)

const lines = (n: number[]) => (n.length === 1 ? 'line ' + n[0] : 'lines ' + n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1])
const int = (n: number) => n.toLocaleString('en-US')

/**
 * What each mdp sets (R6), read only: the stages that grompp it, dt, nsteps as ns, and pull-nstxout (gmx's 50 when a
 * pulling mdp sets none). A # before a ; is part of the value to grompp, so a line with one is said, except in a file
 * grompp doesn't read itself: the umbrella template (T236), and one made for 2 fs, whose text writes it with ;.
 */
export function MdpSettings({ rows }: { rows: BuildCheck['mdps'] }) {
  const windows = (s: string) => s.startsWith('the umbrella windows'), onlyMade = (r: BuildCheck['mdps'][number]) => r.stages.every(s => windows(s) || madeFor2fs(s))
  const read = rows.filter(r => r.summary)
  return (
    <section aria-label="what each mdp sets" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
      <Head label="what each mdp sets" n={rows.length} />
      {read.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-caption tabular-nums">
            <thead><tr className="border-b border-border text-left text-label uppercase text-muted-foreground">{['file', 'used by', 'dt ps', 'nsteps · length', 'pull-nstxout', '# lines'].map(h => <th key={h} scope="col" className="px-3 py-1.5 font-normal">{h}</th>)}</tr></thead>
            <tbody>{read.map(r => {
              const x = r.summary!
              return (
                <tr key={r.path} className="border-b border-border/60 last:border-0">
                  <td className="px-3 py-1.5">{r.path}</td><td className="px-3">{r.stages.join(', ')}</td><td className="px-3">{x.dt ?? '–'}</td>
                  <td className="px-3">{x.nsteps == null ? '–' : int(x.nsteps) + (x.ns != null ? ' · ' + x.ns + ' ns' : x.nsteps < 0 ? ' · until stopped' : '')}</td>
                  <td className="px-3">{x.pullNstxout ?? (x.pull ? '50 (not set)' : '–')}</td><td className="px-3">{x.hashed.length ? x.hashed.join(', ') : '–'}</td>
                </tr>
              )
            })}</tbody>
          </table>
        </div>
      )}
      {read.filter(r => r.summary!.hashed.length).map(r => onlyMade(r)
        ? <Status key={r.path} level="info" word="note">{r.path}, {lines(r.summary!.hashed)}: a # comment · {r.stages.every(windows) ? 'each window\'s mdp' : 'the text made of it'} writes it with ; instead</Status>
        : <Status key={r.path} level="warning" word="check">{r.path}, {lines(r.summary!.hashed)}: a # comment, which grompp would read as part of the value: write it after a ;</Status>)}
      {rows.filter(r => !r.summary).map(r => <Status key={r.path} level="info" word="note">{r.found ? r.unread ?? r.path + ' could not be read' : r.path + ' is not in the base folder'}</Status>)}
      <span className="text-caption text-muted-foreground">each mdp the build grompps, as it is in inputs/ · length is nsteps × dt · pull-nstxout is how often the pull coordinate is written to pullx</span>
    </section>
  )
}

/**
 * pdb2gmx's answers (T230): what they pick for each sequence's first and last residue, read from the force field's
 * menus as pdb2gmx builds them; where the plan's answers pick another terminus (MET's MET1), the answers that pick the
 * one they stand for, in one press as that sequence's own.
 */
export function Pdb2gmxAnswers({ check, forcefield, answers, onUse }: { check: AnswersCheck; forcefield: string; answers: string; onUse?: (sequence: string, answers: string | null) => void }) {
  return (
    <section aria-label="pdb2gmx's answers" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
      <Head label={"pdb2gmx's answers · menus from " + forcefield + '.ff'} n={check.sequences.length} />
      {check.general.map(g => <Status key={g} level="error">{g}</Status>)}
      <span className="text-caption text-muted-foreground">the plan&apos;s answers {answers}: force field, water {check.water ?? '–'}, then the N- and C-terminus of each sequence&apos;s first and last residue</span>
      <div className="flex flex-col">
        {check.sequences.map(x => (
          <div key={x.sequence} className="grid grid-cols-[minmax(0,140px)_minmax(0,1fr)_auto] items-center gap-3 border-b border-border py-1.5 text-caption last:border-0">
            <span className="flex flex-col"><b className="text-control">{x.sequence}</b><span className="text-muted-foreground">{x.first.resname} … {x.last.resname} · {x.answers}{x.own ? ' (its own)' : ''}</span></span>
            {x.problems.length ? <Status inline level="error" word="check"><span className="block" title={x.problems.join(' · ')}>{x.problems[0]}{x.problems.length > 1 ? ' · and ' + (x.problems.length - 1) + ' more' : ''}</span></Status>
              : <Status inline level={x.own ? 'info' : 'ok'} word={x.own ? 'its own' : 'picks'}>{x.first.picks} · {x.last.picks}</Status>}
            {onUse && x.problems.length > 0 && x.want && <Button size="sm" variant="outline" onClick={() => onUse(x.sequence, x.want === answers ? null : x.want)}>use {x.want}</Button>}
            {!(onUse && x.problems.length > 0 && x.want) && <span />}
          </div>
        ))}
      </div>
      <span className="text-caption text-muted-foreground">each menu as pdb2gmx builds it from the .tdb files (GROMACS&apos;s filter_ter): a residue&apos;s own termini first, then the generic ones, None last · MET matches the ethers&apos; MET1 and MET2 by name, so its NH3+ and COO- are 1 · GLY&apos;s and PRO&apos;s own (GLY-NH3+, PRO-NH2+) stand for NH3+</span>
    </section>
  )
}

/** What a stage's file has otherwise once it is made for 2 fs (8d R3), line by line, before anything is built. */
function MadeFor2fs({ stage, file, text }: { stage: MdpStage; file: string; text: string }) {
  const m = forTwoFs(text), name = STEP_FOLDER[stage] + '.mdp', cells = 'px-2 py-1 font-normal'
  return (
    <section aria-label={STAGES.find(s => s.id === stage)!.name + ' for 2 fs'} className="flex flex-col gap-2 text-caption">
      <span className="text-muted-foreground">written as {stage === 'us' ? STEP_FOLDER.us + '/<n>/' + name + ' in the system\'s folder, with each window\'s k and centre' : STEP_FOLDER[stage] + '/' + name + ' in the system\'s folder'}{m.changes.length ? ' · the same length and the same spacing in ps · every other line as it is' : ''}</span>
      {m.why ? <Status level="error" word="stops">{file} can&apos;t be made for 2 fs: {m.why} · choose a 2 fs file of your own</Status>
        : !m.changes.length ? <Status level="info" word="note">{file} has a time step of 2 fs at most already: it is used as it is</Status>
        : <div className="grid grid-cols-2 items-start gap-4 max-[1100px]:grid-cols-1">
          <table className="w-full tabular-nums">
            <thead><tr className="border-b border-border text-left text-label uppercase text-muted-foreground">{['changed or added', fs(Number(m.changes.findLast(({ key }) => key === 'dt')?.was)), '2 fs'].map(h => <th key={h} scope="col" className={cells}>{h}</th>)}</tr></thead>
            <tbody>{m.changes.map(c => <tr key={c.key} className="border-b border-border/60 last:border-0"><th scope="row" className={cells + ' text-left'}>{c.key}</th><td className={cells + ' text-muted-foreground'}>{c.added ? 'not set: GROMACS\'s ' + c.was : c.was}</td><td className={cells}>{c.now}</td></tr>)}</tbody>
          </table>
          {m.left.length > 0 && <div className="flex flex-col gap-1.5"><span className="text-label uppercase text-muted-foreground">left as they are, counted in steps</span><span>{m.left.map(l => l.key + ' ' + l.value).join(' · ')}</span><span className="text-muted-foreground">so each happens more often in ps: as careful as before or more, and a choice of yours. To change one, write your own 2 fs file: it is used instead</span></div>}
        </div>}
    </section>
  )
}

/**
 * The mdp file of each stage by variant (8d R2a): the file, its time step and length, found or missing; one that all four
 * read stands once, across them. A press reads it, and there one variant can be given another. One with a longer time step than
 * a variant holds can be made for 2 fs (8d R3). Your files stay as they are.
 */
function MdpFiles({ draft, setDraft, check, base }: { draft: BuildDraft; setDraft?: React.Dispatch<React.SetStateAction<BuildDraft>>; check: BuildCheck | null; base: string | null | undefined }) {
  const sc = draft.plan.science, [sel, setSel] = React.useState<{ stage: MdpStage; v: Variant } | null>(null), [text, setText] = React.useState<{ path: string; text: string } | null>(null)
  const used = (v: Variant) => draft.systems.methods.filter(m => variantKey(methodVariant(draft.systems, m)) === variantKey(v))
  const path = sel && 'inputs/' + mdpFile(sc, sel.stage, sel.v), stages = STAGES.filter(s => s.id !== 'sb') as { id: MdpStage; name: string }[]
  React.useEffect(() => {
    if (!path || !base) return
    let alive = true
    const say = (t: string) => { if (alive) setText({ path, text: t }) }
    getJson<{ text: string }>('/api/build/text?path=' + encodeURIComponent(path)).then(r => say(r.text), e => say((e as Error).message))
    return () => { alive = false }
  }, [path, base])
  const change = (next: (sc: Science) => Science) => setDraft?.(d => ({ ...d, plan: { ...d.plan, science: next(d.plan.science) } }))
  const cell = (stage: MdpStage, vs: Variant[]) => {
    const f = 'inputs/' + mdpFile(sc, stage, vs[0]), made = madeFor2fs(mdpAsked(sc, stage, vs[0])), row = check?.mdps.find(r => r.path === f), x = row?.summary, on = draft.plan.stages.some(s => s.id === stage && s.on), open = sel?.stage === stage && vs.some(v => variantKey(v) === variantKey(sel.v))
    const over = stage !== 'min' && x?.dt != null && x.dt > DT_WITHOUT_HMR, why = made && over ? forTwoFs('dt = ' + x.dt).why : undefined
    const long = over && (!made || why) ? vs.filter(v => !v.hmr) : [], bad = on && (long.some(v => used(v).length) || (row?.found === false && row.stages.length > 0))
    return <>
      <button type="button" disabled={!base} aria-expanded={open} onClick={() => setSel(open ? null : { stage, v: vs[0] })} className={cn('flex w-full flex-col gap-0.5 rounded-lg border px-2.5 py-1.5 text-left', !on ? 'border-dashed border-border text-muted-foreground' : bad ? 'border-border bg-muted' : 'border-transparent ' + toneSoft[made ? 'mint' : 'lilac'], open && 'outline outline-2 outline-[var(--state)]')}>
        <span className="[overflow-wrap:anywhere]">{made ? 'for 2 fs, from ' + f : f}</span>
        <span>{[vs.length > 1 ? 'one file for all four' : '', on ? '' : 'off in the build plan', stage !== 'min' && x ? (x.dt != null ? fs(made && !why ? Math.min(x.dt, DT_WITHOUT_HMR) : x.dt) : 'no dt set') + (x.ns != null ? ' · ' + x.ns + ' ns' : '') : '', row?.found ? 'found' : ''].filter(Boolean).join(' · ')}{made && over && !why && <> · <span className="underline">what changes</span></>}</span>
        {row && !row.found && <Status inline level={bad ? 'error' : 'info'} word="missing" />}
        {long.length > 0 && <Status inline level={bad ? 'error' : 'info'} word={'over ' + fs(DT_WITHOUT_HMR)}>{vs.length > 1 && 'not for ' + long.map(variantName).join(' or ')}</Status>}
      </button>
      {setDraft && !made && long.length > 0 && MADE.includes(stage) && <Button size="sm" variant="outline" className="mt-1" aria-label={'make it for 2 fs: ' + f + ', ' + STAGES.find(s => s.id === stage)!.name + ' of ' + long.map(variantName).join(' and ')} onClick={() => change(s => long.reduce((n, v) => withMdp(n, stage, v, mdpFile(s, stage, v) + FOR_2FS), s))}>make it for 2 fs</Button>}
    </>
  }
  return (
    <section aria-label="mdp files by stage and variant" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
      <Head label="mdp files · stage by variant" />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] table-fixed border-separate border-spacing-x-1.5 border-spacing-y-1 text-caption">
          <colgroup><col className="w-[104px]" />{VARIANTS.map(v => <col key={variantKey(v)} />)}</colgroup>
          <thead><tr className="text-left align-top"><th scope="col" className="font-normal text-label uppercase text-muted-foreground">stage</th>{VARIANTS.map(v => (
            <th key={variantKey(v)} scope="col" className="px-2.5 font-normal"><span className="text-label uppercase text-muted-foreground">{variantName(v)}</span><span className="block truncate text-muted-foreground">{used(v).join(', ') || 'no method in systems'}</span></th>
          ))}</tr></thead>
          <tbody>{stages.map(s => {
            const one = VARIANTS.every(v => mdpAsked(sc, s.id, v) === mdpAsked(sc, s.id, VARIANTS[0]))
            return <tr key={s.id} className="align-top"><th scope="row" className="pt-1.5 text-left">{s.name}</th>{one ? <td colSpan={4}>{cell(s.id, VARIANTS)}</td> : VARIANTS.map(v => <td key={variantKey(v)}>{cell(s.id, [v])}</td>)}</tr>
          })}</tbody>
        </table>
      </div>
      {check?.timestep.map(t => <Status key={t} level="error" word="stops">{t}</Status>)}
      <span className="text-caption text-muted-foreground">your inputs/ files, used as they are and never changed · press one to read it{setDraft ? ' and to choose another for a variant' : ''} · without hydrogen masses a time step is {fs(DT_WITHOUT_HMR)} at most; a minimisation takes none · 2 fs is twice the steps of 4 fs for the same time, so about twice the cluster time</span>
      {sel && path && <>
        <Head label={STAGES.find(s => s.id === sel.stage)!.name + (madeFor2fs(mdpAsked(sc, sel.stage, sel.v)) ? ' for 2 fs, from ' : ' · ') + path} />
        {madeFor2fs(mdpAsked(sc, sel.stage, sel.v)) && text?.path === path && check?.mdps.find(r => r.path === path)?.summary && <MadeFor2fs stage={sel.stage} file={path} text={text.text} />}
        {setDraft && <div className="grid grid-cols-4 gap-3 max-[1100px]:grid-cols-2">{VARIANTS.map(v => {
          const now = mdpFile(sc, sel.stage, v)
          return <label key={variantKey(v) + now} className="flex flex-col gap-1 text-label uppercase text-muted-foreground">{variantName(v)}<Input size="sm" className="normal-case" defaultValue={now} onBlur={e => { const f = e.currentTarget.value.trim().replace(/^inputs\//, ''); if (f && f !== now) change(s => withMdp(s, sel.stage, v, f)) }} /></label>
        })}</div>}
        {text?.path === path && <pre className="m-0 max-h-[360px] overflow-auto rounded-xl border border-border bg-background px-3 py-2 text-caption">{text.text}</pre>}
      </>}
    </section>
  )
}

/** symbuilder · files (R4): what a build reads from the base folder, each file found or missing; mdp files read in place. */
export function BuildFilesView({ draft, setDraft, check, error, base }: { draft: BuildDraft; setDraft?: React.Dispatch<React.SetStateAction<BuildDraft>>; check: BuildCheck | null; error: string; base: string | null | undefined }) {
  const use = (sequence: string, answers: string | null) => setDraft?.(d => {
    const rest = Object.fromEntries(Object.entries(d.plan.science.answersBySequence).filter(([k]) => k !== sequence))
    return { ...d, plan: { ...d.plan, science: { ...d.plan.science, answersBySequence: answers == null ? rest : { ...rest, [sequence]: answers } } } }
  })
  const found = (path: string) => check?.files.find(f => f.path === path)?.found
  const [sel, setSel] = React.useState(draft.systems.saccharides[0] ?? '')
  const ff = check?.files.filter(f => f.kind === 'force field') ?? []
  const missing = Object.entries(check?.missing ?? {})
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1"><h2 className="m-0 text-title">files</h2><p className="m-0 text-caption text-muted-foreground">what a build reads from the base folder{base ? ' (' + base + ')' : ''}: each saccharide's .gro and .itp, the force field and its includes, the mdp file of each stage by variant · your files are only read</p></div>
      {!base && <Status level="info" word="note">no base folder yet: set it in settings → SymBuilder, and each file is looked for there</Status>}
      {error && <Status level="error">{error}</Status>}
      {missing.length > 0 && <Status level="warning" word="check">{missing.length === 1 ? 'one system is' : missing.length + ' systems are'} missing a file: {missing.slice(0, 3).map(([d, f]) => d.split('/').slice(1).join('/') + ' needs ' + f.join(', ')).join(' · ')}</Status>}
      <div className="grid grid-cols-[260px_minmax(0,1fr)] items-start gap-5">
        <div className="flex flex-col gap-2">
          <Head label="saccharides" n={draft.systems.saccharides.length} />
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            {!draft.systems.saccharides.length && <p className="m-0 px-4 py-3 text-caption text-muted-foreground">none yet: add them in systems</p>}
            {draft.systems.saccharides.map(c => {
              const ok = [found('molecules/saccharides/' + c + '.gro'), found('ff/' + c + '-ADD.itp')]
              return (
                <button key={c} onClick={() => setSel(c)} aria-current={sel === c ? 'true' : undefined} className={cn('flex w-full items-center justify-between border-b border-border px-4 py-2 text-left last:border-0', sel === c && 'bg-muted shadow-[inset_3px_0_0_var(--state)]')}>
                  <span className="flex flex-col"><b className="text-control">{c}</b><span className="text-caption text-muted-foreground">gro · itp</span></span>
                  {ok.includes(undefined) ? null : ok.every(Boolean) ? <Status inline level="ok" word="ready" /> : <Status inline level="error" word="missing" />}
                </button>
              )
            })}
          </div>
          <Head label="sequences" n={draft.systems.sequences.length} />
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            {draft.systems.sequences.map(q => <div key={q} className="flex items-center justify-between border-b border-border px-4 py-2 last:border-0"><span className="flex flex-col"><b className="text-control">{q}</b><span className="text-caption text-muted-foreground">PyMOL · cmd.fab("{q.toUpperCase()}")</span></span></div>)}
          </div>
        </div>
        <section aria-label="the selected saccharide and the force field" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
          {sel ? <>
            <div className="flex items-center justify-between"><b className="text-heading">{sel}</b><span className={cn('rounded-full px-2.5 py-0.5 text-[11px]', toneSoft.sky)}>saccharide</span></div>
            <Head label="files" />
            <div className="grid grid-cols-[110px_minmax(0,1fr)] items-baseline gap-x-3 gap-y-2"><b className="text-control">coordinates</b><Found found={found('molecules/saccharides/' + sel + '.gro')} path={'molecules/saccharides/' + sel + '.gro'} /><b className="text-control">topology</b><Found found={found('ff/' + sel + '-ADD.itp')} path={'ff/' + sel + '-ADD.itp'} /></div>
          </> : <span className="text-caption text-muted-foreground">add a saccharide in systems</span>}
          <Head label="force field" n={ff.length} />
          <div className="flex flex-col gap-1">{ff.map(f => <Found key={f.path} found={f.found} path={f.path} />)}{!ff.length && <span className="text-caption text-muted-foreground">{draft.plan.science.forcefield}.ff in ff/</span>}</div>
        </section>
      </div>
      <MdpFiles draft={draft} setDraft={setDraft} check={check} base={base} />
      {check && check.mdps.some(r => r.stages.length) && <MdpSettings rows={check.mdps.filter(r => r.stages.length)} />}
      {check?.pdb2gmx && <Pdb2gmxAnswers check={check.pdb2gmx} forcefield={draft.plan.science.forcefield} answers={draft.plan.science.answers} onUse={setDraft ? use : undefined} />}
    </div>
  )
}
