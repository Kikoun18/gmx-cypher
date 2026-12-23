// What would change in a system gmx-cypher built, against the build plan open now (8c R2): each difference and the first
// step it touches, then stage by stage what would run again. Nothing is written or started here.
import * as React from 'react'
import { postJson } from '../api'
import { fateText, stageName, type PlanWord, type StageFate, type StageRow, type SystemComparison } from '../lib/build/compare'
import type { BuildPlan } from '../lib/build/plan'
import type { Tone } from '../lib/tones'
import { cn, sizeText } from '../lib/utils'
import { Badge } from '../ui/badge'
import { Section } from '../ui/separator'
import { Status } from '../ui/status'

const TH = 'py-1 pr-4 text-left font-normal', TD = 'py-1 pr-4 align-baseline [overflow-wrap:anywhere]'
const HeadRow = ({ of }: { of: string[] }) => <thead><tr className="text-label uppercase text-muted-foreground">{of.map(h => <th key={h} scope="col" className={TH}>{h}</th>)}</tr></thead>
/** A mark in its hue; a quiet one where nothing happens. */
const Mark = ({ tone, children }: { tone?: Tone; children: React.ReactNode }) => (tone ? <Badge tone={tone} className="whitespace-nowrap">{children}</Badge> : <Badge variant="outline" className="whitespace-nowrap text-muted-foreground">{children}</Badge>)
const WORD: Record<PlanWord, Tone | undefined> = { 'as the plan': 'mint', differs: 'butter', 'not known': undefined }
export const PlanMark = ({ word }: { word: PlanWord }) => <Mark tone={WORD[word]}>{word}</Mark>
const FATE: Record<StageFate['fate'], Tone | undefined> = { stays: undefined, again: 'butter', submit: 'sky', after: 'lilac', aside: 'stone', windows: undefined, todo: undefined }

const moves = (s: StageRow) => ['again', 'submit', 'after', 'aside'].includes(s.fate)
const files = (s: StageRow) => (s.folder ? s.folder + '/' : s.files + ' files') + ', ' + sizeText(s.size)

export function WhatChanges({ name, folder, plan }: { name: string; folder: string; plan: BuildPlan }) {
  const [c, setC] = React.useState<SystemComparison | null>(null), [error, setError] = React.useState('')
  React.useEffect(() => {
    let alive = true
    postJson<SystemComparison>('/api/build/compare/system', { folder, plan }).then(x => { if (alive) { setC(x); setError('') } }, e => { if (alive) setError((e as Error).message) })
    return () => { alive = false }
  }, [folder, plan])
  const results = c?.stages.filter(moves).reduce((n, s) => n + s.results, 0) ?? 0
  return (
    <section aria-label={'what would change in ' + name} className="flex flex-col gap-3 text-caption">
      <div className="flex flex-col gap-0.5"><b className="text-control">what would change</b>
        <span className="text-muted-foreground">{name} · against the build plan open now, <b>{plan.name}</b> · nothing is written or started here</span></div>
      {error && <Status level="error">{error}</Status>}
      {!c ? !error && <span className="text-muted-foreground">reading its record and its input files…</span> : <>
        {c.differs.length > 0 ? <>
          <Section label="differences" />
          <table aria-label="differences" className="w-full tabular-nums"><HeadRow of={['what', 'made with', 'the plan now', 'first step it touches']} />
            <tbody>{c.differs.map(d => <tr key={d.what} className="border-t border-border/60"><td className={cn(TD, 'font-bold')}>{d.what}</td><td className={TD}>{d.was}</td><td className={cn(TD, 'font-bold')}>{d.now}</td><td className={TD}>{d.step}</td></tr>)}</tbody></table>
        </> : c.word === 'as the plan' && <Status level="ok" word="as the plan">every value and every input file, by SHA-256</Status>}
        {c.unknown.length > 0 && <Status level="warning" word={'not\u00a0known'}>what its steps read of these was not recorded, so whether they changed since can&apos;t be said: {c.unknown.join(', ')}</Status>}
        {c.nothing.length > 0 && <span className="text-muted-foreground">also different, and no step is done again for it: {c.nothing.join(' · ')}</span>}
        <span className="text-muted-foreground">the force field is compared by its name only: a file edited in it isn&apos;t noticed</span>
        <Section label="stage by stage" />
        <table aria-label="stage by stage" className="w-full tabular-nums"><HeadRow of={['stage', 'what would happen', 'why', 'set aside', 'ran on the cluster']} />
          <tbody>{c.stages.flatMap(s => [...(s.from && s.from > 1 ? [{ ...s, fate: 'stays' as const, kept: s.from - 1 }] : []), { ...s, kept: 0 }]).map(s => (
            <tr key={s.stage + s.fate} className={cn('border-t border-border/60', !moves(s) && 'text-muted-foreground')}>
              <td className={cn(TD, 'whitespace-nowrap', moves(s) && 'font-bold')}>{s.folder ?? stageName(s.stage)}</td>
              <td className={TD}><Mark tone={FATE[s.fate]}>{s.kept ? (s.kept > 1 ? 'steps 1 to ' + s.kept + ' stay' : 'step 1 stays') : fateText(s)}</Mark></td>
              <td className={cn(TD, 'text-muted-foreground')}>{s.kept ? '' : s.why}</td>
              <td className={TD}>{moves(s) ? files(s) : '–'}</td>
              <td className={TD}>{s.ran ?? '–'}</td>
            </tr>))}</tbody></table>
        {results > 0 && <span className="text-muted-foreground">{results === 1 ? 'one result in these folders stays where it is, and would be out of date' : results + ' results in these folders stay where they are, and would be out of date'}</span>}
      </>}
    </section>
  )
}
