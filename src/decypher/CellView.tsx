// A cell of the interaction matrix, open below it (R6b): its two groups ringed on the structure, its RDF, and the share of
// frames with an H-bond between them, or the batch that would give it (T286, T287).

import * as React from 'react'
import { X } from 'lucide-react'
import { getJson } from '../api'
import { ChartPanel } from '../core/Chart'
import { fromRanges } from '../core/index'
import type { Analysis, Matrix, Mol, Palette, Sel, Struct } from '../core/kit'
import { kit } from '../core/theme'
import type { Job } from '../jobs'
import { Button } from '../ui/button'
import { Status } from '../ui/status'
import type { RecordLike } from './parse'
import { bonded, cellRing, findBonds, hbondOffer, noBondWhy, occupancy, optionsSaid, ringWhy, type BondRun, type HbondOffer } from './cell'
import { text } from './sources'
import { StructurePanel, type StructureHandle } from './panels'
import type { View } from './state'

const plural = (n: number, one: string) => n + ' ' + one + (n === 1 ? '' : 's')

/** The finished H-bond results a cell can take its occupancy from: gmx-cypher's own jobs, newest first, each record read once, then the others compare shows. */
function useBondRuns(shown: Analysis[], jobs: Job[]): { runs: BondRun[]; reading: boolean } {
  const ids = jobs.filter(j => j.status === 'done' && j.kind.startsWith('hbond')).sort((a, b) => b.created.localeCompare(a.created)).map(j => j.id), key = ids.join()
  const [records, setRecords] = React.useState<Record<string, RecordLike | null>>({}), asked = React.useRef(new Set<string>())
  React.useEffect(() => {
    for (const id of key ? key.split(',') : []) if (!asked.current.has(id)) {
      asked.current.add(id)
      getJson<RecordLike>('/api/jobs/' + id + '/record').then(r => setRecords(x => ({ ...x, [id]: r })), () => setRecords(x => ({ ...x, [id]: null })))
    }
  }, [key])
  return React.useMemo(() => {
    const own = shown.flatMap((a): BondRun[] => (a.command?.startsWith('hbond') && a.ref && a.sels[0] ? [{ id: a.id, title: a.title, trajectory: a.run?.trajectory ?? null, groups: [a.ref.atoms, a.sels[0].atoms], y: a.sels[0].y }] : []))
    const theirs = (key ? key.split(',') : []).flatMap((id): BondRun[] => { const r = records[id]; return r && r.groups.length > 1 ? [{ id: 'job:' + id, title: jobs.find(j => j.id === id)?.name ?? jobs.find(j => j.id === id)?.title ?? id, trajectory: r.inputs?.trajectory?.path ?? null, groups: [fromRanges(r.groups[0].atoms), fromRanges(r.groups[1].atoms)], how: optionsSaid(r) }] : [] })
    return { runs: [...theirs, ...own.filter(o => !theirs.some(r => r.id === o.id))], reading: (key ? key.split(',') : []).some(id => !(id in records)) }
  }, [shown, key, records, jobs])
}

/** The occupancy of a cell, or why there is none yet and the batch that would make it; the number of runs is said before anything is pressed. */
function Bonds({ a, g, m, rdfs, shown, jobs, allow, struct, onBatch, onOpenJob }: { a: Analysis; g: Sel; m: Matrix; rdfs: Analysis[]; shown: Analysis[]; jobs: Job[]; allow: string[]; struct?: Struct; onBatch: (o: HbondOffer) => void; onOpenJob: (id: string) => void }) {
  const { runs, reading } = useBondRuns(shown, jobs), found = findBonds(a, g, runs), run = found[0]
  const [read, setRead] = React.useState<Record<string, ReturnType<typeof bonded> | string>>({}), id = run?.id, known = run?.y
  React.useEffect(() => {
    if (!id || known || read[id]) return
    text('/api/jobs/' + id.replace(/^job:/, '') + '/output?kind=xvg').then(occupancy).then(o => setRead(x => ({ ...x, [id]: o })), e => setRead(x => ({ ...x, [id]: (e as Error).message })))
  }, [id, known, read])
  const got = run && (run.y ? bonded(run.y) : read[run.id]), offer = hbondOffer(a, g, rdfs, allow), none = noBondWhy(a, g, struct), cells = m.cells.flat().filter(Boolean).length
  return (
    <div className="flex min-w-0 flex-col items-start gap-2 text-control">
      <span className="text-label uppercase text-muted-foreground">H-bond occupancy</span>
      {got && typeof got === 'object' ? <>
        <span className="text-display font-bold">{(100 * got.bonded / got.frames).toFixed(1)} %</span>
        <span>{got.bonded} of {plural(got.frames, 'frame')} {got.bonded === 1 ? 'has' : 'have'} at least one H-bond between them · {got.mean.toFixed(2)} on average</span>
        <span className="text-caption text-muted-foreground">counted in {run.title}, on this RDF's trajectory{run.how ? ', with ' + run.how : ''}{found.length > 1 ? ' · one of ' + found.length + ' such results' : ''}</span>
        {run.id.startsWith('job:') && <Button variant="outline" size="sm" onClick={() => onOpenJob(run.id.slice(4))}>open its result</Button>}
      </> : got ? <Status level="error">{got}</Status> : run || reading ? <span className="text-muted-foreground">reading…</span> : <>
        <span>no result of gmx hbond between these two groups on this trajectory, among your jobs and what compare shows</span>
        {none && <Status level="warning">{none}</Status>}
        {'why' in offer ? <Status level="info">{offer.why}</Status> : <>
          <span className="text-caption text-muted-foreground">{plural(offer.only.length, 'run')} of gmx hbond for this cell, one for each trajectory of the RDFs compared{offer.left ? ' (without ' + plural(offer.left, 'RDF') + ' whose trajectory is not known or not in an allowed folder)' : ''}. The whole matrix, {plural(cells, 'cell')}, would be {plural(cells * offer.only.length, 'run')}.</span>
          <Button variant="outline" size="sm" onClick={() => onBatch(offer)} title="opens set-up's batch with these two groups and trajectories; nothing runs until you press run there">set up {plural(offer.only.length, 'run')} as a batch</Button>
        </>}
      </>}
      <span className="text-caption text-muted-foreground">distances and contact lifetimes are not offered yet</span>
    </div>
  )
}

export function CellView({ m, at, a, g, rdfs, shown, jobs, allow, mol, struct, pal, view, handle, onActive, onClose, onBatch, onOpenJob }: {
  m: Matrix; at: [number, number]; a: Analysis; g: Sel; rdfs: Analysis[]; shown: Analysis[]; jobs: Job[]; allow: string[]; mol: Mol | null; struct?: Struct; pal: Palette; view: View
  handle: (h: StructureHandle | null) => void; onActive: () => void; onClose: () => void; onBatch: (o: HbondOffer) => void; onOpenJob: (id: string) => void
}) {
  // Both groups drawn as their RDF's card draws them, and ringed; nothing else of the RDF.
  const sels = React.useMemo(() => [g], [g]), refs = React.useMemo(() => (a.ref ? [{ label: a.ref.name, atoms: a.ref.atoms }] : []), [a]), ring = React.useMemo(() => cellRing(a, g), [a, g])
  const curves = React.useMemo(() => { const one = { ...a, sels: [g] }; return kit.withLegend(kit.buildCurves({ focus: one, plotted: [one], selected: [g.name], colorBy: 'group', pal, tones: {} })) }, [a, g, pal]), why = ringWhy(a, g)
  return (
    <section aria-label={'cell ' + m.rows[at[0]].name + ' × ' + m.cols[at[1]].name} className="flex flex-col gap-3 border-t border-border px-4 py-3">
      <div className="flex items-start gap-3">
        <p className="m-0 min-w-0 flex-1 text-control font-bold">{kit.matrixWords(m, ...at)}</p>
        <Button variant="ghost" size="icon-sm" aria-label="close the cell" onClick={onClose}><X /></Button>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-4">
        <div className="flex min-w-0 flex-col rounded-lg border border-border">
          <StructurePanel ref={handle} className="min-h-[280px]" mol={mol} pal={pal} view={view} sels={sels} selected={SHOWN} refs={refs} hoverSel={-1} ring={ring} onPick={() => {}} onActive={onActive}
            empty={<><span className="text-heading font-bold">No structure</span><span className="max-w-[40ch] text-caption text-muted-foreground">{a.structNote}</span></>} />
          {why && mol && <p className="m-0 border-t border-border px-3 py-2 text-caption text-muted-foreground">{why}</p>}
        </div>
        <ChartPanel className="h-[280px] flex-none" curves={curves} grid={a.x} xlabel={a.xlabel} ylabel={a.ylabel} pal={pal} marks="both" />
      </div>
      <Bonds {...{ a, g, m, rdfs, shown, jobs, allow, struct, onBatch, onOpenJob }} />
    </section>
  )
}
const SHOWN = [0]
