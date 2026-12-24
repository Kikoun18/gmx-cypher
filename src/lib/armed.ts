import * as React from 'react'

/** Destructive actions arm on the first click and act on the second, within 2.6 s; `what` is done: another one isn't armed. */
export function useArmed(what = ''): [boolean, () => boolean] {
  const [first, setFirst] = React.useState<string | null>(null), armed = first === what
  React.useEffect(() => { if (first == null) return; const t = setTimeout(() => setFirst(null), 2600); return () => clearTimeout(t) }, [first])
  return [armed, () => { setFirst(armed ? null : what); return armed }]
}
