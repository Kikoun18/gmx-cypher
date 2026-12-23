// The interaction matrix at the top of compare (R6a, T285, T289): the kit's drawing of it, which value a cell shows, the
// cell under the pointer or the focus in words, the cell opened below it (R6b), and its exports.

import * as React from 'react'
import { FigureMenu, KitTree } from '../core/Chart'
import { charts, type ChartExport } from '../core/chartState'
import type { Analysis, Matrix, Palette, Rule, Sel } from '../core/kit'
import { kit } from '../core/theme'
import { pressed } from '../lib/shortcuts'
import { NumberField } from '../ui/number-field'
import { Status } from '../ui/status'
import { ToggleGroup, ToggleGroupItem } from '../ui/toggle-group'
import { ShellFields } from '../views/ChartSettings'
import { interactionMatrix, matrixCsv, matrixFigureOf, matrixGroups, rowNote, rulesOf } from './matrix'

/** `cell`: what is shown below the matrix for an open one, by its RDF and group. */
export function MatrixCard({ rdfs, rule: asked, onRule, r, onR, pal, template, cell: below }: { rdfs: Analysis[]; rule: Rule; onRule: (r: Rule) => void; /** The r of the coordination numbers, in nm (T344). */ r: number | null; onR: (r: number | null) => void; pal: Palette; template: string; cell: (o: { m: Matrix; at: [number, number]; a: Analysis; g: Sel; onClose: () => void }) => React.ReactNode }) {
  const rules = rulesOf(rdfs), rule = rules.includes(asked) ? asked : 'peak'
  const m = React.useMemo(() => interactionMatrix(rdfs, r), [rdfs, r]), note = React.useMemo(() => rowNote(rdfs), [rdfs]), box = React.useRef<HTMLDivElement>(null)
  // Tab stops at one cell, the arrows move from it; the cell pointed at or focused is read out under the matrix.
  const [stop, setStop] = React.useState<[number, number]>([0, 0]), [read, setRead] = React.useState<[number, number] | null>(null)
  const inside = ([i, j]: [number, number]): [number, number] => [Math.min(i, m.rows.length - 1), Math.min(j, m.cols.length - 1)], at = inside(stop), told = read && inside(read)
  // The open cell by its RDF and its group, so it stays open while other RDFs come and go, and closes with its own.
  const [opened, setOpen] = React.useState<{ id: string; name: string } | null>(null), groups = React.useMemo(() => matrixGroups(rdfs).rows, [rdfs]), row = rdfs.findIndex(a => a.id === opened?.id), col = row < 0 ? -1 : groups[row].findIndex(g => g?.name === opened!.name), open: [number, number] | null = col < 0 ? null : [row, col]
  const press = (t: EventTarget) => { const c = cell(t), g = c && groups[c[0]][c[1]]; if (g) setOpen(open?.join() === c.join() ? null : { id: rdfs[c[0]].id, name: g.name }) }
  const out = kit.matrixChart({ m, rule, pal, at, open }), cell = (t: EventTarget) => (t as Element).closest('[data-cell]')?.getAttribute('data-cell')?.split(',').map(Number) as [number, number] | undefined
  const onKey = (e: React.KeyboardEvent) => {
    if (pressed(e, 'enter') || pressed(e, 'space')) { e.preventDefault(); press(e.target); return }
    const to = cell(e.target) && kit.matrixStep(m, at, e.key)
    if (!to) return
    e.preventDefault()
    box.current?.querySelector<SVGElement>('[data-cell="' + to.join() + '"]')?.focus()
  }
  const exp: ChartExport = { ...matrixFigureOf(rdfs, rule, template, pal, r), fields: { command: 'rdf' }, points: 'every value and its r', csv: () => matrixCsv(m, rdfs) }
  return (
    <section aria-label="interaction matrix" data-slot="chart" className="flex min-w-0 flex-col rounded-xl border border-border bg-card" onMouseEnter={e => { charts.pointed = e.currentTarget }} onMouseLeave={e => { if (charts.pointed === e.currentTarget) charts.pointed = null }}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-border px-4 py-2">
        <span className="text-label uppercase text-muted-foreground">Interaction matrix · {m.rows.length} × {m.cols.length}</span>
        <span className="flex-1" />
        <ToggleGroup type="single" size="sm" value={rule} onValueChange={v => v && onRule(v as Rule)} aria-label="a cell shows">{rules.map(x => <ToggleGroupItem key={x} value={x}>{kit.RULES[x]}</ToggleGroupItem>)}</ToggleGroup>
        <FigureMenu exp={exp} figure={p => matrixFigureOf(rdfs, rule, template, p, r)} />
      </div>
      {rule === 'shell' && <div className="grid max-w-md grid-cols-2 gap-3 px-4 pt-3"><ShellFields id="matrix" /></div>}
      {rule === 'number' && <div className="grid max-w-md grid-cols-2 gap-3 px-4 pt-3"><NumberField id="matrix-r" label="coordination number at r" unit="nm" value={r ?? undefined} unset="none" ok={v => v > 0} onValue={v => onR(v ?? null)} /></div>}
      <div className="flex min-w-0 flex-col gap-2 px-4 pb-3 pt-1 text-caption">
        <div ref={box} className="overflow-x-auto p-1" onClick={e => press(e.target)} onKeyDown={onKey} onMouseOver={e => setRead(cell(e.target) ?? null)} onMouseLeave={() => setRead(null)} onFocus={e => { const c = cell(e.target); if (c) { setStop(c); setRead(c) } }} onBlur={() => setRead(null)}><KitTree tree={out.tree} /></div>
        <p className="m-0 min-h-[2lh] text-muted-foreground">{told ? kit.matrixWords(m, ...told) : kit.matrixHint(m, rule, ', press it to open it')}</p>
        {note && <Status level="warning">{note}</Status>}
      </div>
      {open && below({ m, at: open, a: rdfs[row], g: groups[row][col]!, onClose: () => setOpen(null) })}
    </section>
  )
}
