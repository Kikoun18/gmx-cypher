// A number typed in a field of settings, or on a card whose numbers rest on it.

import * as React from 'react'
import { pressed } from '../lib/shortcuts'
import { Input } from './input'
import { Field, Label } from './label'

/** A number typed freely and kept when it is left (Enter or elsewhere): one `ok` refuses, or none, is as if none were set. */
export function NumberField({ id, label, unit, value, unset, ok, onValue }: { id: string; label: string; unit?: string; value: number | undefined; unset: string; ok: (v: number) => boolean; onValue: (v: number | undefined) => void }) {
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
