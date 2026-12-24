// The batches of this session (R7b), as the page keeps them.
import * as React from 'react'
import { getJson } from './api'

export interface Item { rel: string; fields: Record<string, string>; run: number | null; runInput: string | null; structure: string | null; counts: number[] | null; problems: string[] }
export interface Batch { id: string; recipe: string; root: string; template: string; concurrency: number; created: string; cancelled: boolean; items: (Item & { status: string; job?: string; error?: string; /** The result it is a rerun of (8c R5). */ again?: string })[] }

/** Batches of this session, kept current by the server's event stream. */
export function useBatches() {
  const [list, setList] = React.useState<Batch[]>([])
  React.useEffect(() => {
    getJson<Batch[]>('/api/batches').then(setList, () => {})
    const es = new EventSource('/api/events')
    es.addEventListener('batch', e => { const b = JSON.parse((e as MessageEvent).data) as Batch; setList(l => [b, ...l.filter(x => x.id !== b.id)].sort((a, c) => c.created.localeCompare(a.created))) })
    return () => es.close()
  }, [])
  return list
}
