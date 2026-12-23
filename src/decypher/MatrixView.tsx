// The interaction matrix at the top of compare (R6a, T285, T289): the kit's drawing of it, which value a cell shows, the
// cell under the pointer or the focus in words, and its exports.

import * as React from 'react'
import { FigureMenu, KitTree } from '../core/Chart'
import { charts, type ChartExport } from '../core/chartState'
import type { Analysis, Palette, Rule } from '../core/kit'
import { kit } from '../core/theme'
import { Status } from '../ui/status'
import { ToggleGroup, ToggleGroupItem } from '../ui/toggle-group'
import { interactionMatrix, matrixCsv, matrixFigureOf, rowNote } from './matrix'

export function MatrixCard({ rdfs, rule, onRule, pal, template }: { rdfs: Analysis[]; rule: Rule; onRule: (r: Rule) => void; pal: Palette; template: string }) {
  const m = React.useMemo(() => interactionMatrix(rdfs), [rdfs]), note = React.useMemo(() => rowNote(rdfs), [rdfs]), box = React.useRef<HTMLDivElement>(null)
  // Tab stops at one cell, the arrows move from it; the cell pointed at or focused is read out under the matrix.
  const [stop, setStop] = React.useState<[number, number]>([0, 0]), [read, setRead] = React.useState<[number, number] | null>(null)
  const inside = ([i, j]: [number, number]): [number, number] => [Math.min(i, m.rows.length - 1), Math.min(j, m.cols.length - 1)], at = inside(stop), told = read && inside(read)
  const out = kit.matrixChart({ m, rule, pal, at }), cell = (t: EventTarget) => (t as Element).closest('[data-cell]')?.getAttribute('data-cell')?.split(',').map(Number) as [number, number] | undefined
  const onKey = (e: React.KeyboardEvent) => {
    const to = cell(e.target) && kit.matrixStep(m, at, e.key)
    if (!to) return
    e.preventDefault()
    box.current?.querySelector<SVGElement>('[data-cell="' + to.join() + '"]')?.focus()
  }
  const exp: ChartExport = { ...matrixFigureOf(rdfs, rule, template, pal), fields: { command: 'rdf' }, points: 'every value and its r', csv: () => matrixCsv(m, rdfs) }
  return (
    <section aria-label="interaction matrix" data-slot="chart" className="flex min-w-0 flex-col rounded-xl border border-border bg-card" onMouseEnter={e => { charts.pointed = e.currentTarget }} onMouseLeave={e => { if (charts.pointed === e.currentTarget) charts.pointed = null }}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-border px-4 py-2">
        <span className="text-label uppercase text-muted-foreground">Interaction matrix · {m.rows.length} × {m.cols.length}</span>
        <span className="flex-1" />
        <ToggleGroup type="single" size="sm" value={rule} onValueChange={v => v && onRule(v as Rule)} aria-label="a cell shows">{(['peak', 'shell'] as const).map(r => <ToggleGroupItem key={r} value={r}>{kit.RULES[r]}</ToggleGroupItem>)}</ToggleGroup>
        <FigureMenu exp={exp} figure={p => matrixFigureOf(rdfs, rule, template, p)} />
      </div>
      <div className="flex min-w-0 flex-col gap-2 px-4 pb-3 pt-1 text-caption">
        <div ref={box} className="overflow-x-auto p-1" onKeyDown={onKey} onMouseOver={e => setRead(cell(e.target) ?? null)} onMouseLeave={() => setRead(null)} onFocus={e => { const c = cell(e.target); if (c) { setStop(c); setRead(c) } }} onBlur={() => setRead(null)}><KitTree tree={out.tree} /></div>
        <p className="m-0 min-h-[2lh] text-muted-foreground">{told ? kit.matrixWords(m, ...told) : kit.matrixHint(rule)}</p>
        {note && <Status level="warning">{note}</Status>}
      </div>
    </section>
  )
}
