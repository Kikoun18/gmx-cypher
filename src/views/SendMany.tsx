// The send dialog of several PMFs (8a R4): the newest of each method of the systems shown, one set each, in one table
// before anything is written; then the ticked ones, one after another. One that fails doesn't stop the others.

import * as React from 'react'
import { Check } from 'lucide-react'
import { postJson } from '../api'
import { useChartPrefs } from '../core/chartPrefs'
import type { ToSend } from '../lib/build/overview'
import { METHODS } from '../lib/displayName'
import { held, inTurn, sendState, type SetView } from '../lib/feSet'
import { sizeText } from '../lib/utils'
import { Alert, AlertDescription, AlertTitle } from '../ui/alert'
import { Button } from '../ui/button'
import { Checkbox } from '../ui/checkbox'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogHeading, DialogTitle } from '../ui/dialog'
import { FieldHint } from '../ui/label'
import { Status } from '../ui/status'
import { InTheMatrix, PickProject, type Sent } from './SendDialog'
import { useVault } from './useVault'

const AT_ONCE = 6, sets = (n: number) => n + ' set' + (n === 1 ? '' : 's')
/** `rows`: null while it is closed. */
export function SendMany({ rows, onClose }: { rows: ToSend[] | null; onClose: () => void }) {
  const { vault, project, setProject } = useVault(!!rows), [{ limits }] = useChartPrefs()
  const asks = (rows ?? []).flatMap(({ record, known }) => (record ? [{ record, known }] : [])), key = [project, ...asks.map(a => a.record)].join('\n')
  const [got, setGot] = React.useState<{ key: string; by: Record<string, { view?: SetView; error?: string }> }>({ key: '', by: {} })
  const [ticks, setTicks] = React.useState<Record<string, boolean>>({}), [out, setOut] = React.useState<Record<string, { sent?: Sent; error?: string }>>({}), [state, setState] = React.useState<'table' | 'sending' | 'done'>('table')
  // The button that opened it, which gets the focus back.
  const opener = React.useRef<Element | null>(null)
  React.useEffect(() => {
    if (!project || !asks.length) return
    let alive = true
    const read = async () => {
      // A few at a time, so that the table fills as they are read.
      for (let i = 0; i < asks.length && alive; i += AT_ONCE) {
        const some = asks.slice(i, i + AT_ONCE), by = await postJson<Record<string, { view?: SetView; error?: string }>>('/api/sets', { sets: some, project, limits }).catch(e => Object.fromEntries(some.map(({ record }) => [record, { error: (e as Error).message }])))
        if (alive) setGot(s => ({ key, by: { ...(s.key === key ? s.by : {}), ...by } }))
      }
    }
    void read()
    return () => { alive = false }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps -- the records are what key says; the limits are those the dialog was opened with
  const by = got.key === key ? got.by : {}, seen = (rows ?? []).map(r => { const a = r.record ? by[r.record] : undefined, view = a?.view, said = view && sendState(view); return { ...r, system: r.known.column + ' · ' + r.known.sequence, method: r.known.group, view, error: a?.error, said, on: !!said?.can && (ticks[r.record!] ?? said.on) } })
  const going = seen.filter(r => r.on), lands = inTurn(seen.map(r => (r.on && !out[r.record!]?.error ? r.view! : null))), waiting = asks.filter(a => !by[a.record]).length, dir = vault?.projects.find(p => p.id === project)
  const outs = Object.values(out), ok = outs.flatMap(o => o.sent ?? []), systems = new Set(seen.map(r => r.method + ' ' + r.system)).size
  const send = async () => {
    setState('sending')
    for (const { record, known } of going) {
      const one = await postJson<SetView>('/api/set', { record, known, project, limits }).then(v => postJson<Sent>('/api/set/send', { id: v.id })).then(sent => ({ sent }), e => ({ error: (e as Error).message }))
      setOut(o => ({ ...o, [record!]: one }))
    }
    setState('done')
  }
  const close = () => { if (state === 'sending') return; setState('table'); setOut({}); setTicks({}); setGot({ key: '', by: {} }); onClose() }
  return (
    <Dialog open={!!rows} onOpenChange={o => { if (!o) close() }}>
      <DialogContent className="w-[min(1100px,calc(100%-48px))]" onOpenAutoFocus={() => { opener.current = document.activeElement }} onCloseAutoFocus={e => { if (opener.current instanceof HTMLElement) { e.preventDefault(); opener.current.focus() } }}>
        <DialogHeader><DialogHeading>
          <DialogTitle>send PMFs</DialogTitle>
          <DialogDescription>the newest of each method, for {systems === 1 ? seen[0].method + ' · ' + seen[0].system : systems + ' systems'} · to {vault?.path.split('/').pop()}{dir && ' · ' + dir.name}</DialogDescription>
        </DialogHeading></DialogHeader>
        <DialogBody>
          {state === 'done' && <>
            <Alert variant={ok.length ? 'success' : 'destructive'}><Check /><AlertTitle>{sets(ok.length)} sent{outs.length > ok.length && ', ' + (outs.length - ok.length) + ' not'}</AlertTitle>
              <AlertDescription><p>Each is a folder in {dir?.dir}/_inbox/. Nothing else in the vault changed but gmx-cypher/, which keeps their records. The jobs' own files stay where they are.</p></AlertDescription></Alert>
            {ok.length > 0 && <InTheMatrix link={ok[0].link} project={dir?.name} next={[...ok[0].next.slice(0, 2), 'Vault → Untracked files → attach set… beside each of them; attached in this order, they get the run numbers below']} />}
          </>}
          {state === 'table' && <PickProject vault={vault} project={project} onPick={id => { setProject(id); setTicks({}) }} />}
          <div className="overflow-x-auto"><table aria-label="PMFs to send" className="w-full text-control">
            <thead><tr className="border-b border-border text-left text-label uppercase text-muted-foreground"><th scope="col" className="w-7 py-1.5"><span className="sr-only">send</span></th>{['system', 'method', 'PMF', 'holds', 'lands at', 'in the project'].map(h => <th key={h} scope="col" className="py-1.5 pr-4 font-normal">{h}</th>)}</tr></thead>
            <tbody>{seen.map((r, i) => {
              const l = r.view?.lands, at = lands[i] ?? (l && { run: l.runs[0], rowNew: l.rowNew, colNew: l.col.isNew }), kind = r.view?.method ?? (r.kind && METHODS[r.kind]), done = r.record ? out[r.record] : undefined, again = i > 0 && seen[i - 1].system === r.system
              return (
                <tr key={r.record ?? r.method + r.system} className="border-b border-border/60 align-top last:border-0">
                  <td className="py-1.5"><Checkbox className="mt-0.5" aria-label={'send ' + (kind ?? 'nothing') + ' of ' + r.method + ', ' + r.system} disabled={state !== 'table' || !r.said?.can} checked={r.on} onCheckedChange={v => setTicks(t => ({ ...t, [r.record!]: v === true }))} /></td>
                  <td className="whitespace-nowrap py-1.5 pr-4">{again ? <span className="sr-only">{r.system}</span> : r.system}</td>
                  <td className="py-1.5 pr-4">{r.method}</td>
                  <td className="whitespace-nowrap py-1.5 pr-4">{kind ?? '–'}</td>
                  <td className="py-1.5 pr-4 text-muted-foreground">{r.view ? held(r.view).replace(/ mdp$/, '\u00a0mdp') : '–'}</td>
                  <td className="py-1.5 pr-4">{l?.row ? <>{l.row} × {l.col.label}{at && <> · {at.run ? 'run ' + at.run : 'no run number free'}{at.rowNew && ' · new\u00a0row'}{at.colNew && ' · new\u00a0column'}</>}</> : '–'}</td>
                  <td className="py-1.5">{!r.record ? <span className="text-muted-foreground">no PMF yet</span>
                    : done ? <Status inline level={done.error ? 'error' : done.sent!.recordError ? 'warning' : 'ok'} word={done.error ? 'not sent' : 'sent'}>{done.error ?? done.sent!.name + (done.sent!.recordError ? ', its record not kept: ' + done.sent!.recordError : '')}</Status>
                    : r.error ? <Status inline level="error" word="can't be sent">{r.error}</Status>
                    : !r.said ? <span className="text-muted-foreground">reading…</span>
                    : r.said.level === 'error' ? <Status inline level="error" word={r.said.word}>{r.said.why}</Status> : <Status inline level={r.said.level} word={r.said.word} why={r.said.why} className="whitespace-nowrap" />}</td>
                </tr>
              )
            })}</tbody>
          </table></div>
          <span className="sr-only" aria-live="polite">{waiting > 0 ? 'reading ' + waiting + ' PMFs' : ''}</span>
          {state !== 'done' && <FieldHint>each goes into a folder of its own in {dir?.dir}/_inbox/, with the mdp files that fit its run input, and its record into gmx-cypher/ there · the xvg files go as gmx wrote them: their headers have the folder gmx was started in and its command · nothing else in the vault changes</FieldHint>}
        </DialogBody>
        <DialogFooter>
          {state === 'done' ? <Button variant="ghost" onClick={close}>close</Button> : <>
            <span className="mr-auto self-center text-control text-muted-foreground">{sets(going.length)} · {going.reduce((n, r) => n + r.view!.files.length + 1, 0)} files · {sizeText(going.reduce((n, r) => n + r.view!.files.reduce((m, f) => m + f.size, r.view!.size), 0))}</span>
            <Button variant="ghost" disabled={state === 'sending'} onClick={close}>cancel</Button>
            <Button disabled={state === 'sending' || waiting > 0 || !going.length} onClick={send}>{state === 'sending' ? 'sending ' + (outs.length + 1) + ' of ' + going.length + '…' : 'send ' + sets(going.length)}</Button>
          </>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
