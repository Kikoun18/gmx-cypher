// Chart settings, kept in this browser as the export settings are: a tick step per axis unit or auto (R3a, T275), the
// template of the charts' titles (R3b, T273), and where sampling is called poor (R4a, T278, T300).

import { browserPrefs } from './browserPrefs'
import { TITLE } from '../lib/displayName'
import { LIMITS, type Limits } from '../lib/wham'
import { kit } from './index'

export interface ChartPrefs { /** A step per unit, such as { nm: 0.25 }; a unit left out is on auto. */ steps: Record<string, number>; title: string; limits: Limits }
/** The units settings → charts offers. */
export const STEP_UNITS = ['nm', 'deg', 'ps', 'kJ/mol'] as const
export const CHART_PREFS: ChartPrefs = { steps: {}, title: TITLE, limits: LIMITS }
export function cleanChartPrefs(raw: unknown): ChartPrefs {
  const o = (raw ?? {}) as { steps?: unknown; title?: unknown; limits?: Partial<Record<keyof Limits, unknown>> | null }, share = (k: keyof Limits) => { const v = o.limits?.[k]; return typeof v === 'number' && v >= 0 && v <= 1 ? v : LIMITS[k] }
  return { steps: kit.cleanSteps(o.steps), title: typeof o.title === 'string' && o.title.trim() ? o.title : TITLE, limits: { overlap: share('overlap'), share: share('share') } }
}
export const { now: chartPrefs, use: useChartPrefs } = browserPrefs('gmx-cypher-charts', cleanChartPrefs, CHART_PREFS)
