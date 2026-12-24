// What became of the finished results' inputs (8c R5), as the page asks for it: those listed first, 50 at a time, then
// the rest; the one that is open, afresh each time it is opened.
import * as React from 'react'
import { postJson } from './api'
import type { Stale } from './lib/stale'

const NONE: Stale = { word: null, why: [], rerun: false }
const ask = async (ids: string[], fresh = false) => { const got = await postJson<Record<string, Stale>>('/api/jobs/stale', { ids, fresh }); return Object.fromEntries(ids.map(id => [id, got[id] ?? NONE])) }

/** `order`: the finished results' ids, those on the screen first; `open`: the one shown. */
export function useStale(order: string[], open: string | null): Record<string, Stale> {
  const [of, setOf] = React.useState<Record<string, Stale>>({}), asking = React.useRef(false), gone = React.useRef(false)
  // A transition: typing and scrolling come before the marks of a long list.
  const add = (got: Record<string, Stale>) => { if (!gone.current) React.startTransition(() => setOf(o => ({ ...o, ...got }))) }
  React.useEffect(() => { gone.current = false; return () => { gone.current = true } }, [])
  React.useEffect(() => {
    const next = order.filter(id => !of[id]).slice(0, 50)
    if (asking.current || !next.length) return
    asking.current = true
    // Without an answer the rest waits for the next change of the list: nothing is asked in a loop.
    ask(next).then(got => { asking.current = false; add(got) }, () => { asking.current = false })
  }, [order, of])
  React.useEffect(() => { if (open) ask([open], true).then(add, () => {}) }, [open])
  return of
}
