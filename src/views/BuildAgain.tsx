// The same system once more (8c R4): built again exactly from its own record, after a check of what became of each input
// its steps read; and the text that says how it was built, for the browser to save.
import * as React from 'react'
import { download } from '../../../matrix/src/lib/export'
import type { AgainCheck, InputThen } from '../lib/build/howBuilt'
import { cn } from '../lib/utils'
import { Button } from '../ui/button'
import { Checkbox } from '../ui/checkbox'
import { Section } from '../ui/separator'
import { useChange } from './useChange'
import { Facts, panel } from './WindowCard'

const STATE: Record<InputThen['state'], string> = {
  same: 'the same as then', changed: 'changed since', gone: 'gone', 'by name only': 'known by its name only', 'two texts': 'read with two texts, which one build can\'t do', 'not recorded': 'not recorded, so whether it changed can\'t be said', 'not read yet': 'not read yet: its stage isn\'t done',
}
export function BuildAgain({ name, folder, onStarted }: { name: string; folder: string; onStarted?: () => void }) {
  const [c, setC] = React.useState<AgainCheck | null>(null), [copies, setCopies] = React.useState(false), { busy, send, said } = useChange('/api/build/')
  const off = c?.inputs.filter(x => ['changed', 'gone', 'two texts'].includes(x.state)) ?? [], cannot = off.some(x => !x.copy), same = c?.inputs.filter(x => x.state === 'same').length ?? 0
  return (
    <section aria-label={'the same again, ' + name} className="flex flex-col gap-3">
      <Section label="the same again" />
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" variant="outline" aria-expanded={!!c} disabled={busy} onClick={() => { setCopies(false); if (c) setC(null); else send<AgainCheck>('again/check', { folder }, setC) }}>build it again exactly…</Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => send<{ name: string; text: string }>('how', { folder }, r => download(new Blob([r.text], { type: 'text/plain;charset=utf-8' }), r.name))}>export how it was built</Button>
        <span className="text-muted-foreground">a text: versions, inputs by SHA-256, values, and every command with its answers</span></div>
      {c && <div className={panel}>
        <table aria-label="its inputs then and now" className="w-full tabular-nums"><tbody>
          {same > 0 && <tr><td className="py-1 pr-4">{same === 1 ? '1 input' : same + ' inputs'}</td><td className="py-1">{STATE.same}, by SHA-256</td></tr>}
          {c.inputs.filter(x => x.state !== 'same').map(x => <tr key={x.path} className="border-t border-border/60 first:border-0"><td className="py-1 pr-4 align-baseline [overflow-wrap:anywhere]">{x.path}</td><td className={cn('py-1 align-baseline', off.includes(x) && 'font-bold')}>{STATE[x.state]}{off.includes(x) && (x.copy ? ' · the text it had is kept in this system' : ' · no copy was kept')}</td></tr>)}</tbody></table>
        <Facts of={[['built', 'as its next repeat, ' + c.method + ', by its own record: the same commands on the same files. Not the same trajectory: the random seeds are new'], ...(c.unlike.length ? [['not as it was', c.unlike.join(' · ')] as [string, string]] : []), ...(c.nothing.length ? [['only how it is run', c.nothing.join(' · ')] as [string, string]] : []),
          ['GROMACS', (c.made.join(', ') || 'not recorded') + ' then, ' + (c.gmx ?? 'not known') + ' now'], ['here', 'minimisation, nvt and npt run with mdrun on this computer; what is for the cluster is prepared']]} />
        {cannot ? <span className="font-bold">it can&apos;t be built again exactly: build it beside, with the files as they are now</span> : off.length > 0 && <label className="flex items-center gap-2"><Checkbox checked={copies} disabled={busy} onCheckedChange={v => setCopies(v === true)} />read {off.length === 1 ? 'it' : 'them'} from the {off.length === 1 ? 'copy' : 'copies'} this system kept, also in the stages prepared later</label>}
        <div><Button size="sm" disabled={busy || cannot || (off.length > 0 && !copies)} onClick={() => send('again', { folder, copies }, () => onStarted?.())}>build {c.method}</Button></div>
      </div>}
      {said('')}
    </section>
  )
}
