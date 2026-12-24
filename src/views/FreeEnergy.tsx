import * as React from 'react'
import { CORRECTIONS, parseFormula, rangeText, type Correction } from '../../../matrix/src/lib/correct'
import { postJson } from '../api'
import { useChartPrefs } from '../core/chartPrefs'
import { newestFirst, type FoundPmf } from '../lib/build/overview'
import type { PmfView } from '../decypher/pmfGraph'
import type { ResultPmfs } from '../decypher/pmfResult'
import { METHODS, type PmfKind } from '../lib/displayName'
import { draftText, type Draft } from '../lib/draft'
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
export function FreeEnergyTable({ rows, chosen = [], onChoose, onTemp, said }: { rows: PmfRow[]; chosen?: string[]; onChoose?: (id: string, on: boolean) => void; onTemp: (id: string, temp: number | null) => void
  /** What the numbers rest on, in words, where the page doesn't say it already: the correction, the zero, the range. */
  said?: string }) {
  // Under a graph, where nothing is chosen in it, it is narrower: when each was made is under its name, its temperature and band on the line below.
  const columns = onChoose ? COLUMNS : COLUMNS.filter(c => !['made', 'temperature', 'band'].includes(c))
  return (
    <>
      <table aria-label="free energies" className="w-full">
        <thead><tr className="border-b border-border text-left text-label uppercase text-muted-foreground">{onChoose && <th scope="col" className="w-6 py-1"><span className="sr-only">chosen</span></th>}{columns.map(h => <th key={h} scope="col" className="py-1 pr-4 font-normal">{h}</th>)}</tr></thead>
        <tbody>{rows.map(({ p, temp, tempFrom, range, numbers, notes }) => {
          const n = 'error' in numbers ? null : numbers, name = p.method + ', ' + p.name
          const kelvin = p.temp != null ? <span className="whitespace-nowrap tabular-nums">{temp} K</span> : <TempField name={name} typed={temp} onTemp={t => onTemp(p.id, t)} />
          return (
            <React.Fragment key={p.id}>
              <tr className="align-top">
                {onChoose && <td className="pt-2"><Checkbox aria-label={'choose ' + name} checked={chosen.includes(p.id)} onCheckedChange={v => onChoose(p.id, v === true)} /></td>}
                <td className="py-1.5 pr-4"><b>{p.method}</b><br /><span className="break-all text-muted-foreground">{p.name}</span>{!onChoose && p.made && <><br /><span className="text-muted-foreground">{when(p.made)}</span></>}</td>
                {onChoose && <td className="whitespace-nowrap py-1.5 pr-4">{when(p.made)}</td>}
                {onChoose && <td className="py-1.5 pr-4">{kelvin}<br /><span className="text-muted-foreground">{tempFrom}</span></td>}
                {n ? <>
                  <td className="whitespace-nowrap py-1.5 pr-4 tabular-nums" title={range}>{rangeText(n, p.unit)}</td>
                  <td className="py-1.5 pr-4 font-bold tabular-nums">{n.min.toFixed(2)}</td>
                  <td className="whitespace-nowrap py-1.5 pr-4 tabular-nums">{n.at.toFixed(3)} {p.unit}</td>
                  <td className="py-1.5 pr-4 tabular-nums">{n.area.toFixed(3)}</td>
                </> : <td colSpan={4} className="py-1.5 pr-4"><Status inline level="warning" word="no numbers">{(numbers as { error: string }).error}</Status></td>}
                {onChoose && <td className="py-1.5">{p.band}</td>}
              </tr>
              <tr className="border-b border-border/60 last:border-0">{onChoose && <td />}<td colSpan={columns.length} className="pb-1.5 text-muted-foreground">{!onChoose && <>{kelvin}, {tempFrom} · band: {p.band.replace(': ', ', ')} · </>}{[n && range, ...notes, p.unmarked].filter(Boolean).join(' · ')}</td></tr>
            </React.Fragment>
          )
        })}</tbody>
      </table>
      <span className="text-muted-foreground">{said && said + ' · '}area: below zero, in kJ/mol times the coordinate&apos;s unit, as the Matrix&apos;s</span>
    </>
  )
}

/** One of a few, with its name above. */
export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Record<T, string>; onChange: (v: T) => void }) {
  const id = React.useId()
  return (
    <Field><Label id={id}>{label}</Label>
      <ToggleGroup type="single" size="sm" aria-labelledby={id} value={value} onValueChange={v => v && onChange(v as T)}>{(Object.keys(options) as T[]).map(k => <ToggleGroupItem key={k} value={k}>{options[k]}</ToggleGroupItem>)}</ToggleGroup></Field>
  )
}

/** The correction, or your formula (T279, T280). What you type is taken once it reads as one; until then the last that did stands, and why is said. */
export function CorrectionChoice({ how, formula, onChange }: { how: Correction | 'formula'; formula: string; onChange: (p: { how?: Correction | 'formula'; formula?: string }) => void }) {
  // What is being typed, while the formula in use is the one it was typed over; another view opened shows its own.
  const [typed, setTyped] = React.useState<Draft<string>>({ text: formula, over: formula }), draft = draftText(typed, formula), read = parseFormula(draft), id = React.useId(), wrong = draft.trim() && 'error' in read ? read.error : null
  const type = (text: string) => { const f = parseFormula(text), over = 'error' in f ? (text.trim() ? formula : '') : f.text; setTyped({ text, over }); if (over !== formula) onChange({ formula: over }) }
  return (
    <>
      <Choice label="correction" value={how} options={{ ...CORRECTIONS, formula: 'your formula' }} onChange={v => onChange({ how: v })} />
      {how === 'formula' && <Field><Label htmlFor={id} className="normal-case">your formula · y′ =</Label>
        <Input id={id} size="sm" className="w-72" spellCheck={false} aria-invalid={!!wrong} aria-describedby={id + '-hint'} placeholder="y - 2.5" value={draft} onChange={e => type(e.target.value)} />
        <FieldHint id={id + '-hint'}>{wrong ? 'not read yet: ' + wrong + (formula && formula !== draft ? ' · drawn with ' + formula : '') : 'x: the coordinate · y: the PMF, y′ too in kJ/mol · kT · T · + − × ÷ ^ ( ) · ln log10 exp sqrt abs min max'}</FieldHint></Field>}
    </>
  )
}

/** A temperature typed in for a job whose run input is gone: kept as it is typed, used once it is one. */
function TempField({ name, typed, onTemp }: { name: string; typed: number | null; onTemp: (t: number | null) => void }) {
  const [d, setD] = React.useState<Draft<number | null>>({ text: typed == null ? '' : String(typed), over: typed }), v = draftText(d, typed)
  const read = (s: string) => { const t = Number(s.replace(',', '.')); return s.trim() !== '' && t > 0 && t < 2000 ? t : null }
  return <Input size="sm" inputMode="decimal" className="w-[80px]" aria-label={'temperature of ' + name + ', K'} placeholder="K" aria-invalid={v.trim() !== '' && read(v) == null} value={v}
    onChange={e => { const t = read(e.target.value); setD({ text: e.target.value, over: t }); onTemp(t) }} />
}

/** A result page's correction (T279), off until you ask: the choice, what the pull suggests, and then what the curve is, with its numbers; or why it stays as written. */
export function ResultCorrection({ v, onChange, typed, onTemp, r }: { v: PmfView; onChange: (p: Partial<PmfView>) => void; typed: number | null; onTemp: (t: number | null) => void; r: ResultPmfs }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-start gap-4">
        <CorrectionChoice how={v.how} formula={v.formula} onChange={onChange} />
        {(r.needsTemp || typed != null) && <Field><Label>temperature, K</Label><TempField name="this job" typed={typed} onTemp={onTemp} /></Field>}
      </div>
      {r.suggested.length > 0 && <FieldHint>{r.suggested.join(' · ')}</FieldHint>}
      {r.why && <Status level="warning" word="check" className="text-control">drawn as written: {r.why}</Status>}
      {r.left.map(w => <Status key={w} level="warning" word="check" className="text-control">not drawn: {w}</Status>)}
      {r.drawn && <p className="m-0 text-caption">{[r.drawn.brief, ...r.drawn.said].join(' · ')}</p>}
    </div>
  )
}

/** The records of the PMFs chosen, with the correction and the temperatures typed, by record. */
export type OnGraph = (records: string[], how: Correction, temps: Record<string, number>) => void

/**
 * A system's free energies (R5a, T284): the newest PMF of each method, older ones a press away, each with its numbers
 * by one rule (correct.ts). `systems`: several systems' instead, by their methods' names, one kind of PMF at a time, each
 * of `found` with its `system` (8d R4). `folder`: the system's, or the one their paths are below; `onGraph`: the chosen ones on compare's one graph. Read when the card is opened, one file after another; nothing is written.
 */
export function FreeEnergyCard({ name, folder, found, systems, onGraph, onSend }: { /** Its newest PMFs into the vault (8a R4). */ onSend?: () => void; name: string; folder: string; found: (FoundPmf & { system?: string })[]; systems?: string[]; onGraph?: OnGraph }) {
  const [{ pmf: set, limits }] = useChartPrefs()
  const [files, setFiles] = React.useState<Record<string, PmfFiles | { error: string }>>({}), [older, setOlder] = React.useState<Set<string>>(new Set())
  const [ticks, setTicks] = React.useState<Record<string, boolean>>({}), [temps, setTemps] = React.useState<Record<string, number>>({})
  const [shared, setShared] = React.useState(false), [picked, setPicked] = React.useState<Correction | null>(null)
  const kinds = (Object.keys(METHODS) as PmfKind[]).filter(k => found.some(p => p.kind === k)), having = (k: PmfKind) => new Set(found.filter(p => p.kind === k).map(p => p.system)).size
  // Several systems start with the kind most of them have.
  const [asOf, setAsOf] = React.useState<PmfKind | null>(null), one = asOf ?? kinds.reduce((a, k) => (having(k) > having(a) ? k : a), kinds[0])
  const every = (systems ?? kinds).map(key => ({ key, name: systems ? key : METHODS[key as PmfKind], all: found.filter(p => (systems ? p.system === key && p.kind === one : p.kind === key)).sort(newestFirst) })), sets = every.filter(k => k.all.length), none = every.filter(k => !k.all.length)
  const shown = sets.flatMap(k => (older.has(k.key) ? k.all : k.all.slice(0, 1))), wanted = shown.map(p => p.record).join('\n')
  // One request after another: each may read a run input with gmx dump.
  const asked = React.useRef(new Set<string>()), last = React.useRef(Promise.resolve())
  React.useEffect(() => {
    for (const record of wanted.split('\n').filter(r => r && !asked.current.has(r))) {
      asked.current.add(record)
      last.current = last.current.then(() => postJson<PmfFiles>('/api/pmf', { record: folder + '/' + record }).then(f => setFiles(s => ({ ...s, [record]: f })), e => setFiles(s => ({ ...s, [record]: { error: (e as Error).message } }))))
    }
  }, [wanted, folder])
  const read = shown.flatMap(p => { const f = files[p.record]; return f && !('error' in f) ? [{ p: { ...pmfOf(f, limits), ...(p.system && { method: p.system }) }, at: folder + '/' + p.record, newest: sets.some(k => k.all[0] === p) }] : [] })
  const failed = shown.flatMap(p => { const f = files[p.record]; return f && 'error' in f ? [p.path + ': ' + f.error] : [] }), waiting = shown.filter(p => !files[p.record]).length
  const isChosen = (r: { p: Pmf; newest: boolean }) => ticks[r.p.id] ?? r.newest, picks = read.filter(isChosen), chosen = picks.map(r => r.p)
  // It starts with +2kT ln r unless a chosen PMF's coordinate has another correction, or none (T325).
  const start: Correction = chosen.some(p => p.correction.how !== '2kT') ? 'none' : '2kT', how = picked ?? start
  const o = { set, how, temps }, over = pmfRows(chosen, { ...o, shared })
  const rows = read.map(({ p }): PmfRow => over.find(r => r.p === p) ?? { ...pmfRows([p], { ...o, shared: false })[0], ...(shared ? { numbers: { error: 'not chosen, so not in the range they share' }, notes: [] } : {}) })
  const why = [...new Set(chosen.map(p => p.correction.why))], differ = temperatures(over)
  return (
    <section aria-label={'free energy of ' + name} className="flex flex-col gap-3 text-caption">
      <Section label="free energy"><span className="text-control">{name}</span></Section>
      <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
        {systems && <Choice label="PMF" value={one} options={Object.fromEntries(kinds.map(k => [k, METHODS[k]])) as Record<PmfKind, string>} onChange={setAsOf} />}
        <Choice label="numbers over" value={shared ? 'shared' : 'own'} options={{ own: 'its own range', shared: 'the range they share' }} onChange={v => setShared(v === 'shared')} />
        <Choice label="correction" value={how} options={CORRECTIONS} onChange={setPicked} />
        {why.length > 0 && <FieldHint className="pb-1">it starts with {CORRECTIONS[start]}: {why.join('; ')}{chosen.some(p => p.correction.how === 'kT') ? ' · suggested in a plane: +kT ln r' : ''}</FieldHint>}
      </div>
      {differ && <Status level="warning" word="temperature">{differ}</Status>}
      {rows.length > 0 && <FreeEnergyTable rows={rows} chosen={chosen.map(p => p.id)} onChoose={(id, on) => setTicks(t => ({ ...t, [id]: on }))}
        said={(how === 'none' ? 'no correction' : 'corrected: ' + CORRECTIONS[how] + ', each at its own temperature') + ' · the mean of the last tenth of the points at zero, ' + (shared ? 'of the range they share' : 'each over its own range')}
        onTemp={(id, t) => setTemps(s => { const { [id]: _, ...rest } = s; return t == null ? rest : { ...rest, [id]: t } })} />}
      {none.length > 0 && <Status level="info" word="none yet">no {METHODS[one]} PMF found: {none.map(k => k.name).join(', ')}</Status>}
      {failed.map(f => <Status key={f} level="warning" word="not read">{f}</Status>)}
      {waiting > 0 && <span className="text-muted-foreground" aria-live="polite">reading {waiting} PMF{waiting === 1 ? '' : 's'}…</span>}
      <div className="flex flex-wrap items-center gap-2">
        {sets.filter(k => k.all.length > 1).map(k => <Button key={k.key} size="sm" variant="outline" aria-pressed={older.has(k.key)} onClick={() => setOlder(s => { const n = new Set(s); if (!n.delete(k.key)) n.add(k.key); return n })}>{(older.has(k.key) ? 'hide ' : 'show ') + (k.all.length - 1) + (systems ? ' older of ' : ' older ') + k.name}</Button>)}
        {onGraph && picks.length > 0 && <Button size="sm" onClick={() => onGraph(picks.map(r => r.at), how, Object.fromEntries(picks.flatMap(r => (temps[r.p.id] ? [[r.at, temps[r.p.id]]] : []))))}>one graph in compare</Button>}
        {onSend && <Button size="sm" variant="outline" onClick={onSend}>send all methods…</Button>}
        <span className="text-muted-foreground">an umbrella PMF&apos;s range: settings → charts</span>
      </div>
    </section>
  )
}
