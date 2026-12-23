// The run being set up (inputs, groups, options), kept in this browser between visits: a convenience,
// never data. Jobs and outputs live on the server.

import * as React from 'react'
import { withCommand } from './lib/commands'
import type { Group } from './lib/groups'
import type { Slot } from './lib/inputs'
import type { HbondOffer } from './decypher/cell'

export interface Picked { path: string; why: string }
export interface Draft {
  inputs: Partial<Record<Slot, Picked>>
  /** The reference first, then the selections. */
  groups: Group[]
  /** The picked command's options set so far, by flag without its dash (R4a; per command since R4). */
  options: Record<string, string | boolean>
  /** The command the analysis tab runs (its tool name); RDF when it is left out (R3b). */
  analysis?: string
  /** The options of the commands not picked now, by tool, kept for when one is picked again (review finding 1). */
  optionsBy?: Record<string, Record<string, string | boolean>>
  /** The name templates of the commands not picked now, by tool (R5). */
  templateBy?: Record<string, string | undefined>
  /** The output name template and another output folder than <trajectory folder>/rdf, if any (R5). */
  template?: string
  outDir?: string | null
  /** The energy terms picked, by number from the file's menu (R4). */
  terms?: number[]
  /** gmx wham's windows (R6): where they were found, how, and each window's run input and pull file; find: look for them
   *  as set-up opens, set by the summary's WHAM in set-up (R5a). */
  wham?: { root?: string; glob?: string; pull: 'pullx' | 'pullf'; windows: { tpr: string; pull: string }[]; find?: boolean }
}

const KEY = 'gmx-cypher-draft'
export const NEW_GROUPS: Group[] = [
  { role: 'reference', name: 'reference', tone: 'coral', steps: [] },
  { role: 'selection', name: 'selection', tone: 'sky', steps: [] },
]
const EMPTY: Draft = { inputs: {}, groups: NEW_GROUPS, options: {} }

function read(): Draft {
  try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return EMPTY }
}

/** gmx wham's options that hold one data set's range (-min, -max, -e): not carried from one WHAM job to another system's. */
export const WHAM_RANGE = ['min', 'max', 'e']

/**
 * Set-up's WHAM over a built system's windows (R5a): the command, the windows' folder, template and pull files, found
 * as set-up opens; the options of the last WHAM job kept, but not its range (the review: a -min and -max from another
 * set of windows would cut this one's profile without a word).
 */
export function whamFrom(d: Draft, offer: { root: string; glob: string; pull: 'pullx' | 'pullf' }): Draft {
  const c = withCommand(d, 'wham')
  return { ...c, options: Object.fromEntries(Object.entries(c.options).filter(([k]) => !WHAM_RANGE.includes(k))), wham: { ...offer, windows: [], find: true }, outDir: null }
}

/**
 * Set-up's H-bond form for a cell of the interaction matrix (R6b): its two groups and a file name that tells the cell;
 * the criteria of the last H-bond job kept, the frames those its RDF read.
 */
export function hbondFrom(d: Draft, offer: Pick<HbondOffer, 'groups' | 'options' | 'name'>): Draft {
  const c = withCommand(d, 'hbond')
  return { ...c, groups: offer.groups, options: { ...Object.fromEntries(Object.entries(c.options).filter(([k]) => !['b', 'e', 'dt'].includes(k))), ...offer.options }, template: offer.name, outDir: null }
}

export function useDraft(): [Draft, React.Dispatch<React.SetStateAction<Draft>>] {
  const [draft, setDraft] = React.useState<Draft>(read)
  React.useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(draft)) } catch { /* a convenience only */ } }, [draft])
  return [draft, setDraft]
}
