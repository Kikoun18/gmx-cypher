// What a stage's mdp sets, read as grompp reads it (T231), and the time step of methods without hmr: your pull.mdp and
// awh_multi.mdp set dt = 0.004 (4 fs, which holds only with the hydrogens' masses repartitioned). The lines below are
// in your files' format; the files themselves stay yours.
import { readFileSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { mdpSummary, mdpValue, stageMdp, timestepProblems } from '../src/lib/build/mdp';
import { refT } from '../src/lib/build/pmf';
import { DEFAULT_PLAN, switches, type BuildPlan } from '../src/lib/build/plan';
import { checkInputs } from '../server/build-check';
import { baseFolder, tmp } from './helpers';

const WALKERS: BuildPlan = { ...DEFAULT_PLAN, stages: DEFAULT_PLAN.stages.map(s => (s.id === 'walkers' ? { ...s, on: true } : s)) };

describe('an mdp value, as grompp reads it', () => {
  it('key = value, comments left out, - and _ the same, the last setting kept', () => {
    const mdp = 'integrator              = md\ndt                      = 0.004\nnsteps                  = 50000000        ; 31250000 ; *0,004 ---> 125 ns\n; dt = 0.001\nref-t                   = 310.15 310.15\n';
    expect(mdpValue(mdp, 'dt')).toBe('0.004');
    expect(mdpValue(mdp, 'nsteps')).toBe('50000000');
    expect(mdpValue(mdp, 'ref_t')).toBe('310.15 310.15');
    expect(mdpValue(mdp, 'tinit')).toBeNull();
    expect(mdpValue('dt = 0.002\ndt = 0.004\n', 'dt')).toBe('0.004');
    expect(refT(mdp)).toBe(310.15);
  });
  it('each stage\'s file for a method: awh\'s apart for hmr, the rest one for every method', () => {
    expect(['nvt', 'npt', 'awh', 'pull', 'walkers', 'us', 'min', 'sb'].map(s => stageMdp(DEFAULT_PLAN, s as never, switches('hmr+fast+6')))).toEqual(['eq_nvt.mdp', 'eq_npt.mdp', 'awh_hmr.mdp', 'pull.mdp', 'hmr_multi.mdp', '10.us.1.mdp', null, null]);
    expect(stageMdp(DEFAULT_PLAN, 'awh', switches('fast+6'))).toBe('awh.mdp');
  });
});

describe('the time step of a method without hmr', () => {
  const named = (methods: string[]) => methods.map(method => ({ method, variant: switches(method) }));
  const DT: Record<string, number> = { 'inputs/eq_nvt.mdp': 0.001, 'inputs/eq_npt.mdp': 0.001, 'inputs/awh.mdp': 0.002, 'inputs/awh_hmr.mdp': 0.004, 'inputs/pull.mdp': 0.004, 'inputs/hmr_multi.mdp': 0.004 };
  it('your pull.mdp and the walkers\' 4 fs, said for fast+6, not for hmr+fast+6; only the stages in the build', () => {
    expect(timestepProblems(WALKERS, named(['hmr+fast+6', 'fast+6']), p => DT[p] ?? null)).toEqual([
      'fast+6\'s pull grompps inputs/pull.mdp with dt = 0.004 ps: without hydrogen masses, 0.002 ps at most · the plan has one pull mdp for every method',
      'fast+6\'s multiwalker grompps inputs/hmr_multi.mdp with dt = 0.004 ps: without hydrogen masses, 0.002 ps at most · the plan has one multiwalker mdp for every method',
    ]);
    expect(timestepProblems(DEFAULT_PLAN, named(['fast+6']), p => DT[p] ?? null)).toHaveLength(1);
    expect(timestepProblems(DEFAULT_PLAN, named(['fast+6']), p => ({ ...DT, 'inputs/awh.mdp': 0.004 })[p] ?? null)[0]).toBe('fast+6\'s awh grompps inputs/awh.mdp with dt = 0.004 ps: without hydrogen masses, 0.002 ps at most · awh\'s mdp for methods without them is set apart in the build plan');
    expect(timestepProblems(WALKERS, named(['hmr+fast+6']), p => DT[p] ?? null)).toEqual([]);
  });
  it('the umbrella windows\' template too, when the stage is on (R2b): your 10.us.1.mdp sets 4 fs', () => {
    const US: BuildPlan = { ...DEFAULT_PLAN, stages: DEFAULT_PLAN.stages.map(s => (s.id === 'us' ? { ...s, on: true } : s)) };
    expect(timestepProblems(US, named(['fast+6']), p => ({ ...DT, 'inputs/10.us.1.mdp': 0.004 })[p] ?? null).at(-1)).toBe('fast+6\'s umbrella grompps inputs/10.us.1.mdp with dt = 0.004 ps: without hydrogen masses, 0.002 ps at most · the plan has one umbrella mdp for every method');
  });
  it('POST /api/build/check reads each mdp\'s dt from the base folder', () => {
    const base = baseFolder(), systems = (methods: string[]) => ({ methods, saccharides: ['o111'], sequences: ['hhhhhhhh'], repeats: 0 });
    expect(checkInputs(base, DEFAULT_PLAN, systems(['fast+6'])).timestep).toEqual([]);
    writeFileSync(join(base, 'inputs/pull.mdp'), 'integrator = md\ndt                      = 0.004\n');
    expect(checkInputs(base, DEFAULT_PLAN, systems(['hmr+fast+6'])).timestep).toEqual([]);
    expect(checkInputs(base, DEFAULT_PLAN, systems(['hmr+fast+6', 'fast+6'])).timestep).toEqual(['fast+6\'s pull grompps inputs/pull.mdp with dt = 0.004 ps: without hydrogen masses, 0.002 ps at most · the plan has one pull mdp for every method']);
  });
});

describe('what files shows of each mdp (R6): the lines grompp would refuse, and the numbers that change a PMF', () => {
  const US = readFileSync(new URL('./fixtures/build/us/10.us.1.mdp', import.meta.url), 'utf8');
  it('your umbrella template: 4 fs × 125,000,000 steps is 500 ns; the pull on, pull-nstxout not set; two # comments', () => {
    expect(mdpSummary(US)).toEqual({ hashed: [54, 56], dt: 0.004, nsteps: 125000000, ns: 500, pull: true, pullNstxout: null });
  });
  it('a # before the value\'s end is one; after a ; it is part of the comment; a value read before its #', () => {
    expect(mdpSummary('dt = 0.002 # 2 fs\nnsteps = 5000 ; 10 ps # not a value\npull = no\n')).toEqual({ hashed: [1], dt: 0.002, nsteps: 5000, ns: 0.01, pull: false, pullNstxout: null });
    expect(mdpSummary('pull = yes\npull-nstxout = 500\nnsteps = -1\n')).toEqual({ hashed: [], dt: null, nsteps: -1, ns: null, pull: true, pullNstxout: '500' });
  });
  it('POST /api/build/check: each mdp the build grompps, once, with the stages that use it; a file not there unread', () => {
    const base = baseFolder(), systems = { methods: ['hmr+fast+6', 'fast+6'], saccharides: ['o111'], sequences: ['hhhhhhhh'], repeats: 0 };
    const UMB: BuildPlan = { ...DEFAULT_PLAN, stages: DEFAULT_PLAN.stages.map(s => (s.id === 'us' ? { ...s, on: true } : s)) };
    writeFileSync(join(base, 'inputs/pull.mdp'), 'dt                      = 0.004\nnsteps                  = 750000 # 3 ns\npull                    = yes\npull-nstxout            = 50\n');
    const rows = checkInputs(base, UMB, systems).mdps;
    expect(rows.map(r => [r.path, r.stages, r.found])).toEqual([
      ['inputs/minim.mdp', ['minimisation, the salt\'s grompp and the charge check'], true], ['inputs/eq_nvt.mdp', ['nvt'], true], ['inputs/eq_npt.mdp', ['npt'], true],
      ['inputs/awh_hmr.mdp', ['awh, for methods with hmr'], true], ['inputs/pull.mdp', ['the pull'], true], ['inputs/10.us.1.mdp', ['the umbrella windows'], false], ['inputs/awh.mdp', ['awh'], true],
    ]);
    expect(rows.find(r => r.path === 'inputs/pull.mdp')).toMatchObject({ found: true, summary: { hashed: [2], dt: 0.004, nsteps: 750000, ns: 3, pull: true, pullNstxout: '50' } });
    expect(rows.find(r => r.path === 'inputs/10.us.1.mdp')).toEqual({ path: 'inputs/10.us.1.mdp', stages: ['the umbrella windows'], found: false, summary: null });
  });
  it('a file two stages share is used by both (the review): walkers grompp the pull\'s mdp', () => {
    const base = baseFolder(), systems = { methods: ['hmr+fast+6'], saccharides: ['o111'], sequences: ['hhhhhhhh'], repeats: 0 };
    const plan: BuildPlan = { ...DEFAULT_PLAN, stages: DEFAULT_PLAN.stages.map(st => (st.id === 'walkers' ? { ...st, on: true } : st)), science: { ...DEFAULT_PLAN.science, mdp: { ...DEFAULT_PLAN.science.mdp, walkers: 'pull.mdp' } } };
    const rows = checkInputs(base, plan, systems).mdps;
    expect(rows.filter(r => r.path === 'inputs/pull.mdp')).toHaveLength(1);
    expect(rows.find(r => r.path === 'inputs/pull.mdp')?.stages).toEqual(['the pull', 'the walkers']);
  });
  it('an mdp is read as the file view reads it (the review): not through a link that leaves the base folder, nor over 256 kB', () => {
    const base = baseFolder(), out = join(tmp('outside'), 'pull.mdp'), systems = { methods: ['fast+6'], saccharides: ['o111'], sequences: ['hhhhhhhh'], repeats: 0 };
    writeFileSync(out, 'dt = 0.004\npull = yes\n');
    unlinkSync(join(base, 'inputs/pull.mdp')); symlinkSync(out, join(base, 'inputs/pull.mdp'));
    writeFileSync(join(base, 'inputs/eq_nvt.mdp'), '; big\n'.repeat(50_000));
    symlinkSync(out, join(base, 'inputs/10.us.1.mdp'));
    const UMB: BuildPlan = { ...DEFAULT_PLAN, stages: DEFAULT_PLAN.stages.map(st => (st.id === 'us' ? { ...st, on: true } : st)) };
    const c = checkInputs(base, UMB, systems);
    expect(c.mdps.find(r => r.path === 'inputs/pull.mdp')).toMatchObject({ found: true, summary: null, unread: 'inputs/pull.mdp leads outside the base folder' });
    expect(c.mdps.find(r => r.path === 'inputs/eq_nvt.mdp')).toMatchObject({ found: true, summary: null, unread: 'inputs/eq_nvt.mdp is over 256 kB' });
    // Its dt is not read either, and the umbrella template behind a link is said, not read.
    expect(c.timestep.filter(t => t.includes('inputs/pull.mdp'))).toEqual([]);
    expect(c.umbrella!.checks.map(x => x.text)).toContain('inputs/10.us.1.mdp leads outside the base folder: its checks wait for it');
  });
  it('the time step check reads a dt written with a # comment (it read none before R6, and said nothing)', () => {
    const base = baseFolder(), systems = { methods: ['fast+6'], saccharides: ['o111'], sequences: ['hhhhhhhh'], repeats: 0 };
    writeFileSync(join(base, 'inputs/pull.mdp'), 'dt = 0.004 # 4 fs with hmr\npull = yes\n');
    expect(checkInputs(base, DEFAULT_PLAN, systems).timestep).toEqual([expect.stringContaining('inputs/pull.mdp with dt = 0.004 ps')]);
  });
});
