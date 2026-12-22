// Settings → charts (R3a): how every chart of the page and of its HTML export is drawn, kept in this browser.

import * as React from 'react'
import { pressed } from '../lib/shortcuts'
import { STEP_UNITS, useChartPrefs } from '../core/chartPrefs'
import { Input } from '../ui/input'
import { Field, FieldHint, Label } from '../ui/label'

/** A tick step, typed freely and kept when it is left (Enter or elsewhere): empty, or no number above 0, is auto. */
function StepField({ unit, step, onStep }: { unit: string; step: number | undefined; onStep: (v: number | undefined) => void }) {
  const [text, setText] = React.useState(step == null ? '' : String(step)), [was, setWas] = React.useState(step), id = 'step-' + unit.replace(/\W/g, '-')
  if (was !== step) { setWas(step); setText(step == null ? '' : String(step)) }
  const keep = () => { const v = Number(text.trim().replace(',', '.')), next = Number.isFinite(v) && v > 0 ? v : undefined; if (next !== step) onStep(next); setText(next == null ? '' : String(next)) }
  return (
    <Field>
      <Label htmlFor={id}>tick step · <span className="normal-case">{unit}</span></Label>
      <Input id={id} size="sm" inputMode="decimal" value={text} placeholder="auto" onChange={e => setText(e.target.value)} onBlur={keep} onKeyDown={e => pressed(e, 'enter') && keep()} />
    </Field>
  )
}

export function ChartSettings() {
  const [{ steps }, set] = useChartPrefs()
  return (
    <>
      <div className="grid grid-cols-4 gap-x-4 gap-y-3 max-[640px]:grid-cols-2">
        {STEP_UNITS.map(u => <StepField key={u} unit={u} step={steps[u]} onStep={v => { const { [u]: _, ...rest } = steps; set({ steps: v == null ? rest : { ...rest, [u]: v } }) }} />)}
      </div>
      <FieldHint>empty: auto, in steps of 1, 2, 2.5 or 5 · a step that would draw over 200 ticks on an axis, or fewer than two, is not used there, and the chart says so · kept in this browser, for the page and its HTML export</FieldHint>
    </>
  )
}
