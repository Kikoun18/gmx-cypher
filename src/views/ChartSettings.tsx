// Settings → charts (R3a, R4a): how every chart of the page and of its HTML export is drawn, and where sampling is
// called poor; which points of an umbrella PMF count (R5a), and where an RDF's first shell is sought (T343);
// kept in this browser.

import { PMF_RANGE } from '../../../matrix/src/lib/correct'
import { LIMITS } from '../../../matrix/src/lib/overlap'
import { cleanShell } from '../lib/rdf'
import { STEP_UNITS, useChartPrefs } from '../core/chartPrefs'
import { FieldHint } from '../ui/label'
import { NumberField } from '../ui/number-field'

/** Where the first shell is sought (T343): one setting, here and on the interaction matrix. */
export function ShellFields({ id }: { id: string }) {
  const [{ shell }, set] = useChartPrefs()
  return (
    <>
      <NumberField id={id + '-shell-from'} label="first shell from" unit="nm" value={shell.from || undefined} unset="0" ok={v => v >= 0 && (shell.to == null || v < shell.to)} onValue={v => set({ shell: cleanShell({ ...shell, from: v }) })} />
      <NumberField id={id + '-shell-to'} label="first shell to" unit="nm" value={shell.to ?? undefined} unset="the curve's end" ok={v => v > shell.from} onValue={v => set({ shell: cleanShell({ ...shell, to: v }) })} />
    </>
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
        <NumberField id="pmf-from" label="umbrella PMF from" unit="nm" value={pmf.from} unset={String(PMF_RANGE.from)} ok={v => v >= 0 && (pmf.to == null || v < pmf.to)} onValue={v => set({ pmf: { ...pmf, from: v ?? PMF_RANGE.from } })} />
        <NumberField id="pmf-to" label="umbrella PMF to" unit="nm" value={pmf.to ?? undefined} unset="last window" ok={v => v > pmf.from} onValue={v => set({ pmf: { ...pmf, to: v ?? null } })} />
        <ShellFields id="settings" />
      </div>
      <FieldHint>marked red: two neighbouring windows whose overlap (0 to 1) is lower, on a WHAM result and in the predicted overlap of a plan; on a WHAM result, a bin between the windows whose count, summed over them all, is a lower share of the mean count (gmx wham's own rule, {LIMITS.share * 100} %), or that has no sample · no number changes</FieldHint>
      <FieldHint>umbrella PMF: the points its minimum, its area and its zero are taken from, in the summary, on the free-energy card, in compare and on a WHAM result; empty, from {PMF_RANGE.from} nm to the last window&apos;s centre · a coordinate that isn&apos;t in nm counts between its first and last window&apos;s centre</FieldHint>
      <FieldHint>first shell: the highest point of the first stretch of g(r) above 1, sought between these distances, on every RDF, in compare and in its matrix; the maximum is always the whole curve&apos;s</FieldHint>
    </>
  )
}
