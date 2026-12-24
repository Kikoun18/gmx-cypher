import * as React from 'react'
import { getJson } from '../api'
import type { BuildCheck } from '../buildCheck'
import type { BuildDraft } from '../buildDraft'
import { stageMdp } from '../lib/build/mdp'
import type { AnswersCheck } from '../lib/build/pdb2gmx'
import { methodVariant, STAGES, type BuildPlan } from '../lib/build/plan'
import { toneSoft } from '../lib/tones'
import { cn } from '../lib/utils'
import { Button } from '../ui/button'
import { Status } from '../ui/status'

const Head = ({ label, n }: { label: string; n?: number }) => (
  <div className="flex items-center gap-2"><span className="text-label uppercase text-muted-foreground">{label}</span><span className="h-px flex-1 bg-border" />{n != null && <span className="text-control">{String(n).padStart(2, '0')}</span>}</div>
)
const Found = ({ found, path }: { found: boolean | undefined; path: string }) => (found == null ? <span className="text-caption text-muted-foreground">{path}</span> : <Status inline level={found ? 'ok' : 'error'} word={found ? 'found' : 'missing'}>{path}</Status>)

const lines = (n: number[]) => (n.length === 1 ? 'line ' + n[0] : 'lines ' + n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1])
const int = (n: number) => n.toLocaleString('en-US')

/**
 * What each mdp sets (R6), read only: the stages that grompp it, dt, nsteps as ns, and pull-nstxout (gmx's 50 when a
 * pulling mdp sets none). A # before a ; is part of the value to grompp, so a line with one is said, except in the
 * umbrella template, whose windows' mdp files write the comment with ; (T236).
 */
export function MdpSettings({ rows, plan }: { rows: BuildCheck['mdps']; plan: BuildPlan }) {
  const template = 'inputs/' + plan.science.mdp.us, onlyTemplate = (r: BuildCheck['mdps'][number]) => r.path === template && r.stages.length === 1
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
      {read.filter(r => r.summary!.hashed.length).map(r => onlyTemplate(r)
        ? <Status key={r.path} level="info" word="note">{r.path}, {lines(r.summary!.hashed)}: a # comment · each window&apos;s mdp writes it with ; instead</Status>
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

/** symbuilder · files (R4): what a build reads from the base folder, each file found or missing; mdp files read in place. */
export function BuildFilesView({ draft, setDraft, check, error, base }: { draft: BuildDraft; setDraft?: React.Dispatch<React.SetStateAction<BuildDraft>>; check: BuildCheck | null; error: string; base: string | null | undefined }) {
  const use = (sequence: string, answers: string | null) => setDraft?.(d => {
    const rest = Object.fromEntries(Object.entries(d.plan.science.answersBySequence).filter(([k]) => k !== sequence))
    return { ...d, plan: { ...d.plan, science: { ...d.plan.science, answersBySequence: answers == null ? rest : { ...rest, [sequence]: answers } } } }
  })
  const found = (path: string) => check?.files.find(f => f.path === path)?.found
  const [sel, setSel] = React.useState(draft.systems.saccharides[0] ?? ''), [text, setText] = React.useState<{ path: string; text: string } | null>(null)
  const open = (path: string) => getJson<{ text: string }>('/api/build/text?path=' + encodeURIComponent(path)).then(r => setText({ path, text: r.text }), e => setText({ path, text: (e as Error).message }))
  const ff = check?.files.filter(f => f.kind === 'force field') ?? []
  // The umbrella stage's template too (R6): the same mdp the build check and the steps use.
  const mdpFor = (stage: (typeof STAGES)[number]['id'], method: string) => (stage === 'min' ? draft.plan.science.mdp.min : stageMdp(draft.plan, stage, methodVariant(draft.systems, method)))
  const missing = Object.entries(check?.missing ?? {})
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1"><h2 className="m-0 text-title">files</h2><p className="m-0 text-caption text-muted-foreground">what a build reads from the base folder{base ? ' (' + base + ')' : ''}: each saccharide's .gro and .itp, the force field and its includes, the mdp file of each stage per method · read only</p></div>
      {!base && <Status level="info" word="note">no base folder yet: set it in settings → SymBuilder, and each file is looked for there</Status>}
      {error && <Status level="error">{error}</Status>}
      {missing.length > 0 && <Status level="warning" word="check">{missing.length === 1 ? 'one system is' : missing.length + ' systems are'} missing a file: {missing.slice(0, 3).map(([d, f]) => d.split('/').slice(1).join('/') + ' needs ' + f.join(', ')).join(' · ')}</Status>}
      <div className="grid grid-cols-[260px_minmax(0,1fr)_minmax(0,1fr)] items-start gap-5 max-[1180px]:grid-cols-[240px_minmax(0,1fr)]">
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
        <section aria-label="mdp files by stage and method" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 max-[1180px]:col-span-2">
          <Head label="mdp files · stage × method" />
          <div className="grid gap-x-3 gap-y-1.5 text-caption" style={{ gridTemplateColumns: '100px repeat(' + Math.max(1, draft.systems.methods.length) + ', minmax(0,1fr))' }}>
            <span className="text-label uppercase text-muted-foreground">stage</span>{draft.systems.methods.map(m => <span key={m} className="truncate text-label uppercase text-muted-foreground">{m}</span>)}
            {STAGES.filter(s => s.id !== 'sb').map(s => (
              <React.Fragment key={s.id}><b>{s.name}</b>{draft.systems.methods.map(m => { const f = 'inputs/' + mdpFor(s.id, m), ok = found(f), on = draft.plan.stages.find(x => x.id === s.id)?.on
                return <button key={m} disabled={!base} onClick={() => open(f)} className={cn('truncate rounded-md px-2 py-0.5 text-left', !on ? 'border border-dashed border-border text-muted-foreground' : ok === false ? 'border border-border bg-muted' : toneSoft.lilac)}>{f}{ok === false ? ' · missing' : ''}</button> })}</React.Fragment>
            ))}
          </div>
          {check?.timestep.map(t => <Status key={t} level="warning" word="check">{t}</Status>)}
          <span className="text-caption text-muted-foreground">your inputs/ files, used as they are · walkers use hmr_multi.mdp for every method, for now · click one to read it · a method without hmr is checked for a time step over 2 fs</span>
          {text && <><Head label={text.path} /><pre className="m-0 max-h-[360px] overflow-auto rounded-xl border border-border bg-background px-3 py-2 text-caption">{text.text}</pre></>}
        </section>
      </div>
      {check && check.mdps.length > 0 && <MdpSettings rows={check.mdps} plan={draft.plan} />}
      {check?.pdb2gmx && <Pdb2gmxAnswers check={check.pdb2gmx} forcefield={draft.plan.science.forcefield} answers={draft.plan.science.answers} onUse={setDraft ? use : undefined} />}
    </div>
  )
}
