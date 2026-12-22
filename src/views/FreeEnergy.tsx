import * as React from 'react'
import { postJson } from '../api'
import { useChartPrefs } from '../core/chartPrefs'
import type { FoundPmf } from '../lib/build/overview'
import { rangeText, type Correction } from '../lib/correct'
import { METHODS, type PmfKind } from '../lib/displayName'
import { pmfOf, pmfRows, temperatures, type Pmf, type PmfFiles, type PmfRow } from '../lib/freeEnergy'
import { Button } from '../ui/button'
import { Checkbox } from '../ui/checkbox'
import { Input } from '../ui/input'
import { Field, FieldHint, Label } from '../ui/label'
import { Section } from '../ui/separator'
import { Status } from '../ui/status'
import { ToggleGroup, ToggleGroupItem } from '../ui/toggle-group'

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : 'not known')
const COLUMNS = ['method', 'made', 'temperature', 'range', 'min kJ/mol', 'at', 'area', 'band']

/** The PMFs in a table: what each is, its numbers and the range and temperature they rest on, and what to know about its minimum. */
export function FreeEnergyTable({ rows, chosen, onChoose, onTemp, how, shared }: { rows: PmfRow[]; chosen: string[]; onChoose: (id: string, on: boolean) => void; onTemp: (id: string, temp: number | null) => void; how: Correction; shared: boolean }) {
  return (
    <>
      <table aria-label="free energies" className="w-full">
        <thead><tr className="border-b border-border text-left text-label uppercase text-muted-foreground"><th scope="col" className="w-6 py-1"><span className="sr-only">chosen</span></th>{COLUMNS.map(h => <th key={h} scope="col" className="py-1 pr-4 font-normal">{h}</th>)}</tr></thead>
        <tbody>{rows.map(({ p, temp, tempFrom, range, numbers, notes }) => {
          const n = 'error' in numbers ? null : numbers, name = METHODS[p.kind] + ', ' + p.name
          return (
            <React.Fragment key={p.id}>
              <tr className="align-top">
                <td className="pt-2"><Checkbox aria-label={'choose ' + name} checked={chosen.includes(p.id)} onCheckedChange={v => onChoose(p.id, v === true)} /></td>
                <td className="py-1.5 pr-4"><b>{METHODS[p.kind]}</b><br /><span className="break-all text-muted-foreground">{p.name}</span></td>
                <td className="whitespace-nowrap py-1.5 pr-4">{when(p.made)}</td>
                <td className="py-1.5 pr-4">{p.temp != null ? <span className="whitespace-nowrap tabular-nums">{temp} K</span> : <TempField name={name} onTemp={t => onTemp(p.id, t)} />}<br /><span className="text-muted-foreground">{tempFrom}</span></td>
                {n ? <>
                  <td className="whitespace-nowrap py-1.5 pr-4 tabular-nums" title={range}>{rangeText(n, p.unit)}</td>
                  <td className="py-1.5 pr-4 font-bold tabular-nums">{n.min.toFixed(2)}</td>
                  <td className="whitespace-nowrap py-1.5 pr-4 tabular-nums">{n.at.toFixed(3)} {p.unit}</td>
                  <td className="py-1.5 pr-4 tabular-nums">{n.area.toFixed(3)}</td>
                </> : <td colSpan={4} className="py-1.5 pr-4"><Status inline level="warning" word="no numbers">{(numbers as { error: string }).error}</Status></td>}
                <td className="py-1.5">{p.band}</td>
              </tr>
              <tr className="border-b border-border/60 last:border-0"><td /><td colSpan={COLUMNS.length} className="pb-1.5 text-muted-foreground">{[n && range, ...notes, p.unmarked].filter(Boolean).join(' · ')}</td></tr>
            </React.Fragment>
          )
        })}</tbody>
      </table>
      <span className="text-muted-foreground">{how === '2kT' ? 'corrected: +2kT ln r, each at its own temperature' : 'no correction'} · the mean of the last tenth of the points at zero, {shared ? 'of the range they share' : 'each over its own range'} · area: below zero, in kJ/mol times the coordinate&apos;s unit, as the Matrix&apos;s</span>
    </>
  )
}

/** A temperature typed in for a job whose run input is gone: kept as it is typed, used once it is one. */
function TempField({ name, onTemp }: { name: string; onTemp: (t: number | null) => void }) {
  const [v, setV] = React.useState(''), t = Number(v.replace(',', '.')), ok = v.trim() !== '' && t > 0 && t < 2000
  return <Input size="sm" inputMode="decimal" className="w-[80px]" aria-label={'temperature of ' + name + ', K'} placeholder="K" aria-invalid={v.trim() !== '' && !ok} value={v}
    onChange={e => { setV(e.target.value); const n = Number(e.target.value.replace(',', '.')); onTemp(e.target.value.trim() && n > 0 && n < 2000 ? n : null) }} />
}

const newestFirst = (a: FoundPmf, b: FoundPmf) => (b.ended ?? '').localeCompare(a.ended ?? '') || b.path.localeCompare(a.path)

/**
 * A system's free energies (R5a, T284): the newest PMF of each method, older ones a press away, each with its numbers
 * by one rule (correct.ts). `folder`: the system's. Read when the card is opened, one file after another; nothing is written.
 */
export function FreeEnergyCard({ name, folder, found }: { name: string; folder: string; found: FoundPmf[] }) {
  const [{ pmf: set, limits }] = useChartPrefs()
  const [files, setFiles] = React.useState<Record<string, PmfFiles | { error: string }>>({}), [older, setOlder] = React.useState<Set<PmfKind>>(new Set())
  const [ticks, setTicks] = React.useState<Record<string, boolean>>({}), [temps, setTemps] = React.useState<Record<string, number>>({})
  const [shared, setShared] = React.useState(false), [picked, setPicked] = React.useState<Correction | null>(null)
  const kinds = (Object.keys(METHODS) as PmfKind[]).map(kind => ({ kind, all: found.filter(p => p.kind === kind).sort(newestFirst) })).filter(k => k.all.length)
  const shown = kinds.flatMap(k => (older.has(k.kind) ? k.all : k.all.slice(0, 1))), wanted = shown.map(p => p.record).join('\n')
  // One request after another: each may read a run input with gmx dump.
  const asked = React.useRef(new Set<string>()), last = React.useRef(Promise.resolve())
  React.useEffect(() => {
    for (const record of wanted.split('\n').filter(r => r && !asked.current.has(r))) {
      asked.current.add(record)
      last.current = last.current.then(() => postJson<PmfFiles>('/api/pmf', { record: folder + '/' + record }).then(f => setFiles(s => ({ ...s, [record]: f })), e => setFiles(s => ({ ...s, [record]: { error: (e as Error).message } }))))
    }
  }, [wanted, folder])
  const read = shown.flatMap(p => { const f = files[p.record]; return f && !('error' in f) ? [{ p: pmfOf(f, limits), newest: kinds.some(k => k.all[0] === p) }] : [] })
  const failed = shown.flatMap(p => { const f = files[p.record]; return f && 'error' in f ? [p.path + ': ' + f.error] : [] }), waiting = shown.filter(p => !files[p.record]).length
  const isChosen = (r: { p: Pmf; newest: boolean }) => ticks[r.p.id] ?? r.newest, chosen = read.filter(isChosen).map(r => r.p)
  // It starts with +2kT ln r unless a chosen PMF's coordinate has another correction, or none (T325).
  const start: Correction = chosen.some(p => p.correction.how === 'none') ? 'none' : '2kT', how = picked ?? start
  const o = { set, how, temps }, over = pmfRows(chosen, { ...o, shared })
  const rows = read.map(({ p }): PmfRow => over.find(r => r.p === p) ?? { ...pmfRows([p], { ...o, shared: false })[0], ...(shared ? { numbers: { error: 'not chosen, so not in the range they share' }, notes: [] } : {}) })
  const why = [...new Set(chosen.map(p => p.correction.why))], differ = temperatures(over)
  return (
    <section aria-label={'free energy of ' + name} className="flex flex-col gap-3 text-caption">
      <Section label="free energy"><span className="text-control">{name}</span></Section>
      <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
        <Field><Label id="fe-range">numbers over</Label>
          <ToggleGroup type="single" size="sm" aria-labelledby="fe-range" value={shared ? 'shared' : 'own'} onValueChange={v => v && setShared(v === 'shared')}>
            <ToggleGroupItem value="own">its own range</ToggleGroupItem><ToggleGroupItem value="shared">the range they share</ToggleGroupItem>
          </ToggleGroup></Field>
        <Field><Label id="fe-correction">correction</Label>
          <ToggleGroup type="single" size="sm" aria-labelledby="fe-correction" value={how} onValueChange={v => v && setPicked(v as Correction)}>
            <ToggleGroupItem value="none">none</ToggleGroupItem><ToggleGroupItem value="2kT">+2kT ln r</ToggleGroupItem>
          </ToggleGroup></Field>
        {why.length > 0 && <FieldHint className="pb-1">it starts with {start === '2kT' ? '+2kT ln r' : 'none'}: {why.join('; ')}</FieldHint>}
      </div>
      {differ && <Status level="warning" word="temperature">{differ}</Status>}
      {rows.length > 0 && <FreeEnergyTable rows={rows} chosen={chosen.map(p => p.id)} how={how} shared={shared} onChoose={(id, on) => setTicks(t => ({ ...t, [id]: on }))}
        onTemp={(id, t) => setTemps(s => { const { [id]: _, ...rest } = s; return t == null ? rest : { ...rest, [id]: t } })} />}
      {failed.map(f => <Status key={f} level="warning" word="not read">{f}</Status>)}
      {waiting > 0 && <span className="text-muted-foreground" aria-live="polite">reading {waiting} PMF{waiting === 1 ? '' : 's'}…</span>}
      <div className="flex flex-wrap items-center gap-2">
        {kinds.filter(k => k.all.length > 1).map(k => <Button key={k.kind} size="sm" variant="outline" aria-pressed={older.has(k.kind)} onClick={() => setOlder(s => { const n = new Set(s); if (!n.delete(k.kind)) n.add(k.kind); return n })}>{(older.has(k.kind) ? 'hide ' : 'show ') + (k.all.length - 1) + ' older ' + METHODS[k.kind]}</Button>)}
        <span className="text-muted-foreground">an umbrella PMF&apos;s range: settings → charts</span>
      </div>
    </section>
  )
}
