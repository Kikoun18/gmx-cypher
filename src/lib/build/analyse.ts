// From built systems to analysis (R10): set-up's batch mode, filled with the base folder's solutions/ as its root and a
// path template that finds each system's trajectories by the notebook's names, as the cluster tab's offer fills it. The
// template's tokens are the Matrix's folder pattern's, so a batch names its results and lands them by the same fields.
// And a system's umbrella windows for set-up's WHAM (R5a): its 9.us folder, each window's run input one folder down.

import { BASE, NAMES } from './plan'
import { STEP_FOLDER } from './qq'

export type AnalyseWhat = 'walkers' | 'awh' | 'windows'
/** Each analysis's trajectories below a system's folder, by the notebook's names; the umbrella windows' folders as the run (R2c). */
export const ANALYSE_BELOW: Record<AnalyseWhat, string> = {
  walkers: NAMES.walkers + '/{run}/' + NAMES.walkers + '.xtc', awh: NAMES.awh + '/' + NAMES.awh + '.xtc', windows: NAMES.us + '/{run}/' + NAMES.us + '.xtc',
}
export const ANALYSE: Record<AnalyseWhat, { label: string; template: string }> = {
  walkers: { label: 'the walkers', template: '{method}/{column}/{seq}/' + ANALYSE_BELOW.walkers },
  awh: { label: 'awh', template: '{method}/{column}/{seq}/' + ANALYSE_BELOW.awh },
  windows: { label: 'the windows', template: '{method}/{column}/{seq}/' + ANALYSE_BELOW.windows },
}

/** The overview's systems for batch (R2c): its root, and its template with the analysis's path below a system's folder. */
export function overviewOffer(root: string, systems: string, what: AnalyseWhat): { root: string; template: string } {
  return { root, template: systems.replace(/\/+$/, '') + '/' + ANALYSE_BELOW[what] }
}

/** The root and path template a batch over a build's systems starts from: nothing runs until set-up's run is pressed. */
export function analyseOffer(base: string, what: AnalyseWhat): { root: string; template: string } {
  return { root: base.replace(/\/+$/, '') + '/' + BASE.solutions, template: ANALYSE[what].template }
}

/** Set-up's WHAM over one system's windows: the `9.us/<n>/9.us.tpr` run inputs and their pull forces, as the notebook's
 *  WHAM reads them (T252, T264). A window moved to `9.us/failed/` sits a folder deeper, so the template leaves it out. */
export function whamOffer(base: string, dir: string): { root: string; glob: string; pull: 'pullf' } {
  return { root: base.replace(/\/+$/, '') + '/' + dir + '/' + STEP_FOLDER.us, glob: '*/' + STEP_FOLDER.us + '.tpr', pull: 'pullf' }
}
