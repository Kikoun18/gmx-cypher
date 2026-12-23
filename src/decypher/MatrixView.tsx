// The interaction matrix at the top of compare (R6a, T285, T289): the kit's drawing of it, which value a cell shows, the
// cell under the pointer or the focus in words, the cell opened below it (R6b), its fingerprints side by side or one less
// another (R6c), and its exports.

import * as React from 'react'
import { FigureMenu, KitTree } from '../core/Chart'
import { charts, type ChartExport } from '../core/chartState'
import type { Analysis, Matrix, Palette, Prints, Rule, Sel } from '../core/kit'
import { kit } from '../core/theme'
import { pressed } from '../lib/shortcuts'
import { NumberField } from '../ui/number-field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select'
import { Status } from '../ui/status'
import { ToggleGroup, ToggleGroupItem } from '../ui/toggle-group'
import { ShellFields } from '../views/ChartSettings'
import { interactionMatrix, matrixCsv, matrixFigureOf, matrixGroups, printsOf, rowNotes, rulesOf } from './matrix'
import type { View } from './state'

/** One matrix drawn: Tab stops at one cell, the arrows move from it, and a cell opens when it is pressed. `onRead`: the cell pointed at or focused. */
function Sheet({ onRead, onPress, ...o }: Omit<Parameters<typeof kit.matrixChart>[0], 'at'> & { onRead: (at: [number, number] | null) => void; onPress?: (at: [number, number]) => void }) {
  const [stop, setStop] = React.useState<[number, number]>([0, 0]), box = React.useRef<HTMLDivElement>(null)
  const { grid } = kit.matrixChart(o), at: [number, number] = [Math.min(stop[0], grid.rows.length - 1), Math.min(stop[1], grid.cols.length - 1)], out = kit.matrixChart({ ...o, at })
  const cell = (t: EventTarget) => (t as Element).closest('[data-cell]')?.getAttribute('data-cell')?.split(',').map(Number) as [number, number] | undefined
  const press = (t: EventTarget) => { const c = cell(t); if (c && grid.faces[c[0]][c[1]].opens) onPress?.(c) }
  const onKey = (e: React.KeyboardEvent) => {
    if (pressed(e, 'enter') || pressed(e, 'space')) { e.preventDefault(); press(e.target); return }
    const to = cell(e.target) && kit.matrixStep(grid, at, e)
    if (!to) return
    e.preventDefault()
    box.current?.querySelector<SVGElement>('[data-cell="' + to.join() + '"]')?.focus()
  }
  return <div ref={box} className="max-w-full overflow-x-auto p-1" onClick={e => press(e.target)} onKeyDown={onKey} onMouseOver={e => onRead(cell(e.target) ?? null)} onMouseLeave={() => onRead(null)} onFocus={e => { const c = cell(e.target); if (c) { setStop(c); onRead(c) } }} onBlur={() => onRead(null)}><KitTree tree={out.tree} /></div>
}

/** Two of the fingerprints, the first less the second (R6c); choosing the other one's swaps them. */
function Pair({ names, pair, onPair }: { names: string[]; pair: [number, number]; onPair: (p: [number, number]) => void }) {
  const pick = (k: 0 | 1) => (
    <Select value={String(pair[k])} onValueChange={v => { const to = Number(v), other = pair[1 - k] === to ? pair[k] : pair[1 - k]; onPair(k ? [other, to] : [to, other]) }}>
      <SelectTrigger size="sm" className="w-44" aria-label={k ? 'less this fingerprint' : 'this fingerprint'}><SelectValue /></SelectTrigger>
      <SelectContent>{names.map((n, i) => <SelectItem key={i} value={String(i)}>{n}</SelectItem>)}</SelectContent>
    </Select>
  )
  return <span className="flex flex-wrap items-center gap-2">{pick(0)}<span aria-hidden>−</span>{pick(1)}</span>
}

const PRINTS: readonly Prints[] = ['all in one', 'side by side', 'difference']
/** What the view keeps of the matrix. */
type Kept = Pick<View, 'matrix' | 'matrixR' | 'prints' | 'pair'>
/** `cell`: what is shown below the matrix for an open one, by its RDF and group. */
export function MatrixCard({ rdfs, view, onView, pal, template, cell: below }: { rdfs: Analysis[]; view: Kept; onView: (v: Partial<Kept>) => void; pal: Palette; template: string; cell: (o: { m: Matrix; at: [number, number]; a: Analysis; g: Sel; onClose: () => void }) => React.ReactNode }) {
  const r = view.matrixR, rules = rulesOf(rdfs), rule = rules.includes(view.matrix) ? view.matrix : 'peak'
  const m = React.useMemo(() => interactionMatrix(rdfs, r), [rdfs, r]), { show, pair } = printsOf(m, view), minus = show === 'difference' ? pair : undefined, note = rowNotes(rdfs, m, pair)[show]
  // The cell pointed at or focused is read out under the matrix.
  const [told, setTold] = React.useState<string | null>(null), read = (words: (i: number, j: number) => string) => (c: [number, number] | null) => setTold(c && words(...c))
  // The open cell by its RDF and its group's place in it (two can be named alike), so it stays open while other RDFs come and go, and closes with its own.
  const [opened, setOpen] = React.useState<{ id: string; nth: number } | null>(null), groups = React.useMemo(() => matrixGroups(rdfs).rows, [rdfs]), row = rdfs.findIndex(a => a.id === opened?.id), col = row < 0 ? -1 : groups[row].findIndex(g => g && rdfs[row].sels.indexOf(g) === opened!.nth), open: [number, number] | null = col < 0 ? null : [row, col]
  const press = ([i, j]: [number, number]) => { const g = groups[i][j]; if (g) setOpen(open?.join() === [i, j].join() ? null : { id: rdfs[i].id, nth: rdfs[i].sels.indexOf(g) }) }
  // Closed by its ×, the cell it was opened from has the focus again.
  const [box, setBox] = React.useState<HTMLElement | null>(null), close = () => { box?.querySelector<SVGElement>('[data-cell][aria-pressed=true]')?.focus(); setOpen(null) }
  const figure = (p: Palette) => matrixFigureOf(rdfs, rule, template, p, r, { show, pair }), exp: ChartExport = { ...figure(pal), fields: { command: 'rdf' }, points: 'every value and its r', csv: () => matrixCsv(m, rdfs, rule, minus) }
  const sheets = show === 'side by side' ? m.prints! : [null], left = Math.max(0, ...sheets.flatMap(p => p?.rows.map(i => m.rows[i].own!.length) ?? []))
  return (
    <section ref={setBox} aria-label="interaction matrix" data-slot="chart" className="flex min-w-0 flex-col rounded-xl border border-border bg-card" onMouseEnter={e => { charts.pointed = e.currentTarget }} onMouseLeave={e => { if (charts.pointed === e.currentTarget) charts.pointed = null }}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-border px-4 py-2">
        <span className="text-label uppercase text-muted-foreground">Interaction matrix · {m.rows.length} × {m.cols.length}</span>
        <span className="flex-1" />
        <ToggleGroup type="single" size="sm" value={rule} onValueChange={v => v && onView({ matrix: v as Rule })} aria-label="a cell shows">{rules.map(x => <ToggleGroupItem key={x} value={x}>{kit.RULES[x]}</ToggleGroupItem>)}</ToggleGroup>
        <FigureMenu exp={exp} figure={figure} />
      </div>
      {m.prints && <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pt-3">
        <span className="text-label uppercase text-muted-foreground">{m.prints.length} fingerprints</span>
        <ToggleGroup type="single" size="sm" value={show} onValueChange={v => v && onView({ prints: v as Prints })} aria-label="the fingerprints">{PRINTS.map(x => <ToggleGroupItem key={x} value={x}>{x}</ToggleGroupItem>)}</ToggleGroup>
        {minus && <Pair names={m.prints.map(p => p.name)} pair={minus} onPair={p => onView({ pair: p.map(i => m.prints![i].rows.map(k => m.rows[k].id)) as [string[], string[]] })} />}
      </div>}
      {rule === 'shell' && <div className="grid max-w-md grid-cols-2 gap-3 px-4 pt-3"><ShellFields id="matrix" /></div>}
      {rule === 'number' && <div className="grid max-w-md grid-cols-2 gap-3 px-4 pt-3"><NumberField id="matrix-r" label="coordination number at r" unit="nm" value={r ?? undefined} unset="none" ok={v => v > 0} onValue={v => onView({ matrixR: v ?? null })} /></div>}
      <div className="flex min-w-0 flex-col gap-2 px-4 pb-3 pt-1 text-caption">
        {minus ? <Sheet m={m} rule={rule} pal={pal} pair={minus} onRead={read((i, j) => kit.diffWords(kit.matrixDiff(m, rule, minus), i, j))} />
          : <div className="flex min-w-0 flex-wrap gap-x-6 gap-y-3">{sheets.map(p => {
              const at = (i: number) => (p ? p.rows[i] : i), k = p && open ? p.rows.indexOf(open[0]) : -1
              return (
                <div key={p?.name ?? ''} className="min-w-0">
                  {p && <h4 className="m-0 pt-2 text-control font-bold">{p.name}</h4>}
                  <Sheet m={m} rule={rule} pal={pal} {...(p ? { rows: p.rows, left } : {})} open={!p ? open : k < 0 ? null : [k, open![1]]} onRead={read((i, j) => (p ? p.name + ' · ' : '') + kit.matrixWords(m, at(i), j))} onPress={([i, j]) => press([at(i), j])} />
                </div>
              )
            })}</div>}
        <p className="m-0 min-h-[2lh] text-muted-foreground">{told ?? (minus ? kit.diffHint(kit.matrixDiff(m, rule, minus)) : kit.matrixHint(m, rule, ', press it to open it'))}</p>
        {minus && kit.diffNotes(kit.matrixDiff(m, rule, minus)).map(n => <Status key={n} level="info">{n}</Status>)}
        {note && <Status level="warning">{note}</Status>}
      </div>
      {open && !minus && below({ m, at: open, a: rdfs[row], g: groups[row][col]!, onClose: close })}
    </section>
  )
}
