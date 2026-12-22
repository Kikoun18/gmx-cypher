// Chart settings, kept in this browser as the export settings are: a tick step per axis unit or auto (R3a, T275), and
// the template of the charts' titles (R3b, T273).

import { browserPrefs } from './browserPrefs'
import { TITLE } from '../lib/displayName'
import { kit } from './index'

export interface ChartPrefs { /** A step per unit, such as { nm: 0.25 }; a unit left out is on auto. */ steps: Record<string, number>; title: string }
/** The units settings → charts offers. */
export const STEP_UNITS = ['nm', 'deg', 'ps', 'kJ/mol'] as const
export const CHART_PREFS: ChartPrefs = { steps: {}, title: TITLE }
export function cleanChartPrefs(raw: unknown): ChartPrefs {
  const o = (raw ?? {}) as { steps?: unknown; title?: unknown }
  return { steps: kit.cleanSteps(o.steps), title: typeof o.title === 'string' && o.title.trim() ? o.title : TITLE }
}
export const { now: chartPrefs, use: useChartPrefs } = browserPrefs('gmx-cypher-charts', cleanChartPrefs, CHART_PREFS)
