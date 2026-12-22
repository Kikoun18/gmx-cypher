// What a build reads (R4): every file of the base folder a system needs before it is built (its saccharide's .gro and
// .itp, the force field and the includes of its topology, the mdp file of each stage it runs), relative to the base
// folder. The server only checks that each exists; nothing is read or changed.

import { BASE, switches, type BuildPlan, type System } from './plan'

export type InputKind = 'saccharide' | 'force field' | 'mdp' | 'molecule'
export interface Input { path: string; kind: InputKind; what: string }

const ff = (p: string) => BASE.ff + '/' + p
/** The files one system reads from the base folder, under a plan. */
export function inputsOf(plan: BuildPlan, sys: System): Input[] {
  const sc = plan.science, { hmr, fast } = switches(sys.method)
  const tile = (type: string) => plan.stages.some(s => s.on && s.tiles.some(t => t.on && t.type === type))
  const out: Input[] = []
  const add = (path: string, kind: InputKind, what: string) => { if (!out.some(i => i.path === path)) out.push({ path, kind, what }) }
  if (tile('saccharide')) add(BASE.saccharides + '/' + sys.saccharide + '.gro', 'saccharide', 'the saccharide\'s coordinates')
  if (tile('topology')) {
    add(ff(sys.saccharide + '-ADD.itp'), 'saccharide', 'the saccharide\'s topology')
    add(ff(sc.forcefield + '.ff/forcefield.itp'), 'force field', 'the force field')
    add(ff('ADDff.itp'), 'force field', 'the saccharides\' atom types')
    add(ff('ions/iontypes.itp'), 'force field', 'prosECCo75 ion types')
    add(ff('ions/ions.itp'), 'force field', 'prosECCo75 ions')
    add(fast ? ff('TIP3PF/TIP3PF_orig.itp') : ff(sc.forcefield + '.ff/tip3p.itp'), 'force field', fast ? 'TIP3PF water' : 'TIP3P water')
    if (fast && hmr && tile('hmr')) add(ff('TIP3PF/TIP3PF_HMR.itp'), 'force field', 'TIP3PF water, hydrogen masses')
  }
  if (tile('pdb2gmx')) add(ff(sc.forcefield + '.ff/aminoacids.rtp'), 'force field', 'pdb2gmx\'s residues')
  for (const u of mdpUses(plan, sys)) add(u.path, 'mdp', u.what)
  if (tile('glucose')) add(BASE.molecules + '/' + sc.glucose.file, 'molecule', 'glucose')
  return out
}

/** Each mdp file one system's stages grompp, once per stage that does: a file two stages share is here twice (R6, the review). */
export function mdpUses(plan: BuildPlan, sys: System): { path: string; what: string }[] {
  const sc = plan.science, { hmr } = switches(sys.method), on = (id: string) => !!plan.stages.find(s => s.id === id)?.on
  const tile = (type: string) => plan.stages.some(s => s.on && s.tiles.some(t => t.on && t.type === type))
  const uses: [boolean, string, string][] = [
    [tile('genion') || on('min') || tile('charge'), sc.mdp.min, 'minimisation, the salt\'s grompp and the charge check'],
    [on('nvt'), sc.mdp.nvt, 'nvt'], [on('npt'), sc.mdp.npt, 'npt'],
    [on('awh'), hmr ? sc.mdp.awhHmr : sc.mdp.awh, 'awh' + (hmr ? ', for methods with hmr' : '')],
    [on('pull'), sc.mdp.pull, 'the pull'], [on('walkers'), sc.mdp.walkers, 'the walkers'], [on('us'), sc.mdp.us, 'the umbrella windows'],
  ]
  return uses.filter(([use]) => use).map(([, f, what]) => ({ path: BASE.inputs + '/' + f, what }))
}
