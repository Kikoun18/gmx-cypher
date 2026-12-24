// A change to a built system or one of its windows, as a press sends it (8b, 8c).
import * as React from 'react'
import { postJson } from '../api'
import { Checkbox } from '../ui/checkbox'
import { Status } from '../ui/status'

/** One change sent: busy, why it was refused, and, once qq gave no answer, your word that what it touches isn't running. */
export function useChange(at = '/api/build/window/') {
  const [busy, setBusy] = React.useState(false), [failed, setFailed] = React.useState(''), [unread, setUnread] = React.useState(false), [notRunning, setNotRunning] = React.useState(false)
  const send = <T,>(path: string, body: object, then: (r: T) => void) => {
    setBusy(true); setFailed('')
    postJson<T>(at + path, { ...body, notRunning }).then(r => { setBusy(false); setUnread(false); setNotRunning(false); then(r) }, e => { setBusy(false); setFailed((e as Error).message); if ((e as { status?: number }).status === 503) setUnread(true) })
  }
  const said = (what: number | string) => <>
    {failed && <Status level="error"><span className="whitespace-pre-wrap [overflow-wrap:anywhere]">{failed}</span></Status>}
    {unread && <label className="flex items-center gap-2 text-caption"><Checkbox checked={notRunning} disabled={busy} onCheckedChange={v => setNotRunning(v === true)} />{typeof what === 'number' ? 'window ' + what + ' isn\'t running' : what}: I looked where qq works</label>}
  </>
  return { busy, send, said }
}
