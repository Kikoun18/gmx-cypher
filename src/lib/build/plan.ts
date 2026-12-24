// SymBuilder's model (R3a): a build plan (its stages, their tiles and the science values, T203) and the systems it
// builds (methods × saccharides × sequences, with repeats). Pure: the planners, the server and the views read it.
// Every default is the notebook's (solution_builder_seq_5_4.ipynb, its variables cell), so a plan changed by nobody
// builds what the notebook builds.

export const PLAN_FORMAT = 'gmx-cypher build plan'
export const PLAN_VERSION = 4

/** The notebook's processes (T202: stages), in order, and since format 2 the umbrella windows (T246). */
export type StageId = 'sb' | 'min' | 'nvt' | 'npt' | 'awh' | 'pull' | 'walkers' | 'us'
export const STAGES: { id: StageId; name: string }[] = [
  { id: 'sb', name: 'solution builder' }, { id: 'min', name: 'minimisation' }, { id: 'nvt', name: 'nvt' }, { id: 'npt', name: 'npt' },
  { id: 'awh', name: 'awh' }, { id: 'pull', name: 'pull' }, { id: 'walkers', name: 'multiwalker' }, { id: 'us', name: 'umbrella' },
]

/** One tile's kind of work (T202: a step). */
export type TileType =
  | 'sequence' | 'saccharide' | 'trjconv' | 'editconf' | 'pdb2gmx' | 'termini' | 'merge' | 'topology' | 'solvate' | 'genion' | 'hmr' | 'glucose'
  | 'md' | 'charge' | 'awh' | 'pull' | 'walkers' | 'us'
export type Molecule = 'peptide' | 'saccharide'
export interface Tile { type: TileType; on: boolean; mol?: Molecule }
export interface Stage { id: StageId; on: boolean; tiles: Tile[] }
/** An umbrella window (T234): its number, given once and its folder's too (9.us/<n>, T356), its centre, nm, and its force constant, kJ mol⁻¹ nm⁻². */
export interface Window { n: number; at: number; k: number }
/** The umbrella windows, and the highest number one was ever given: the next takes the one after it, also when that window was left out since. */
export interface Umbrella { windows: Window[]; last: number }
/** Windows without a number of their own (a preset's, a version 2 plan's) numbered from 1 by centre. */
export const numberWindows = (w: readonly Omit<Window, 'n'>[]): Umbrella => ({ windows: [...w].sort((a, b) => a.at - b.at).map((x, i) => ({ n: i + 1, at: x.at, k: x.k })), last: w.length })

/** A stage that grompps an mdp of yours. */
export type MdpStage = Exclude<StageId, 'sb'>
/** Everything that changes a number or a command, kept with the plan (T203). */
export interface Science {
  /** The force field's folder in ff/, without `.ff`. */
  forcefield: string
  /** pdb2gmx's menu answers (force field, water, N- and C-terminus), and per sequence where they differ (T211). */
  answers: string
  answersBySequence: Record<string, string>
  ionCharge: number
  salt: number
  waterMolarity: number
  positive: string
  negative: string
  /** The saccharide's shift (editconf -translate), nm. */
  shift: [number, number, number]
  /** The merged box's edge, nm. */
  box: number
  /** The walkers' target distances, nm. */
  walkers: number[]
  maxwarn: number
  /** A non-zero exit stops the system (on), or only GROMACS's own fatal text does (off, as the notebook). */
  strict: boolean
  /** gromologist's defines for the hydrogen-mass topology. */
  restraints: Record<string, number>
  /** inputs/ mdp file per stage, the umbrella windows' template among them (T246); and a variant's own where it reads another (8d R2, T212). */
  mdp: Record<MdpStage, string>
  mdpOwn: Partial<Record<VariantKey, Partial<Record<MdpStage, string>>>>
  glucose: { file: string; conc: number; tries: number }
  /** The umbrella windows (T234), each with its own number, centre and force constant. */
  umbrella: Umbrella
}

export interface BuildPlan { format: typeof PLAN_FORMAT; version: number; name: string; science: Science; stages: Stage[]
  /** In a saved plan: which of the four variants are ticked (T457). The plan being built has its methods in the systems. */
  variants?: Four }
/** The four variants as methods (T452): the end of their names, one for all, and the ones ticked. */
export interface Four { end: string; ticked: VariantKey[] }

const t = (type: TileType, mol?: Molecule, on = true): Tile => (mol ? { type, on, mol } : { type, on })
const WALKERS = [0.4, 0.6, 0.8, 1.0, 1.5, 2.0, 2.5, 3.0]
/** Your pull, walkers' and windows' files run at 4 fs: without hydrogen masses each is made for 2 fs. */
const TWO_FS = { pull: 'made for 2 fs', walkers: 'made for 2 fs', us: 'made for 2 fs' }
export const SCIENCE: Science = {
  forcefield: 'charmm36s-jul2022-prosECCo75', answers: '1 8 0 0', answersBySequence: {},
  ionCharge: 0.75, salt: 0.15, waterMolarity: 55.5, positive: 'NA_s', negative: 'CL_2s',
  shift: [0, 1.5, 0], box: 7.0, walkers: WALKERS, maxwarn: 6, strict: false,
  restraints: { POSRES_FC_BB: 400, POSRES_FC_SC: 40, DIHRES_FC: 4.0 },
  mdp: { min: 'minim.mdp', nvt: 'eq_nvt.mdp', npt: 'eq_npt.mdp', awh: 'awh_hmr.mdp', pull: 'pull.mdp', walkers: 'hmr_multi.mdp', us: '10.us.1.mdp' },
  mdpOwn: { original: { awh: 'awh.mdp', ...TWO_FS }, fast: { awh: 'awh.mdp', ...TWO_FS } },
  glucose: { file: 'aglc.gro', conc: 1.0, tries: 1000 },
  // The walkers' distances, each at your template's k (T234).
  umbrella: numberWindows(WALKERS.map(at => ({ at, k: 1000 }))),
}
/** The notebook's stack, tile for tile (sol_creation, then one tile per process). */
export const DEFAULT_PLAN: BuildPlan = {
  format: PLAN_FORMAT, version: PLAN_VERSION, name: 'peptide × saccharide · awh and pull', science: SCIENCE,
  stages: [
    { id: 'sb', on: true, tiles: [t('sequence'), t('trjconv', 'peptide'), t('saccharide'), t('trjconv', 'saccharide'), t('editconf', 'saccharide'), t('pdb2gmx'), t('termini'), t('editconf', 'peptide'), t('merge'), t('topology'), t('solvate'), t('genion'), t('hmr'), t('glucose', undefined, false)] },
    { id: 'min', on: true, tiles: [t('md')] },
    { id: 'nvt', on: true, tiles: [t('md')] },
    { id: 'npt', on: true, tiles: [t('md'), t('charge')] },
    { id: 'awh', on: true, tiles: [t('awh')] },
    { id: 'pull', on: true, tiles: [t('pull')] },
    // The notebook runs the walkers by hand, once the pull's pullx.xvg exists.
    { id: 'walkers', on: false, tiles: [t('walkers')] },
    // Umbrella sampling from the pull, a second way to a PMF (batch 6): off until you turn it on.
    { id: 'us', on: false, tiles: [t('us')] },
  ],
}

/** The stages after the pull that a plan has on, each with a tile on: the walkers, the umbrella windows, both or neither (T247). */
export function afterPull(plan: Pick<BuildPlan, 'stages'>): ('walkers' | 'us')[] {
  return (['walkers', 'us'] as const).filter(id => plan.stages.some(st => st.id === id && st.on && st.tiles.some(t => t.on)))
}
/** The numbers of the windows a plan has, null when its umbrella stage is off: a folder 9.us/<n> of another number is not in the plan (T356). */
export const plannedWindows = (plan: BuildPlan): number[] | null => (afterPull(plan).includes('us') ? plan.science.umbrella.windows.map(w => w.n) : null)
/** What go on prepares, in words: "the walkers", "the umbrella windows", or both; null for neither (T247). */
export function afterPullWords(after: readonly string[]): string | null {
  const w = after.map(id => (id === 'walkers' ? 'the walkers' : 'the umbrella windows'))
  return w.length ? w.join(' and ') : null
}

/** What a system is built with (8d R1): gromologist's hydrogen masses or the force field's, TIP3PF water or TIP3P. */
export interface Variant { hmr: boolean; fast: boolean }
/** The four, and what each is called in a build plan. */
export const VARIANTS: Variant[] = [{ hmr: false, fast: false }, { hmr: false, fast: true }, { hmr: true, fast: false }, { hmr: true, fast: true }]
export type VariantKey = 'original' | 'fast' | 'hmr' | 'hmr+fast'
export const variantKey = (v: Variant) => ([v.hmr && 'hmr', v.fast && 'fast'].filter(Boolean).join('+') || 'original') as VariantKey
/** After a file's name in a variant without hydrogen masses: gmx-cypher makes a 2 fs text from it (8d R3); alone, from the stage's own file, whichever that is. */
export const FOR_2FS = ' made for 2 fs'
/** The stages it is made for: those your files run at 4 fs. */
export const MADE: string[] = ['awh', 'pull', 'walkers', 'us'] satisfies MdpStage[]
export const madeFor2fs = (file: string) => file.endsWith(FOR_2FS)
/** The mdp file a stage reads in a variant, and whether it is made for 2 fs: the one place that says so (8d R2). */
export function mdpAsked(sc: Pick<Science, 'mdp' | 'mdpOwn'>, stage: MdpStage, v: Variant): string {
  const own = sc.mdpOwn[variantKey(v)]?.[stage]
  return own === FOR_2FS.trim() ? sc.mdp[stage] + FOR_2FS : own ?? sc.mdp[stage]
}
export const mdpFile = (...of: Parameters<typeof mdpAsked>) => mdpAsked(...of).replace(FOR_2FS, '')
/** A stage's files, one for each of the four: `common` stands for every variant without its own; once all are the same it is that one. */
function setMdps(sc: Science, stage: MdpStage, files: string[], common: string): Science {
  const all = files.every(f => f === files[0]) ? files[0] : common
  const own = VARIANTS.map((v, i): [VariantKey, Partial<Record<MdpStage, string>>] => { const { [stage]: _, ...rest } = sc.mdpOwn[variantKey(v)] ?? {}; return [variantKey(v), files[i] === all ? rest : { ...rest, [stage]: files[i] === all + FOR_2FS ? FOR_2FS.trim() : files[i] }] })
  return { ...sc, mdp: { ...sc.mdp, [stage]: all }, mdpOwn: Object.fromEntries(own.filter(([, f]) => Object.keys(f).length)) }
}
/** Another file for one variant; and a stage's files as another plan has them. */
export const withMdp = (sc: Science, stage: MdpStage, v: Variant, file: string) => setMdps(sc, stage, VARIANTS.map(x => (variantKey(x) === variantKey(v) ? file : mdpAsked(sc, stage, x))), sc.mdp[stage])
export const mdpAs = (sc: Science, was: Science, stage: MdpStage) => setMdps(sc, stage, VARIANTS.map(x => mdpAsked(was, stage, x)), was.mdp[stage])
/** The files a stage reads that not every variant does, each with its variants: "original, fast water: awh.mdp". */
export const ownMdps = (sc: Science, stage: MdpStage): string[] => {
  const own = VARIANTS.filter(v => mdpAsked(sc, stage, v) !== sc.mdp[stage])
  return [...new Set(own.map(v => mdpAsked(sc, stage, v)))].map(f => own.filter(v => mdpAsked(sc, stage, v) === f).map(variantName).join(', ') + ': ' + f)
}
/** What a method's name says, as the notebook reads it: the variant of a method, or a record from before 8d, without its own. */
export const switches = (method: string): Variant => ({ hmr: method.includes('hmr'), fast: method.includes('fast') })
export const variantName = (v: Variant) => [v.hmr && 'hmr', v.fast && 'fast water'].filter(Boolean).join(' + ') || 'original'
/** A system as its record names it. */
export interface Named { method: string; saccharide: string; sequence: string; variant?: Variant }
export const variantOf = (s: Pick<Named, 'method' | 'variant'>) => s.variant ?? switches(s.method)
export const isVariant = (v: unknown): v is Variant => isObject(v) && typeof v.hmr === 'boolean' && typeof v.fast === 'boolean'

/** A name against its variant (T456): one that says hmr or fast without having it stops the build, one that doesn't say what it has is a note. */
export function nameAgainst(method: string, v: Variant): { stop: string[]; note: string[] } {
  const says = switches(method), loud = switches(method.toLowerCase()), has = { hmr: 'its hydrogen masses stay as they are', fast: 'its water is TIP3P' }, keys = ['hmr', 'fast'] as const
  const unsaid = keys.filter(k => v[k] && !says[k]), stop = keys.filter(k => says[k] && !v[k])
  return {
    stop: stop.map(k => 'its name says ' + k + ', and ' + has[k] + ': change one of them'),
    note: [...(unsaid.length ? ['its name doesn\'t say ' + unsaid.join(' or ') + ': only build.json does'] : []), ...keys.filter(k => !v[k] && loud[k] && !says[k]).map(k => 'capitals in a name are not read as ' + k + ': ' + has[k])],
  }
}
/** Why systems can't be built in their variants, in words: a name says otherwise, or the plan has no tile to repartition their hydrogen masses. */
export function variantProblems(plan: Pick<BuildPlan, 'stages'>, s: Systems): string[] {
  const methods = new Map(systemsOf(s).map(x => [x.method, x.variant])), sb = plan.stages.find(x => x.id === 'sb' && x.on)
  const heavy = sb && !sb.tiles.some(t => t.type === 'hmr' && t.on) ? [...methods].filter(([, v]) => v.hmr).map(([m]) => m) : []
  return [...[...methods].flatMap(([m, v]) => nameAgainst(m, v).stop.map(w => m + ': ' + w)), ...(heavy.length ? [heavy.join(', ') + ': ' + NO_HMR_TILE] : [])]
}
export const NO_HMR_TILE = 'the build plan\'s hydrogen masses tile is off, so nothing would repartition them: turn it on in build, or choose the masses as they are'

/** The method of a repeat (R3a): `r` after the name, then `r1`, `r2` … (hmr+fast+6 → hmr+fast+6r → hmr+fast+6r1). */
export const repeatName = (method: string, n: number) => (n <= 0 ? method : method + 'r' + (n === 1 ? '' : n - 1))

/** The folders and files every system has, by the notebook's names, so folders built by it are recognised. */
export const NAMES = {
  conf: '01.conf.gro', solvated: '2.solvated.gro', preSalted: '3.pre_salted.tpr', salted: '3.salted.gro', pre: 'pre.gro',
  min: '4.minim', nvt: '5.eqnvt', npt: '6.eqnpt', awh: '7.awh', pull: '8.pull', walkers: '9.multiwalker', us: '9.us', visualization: 'visualization', inputs: 'inputs',
} as const
/** The base folder's layout, as the notebook's (its BASE_DIR). */
export const BASE = { solutions: 'solutions', ff: 'ff', inputs: 'inputs', saccharides: 'molecules/saccharides', molecules: 'molecules', scripts: 'scripts', logs: 'logs' } as const

export interface Systems {
  methods: string[]; saccharides: string[]; sequences: string[]; repeats: number
  /** Only these cells (`cellKey`, by the method as listed: a cell's repeats are built with it), when set: the cells ticked in the grid (T270), or a project lacks (R8a). */
  only?: string[]
  /** Each method's variant where it was chosen (8d R1); without one, what its name says. */
  variants?: Record<string, Variant>
}
/** One system alone, as a build takes it, in its own variant; as another method too. */
export const alone = (s: Named, method = s.method): Systems => ({ methods: [method], saccharides: [s.saccharide], sequences: [s.sequence], repeats: 0, variants: { [method]: variantOf(s) } })
/** The variant of a method in the lists. */
export const methodVariant = (s: Pick<Systems, 'variants'>, method: string) => variantOf({ method, variant: s.variants && Object.hasOwn(s.variants, method) ? s.variants[method] : undefined })
/** One cell of a build, as `Systems.only` lists it. */
export const cellKey = (method: string, saccharide: string, sequence: string) => method + '/' + saccharide + '/' + sequence
export interface System { method: string; variant: Variant; saccharide: string; sequence: string; /** for PyMOL */ SEQUENCE: string; repeat: number; /** relative to the base folder */ dir: string }

const NAME = { method: /^[A-Za-z0-9][A-Za-z0-9+._-]{0,63}$/, saccharide: /^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/, sequence: /^[A-Za-z]{1,64}$/ }
/** Why a name can't be a folder or an argument, or null: names come from the page and land in paths and argv. */
export function nameProblem(kind: keyof typeof NAME, name: string): string | null {
  if (NAME[kind].test(name)) return null
  return kind === 'sequence' ? 'a sequence is one-letter amino-acid codes: ' + JSON.stringify(name)
    : 'a ' + kind + ' is letters, digits and ' + (kind === 'method' ? '+ . _ -' : '_ -') + ', starting with a letter or digit: ' + JSON.stringify(name)
}

/**
 * Every system of a build, each repeat its own (methods × saccharides × sequences × (1 + repeats)), in that order;
 * with `only`, those cells. A folder comes once: a repeat named like another method listed is that method's system,
 * in its variant; any other repeat has its method's.
 */
export function systemsOf(s: Systems): System[] {
  const out: System[] = [], only = Array.isArray(s.only) ? new Set(s.only) : null, seen = new Set<string>()
  for (const m of s.methods) for (let r = 0; r <= s.repeats; r++) for (const c of s.saccharides) for (const q of s.sequences) {
    const method = repeatName(m, r)
    if (only && !only.has(cellKey(m, c, q))) continue
    if (seen.has(cellKey(method, c, q))) continue
    seen.add(cellKey(method, c, q))
    out.push({ method, variant: methodVariant(s, s.methods.includes(method) ? method : m), saccharide: c, sequence: q, SEQUENCE: q.toUpperCase(), repeat: r, dir: [BASE.solutions, method, c, q].join('/') })
  }
  return out
}

/** The four as methods (8d R2b): `original+6`, `fast+6`, `hmr+6`, `hmr+fast+6`, the 6 typed once for all (T452). */
export const END = '6'
export const fourName = (v: VariantKey, end: string) => v + '+' + end
/** Why the four names can't end so, or null. */
export function endProblem(end: string): string | null {
  if (!end) return 'the four names need an end'
  const why = (v: Variant, m: string) => { const says = nameAgainst(m, v).stop[0]; return nameProblem('method', m) ?? (says ? m + ': ' + says : null) }
  return VARIANTS.reduce<string | null>((no, v) => no ?? why(v, fourName(variantKey(v), end)), null)
}
/** Which of the four are methods of the systems, each in its own variant. */
export const tickedFour = (s: Systems, end: string): VariantKey[] => VARIANTS.map(variantKey).filter(k => s.methods.includes(fourName(k, end)) && variantKey(methodVariant(s, fourName(k, end))) === k)
/**
 * The systems with these of the four ticked: a method added is ticked for every saccharide and sequence another method
 * is, one left out goes with its cells, and every other method stays. `was`: the end their names had, when it is another.
 */
export function tickFour(s: Systems, { end, ticked }: Four, was = end): Systems {
  const names = new Map(tickedFour(s, was).map(k => [fourName(k, was), fourName(k, end)])), named = (m: string) => names.get(m) ?? m, had = [...names.values()], want = ticked.map(k => fourName(k, end))
  const cells = [...tickedCells(s)].map(c => { const i = c.indexOf('/'); return named(c.slice(0, i)) + c.slice(i) }), kept = [...new Set(s.methods.map(named))], fresh = want.filter(m => !kept.includes(m))
  const next = { ...s, methods: [...kept.filter(m => !had.includes(m) || want.includes(m)), ...fresh], ...(s.variants && { variants: Object.fromEntries(Object.entries(s.variants).filter(([m]) => !names.has(m) && !had.includes(m) && !want.includes(m))) }) }
  return cellsOf(s).length ? withTicked(next, new Set([...cells, ...fresh.flatMap(m => cells.map(c => m + c.slice(c.indexOf('/'))))])) : withoutOnly(next)
}

/** Every system ticked for one method ticked for all four variants; without a method yet, every system of the lists (8d R4). */
export function allFour(s: Systems, end: string): Systems {
  const four = VARIANTS.map(variantKey), next = tickFour(s, { end, ticked: four })
  return cellsOf(next).length ? withTicked(next, new Set([...tickedCells(next)].flatMap(c => [c, ...four.map(k => fourName(k, end) + c.slice(c.indexOf('/')))]))) : next
}

/** Every cell of the lists, methods × saccharides × sequences, in build order (T270). */
export const cellsOf = (s: Pick<Systems, 'methods' | 'saccharides' | 'sequences'>) => s.methods.flatMap(m => s.saccharides.flatMap(c => s.sequences.map(q => cellKey(m, c, q))))
/** The cells ticked in the grid: `only`, or every cell without it. */
export const tickedCells = (s: Systems) => new Set(s.only ?? cellsOf(s))
const withoutOnly = (s: Systems): Systems => { const r = { ...s }; delete r.only; return r }
/** These cells ticked: `only` lists them in the lists' order; with every cell ticked there is no `only`, as a plan that builds every combination. */
function withTicked(s: Systems, on: Set<string>): Systems {
  const all = cellsOf(s), only = all.filter(c => on.has(c))
  return only.length === all.length ? withoutOnly(s) : { ...s, only }
}
/** A box in the systems grid (R1, T270): one cell, a row or a column, ticked or not. */
export function tickCells(s: Systems, cells: string[], on: boolean): Systems {
  const t = tickedCells(s)
  for (const c of cells) if (on) t.add(c); else t.delete(c)
  return withTicked(s, t)
}
/**
 * The lists changed (T270): a ticked cell stays ticked, a new name's cells start unticked, a cell whose name left goes
 * with it. Lists with no cell yet build every combination of their first names, as before.
 */
export const keepCells = (before: Systems, after: Systems): Systems => (!before.only && !cellsOf(before).length ? withoutOnly(after) : withTicked(after, tickedCells(before)))
/** Ticked cells no longer in the lists (a draft from before T270) dropped, and their keys, for a word. */
export function cleanOnly(s: Systems): { systems: Systems; dropped: string[] } {
  const all = new Set(cellsOf(s)), dropped = (s.only ?? []).filter(c => !all.has(c))
  return { systems: dropped.length ? withTicked(s, new Set(s.only)) : s, dropped }
}

/** Repeats named like another method listed (the notebook lists `hmr+fast+6` and `hmr+fast+6r`), in words. */
export function repeatClashes(s: Pick<Systems, 'methods' | 'repeats'>): string[] {
  const out: string[] = []
  for (const m of s.methods) for (let r = 1; r <= s.repeats; r++) {
    const name = repeatName(m, r)
    if (s.methods.includes(name)) out.push(name + ' is a method and ' + m + '\'s repeat ' + r + ': its systems are built once')
  }
  return out
}

/**
 * An older plan as today's version. Version 1 (R2a) gains the umbrella stage, off, after the walkers, the template's
 * default name and the default windows. Version 2's windows (T356) get the numbers their places by centre gave them,
 * which their folders have. Version 3's awh file for methods with hmr is awh's, and the other one the own file of the
 * two variants without hydrogen masses (T458). Anything else is returned as it is. A new object: the one read is never changed, nor its file.
 */
export function upgradePlan(p: unknown): unknown {
  const o = p as Partial<BuildPlan> | null
  if (!o || typeof o !== 'object' || o.format !== PLAN_FORMAT || ![1, 2, 3].includes(o.version!)) return p
  if (o.version === 3) {
    const sc: unknown = o.science, mdp = isObject(sc) ? sc.mdp : null
    if (!isObject(sc) || !isObject(mdp)) return { ...o, version: PLAN_VERSION, science: isObject(sc) ? { ...sc, mdpOwn: {} } : sc }
    const { awh, awhHmr, ...rest } = mdp
    return { ...o, version: PLAN_VERSION, science: { ...sc, mdp: { ...rest, awh: awhHmr }, mdpOwn: awh === awhHmr ? {} : { original: { awh }, fast: { awh } } } }
  }
  const sc = o.science as Partial<Science> | undefined, u = sc?.umbrella ?? (o.version === 1 ? SCIENCE.umbrella : undefined), w: unknown = u?.windows
  // Windows that can't be put in order are left as they are, and planProblems says why.
  const umbrella = Array.isArray(w) && w.every(x => isObject(x) && finite(x.at)) ? numberWindows(w) : u
  if (o.version === 2) return upgradePlan({ ...o, version: 3, science: isObject(sc) ? { ...sc, umbrella } : sc })
  return upgradePlan({
    ...o, version: 3,
    stages: Array.isArray(o.stages) && !o.stages.some(s => s?.id === 'us') ? [...o.stages, { id: 'us', on: false, tiles: [t('us')] }] : o.stages,
    science: isObject(sc) ? { ...sc, ...(isObject(sc.mdp) ? { mdp: { ...sc.mdp, us: sc.mdp.us ?? SCIENCE.mdp.us } } : {}), umbrella } : sc,
  })
}

/** Why an object is not a build plan this gmx-cypher can read, in words; empty when it is one (an older plan is read as today's version). */
export function planProblems(raw: unknown): string[] {
  const p = upgradePlan(raw)
  if (!p || typeof p !== 'object') return ['not a build plan: no JSON object']
  const o = p as Partial<BuildPlan>
  if (o.format !== PLAN_FORMAT) return ['not a build plan: its format is ' + JSON.stringify(o.format ?? null)]
  if (typeof o.version !== 'number' || o.version < 1) return ['a build plan without a version']
  if (o.version > PLAN_VERSION) return ['this build plan was made by a newer gmx-cypher (version ' + o.version + '); this one reads version ' + PLAN_VERSION]
  const out: string[] = []
  if (typeof o.name !== 'string' || !o.name.trim()) out.push('a build plan needs a name')
  const four: unknown = o.variants
  if (four !== undefined && !(isObject(four) && typeof four.end === 'string' && !endProblem(four.end) && Array.isArray(four.ticked) && four.ticked.every(k => VARIANTS.some(v => variantKey(v) === k)))) out.push('its variants are not the end of the four names and which are ticked')
  if (!Array.isArray(o.stages) || o.stages.map(s => s?.id).join() !== STAGES.map(s => s.id).join()) out.push('its stages are not ' + STAGES.map(s => s.name).join(', '))
  else for (const s of o.stages) if (!Array.isArray(s.tiles) || s.tiles.some(x => !x || typeof x.type !== 'string' || typeof x.on !== 'boolean')) out.push('stage ' + s.id + ' has a tile without a type')
  const sc = o.science as Partial<Science> | undefined
  if (!sc || typeof sc !== 'object') out.push('a build plan needs its science values')
  else out.push(...scienceProblems(sc))
  return out
}

/** A file or folder name, never a path: no slash, no leading dot (review finding 1). */
const FILE_NAME = /^[A-Za-z0-9][A-Za-z0-9._+-]{0,127}$/
const MENU = /^\s*\d+(\s+\d+)*\s*$/
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
/**
 * Each science value checked: they become paths (`inputs/<mdp>`, `ff/<forcefield>.ff`, `molecules/<glucose>`) and
 * arguments, so a name is a name in its folder and every number is a number (review findings 1 and 4).
 */
function scienceProblems(sc: Partial<Science>): string[] {
  const out: string[] = [], q = JSON.stringify
  for (const k of Object.keys(SCIENCE) as (keyof Science)[]) {
    const v = sc[k], want = SCIENCE[k]
    if (v == null || typeof v !== typeof want || Array.isArray(v) !== Array.isArray(want)) { out.push('science value ' + k + ' is missing or of another kind'); continue }
    if (typeof want === 'number' && !finite(v)) out.push('science value ' + k + ' is not a number')
  }
  if (out.length) return out
  const s = sc as Science
  if (!FILE_NAME.test(s.forcefield)) out.push('science value forcefield is not a folder name in ff/: ' + q(s.forcefield))
  if (!MENU.test(s.answers)) out.push('science value answers is not menu numbers: ' + q(s.answers))
  for (const [seq, a] of Object.entries(s.answersBySequence)) if (typeof a !== 'string' || !MENU.test(a)) out.push('science value answersBySequence.' + seq + ' is not menu numbers: ' + q(a))
  for (const k of ['positive', 'negative'] as const) if (!/^[A-Za-z0-9_+-]{1,16}$/.test(s[k])) out.push('science value ' + k + ' is not an ion name: ' + q(s[k]))
  if (s.shift.length !== 3 || !s.shift.every(finite)) out.push('science value shift is not three numbers')
  if (!s.walkers.length || s.walkers.length > 64 || !s.walkers.every(w => finite(w) && w > 0)) out.push('science value walkers is not a list of distances in nm')
  if (!Number.isInteger(s.maxwarn) || s.maxwarn < 0) out.push('science value maxwarn is not a whole number')
  for (const [k, v] of Object.entries(s.restraints)) if (!/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(k) || !finite(v)) out.push('science value restraints has ' + q(k) + ', not a define with a number')
  const mdp = (key: string, f: unknown, name = f) => { if (typeof name !== 'string' || !FILE_NAME.test(name) || !name.endsWith('.mdp')) out.push('science value ' + key + ' is not an mdp file name in inputs/: ' + q(f ?? null)) }
  if (!isObject(s.mdp)) out.push('science value mdp is missing or of another kind')
  else for (const k of Object.keys(SCIENCE.mdp) as MdpStage[]) mdp('mdp.' + k, s.mdp[k])
  for (const [v, own] of Object.entries(s.mdpOwn)) {
    if (!VARIANTS.some(x => variantKey(x) === v) || !isObject(own) || Object.keys(own).some(k => !(k in SCIENCE.mdp))) out.push('science value mdpOwn.' + v + ' is not the mdp files of a variant')
    else for (const [k, f] of Object.entries(own)) mdp('mdpOwn.' + v + '.' + k, f, typeof f !== 'string' || v.includes('hmr') || !MADE.includes(k) ? f : f === FOR_2FS.trim() ? 'its.mdp' : f.replace(FOR_2FS, ''))
  }
  if (!isObject(s.glucose)) out.push('science value glucose is missing or of another kind')
  else {
    if (typeof s.glucose.file !== 'string' || !FILE_NAME.test(s.glucose.file)) out.push('science value glucose.file is not a file name in molecules/: ' + q(s.glucose.file ?? null))
    if (!finite(s.glucose.conc) || !Number.isInteger(s.glucose.tries) || s.glucose.tries < 0) out.push('science value glucose has a concentration or tries that is not a number')
  }
  // Each window as what it becomes (T234): a centre and a force constant that grompp reads as numbers above 0.
  const w = s.umbrella.windows, last = s.umbrella.last, whole = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 1
  if (!Array.isArray(w)) out.push('science value umbrella.windows is not a list of windows')
  else if (!w.length || w.length > 64) out.push('science value umbrella.windows holds 1 to 64 windows')
  else {
    w.forEach((x, i) => { if (!isObject(x) || !finite(x.at) || !finite(x.k) || x.at <= 0 || x.k <= 0) out.push('science value umbrella.windows: window ' + (whole(x?.n) ? x.n : i + 1) + ' needs a centre above 0 nm and a force constant above 0') })
    const at = w.map(x => x?.at), twice = at.find((a, i) => finite(a) && at.indexOf(a) !== i)
    if (twice !== undefined) out.push('science value umbrella.windows: two windows at ' + twice + ' nm')
    // Its number is its folder's name (T356): one of its own, and none above the highest given.
    const n = w.map(x => x?.n), same = n.find((v, i) => n.indexOf(v) !== i)
    if (!n.every(whole)) { if (!out.length) out.push('science value umbrella.windows: a window needs a number of its own, a whole one from 1') }
    else if (same !== undefined) out.push('science value umbrella.windows: two windows have the number ' + same)
    else if (!whole(last) || last < Math.max(...n)) out.push('science value umbrella.last is not the highest number a window was given: ' + q(last ?? null))
  }
  return out
}

/** Why systems from the page can't be built, in words; empty when they can (review finding 8). */
export function systemsProblems(s: unknown): string[] {
  if (!isObject(s)) return ['no systems']
  const out: string[] = []
  for (const kind of ['method', 'saccharide', 'sequence'] as const) {
    const list = s[kind + 's']
    if (!Array.isArray(list)) { out.push('no ' + kind + ' list'); continue }
    for (const n of list) {
      if (typeof n !== 'string') { out.push('a ' + kind + ' is a name: ' + JSON.stringify(n)); continue }
      const p = nameProblem(kind, n)
      if (p) out.push(p)
    }
  }
  if (!Number.isInteger(s.repeats) || (s.repeats as number) < 0 || (s.repeats as number) > 9) out.push('repeats is a whole number from 0 to 9')
  if (s.only !== undefined && (!Array.isArray(s.only) || s.only.some(c => typeof c !== 'string'))) out.push('only is a list of cells')
  if (s.variants !== undefined && (!isObject(s.variants) || !Object.values(s.variants).every(isVariant))) out.push('variants has hmr and fast, on or off, for each method')
  return out
}
