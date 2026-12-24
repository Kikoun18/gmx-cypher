// The texts a build computes (R3b), on real data: a built system's structure (your o111 + mmmmmmmm, the first 249
// atoms of its 9.multiwalker.gro), the topology the notebook printed for o111 + hhhhhhhh, the ion counts of its saved
// build summary, its walker rebuild ("8 (3.0 nm) ← walker 7 (2.5 nm)"), and its qq scripts.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SCIENCE, systemsOf } from '../src/lib/build/plan';
import { DEFAULT_PROFILES, PROFILES, profileProblem, qqScript, qqSubmit } from '../src/lib/build/qq';
import { carbGroup, hmrTopology, ionCounts, mergeGro, moleculetype, nearestWalker, netCharge, pullx, renameWater, topologyText, walkerFrames, waters, windowFrames, windowMdp, xtcFrames, gromppPull } from '../src/lib/build/text';

const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
const sys = (method: string, c: string, q: string) => systemsOf({ methods: [method], saccharides: [c], sequences: [q], repeats: 0 })[0];

describe('ion counts (prosECCo75, ±0.75 e)', () => {
  it.each([
    // [net charge, waters, -np, -nn, salt pairs]: the spec's example, then the saved summary's 30/30, 38/30, 30/38.
    [-3.75, 10412, 33, 28, 28], [0, 11140, 30, 30, 30], [-6, 11140, 38, 30, 30], [6, 11140, 30, 38, 30], [0, 0, 0, 0, 0],
  ])('net %d e, %d waters → -np %d -nn %d (%d salt pairs), nothing left', (net, w, np, nn, salt) => {
    expect(ionCounts(net, w, SCIENCE)).toEqual({ positive: np, negative: nn, salt, residual: 0 });
  });
  it('says what is left when the charge is not a whole number of 0.75 e', () => {
    expect(ionCounts(-1.55, 11140, SCIENCE).residual).toBeCloseTo(-0.05);
  });
  it('reads grompp\'s net charge, and none when it says nothing', () => {
    expect(netCharge('NOTE 2 [file topol.top]:\n  System has non-zero total charge: -3.750000\n')).toBe(-3.75);
    expect(netCharge('There was 1 NOTE\nThere were 2 WARNINGs\n')).toBe(0);
  });
});

describe('the topology', () => {
  it('is the notebook\'s text, but for the peptide\'s include from the system folder (T205)', () => {
    const notebook = read('./fixtures/build/notebook-topology-o111-hhhhhhhh.top');
    expect(topologyText(sys('hmr+fast+6', 'o111', 'hhhhhhhh'), SCIENCE)).toBe(notebook.replace('#include "../../../../ff/hhhhhhhh.itp"', '#include "hhhhhhhh.itp"'));
  });
  it('takes tip3p from the force field for a method that is not fast', () => {
    expect(topologyText(sys('hmr', 'o111', 'aa'), SCIENCE)).toContain('#include "../../../../ff/charmm36s-jul2022-prosECCo75.ff/tip3p.itp"                                ; fast and slow water');
  });
  it('after gromologist: Protein.itp, CARB.itp and, for fast methods, TIP3PF_HMR', () => {
    const s = sys('hmr+fast+6', 'o111', 'hhhhhhhh'), t = hmrTopology(topologyText(s, SCIENCE), s);
    expect(t).toContain('#include "Protein.itp"\n');
    expect(t).toContain('#include "CARB.itp"\n');
    expect(t).toContain('#include "../../../../ff/TIP3PF/TIP3PF_HMR.itp"');
    expect(t).not.toContain('o111-ADD.itp');
  });
  it('counts and renames the water as the notebook\'s sed does, line by line', () => {
    const top = read('./fixtures/build/notebook-topology-o111-hhhhhhhh.top') + 'SOL         11140\n';
    expect(waters(top)).toBe(11140);
    const fast = renameWater(top, 'TIP3F');
    // re.sub(r"^SOL\s", "TIP3F ") replaces "SOL" and one space; the other eight stay.
    expect(fast.endsWith('TIP3F ' + ' '.repeat(8) + '11140\n')).toBe(true);
    expect(waters(fast)).toBe(11140);
    expect(renameWater(fast, 'SOL').endsWith('SOL   ' + ' '.repeat(8) + '11140\n')).toBe(true);
  });
  it('takes the [ moleculetype ] part, without [ system ] (extract_moleculetypes)', () => {
    expect(moleculetype(read('./fixtures/awh/dumps/topol.top'))).toBe('[ moleculetype ]\nP 1\n[ atoms ]\n1 A 1 P A1 1 0.0 40.0\n');
    expect(moleculetype('[ system ]\nx\n')).toBe('');
  });
  it('the position restraints from the system\'s own folder, not from ff/ where pdb2gmx ran (your gggggggg.itp)', () => {
    // pdb2gmx writes -i as it was given, from ff/: GROMACS reads an include from the folder of the file it is in.
    const top = '[ moleculetype ]\n; Name            nrexcl\nProtein_chain_A     3\n\n[ atoms ]\n     1         NH3      1    GLY      N      1      -0.3     14.007\n\n'
      + '; Include Position restraint file\n#ifdef POSRES\n#include "../solutions/hmr+fast+auto/ha/gggggggg/gggggggg_restraints.itp"\n#endif\n\n'
      + '; Include water topology\n#include "./charmm36s-jul2022-prosECCo75.ff/tip3p.itp"\n\n[ system ]\nProtein\n';
    const itp = moleculetype(top, 'solutions/hmr+fast+auto/ha/gggggggg');
    expect(itp.split('\n').slice(-6)).toEqual(['; Include Position restraint file', '#ifdef POSRES', '#include "./gggggggg_restraints.itp"', '#endif', '', '']);
    // Another include is left as written.
    expect(moleculetype(top.replace('../solutions/hmr+fast+auto/ha/gggggggg/', '../ff/'), 'solutions/hmr+fast+auto/ha/gggggggg')).toContain('#include "../ff/gggggggg_restraints.itp"');
  });
});

describe('the merged box', () => {
  // Your built o111 + mmmmmmmm: atoms 1–110 the saccharide, 111–249 the peptide.
  const lines = read('./fixtures/decypher/9.multiwalker.gro').split('\n');
  const gro = (title: string, atoms: string[]) => title + '\n' + atoms.length + '\n' + atoms.join('\n') + '\n   1.00000   1.00000   1.00000\n';
  const renumber = (atoms: string[]) => atoms.map((l, i) => l.slice(0, 15) + String(i + 1).padStart(5) + l.slice(20));
  it('gives back the built system\'s own first 249 atoms: the saccharide first, the peptide\'s residues from 1 again, atoms from 1', () => {
    const carb = renumber(lines.slice(2, 112)), pep = renumber(lines.slice(112, 251));
    const merged = mergeGro(gro('pep', pep), gro('carb', carb), 7.0).split('\n');
    expect(merged[0]).toBe('Combined structure - Carbohydrate + Protein');
    expect(merged[1]).toBe('249');
    expect(merged.slice(2, 251)).toEqual(lines.slice(2, 251));
    expect(merged[251]).toBe('7.00000   7.00000   7.00000');
  });
  it('[ CARB ] is atoms 1…n, fifteen to a line', () => {
    expect(carbGroup(110).split('\n').slice(0, 3)).toEqual(['', '[ CARB ]', '1 2 3 4 5 6 7 8 9 10 11 12 13 14 15']);
    expect(carbGroup(110).trimEnd().split('\n').pop()).toBe('106 107 108 109 110');
    expect(carbGroup(15)).toBe('\n[ CARB ]\n1 2 3 4 5 6 7 8 9 10 11 12 13 14 15\n');
  });
});

describe('the walkers', () => {
  const targets = SCIENCE.walkers, at = (n: number) => targets[n - 1];
  it('each starts from the pull\'s frame nearest its distance, and says when that frame is far (> 0.10 nm)', () => {
    const pull = pullx('# gmx mdrun\n@ title "pull"\n0.000 0.81\n100.000 0.95\n200.000 1.48\n300.000 2.02\n400.000 2.49\n500.000 3.01\n');
    const f = walkerFrames(pull, targets);
    expect(f.map(w => w.time)).toEqual([0, 0, 0, 100, 200, 300, 400, 500]);
    expect(f.filter(w => w.far).map(w => w.walker)).toEqual([1, 2]);
  });
  it('a failed walker is rebuilt from the nearest working one by distance: 8 (3.0 nm) ← 7 (2.5 nm), as the notebook did', () => {
    expect(nearestWalker(8, [1, 2, 3, 4, 5, 6, 7], at)).toBe(7);
    expect(nearestWalker(1, [2, 3], at)).toBe(2);
    expect(nearestWalker(3, [], at)).toBeNull();
    // Of two as near, the first, though |1.0 − 0.8| < |0.6 − 0.8| in floating point.
    expect(nearestWalker(3, [1, 2, 4, 5], at)).toBe(2);
    expect(nearestWalker(3, [4, 2], at)).toBe(4);
  });
});

describe('qq scripts (render_qq_script)', () => {
  const s = sys('hmr+fast+6', 'o111', 'aaaaaaaa'), [mc2025, mc2022, lumi] = PROFILES;
  it('awh on MetaCentrum 2025: the notebook\'s script, line for line', () => {
    expect(qqScript('awh', s, mc2025)!.text).toBe(`#!/usr/bin/env -S qq run

# qq job-type continuous

# qq props cl_zero

# qq ncpus 8
# qq ngpus 1
# qq mem 30gb

# qq walltime 23h


export OMP_NUM_THREADS=8

metamodule add gromacs/2025.4-cuda

gmx_mpi mdrun -ntomp 8 -update gpu -nb gpu -pme gpu -bonded gpu -deffnm 7.awh -cpi 7.awh.cpt -dlb yes -px 7.awh_pullx.xvg -pf 7.awh_pullf.xvg -v -quiet -maxh 22


if [ -f "7.awh.gro" ]; then
    exit "\${QQ_NO_RESUBMIT}"
fi

exit 0
`);
    expect(qqScript('awh', s, mc2025)!.file).toBe('scripts/awh/hmr+fast+6_awh_aaaaaaaa.sh');
    expect(qqScript('awh', s, mc2025)!.submit).toBe('qq submit -q gpu solutions/hmr+fast+6/o111/aaaaaaaa/7.awh/hmr+fast+6_awh_aaaaaaaa.sh');
  });
  it('the submit line takes the queue from settings, as the command run does (T240); no script carries loop-end', () => {
    expect(qqScript('pull', s, mc2025, 8, 'long')!.submit).toBe('qq submit -q long solutions/hmr+fast+6/o111/aaaaaaaa/8.pull/hmr+fast+6_pull_aaaaaaaa.sh');
    expect(qqSubmit('long', 'x.sh')).toEqual(['submit', '-q', 'long', 'x.sh']);
    for (const p of PROFILES) for (const st of ['min', 'nvt', 'npt', 'awh', 'pull', 'walkers'] as const) expect(qqScript(st, s, p)!.text).not.toContain('loop-end');
  });
  it('2022 plumed: gmx, its module, no GPU flags and no -dlb', () => {
    const t = qqScript('awh', s, mc2022)!.text;
    expect(t).toContain('\n\n\nmodule add gromacs:2022.3-plumed\n\ngmx mdrun -deffnm 7.awh -cpi 7.awh.cpt -px 7.awh_pullx.xvg -pf 7.awh_pullf.xvg -v -quiet -maxh 22\n');
  });
  it('min, nvt and npt get their own -deffnm and no pull files (T213)', () => {
    expect(qqScript('min', s, mc2025)!.text).toContain('-deffnm 4.minim -cpi 4.minim.cpt -dlb yes -v -quiet -maxh 22');
    expect(qqScript('npt', s, mc2025)!.text).toContain('if [ -f "6.eqnpt.gro" ]; then');
  });
  it('the pull is resubmitted until 8.pull.gro, like awh (T213)', () => {
    const t = qqScript('pull', s, mc2025)!.text;
    expect(t).toContain('# qq job-type continuous');
    expect(t).toContain('-deffnm 8.pull -cpi 8.pull.cpt -dlb yes -px pullx.xvg -pf pullf.xvg');
    expect(t).toContain('if [ -f "8.pull.gro" ]; then');
  });
  it('the walkers share one bias, so every profile runs them with -multidir (review finding 6)', () => {
    const w = qqScript('walkers', s, mc2025)!;
    expect(w.text).toContain('gmx_mpi mdrun -multidir 1 2 3 4 5 6 7 8 -ntomp 8 -update gpu -nb gpu -pme gpu -bonded gpu -deffnm 9.multiwalker -cpi 9.multiwalker.cpt');
    expect(w.text).toContain('# qq ncpus 64\n# qq ngpus 8\n');
    expect(w.text).toContain('if [ -f "1/9.multiwalker.gro" ]');
  });
  it('LUMI multidir: every walker\'s folder, 7 cores and a GPU each (T213), resubmitted until every walker has its .gro', () => {
    const w = qqScript('walkers', s, lumi)!;
    expect(w.file).toBe('scripts/awh_multi/hmr+fast+6_awh_multi_aaaaaaaa.sh');
    expect(w.text).toContain('# qq ncpus 56\n# qq ngpus 8\n# qq mem 60gb');
    expect(w.text).not.toContain('# qq props');
    expect(w.text).toContain('gmx_mpi mdrun -multidir 1 2 3 4 5 6 7 8 -ntomp 7 -update gpu -nb gpu -bonded gpu -deffnm 9.multiwalker -cpi 9.multiwalker.cpt -dlb yes -px 9.multiwalker_pullx.xvg');
    expect(w.text).toContain('if [ -f "1/9.multiwalker.gro" ] && [ -f "2/9.multiwalker.gro" ]');
    expect(w.submit).toBe('qq submit -q gpu solutions/hmr+fast+6/o111/aaaaaaaa/9.multiwalker/hmr+fast+6_awh_multi_aaaaaaaa.sh');
  });
});

describe('an umbrella window\'s qq script (R4a, T237, T246)', () => {
  const s = sys('hmr+fast+6', 'o111', 'aaaaaaaa'), [mc2025, , lumi] = PROFILES;
  it('one job per window: its own script in scripts/us/, run in 9.us/<n>, -deffnm 9.us with its pull files, resubmitted until 9.us.gro', () => {
    const w = qqScript('us', s, mc2025, 8, 'gpu', 3)!;
    expect(w.file).toBe('scripts/us/hmr+fast+6_us_aaaaaaaa_3.sh');
    expect(w.text).toBe(`#!/usr/bin/env -S qq run

# qq job-type continuous

# qq props cl_zero

# qq ncpus 8
# qq ngpus 1
# qq mem 30gb

# qq walltime 23h


export OMP_NUM_THREADS=8

metamodule add gromacs/2025.4-cuda

gmx_mpi mdrun -ntomp 8 -update gpu -nb gpu -pme gpu -bonded gpu -deffnm 9.us -cpi 9.us.cpt -dlb yes -px 9.us_pullx.xvg -pf 9.us_pullf.xvg -v -quiet -maxh 22


if [ -f "9.us.gro" ]; then
    exit "\${QQ_NO_RESUBMIT}"
fi

exit 0
`);
    expect(w.submit).toBe('qq submit -q gpu solutions/hmr+fast+6/o111/aaaaaaaa/9.us/3/hmr+fast+6_us_aaaaaaaa_3.sh');
  });
  it('one window, one job, whatever the profile: LUMI\'s cores and GPU for one, no -multidir', () => {
    const t = qqScript('us', s, lumi, 8, 'gpu', 1)!.text;
    expect(t).toContain('# qq ncpus 7\n# qq ngpus 1\n');
    expect(t).toContain('gmx_mpi mdrun -ntomp 7 -update gpu -nb gpu -bonded gpu -deffnm 9.us -cpi 9.us.cpt');
  });
  it('without a window, no script', () => {
    expect(qqScript('us', s, mc2025)).toBeNull();
  });
});

describe('profiles by stage (R7a)', () => {
  it('the notebook\'s: MetaCentrum 2025 for the stages here and awh and the pull, LUMI for the walkers; the umbrella windows MetaCentrum 2025 (R4a)', () => {
    expect(DEFAULT_PROFILES).toEqual({ min: 'mc2025', nvt: 'mc2025', npt: 'mc2025', awh: 'mc2025', pull: 'mc2025', walkers: 'lumi', us: 'mc2025' });
  });
  it.each([
    ['awh', 'mc2022', null],
    ['walkers', 'mc2025', null],
    ['walkers', 'mc2022', 'the walkers run together with mdrun -multidir, which needs an MPI gmx (gmx_mpi): MetaCentrum · GROMACS 2022.3 plumed has gmx'],
    ['pull', 'nope', 'no qq profile "nope": mc2025, mc2022, lumi'],
  ] as const)('%s with %s', (stage, id, why) => {
    expect(profileProblem(stage, id)).toBe(why);
  });
});

describe('each umbrella window\'s mdp (R3a, T236): your template, its k and init the window\'s, # comments written with ;', () => {
  const MDP = read('./fixtures/build/us/10.us.1.mdp'), lines = MDP.split('\n');
  it('your 10.us.1.mdp for window 3 (0.8 nm, k 1000): lines 54 and 56 changed, every other line byte for byte', () => {
    const out = windowMdp(MDP, { at: 0.8, k: 1000 }, 'inputs/10.us.1.mdp').split('\n');
    expect(out).toHaveLength(lines.length);
    expect(out[53]).toBe('pull_coord1_k           = 1000 ; FORCE CONSTANT, CAN BE CHANGED FOR DIFFERENT WINDOWS');
    expect(out[55]).toBe('pull_coord1_init        = 0.8 ; THE EQUILIBRIUM DISTANCE FOR THE UMBRELLA SAMPLING WINDOWS, DIFFERENT FOR DIFFERENT WINDOWS');
    expect(out.filter((l, i) => l !== lines[i]).length).toBe(2);
  });
  it.each([
    ['pull_coord1_k = 1000', 'pull_coord1_k = 2500'],
    ['pull-coord1-k=1000', 'pull-coord1-k=2500'],
    ['Pull-Coord1-K   =   1000   ; words', 'Pull-Coord1-K   =   2500   ; words'],
    ['  pull_coord1_k = 1000# words', '  pull_coord1_k = 2500; words'],
    ['pull_coord1_k = 1000 ; a # inside a ; comment stays', 'pull_coord1_k = 2500 ; a # inside a ; comment stays'],
    ['pull-coord1-init = 0.5 # centre', 'pull-coord1-init = 1.25 ; centre'],
    ['PULL_COORD1_INIT=0.5', 'PULL_COORD1_INIT=1.25'],
    ['pull_coord1_init = 0.5\r', 'pull_coord1_init = 1.25\r'],
    ['pull_coord1_rate = 0 # not touched but its # written with ;', 'pull_coord1_rate = 0 ; not touched but its # written with ;'],
    ['pull_coord10_k = 7', 'pull_coord10_k = 7'],
    ['; pull_coord1_k = 1000', '; pull_coord1_k = 1000'],
    ['# a line of words', '# a line of words'],
  ])('%s → %s', (line, want) => {
    expect(windowMdp('pull_coord1_k = 1\npull_coord1_init = 1\n' + line, { at: 1.25, k: 2500 }, 'x.mdp').split('\n')[2]).toBe(want);
  });
  it('a template without k or init: no mdp, said with the file', () => {
    expect(() => windowMdp('pull_coord1_init = 0.5\n', { at: 1, k: 1000 }, 'inputs/10.us.1.mdp')).toThrow('inputs/10.us.1.mdp sets no pull-coord1-k: each window\'s mdp sets its own force constant there');
    expect(() => windowMdp('pull_coord1_k = 5\n', { at: 1, k: 1000 }, 'inputs/10.us.1.mdp')).toThrow('inputs/10.us.1.mdp sets no pull-coord1-init: each window\'s mdp sets its own centre there');
  });
});

describe('each window\'s start frame (R3b, T239): the pull\'s row nearest its centre, among the rows at the .xtc\'s frame times', () => {
  it('the frame times from the pull\'s mdout: your pull.mdp\'s values give a frame every 40 ps from 0', () => {
    expect(xtcFrames('tinit                    = 0\ndt                       = 0.004\nnstxout-compressed       = 10000\n', '8.pull/8.pull_mdout.mdp')).toEqual({ tinit: 0, every: 40 });
    expect(xtcFrames('dt = 0.002\nnstxout_compressed = 500\ntinit = 100\n', 'f')).toEqual({ tinit: 100, every: 1 });
    expect(xtcFrames('nstxout-compressed = 1000\n', 'f')).toEqual({ tinit: 0, every: 1 });
    expect(() => xtcFrames('dt = 0.004\nnstxout-compressed = 0\n', '8.pull/8.pull_mdout.mdp')).toThrow('8.pull/8.pull_mdout.mdp sets nstxout-compressed = 0: the pull wrote no .xtc frames to start the windows from');
    expect(() => xtcFrames('dt = 0.004\n', '8.pull/8.pull_mdout.mdp')).toThrow('8.pull/8.pull_mdout.mdp sets no nstxout-compressed: the pull wrote no .xtc frames to start the windows from');
  });
  // Your pull's rows: every 2 ps (pull_nstxout 500 × 0.004), a distance rising 0.0001 nm a row from 0.25 nm.
  const rows = Array.from({ length: 15001 }, (_, i) => i), PULL = { times: rows.map(i => 2 * i), dists: rows.map(i => 0.25 + 0.0001 * i) };
  it.each([
    // [centre, the frame's time, its distance]: the nearest row overall may be between frames; the frame's row is taken.
    [0.4, 3000, 0.4], [0.41, 3200, 0.41], [0.4105, 3200, 0.41], [0.4115, 3240, 0.412], [1.0, 15000, 1.0], [1.75, 30000, 1.75],
  ])('centre %d nm → the frame at %d ps (%d nm)', (at, time, dist) => {
    const [w] = windowFrames(PULL, { tinit: 0, every: 40 }, [{ n: 1, at, k: 1000 }]);
    expect([w.time, +w.distance.toFixed(4)]).toEqual([time, dist]);
  });
  it('in order of centre, each with its own number; a frame more than 0.10 nm from its centre is said', () => {
    expect(windowFrames(PULL, { tinit: 0, every: 40 }, [{ n: 1, at: 3.0, k: 1000 }, { n: 4, at: 0.4, k: 500 }]).map(w => [w.window, w.centre, w.k, w.time, +w.distance.toFixed(4), w.far]))
      .toEqual([[4, 0.4, 500, 3000, 0.4, false], [1, 3.0, 1000, 30000, 1.75, true]]);
  });
  it('no row at a frame time: said, with the times', () => {
    expect(() => windowFrames({ times: [1, 3, 5], dists: [0.4, 0.5, 0.6] }, { tinit: 0, every: 40 }, [{ n: 1, at: 0.4, k: 1000 }])).toThrow('8.pull/pullx.xvg has no row at the .xtc\'s frame times (every 40 ps from 0 ps): no frame to start the windows from');
  });
});

describe('grompp\'s pull table (R3b): where a window starts and its reference', () => {
  it('a walker\'s grompp, real 2022.3 output: 0.705 nm at start, reference 0.000 nm', () => {
    expect(gromppPull(read('./fixtures/build/notebook/tools/grompp-walker.txt'))).toEqual([{ start: 0.705, reference: 0 }]);
  });
  it('no pull table: nothing', () => {
    expect(gromppPull(read('./fixtures/build/notebook/tools/grompp-walker.txt').replace('Pull group  natoms', 'Pulled group  natoms'))).toEqual([]);
  });
});
