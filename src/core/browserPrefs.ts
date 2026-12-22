// Settings kept in this browser under a key of their own (the export's, the charts'): made valid when read, and one copy
// for every part of the page that shows them.

import * as React from 'react'

export function browserPrefs<T extends object>(key: string, clean: (raw: unknown) => T, defaults: T) {
  const listeners = new Set<() => void>()
  let current: T | null = null
  const now = (): T => { try { return (current ??= clean(JSON.parse(localStorage.getItem(key) ?? 'null'))) } catch { return defaults } }
  const set = (patch: Partial<T>) => {
    current = clean({ ...now(), ...patch })
    try { localStorage.setItem(key, JSON.stringify(current)) } catch { /* kept for this page only */ }
    listeners.forEach(l => l())
  }
  // Without a browser (the page-order test renders on the server), the defaults.
  const use = (): [T, typeof set] => [React.useSyncExternalStore(on => { listeners.add(on); return () => listeners.delete(on) }, now, () => defaults), set]
  return { now, use }
}
