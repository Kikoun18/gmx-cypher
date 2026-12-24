import { cellKey } from '../lib/build/plan'
import { Checkbox } from '../ui/checkbox'

/**
 * The systems grid (R1, T270), shared by systems and the overview (R2a): one table per saccharide, methods down,
 * sequences across, a box per cell, per row and per column. A row's or column's box shows a minus when some of its
 * cells are ticked, and a press ticks all of them unless all were. A cell `exists` leaves out has no box: the overview
 * found no system there.
 */
export function CellGrid({ methods, saccharides, sequences, ticked, onTick, verb, exists, words }: {
  methods: string[]; saccharides: string[]; sequences: string[]; ticked: Set<string>; onTick: (cells: string[], on: boolean) => void
  /** The cell box's label: "build m/c/q" in systems, "show m/c/q" in the overview. */
  verb: string
  exists?: (cell: string) => boolean
  /** What stands under a method's name: its variant. */
  words?: (method: string) => string
}) {
  const box = (label: string, all: string[]) => {
    const cells = exists ? all.filter(exists) : all
    if (!cells.length) return <span className="text-muted-foreground" title="no system here">–<span className="sr-only">no system here</span></span>
    const n = cells.filter(c => ticked.has(c)).length, state = n === cells.length ? true : n ? 'indeterminate' as const : false
    return <Checkbox aria-label={label} checked={state} onCheckedChange={() => onTick(cells, state !== true)} />
  }
  return (
    <div className="flex flex-col gap-3">
      {saccharides.map(c => (
        <div key={c} className="overflow-x-auto">
          <table aria-label={'cells of ' + c} className="border-collapse text-caption">
            <thead><tr>
              <th className="pr-3 text-left">{c}</th>
              {sequences.map(q => <th key={q} className="px-1.5 font-normal"><span className="flex flex-col items-center gap-1"><span className="max-w-[84px] truncate" title={q}>{q}</span>{box('every method of ' + q + ' in ' + c, methods.map(m => cellKey(m, c, q)))}</span></th>)}
              <th className="pl-2 align-bottom font-normal text-muted-foreground">row</th>
            </tr></thead>
            <tbody>{methods.map(m => (
              <tr key={m} className="border-t border-border">
                <td className="py-1 pr-3"><span className="block max-w-[120px] truncate" title={m}>{m}</span>{words && <span className="block text-muted-foreground">{words(m)}</span>}</td>
                {sequences.map(q => <td key={q} className="px-1.5 text-center">{box(verb + ' ' + cellKey(m, c, q), [cellKey(m, c, q)])}</td>)}
                <td className="pl-2 text-center">{box('every sequence of ' + m + ' in ' + c, sequences.map(q => cellKey(m, c, q)))}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ))}
    </div>
  )
}
