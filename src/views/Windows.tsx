// The umbrella windows (R2b, T234, T253): one row per window by centre, with its own number (T356), its width on a flat profile,
// the spacing to the next in nm and in σ, and the predicted overlap of the pair, with how that is worked out. In the
// build tool's inspector the centres and force constants are edited (the whole build plan's); in systems, under the
// preview, the same table is read with the checks of the template and the boxes.

import * as React from 'react'
import { X } from 'lucide-react'
import type { Umbrella, Window } from '../lib/build/plan'
import { addWindow, centreText, leaveOut, lowPairs, overlapHow, overlapText, predictedCurves, predictedLow, PRESETS, windowRows, windowsInOrder, type Check } from '../lib/build/windows'
import { ChartPicture, SeriesChart } from '../core/Chart'
import { useChartPrefs } from '../core/chartPrefs'
import { curvesOf, type Series } from '../core/index'
import { rampColors } from '../core/ramp'
import { PALETTES, TOKENS_BY_THEME, usePageTheme } from '../core/theme'
import { cn } from '../lib/utils'
import { Button } from '../ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogHeading, DialogTitle, DialogTrigger } from '../ui/dialog'
import { Input } from '../ui/input'
import { Status } from '../ui/status'

/** A symbol or unit in an upper-case label, kept as written: σ is not Σ, and k is not K. */
const U = ({ children }: { children: React.ReactNode }) => <span className="normal-case tracking-normal">{children}</span>

/** The most windows a plan holds (planProblems says the same). */
const MAX = 64

/**
 * The predicted overlap as a picture (R4b): each window's Gaussian on a flat profile, the low pairs hatched red as on a
 * WHAM result. Small in the plan's windows; a press opens it larger, with a readout and each pair's number. `fresh`: the window not added yet (8b R4), dashed.
 */
export function PredictedOverlap({ windows, temp, limit, fresh }: { windows: Window[]; temp: number; limit: number; fresh?: number }) {
  const pal = PALETTES[usePageTheme()], axes = { xlabel: 'ξ (nm)', ylabel: 'P(ξ) (nm⁻¹)', y: 'zero' as const, rule: null }
  const { series, low } = React.useMemo(() => {
    const curves = predictedCurves(windows, temp), colors = rampColors(curves.length, TOKENS_BY_THEME)
    return { low: predictedLow(windows, temp, limit), series: curves.map((c, i): Series => ({ label: 'window ' + c.n + ' (' + centreText(c.at) + ' nm)', points: c.x.map((x, j) => [x, c.y[j]]), tone: 'coral', colors: colors[i], ...(c.n === fresh ? { dash: 1 } : {}) })) }
  }, [windows, temp, limit, fresh])
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button className="flex w-full max-w-[460px] flex-col gap-1 rounded-xl border border-border bg-card px-3 py-2 text-left text-caption hover:border-input">
          <span className="flex justify-between gap-2 text-muted-foreground"><span>predicted overlap · for a flat PMF</span><span className="underline underline-offset-[3px]">open<span className="sr-only"> larger: {windows.length} window{windows.length === 1 ? '' : 's'}, {low.length} low pair{low.length === 1 ? '' : 's'}</span></span></span>
          <ChartPicture height={170} {...axes} curves={curvesOf(series, pal)} pal={pal} bands={low.map(b => ({ ...b, word: 'low' }))} />
        </button>
      </DialogTrigger>
      <DialogContent className="w-[min(1040px,calc(100%-48px))]">
        <DialogHeader><DialogHeading>
          <DialogTitle>Predicted overlap, for a flat PMF</DialogTitle>
          <DialogDescription>each window's Gaussian at its centre, σ = √(kT/k) at {temp} K · red: two neighbours predicted to overlap less than {limit} (settings → charts) · where the PMF slopes, the histograms move, and a WHAM result shows their own overlap</DialogDescription>
        </DialogHeading></DialogHeader>
        <DialogBody><SeriesChart {...axes} series={series} height={360} xDigits={3} bands={low} ramp={{ first: series[0]?.label ?? '', last: series[series.length - 1]?.label ?? '' }} /></DialogBody>
      </DialogContent>
    </Dialog>
  )
}

/** How the predicted overlap is worked out, behind a disclosure: the formula with this plan's own numbers. */
export function OverlapHow({ windows, temp, tempFrom, limit }: { windows: Window[]; temp: number; tempFrom: string; limit: number }) {
  return (
    <details className="group rounded-lg border border-border bg-background/40 px-3 py-2 text-caption">
      <summary className="cursor-pointer select-none text-muted-foreground hover:text-foreground">how the predicted overlap is calculated</summary>
      <ol className="m-0 mt-2 flex list-decimal flex-col gap-1 pl-5">{overlapHow(windows, temp, tempFrom, limit).map(l => <li key={l}>{l}</li>)}</ol>
    </details>
  )
}

/**
 * The windows as a table. With `onChange`, each centre and k is an input (a value is taken when it is a number above
 * 0 and no other window has that centre), a window can be added or left out, and a preset replaces them all.
 */
export function WindowsTable({ umbrella, temp, tempFrom, onChange, compact }: { umbrella: Umbrella; temp: number; tempFrom: string; onChange?: (u: Umbrella) => void; compact?: boolean }) {
  const { windows } = umbrella, [{ limits: { overlap: limit } }] = useChartPrefs(), rows = windowRows(windows, temp, limit), ordered = windowsInOrder(windows), [said, setSaid] = React.useState('')
  const set = (i: number, field: 'at' | 'k', text: string, input: HTMLInputElement) => {
    const v = Number(text), old = ordered[i][field]
    if (v === old) return
    if (!Number.isFinite(v) || v <= 0 || (field === 'at' && ordered.some((w, j) => j !== i && w.at === v))) {
      setSaid(field === 'at' ? 'a centre is a distance above 0 nm that no other window has: ' + JSON.stringify(text) : 'a force constant is a number above 0: ' + JSON.stringify(text))
      input.value = String(old)
      return
    }
    setSaid('')
    onChange!({ ...umbrella, windows: windowsInOrder(ordered.map((w, j) => (j === i ? { ...w, [field]: v } : w))) })
  }
  const cols = compact ? 'grid-cols-[14px_56px_56px_minmax(0,1fr)_20px] gap-1.5' : 'grid-cols-[56px_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,0.6fr)_minmax(0,1.1fr)_minmax(0,1.4fr)]'
  const low = rows.filter(r => r.next?.low).length
  return (
    <div className="flex flex-col gap-2">
      {onChange && (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" disabled={ordered.length >= MAX} onClick={() => onChange(addWindow(umbrella))}>+ window</Button>
          <select aria-label="replace the windows with a preset" value="" onChange={e => { const p = PRESETS[Number(e.target.value)]; if (p) { setSaid(''); onChange({ windows: p.windows, last: p.last }) } }}
            className="h-[26px] rounded-sm border border-input bg-background px-2 text-caption">
            <option value="" disabled>presets…</option>
            {PRESETS.map((p, i) => <option key={p.name} value={i}>{p.name}</option>)}
          </select>
        </div>
      )}
      <div role="table" aria-label="umbrella windows" className="overflow-hidden rounded-xl border border-border text-caption">
        <div role="row" className={cn('grid items-center gap-2 border-b border-border py-1.5 text-label uppercase text-muted-foreground', compact ? 'px-2' : 'px-3', cols)}>
          <span role="columnheader">{compact ? '#' : 'window'}</span><span role="columnheader">centre{compact ? '' : <>, <U>nm</U></>}</span><span role="columnheader"><U>k</U>{compact ? '' : <>, <U>kJ mol⁻¹ nm⁻²</U></>}</span>
          {!compact && <><span role="columnheader"><U>σ</U>, <U>nm</U></span><span role="columnheader">to the next</span></>}<span role="columnheader">{compact ? 'overlap' : 'predicted overlap'}</span>{compact && <span role="columnheader"><span className="sr-only">leave out</span></span>}
        </div>
        {rows.map((r, i) => (
          <div role="row" key={r.n + ':' + r.at} className={cn('grid items-center gap-2 border-b border-border last:border-0', compact ? 'px-2' : 'px-3', onChange ? 'py-1' : 'py-1.5', cols)}>
            <span role="cell">{r.n}</span>
            {onChange ? <>
              <span role="cell"><Input size="sm" aria-label={'window ' + r.n + ': centre, nm'} inputMode="decimal" defaultValue={r.at} key={'at' + r.at} onBlur={e => set(i, 'at', e.target.value, e.target)} className="h-7 px-1.5" /></span>
              <span role="cell"><Input size="sm" aria-label={'window ' + r.n + ': force constant, kJ mol⁻¹ nm⁻²'} inputMode="decimal" defaultValue={r.k} key={'k' + r.k} onBlur={e => set(i, 'k', e.target.value, e.target)} className="h-7 px-1.5" /></span>
            </> : <><span role="cell">{centreText(r.at)}</span><span role="cell">{r.k}</span></>}
            {!compact && <span role="cell">{r.sigma.toFixed(3)}</span>}
            {!compact && <span role="cell">{r.next ? r.next.d.toFixed(2) + ' nm · ' + r.next.inSigma.toFixed(1) + ' σ' : '–'}</span>}
            <span role="cell" title={r.next ? 'windows ' + r.n + ' and ' + r.next.n : undefined}>{r.next
              ? (r.next.low ? <Status inline level="error" word="low">{overlapText(r.next.overlap) + (compact ? '' : ' · below ' + limit)}</Status> : overlapText(r.next.overlap))
              : '–'}</span>
            {compact && <span role="cell">{onChange && <button aria-label={'leave out window ' + r.n} disabled={ordered.length < 2} onClick={() => onChange(leaveOut(umbrella, r.n))}
              className="grid size-5 place-items-center rounded text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40"><X className="size-3" aria-hidden /></button>}</span>}
          </div>
        ))}
      </div>
      {said && <Status inline level="error" word="not taken">{said}</Status>}
      <span className="text-caption text-muted-foreground">{compact ? 'centres in nm, k in kJ mol⁻¹ nm⁻² · ' : ''}σ = √(kT/k) at {temp} K, on a flat profile{compact ? ': ' + [...new Set(rows.map(r => r.k))].slice(0, 3).map(k => rows.find(r => r.k === k)!.sigma.toFixed(3) + ' nm at k ' + k).join(', ') : ''} · the overlap of each window with the next is predicted from two such Gaussians · {low ? low + (low === 1 ? ' pair is' : ' pairs are') + ' below ' + limit : 'every pair is at ' + limit + ' or above'}</span>
      <PredictedOverlap windows={windows} temp={temp} limit={limit} />
      <OverlapHow windows={windows} temp={temp} tempFrom={tempFrom} limit={limit} />
    </div>
  )
}

/** The checks under the table, errors first: then the low pairs, red as in the table, though the build goes on; the template's and the boxes' as said. */
export function WindowChecks({ windows, temp, checks }: { windows: Window[]; temp: number; checks: Check[] }) {
  const [{ limits }] = useChartPrefs(), low = lowPairs(windows, temp, limits.overlap), line = (c: Check, word?: string) => <Status key={c.text} inline level={c.level} word={word}>{c.text}</Status>
  return <div className="flex flex-col gap-1">{checks.filter(c => c.level === 'error').map(c => line(c))}{low.map(text => line({ level: 'error', text }, 'low'))}{checks.filter(c => c.level !== 'error').map(c => line(c, c.level === 'warning' ? 'check' : undefined))}</div>
}
