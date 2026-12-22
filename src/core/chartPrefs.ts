// Chart settings (R3a, T275), kept in this browser as the export settings are: a tick step per axis unit, or auto.

import { browserPrefs } from './browserPrefs'
import { kit } from './index'

export interface ChartPrefs { /** A step per unit, such as { nm: 0.25 }; a unit left out is on auto. */ steps: Record<string, number> }
/** The units settings → charts offers. */
export const STEP_UNITS = ['nm', 'deg', 'ps', 'kJ/mol'] as const
export const CHART_PREFS: ChartPrefs = { steps: {} }
export const cleanChartPrefs = (raw: unknown): ChartPrefs => ({ steps: kit.cleanSteps((raw as { steps?: unknown } | null)?.steps) })
export const { now: chartPrefs, use: useChartPrefs } = browserPrefs('gmx-cypher-charts', cleanChartPrefs, CHART_PREFS)
