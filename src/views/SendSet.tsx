// The send dialog of a PMF (8a R3b): what its set holds, where the Matrix puts it, and what is there already. The server
// makes the set for the preview and writes nothing; send writes the one that was shown.

import * as React from 'react'
import { Info, X } from 'lucide-react'
import { postJson } from '../api'
import { useChartPrefs } from '../core/chartPrefs'
import type { Job } from '../jobs'
import { holds, type SetFields, type SetView } from '../lib/feSet'
import { cn, sizeText } from '../lib/utils'
import { Alert, AlertDescription, AlertTitle } from '../ui/alert'
import { Button } from '../ui/button'
import { Checkbox } from '../ui/checkbox'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogHeading, DialogTitle } from '../ui/dialog'
import { Input } from '../ui/input'
import { Field, FieldHint, Label } from '../ui/label'
import { Section } from '../ui/separator'
import { Status } from '../ui/status'
import { PickProject, Place, SentBody, Twin, type Sent } from './SendDialog'
import { useVault } from './useVault'

const CAPTION = 'text-caption text-muted-foreground'
export function SendSet({ job, open, onOpenChange, returnFocus }: { job: Job; open: boolean; onOpenChange: (o: boolean) => void; returnFocus?: React.RefObject<HTMLElement | null> }) {
  const { vault, project, setProject } = useVault(open), [{ limits }] = useChartPrefs()
  const [fields, setFields] = React.useState<SetFields | null>(null), [mdp, setMdp] = React.useState<string[] | null>(null)
  const [p, setP] = React.useState<{ key: string; view: SetView | null; error?: string } | null>(null)
  const [sent, setSent] = React.useState<Sent | null>(null), [sending, setSending] = React.useState(false), [sendError, setSendError] = React.useState('')
  const body = { record: String(job.meta?.record), project, limits, ...(fields ? { fields } : {}), ...(mdp ? { mdp } : {}) }, key = JSON.stringify(body)
  React.useEffect(() => {
    if (!open || !project || sent) return
    let alive = true
    // What was shown stays while the next preview is made; it can't be sent until that is there.
    const t = setTimeout(() => postJson<SetView>('/api/set', body).then(view => alive && setP({ key, view }), e => alive && setP(was => ({ key, view: was?.view ?? null, error: (e as Error).message }))), p ? 300 : 0)
    return () => { alive = false; clearTimeout(t) }
  }, [key, open, sent]) // eslint-disable-line react-hooks/exhaustive-deps -- body is what key says
  const now = p?.key === key, ready = now && !p.error && !!p.view?.lands && !p.view.lands.problems.length, v = p?.view, l = v?.lands, shown = fields ?? v?.fields, ticked = mdp ?? v?.offers?.filter(o => o.ticked).map(o => o.path) ?? [], xvgs = v?.files.filter(f => f.path.endsWith('.xvg')).length ?? 0
  const send = async () => {
    setSending(true); setSendError('')
    try { setSent(await postJson<Sent>('/api/set/send', { id: v!.id })) } catch (e) { setSendError((e as Error).message) } finally { setSending(false) }
  }
  const close = (o: boolean) => { if (sending) return; if (!o) { setSent(null); setSendError(''); setP(null); setFields(null); setMdp(null) } onOpenChange(o) }
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-[720px]" onCloseAutoFocus={e => { if (returnFocus?.current) { e.preventDefault(); returnFocus.current.focus() } }}>
        <DialogHeader>
          <DialogHeading>
            <DialogTitle>{l?.row ? l.row + ' × ' + l.col.label : 'send to the vault'}</DialogTitle>
            <DialogDescription>send PMF{v && ' · ' + v.method} to the vault · {vault?.path.split('/').pop()}{v && ' · ' + v.project.name}</DialogDescription>
          </DialogHeading>
        </DialogHeader>
        {sent ? <SentBody sent={{ ...sent, renamed: sent.name !== v?.name }} project={v?.project.name} /> : (
          <DialogBody>
            <PickProject vault={vault} project={project} onPick={id => { setProject(id); setFields(null) }} />
            {now && p.error && <Status level="error">{p.error}</Status>}
            {!v && !p?.error && <p className="m-0 text-control text-muted-foreground" aria-live="polite">reading its run inputs, and asking the Matrix's planner…</p>}
            {v && shown && <>
              <Section label="What it holds"><span className={CAPTION}>{v.files.length + 1} files · {sizeText(v.files.reduce((n, f) => n + f.size, v.size))}</span></Section>
              <table aria-label="what the set holds" className="w-full text-control"><tbody>
                {holds(v).map(([what, file, says, size]) => (
                  <tr key={what} className="border-b border-border align-baseline last:border-0">
                    <th scope="row" className="py-1.5 pr-4 text-left font-normal text-muted-foreground">{what}</th>
                    <td className="py-1.5 pr-4 break-all">{file || '–'}</td><td className="py-1.5 pr-4 text-muted-foreground">{says}</td>
                    <td className="py-1.5 text-right whitespace-nowrap text-muted-foreground">{size == null ? '' : sizeText(size)}</td>
                  </tr>
                ))}
              </tbody></table>
              {v.offers && <>
                <Section label="Its mdp files"><span className={CAPTION}>gmx-cypher didn't build this system: tick what it was made with</span></Section>
                {!v.offers.length && <p className="m-0 text-control text-muted-foreground">no .mdp file beside its run inputs</p>}
                {v.offers.length > 0 && <ul className="m-0 flex max-h-56 list-none flex-col gap-2 overflow-y-auto p-0">
                  {v.offers.map(o => (
                    <li key={o.path} className="flex items-start gap-2">
                      <Checkbox id={'mdp-' + o.path} className="mt-0.5" disabled={o.out} checked={ticked.includes(o.path)} onCheckedChange={on => setMdp(on ? [...ticked, o.path] : ticked.filter(x => x !== o.path))} />
                      <label htmlFor={'mdp-' + o.path} className="text-control">{o.name}<span className={cn('block', CAPTION)}>{o.why}{o.out && ': it can’t go along'}</span></label>
                    </li>
                  ))}
                </ul>}
              </>}
              {v.notes.length > 0 && <>
                <Section label="Its notes" />
                {v.stale && <Status level="warning" word={v.stale}>{v.notes[0].slice(v.notes[0].indexOf(': ') + 2)}</Status>}
                <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-control">{v.notes.slice(v.stale ? 1 : 0).map(n => <li key={n}>{n}</li>)}</ul>
              </>}
              <Section label="Where it lands"><span className={CAPTION}>{now ? 'The Matrix\'s own planBatch on this set' : 'asking the Matrix\'s planner…'}</span></Section>
              <div className="grid grid-cols-3 gap-3">
                {(['sequence', 'column', 'group'] as const).map(k => (
                  <Field key={k}>
                    <Label htmlFor={'s-' + k}>{k}</Label>
                    <Input id={'s-' + k} size="sm" value={shown[k]} onChange={e => setFields({ ...shown, [k]: e.target.value })} />
                    <FieldHint>{fields ? 'as typed' : shown[k] ? 'from ' + v.from : 'not known: type it'}</FieldHint>
                  </Field>
                ))}
              </div>
              <div className="flex flex-col gap-3" aria-live="polite">
                {v.refused && <Alert variant="destructive"><X /><AlertTitle>the Matrix can't attach this set</AlertTitle><AlertDescription><p>{v.refused}</p></AlertDescription></Alert>}
                {l && <>
                  <p className="m-0 text-control"><Place l={l} />{l.row && <> · {l.types.join(' and ')}, method <b>{v.method}</b></>}</p>
                  {l.problems.length > 0 && <Alert variant="destructive"><X /><AlertTitle>it can't be sent like this</AlertTitle><AlertDescription>{l.problems.map(x => <p key={x}>{x}</p>)}</AlertDescription></Alert>}
                  <Twin l={l} gives="this set" advice="Type {it} above to have it there, or keep both." />
                  {l.same.length > 0 ? <Status level="warning" word="there already">{l.same.join(' · ')}{!l.ok && !l.problems.length && ' · the Matrix takes it a second time only if you tick it there'}</Status>
                    : <Status level="info" word="new">none of its files is in the project yet{l.there.length > 0 && ' · in that cell: ' + l.there.join(', ')}</Status>}
                </>}
                {v.taken && <Status level="info">a set of that name is in the inbox already: this one is {v.name}</Status>}
              </div>
              <Alert><Info /><AlertTitle>{xvgs === 1 ? 'One file names' : xvgs + ' files name'} a folder of yours</AlertTitle>
                <AlertDescription><p>The xvg {xvgs === 1 ? 'file goes as gmx wrote it: its header has' : 'files go as gmx wrote them: their headers have'} the folder gmx was started in and its command. No other file of the set names your user, host or folders.</p></AlertDescription></Alert>
              <FieldHint>writes {v.project.dir}/_inbox/{v.name}/ · its record goes to gmx-cypher/ there · nothing else in the vault changes</FieldHint>
            </>}
            {sendError && <Status level="error">{sendError}</Status>}
          </DialogBody>
        )}
        <DialogFooter>
          {sent ? <Button variant="ghost" onClick={() => close(false)}>close</Button> : <>
            <Button variant="ghost" disabled={sending} onClick={() => close(false)}>cancel</Button>
            <Button disabled={!ready || sending} onClick={send}>{sending ? 'sending…' : 'send to vault'}</Button>
          </>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
