// Settings → charts (R3a, R4a): how every chart of the page and of its HTML export is drawn, and where sampling is
// called poor; which points of an umbrella PMF count (R5a); kept in this browser.

import * as React from 'react'
import { pressed } from '../lib/shortcuts'
import { PMF_RANGE } from '../lib/correct'
import { LIMITS } from '../lib/wham'
import { STEP_UNITS, useChartPrefs } from '../core/chartPrefs'
import { Input } from '../ui/input'
import { Field, FieldHint, Label } from '../ui/label'

/** A number typed freely and kept when it is left (Enter or elsewhere): one `ok` refuses, or none, is as if none were set. */
function NumberField({ id, label, unit, value, unset, ok, onValue }: { id: string; label: string; unit?: string; value: number | undefined; unset: string; ok: (v: number) => boolean; onValue: (v: number | undefined) => void }) {
  const said = value == null ? '' : String(value), [text, setText] = React.useState(said), [was, setWas] = React.useState(value)
  if (was !== value) { setWas(value); setText(said) }
  const keep = () => { const t = text.trim().replace(',', '.'), v = Number(t), next = t && Number.isFinite(v) && ok(v) ? v : undefined; if (next !== value) onValue(next); setText(said) }
  return (
    <Field>
      <Label htmlFor={id}>{label}{unit && <> · <span className="normal-case">{unit}</span></>}</Label>
      <Input id={id} size="sm" inputMode="decimal" value={text} placeholder={unset} onChange={e => setText(e.target.value)} onBlur={keep} onKeyDown={e => pressed(e, 'enter') && keep()} />
    </Field>
  )
}

export function ChartSettings() {
  const [{ steps, limits, pmf }, set] = useChartPrefs(), share = (v: number) => v >= 0 && v <= 1
  return (
    <>
      <div className="grid grid-cols-4 gap-x-4 gap-y-3 max-[640px]:grid-cols-2">
        {STEP_UNITS.map(u => <NumberField key={u} id={'step-' + u.replace(/\W/g, '-')} label="tick step" unit={u} value={steps[u]} unset="auto" ok={v => v > 0} onValue={v => { const { [u]: _, ...rest } = steps; set({ steps: v == null ? rest : { ...rest, [u]: v } }) }} />)}
      </div>
      <FieldHint>empty: auto, in steps of 1, 2, 2.5 or 5 · a step that would draw over 200 ticks on an axis, or fewer than two, is not used there, and the chart says so · kept in this browser, for the page and its HTML export</FieldHint>
      <div className="grid grid-cols-4 gap-x-4 gap-y-3 max-[640px]:grid-cols-2">
        <NumberField id="limit-overlap" label="low overlap" unit="below" value={limits.overlap} unset={String(LIMITS.overlap)} ok={share} onValue={v => set({ limits: { ...limits, overlap: v ?? LIMITS.overlap } })} />
        <NumberField id="limit-share" label="poor bin" unit="below, %" value={+(limits.share * 100).toPrecision(6)} unset={String(LIMITS.share * 100)} ok={v => share(v / 100)} onValue={v => set({ limits: { ...limits, share: v == null ? LIMITS.share : v / 100 } })} />
        <NumberField id="pmf-from" label="umbrella PMF from" unit="nm" value={pmf.from} unset={String(PMF_RANGE.from)} ok={v => v >= 0} onValue={v => set({ pmf: { ...pmf, from: v ?? PMF_RANGE.from } })} />
        <NumberField id="pmf-to" label="umbrella PMF to" unit="nm" value={pmf.to ?? undefined} unset="last window" ok={v => v > pmf.from} onValue={v => set({ pmf: { ...pmf, to: v ?? null } })} />
      </div>
      <FieldHint>marked red: two neighbouring windows whose overlap (0 to 1) is lower, on a WHAM result and in the predicted overlap of a plan; on a WHAM result, a bin between the windows whose count, summed over them all, is a lower share of the mean count (gmx wham's own rule, {LIMITS.share * 100} %), or that has no sample · no number changes</FieldHint>
      <FieldHint>umbrella PMF: the points its minimum, its area and its zero are taken from, in the summary; empty, from {PMF_RANGE.from} nm to the last window&apos;s centre · a coordinate that isn&apos;t in nm counts between its first and last window&apos;s centre</FieldHint>
    </>
  )
}
