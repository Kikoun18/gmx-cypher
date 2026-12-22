// A cluster job as a system's (R7b): qq jobs -e prints each job's input folder, the step folder its script was submitted
// from. A job whose folder ends in a system's step folder (solutions/<method>/<saccharide>/<sequence>/8.pull) is that
// system's, at that stage; one that ends in 9.us/<n> is its umbrella window n (R4b, T246). Only the end is compared: the
// cluster prints the same folder as /mnt/storage-… or /storage/….

import { STEP_FOLDER } from './qq'
import type { StageId } from './plan'

export interface JobSystem { dir: string; stage: StageId; window?: number }

export function jobSystem(inputDir: string | null | undefined, systems: { dir: string }[]): JobSystem | null {
  if (!inputDir) return null
  const d = inputDir.replace(/\/+$/, ''), w = /^(.*)\/(\d+)$/.exec(d), n = w ? Number(w[2]) : 0
  if (w && n > 0) for (const s of systems) if (w[1].endsWith('/' + s.dir + '/' + STEP_FOLDER.us) || w[1] === s.dir + '/' + STEP_FOLDER.us) return { dir: s.dir, stage: 'us', window: n }
  for (const s of systems) for (const [stage, folder] of Object.entries(STEP_FOLDER) as [StageId, string][])
    if (folder && (d.endsWith('/' + s.dir + '/' + folder) || d === s.dir + '/' + folder)) return { dir: s.dir, stage }
  return null
}
/** A job's system in words: its folder below solutions/, then its stage, or its umbrella window (R4b). */
export const jobSystemText = (sy: { dir: string; stage: string; window?: number }) => sy.dir.split('/').slice(1).join(' / ') + ' · ' + (sy.window ? 'umbrella window ' + sy.window : sy.stage)
