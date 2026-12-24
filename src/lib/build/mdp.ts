// Values read from an mdp file, as grompp reads them: `key = value`, a `;` starts a comment, and `-` and `_` in a key
// are the same (ref-t is ref_t). Used to check what a stage's mdp sets before anything runs (T231).

import { BASE, STAGES, type BuildPlan, type StageId, type System, type Variant } from './plan'

/** An mdp key's value as written (the last setting wins, as in grompp), or null when the file doesn't set it. */
export function mdpValue(text: string, key: string): string | null {
  const want = key.toLowerCase().replaceAll('-', '_')
  let out: string | null = null
  for (const raw of text.split(/\r?\n/)) {
    const m = /^\s*([\w-]+)\s*=\s*(.*)$/.exec(raw.replace(/;.*$/, ''))
    if (m && m[1].toLowerCase().replaceAll('-', '_') === want) out = m[2].trim()
  }
  return out
}

/**
 * An mdp's settings as grompp reads them, each with its line: the value ends at a `;`. A `#` before that is not a
 * comment to grompp, which reads it as part of the value (`hash`); the value given is the text before it.
 */
export function mdpSettings(text: string): { key: string; value: string; line: number; hash: boolean }[] {
  return text.split(/\r?\n/).flatMap((raw, i) => {
    const semi = raw.indexOf(';'), hash = raw.indexOf('#'), cut = Math.min(...[semi, hash].filter(x => x >= 0), raw.length)
    const m = /^\s*([\w-]+)\s*=\s*(.*)$/.exec(raw.slice(0, cut))
    return m ? [{ key: m[1].toLowerCase().replaceAll('-', '_'), value: m[2].trim(), line: i + 1, hash: hash >= 0 && (semi < 0 || hash < semi) }] : []
  })
}

/** Two mdps' settings that differ, and how many are the same: what comes after a `#` too, which grompp reads. */
export function mdpDifferences(now: string, then: string) {
  const set = (t: string) => new Map(mdpSettings(t).map(x => [x.key, mdpValue(t, x.key)!])), a = set(now), b = set(then), keys = [...new Set([...a.keys(), ...b.keys()])]
  const changes = keys.filter(k => a.get(k) !== b.get(k)).map(key => ({ key, now: a.get(key) ?? null, then: b.get(key) ?? null }))
  return { changes, same: keys.length - changes.length }
}

/** What files shows of an mdp (R6): its lines with a `#` in a value, and the settings that change a PMF. */
export interface MdpSummary { hashed: number[]; dt: number | null; nsteps: number | null; ns: number | null; pull: boolean; pullNstxout: string | null }

/** An mdp's # lines, dt (ps), nsteps and the run's length (ns; none for nsteps -1), whether it pulls, and pull-nstxout as set. */
export function mdpSummary(text: string): MdpSummary {
  const s = mdpSettings(text), get = (k: string) => s.filter(x => x.key === k).pop()?.value ?? null
  const num = (v: string | null) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v))
  const dt = num(get('dt')), nsteps = num(get('nsteps'))
  return {
    hashed: s.filter(x => x.hash).map(x => x.line), dt, nsteps, ns: dt != null && nsteps != null && nsteps >= 0 ? Number((dt * nsteps / 1000).toPrecision(12)) : null,
    pull: ['yes', 'true'].includes((get('pull') ?? '').toLowerCase()), pullNstxout: get('pull_nstxout'),
  }
}

/** The mdp file a stage grompps in a variant (as the planner picks it: awh's apart for hydrogen masses, T212). */
export function stageMdp(plan: BuildPlan, stage: StageId, { hmr }: Variant): string | null {
  const m = plan.science.mdp
  return ({ nvt: m.nvt, npt: m.npt, awh: hmr ? m.awhHmr : m.awh, pull: m.pull, walkers: m.walkers, us: m.us } as Partial<Record<StageId, string>>)[stage] ?? null
}

/** The longest time step without hydrogen masses repartitioned, ps: 2 fs with h-bonds constrained. */
export const DT_WITHOUT_HMR = 0.002

/**
 * A method without hydrogen masses whose stage grompps an mdp with a longer time step than 2 fs (your pull.mdp and awh_multi.mdp
 * set 4 fs, which the hydrogens hold only with their masses repartitioned): each said, with the file and its dt.
 * `dt` gives an mdp file's dt (by its path under the base folder), or null when it sets none or can't be read.
 */
export function timestepProblems(plan: BuildPlan, systems: Pick<System, 'method' | 'variant'>[], dt: (path: string) => number | null): string[] {
  const out: string[] = []
  for (const [method, variant] of new Map(systems.map(s => [s.method, s.variant]))) {
    if (variant.hmr) continue
    for (const st of plan.stages) {
      const f = st.on ? stageMdp(plan, st.id, variant) : null, v = f ? dt(BASE.inputs + '/' + f) : null
      if (f && v != null && v > DT_WITHOUT_HMR)
        out.push(method + '\'s ' + STAGES.find(s => s.id === st.id)!.name + ' grompps inputs/' + f + ' with dt = ' + v + ' ps: without hydrogen masses, ' + DT_WITHOUT_HMR + ' ps at most'
          + (st.id === 'awh' ? ' · awh\'s mdp for methods without them is set apart in the build plan' : ' · the plan has one ' + STAGES.find(s => s.id === st.id)!.name + ' mdp for every method'))
    }
  }
  return out
}
