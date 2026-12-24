// The Matrix's functions the kit draws with (8a R1): the ticks, the names that tell curves apart, the words of marked
// stretches. The kit uses no name from outside itself, so it is given them: as they are on the page, and in an HTML
// export as their own source text, written beside the kit's.

import { axisOf, axisUnit, cleanSteps, niceTicks, stepRefused, X_AXIS, Y_AXIS } from '../../../matrix/src/lib/axis'
import { placeWords, tellApart } from '../../../matrix/src/lib/seq'

/** By the module each comes from: once a build has shortened the names, two modules' functions may have the same one. */
const MODULES = [{ niceTicks, stepRefused, axisUnit, axisOf, cleanSteps, X_AXIS, Y_AXIS }, { placeWords, tellApart }] as const
export const SHARED = { ...MODULES[0], ...MODULES[1] }

const source = (v: unknown): string => (v && typeof v === 'object' ? '{ ' + Object.entries(v).map(([k, x]) => k + ': ' + source(x)).join(', ') + ' }' : String(v))
/** SHARED as an expression of JavaScript: each function under the name the others of its module call it by. */
export const sharedSource = () => 'Object.assign(' + MODULES.map(m => {
  const all = Object.entries(m).map(([key, v]) => ({ key, name: typeof v === 'function' ? v.name : key, v }))
  return '(function () {\n' + all.map(a => 'var ' + a.name + ' = ' + source(a.v) + ';').join('\n') + '\nreturn { ' + all.map(a => a.key + ': ' + a.name).join(', ') + ' };\n})()'
}).join(', ') + ')'
