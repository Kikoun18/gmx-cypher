// Chart settings, kept in this browser as the export settings are: a tick step per axis unit or auto (R3a, T275), the
// template of the charts' titles (R3b, T273), where sampling is called poor (R4a, T278, T300), which points of an
// umbrella PMF count (R5a, T320), and where an RDF's first shell is sought (T343).

import { browserPrefs } from './browserPrefs'
import { cleanRange, PMF_RANGE, type PmfRange } from '../lib/correct'
import { TITLE } from '../lib/displayName'
import { cleanShell, SHELL_RANGE, type ShellRange } from '../lib/rdf'
import { LIMITS, type Limits } from '../lib/wham'
import { kit } from './index'

export interface ChartPrefs { /** A step per unit, such as { nm: 0.25 }; a unit left out is on auto. */ steps: Record<string, number>; title: string; limits: Limits; pmf: PmfRange; shell: ShellRange }
/** The units settings → charts offers. */
export const STEP_UNITS = ['nm', 'deg', 'ps', 'kJ/mol'] as const
export const CHART_PREFS: ChartPrefs = { steps: {}, title: TITLE, limits: LIMITS, pmf: PMF_RANGE, shell: SHELL_RANGE }
export function cleanChartPrefs(raw: unknown): ChartPrefs {
  const o = (raw ?? {}) as { steps?: unknown; title?: unknown; limits?: Partial<Record<keyof Limits, unknown>> | null; pmf?: unknown; shell?: unknown }, share = (k: keyof Limits) => { const v = o.limits?.[k]; return typeof v === 'number' && v >= 0 && v <= 1 ? v : LIMITS[k] }
  return { steps: kit.cleanSteps(o.steps), title: typeof o.title === 'string' && o.title.trim() ? o.title : TITLE, limits: { overlap: share('overlap'), share: share('share') }, pmf: cleanRange(o.pmf), shell: cleanShell(o.shell) }
}
export const { now: chartPrefs, use: useChartPrefs } = browserPrefs('gmx-cypher-charts', cleanChartPrefs, CHART_PREFS)
