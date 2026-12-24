// The build being planned (R3c): its build plan and its systems, kept in this browser between visits, as set-up's
// draft is: a convenience, never data. A saved build plan lives on the server (R3a).

import * as React from 'react'
import { DEFAULT_PLAN, END, planProblems, tickedFour, tickFour, upgradePlan, type BuildPlan, type Systems } from './lib/build/plan'

export type IfExists = 'continue' | 'skip' | 'repeat'
export interface BuildDraft {
  plan: BuildPlan
  systems: Systems
  /** What a build does with a system folder that exists (R6): carry on, leave it, or build a repeat beside it. */
  ifExists: IfExists
  /** On a failure: go on with the next system, or stop the build (R6). */
  onFailure: 'next' | 'stop'
  /** What the names of the four variants end in, 6 until another is typed (T452). */
  end?: string
}
/** The plan as it is saved, with the variants ticked; and one opened: its ticks are the systems' again, and a plan without them leaves the methods alone (T457). */
export const toSave = (d: BuildDraft): BuildPlan => ({ ...d.plan, variants: { end: d.end ?? END, ticked: tickedFour(d.systems, d.end ?? END) } })
export const opened = (d: BuildDraft, { variants, ...plan }: BuildPlan): BuildDraft => ({ ...d, plan, ...(variants && { end: variants.end, systems: tickFour(d.systems, variants, d.end ?? END) }) })
/** The methods it takes out of the systems, said where it was opened: the ticks of their cells go with them. */
export const takenOut = (d: BuildDraft, p: BuildPlan) => { const has = opened(d, p).systems.methods, out = d.systems.methods.filter(m => !has.includes(m)); return out.length ? ' · no longer in systems, as it was saved: ' + out.join(', ') : '' }

const KEY = 'gmx-cypher-build'
export const EMPTY_BUILD: BuildDraft = { plan: DEFAULT_PLAN, systems: { methods: ['hmr+fast+6'], saccharides: [], sequences: [], repeats: 0 }, ifExists: 'continue', onFailure: 'next' }

/** The draft as this browser keeps it, read once (cluster · scripts shows its first system's scripts). */
export function readBuildDraft(): BuildDraft {
  try {
    const d = { ...EMPTY_BUILD, ...JSON.parse(localStorage.getItem(KEY) || '{}') } as BuildDraft, plan = upgradePlan(d.plan) as BuildPlan
    return planProblems(plan).length ? { ...d, plan: DEFAULT_PLAN } : { ...d, plan }
  } catch { return EMPTY_BUILD }
}

export function useBuildDraft(): [BuildDraft, React.Dispatch<React.SetStateAction<BuildDraft>>] {
  const [d, setD] = React.useState<BuildDraft>(readBuildDraft)
  React.useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(d)) } catch { /* a convenience only */ } }, [d])
  return [d, setD]
}
