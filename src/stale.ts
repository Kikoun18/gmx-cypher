// What became of the finished results' inputs (8c R5), as the page asks for it: those listed first, 50 at a time, then
// the rest; the one that is shown, afresh each time it is.
import * as React from 'react'
import { postJson } from './api'
import type { Stale } from './lib/stale'

const NONE: Stale = { word: null, why: [], rerun: false }
const ask = async (ids: string[], fresh = false) => { const got = await postJson<Record<string, Stale>>('/api/jobs/stale', { ids, fresh }); return Object.fromEntries(ids.map(id => [id, got[id] ?? NONE])) }

/** `order`: the finished results' ids, those on the screen first. With it, `look`: one asked for afresh; what the list hears of it later is older. */
export function useStale(order: string[]): [Record<string, Stale>, look: (id: string) => void] {
  const [of, setOf] = React.useState<Record<string, Stale>>({}), asking = React.useRef(false), gone = React.useRef(false), fresh = React.useRef(new Set<string>())
  // A transition: typing and scrolling come before the marks of a long list.
  const add = (got: Record<string, Stale>) => { if (!gone.current) React.startTransition(() => setOf(o => ({ ...o, ...got }))) }
  React.useEffect(() => { gone.current = false; return () => { gone.current = true } }, [])
  React.useEffect(() => {
    const next = order.filter(id => !of[id]).slice(0, 50)
    if (asking.current || !next.length) return
    asking.current = true
    // Without an answer the rest waits for the next change of the list: nothing is asked in a loop.
    ask(next).then(got => { asking.current = false; add(Object.fromEntries(Object.entries(got).filter(([id]) => !fresh.current.has(id)))) }, () => { asking.current = false })
  }, [order, of])
  const look = React.useCallback((id: string) => { ask([id], true).then(got => { fresh.current.add(id); add(got) }, () => {}) }, [])
  return [of, look]
}
