// The correction on AWH's and WHAM's result pages (R5b, T279): off until you ask, and then each file's PMF as compare
// draws it alone, in the same words, so a result and its curve in compare can't disagree. The pages keep nothing.

import { resultAnalysis } from '../core/export'
import type { PmfRange } from '../lib/correct'
import { pmfOf, suggestions, type PmfFiles } from '../lib/freeEnergy'
import type { RunRecord } from '../lib/record'
import type { Limits } from '../lib/wham'
import { oneGraph, type PmfView } from './pmfGraph'

export interface ResultPmfs {
  /** The curves to draw in place of the files', in their order; null: the files' own, as with no correction, or because of `why`. */
  drawn: { curves: [number, number][][]; ylabel: string; brief: string; /** The last one's numbers. */ said: string[]
    /** The formula, where it leaves points out: a chart keyed by it drops its marks then, which would else stand on other points. */ cut?: string } | null
  why: string | null; needsTemp: boolean; suggested: string[]
}

/** `files`: a run's PMFs, oldest first. `more`: WHAM's histograms, and what its own run input said of an older record. `typed`: a temperature typed in. */
export function resultPmfs(record: RunRecord, files: { name: string; text: string }[], more: Pick<PmfFiles, 'histo' | 'read'>, v: PmfView, typed: number | null, set: PmfRange, limits: Limits): ResultPmfs {
  const pmfs = files.map(f => {
    // A record with this file alone, so that it is read as the frame, and the bias, it is.
    const own = record.analysis === 'awh' ? { ...record, outputs: record.outputs.filter(o => o.path.split('/').pop() === f.name) } : record
    return { ...pmfOf({ record: own, folder: '', name: f.name, xvg: f.text, problem: null, ...more }, limits), id: f.name }
  })
  const bias = files.map(f => /(\d+)_t-?[\d.]+\.xvg$/.exec(f.name)?.[1]), several = record.analysis === 'awh' && new Set(bias).size > 1
  const suggested = suggestions(pmfs.map((p, i) => (several ? { ...p, method: 'bias ' + (bias[i] ?? 1) } : p))), none = { drawn: null, why: null, needsTemp: false, suggested }
  if (v.how === 'none' || (v.how === 'formula' && !v.formula.trim())) return none
  const graphs = pmfs.map(p => {
    const a = { ...resultAnalysis({ id: p.id, title: '', sub: '', xlabel: 'ξ (' + p.unit + ')', ylabel: 'PMF (kJ/mol)', series: [{ label: 'PMF', tone: 'coral', points: p.curve.x.map((x, i): [number, number] => [x, p.curve.y[i]]) }] })!, pmf: { ...p, method: p.method + (p.time == null ? '' : ', t = ' + p.time + ' ps') } }
    return oneGraph(a, [a], ['PMF'], { ...v, points: 'whole', temps: typed != null ? { [p.id]: typed } : {} }, set, null)
  })
  const refused = graphs.find(g => !g.plotted.length), last = graphs[graphs.length - 1]
  if (refused) return { ...none, why: refused.refused[0].why, needsTemp: refused.pmf!.rows[0].temp == null && /needs its temperature/.test(refused.refused[0].why) }
  const curves = graphs.map(g => g.plotted[0].x.map((x, i): [number, number] => [x, g.plotted[0].sels[0].y[i]])), cut = curves.some((c, i) => c.length < pmfs[i].curve.x.length)
  return { ...none, drawn: { curves, ...(cut ? { cut: v.formula } : {}), ylabel: last.focus.ylabel, brief: last.pmf!.brief, said: last.pmf!.said } }
}
