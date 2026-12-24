// What the fresh-context review of batch 8d found (T488 onwards): the ways a run input over 2 fs could be made or run
// without the hydrogens' masses repartitioned, and what was said that wasn't so. What GROMACS makes of the unusual mdp
// lines here was tried on GROMACS 2025.4 (T490).
import { appendFileSync, copyFileSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { checkInputs } from '../server/build-check';
import { readRecord, writeJson } from '../server/build-run';
import { besides } from '../server/compare-plan';
import { rerun } from '../server/window-actions';
import { recordNames } from '../src/decypher/sources';
import { repartitioned } from '../src/lib/build/made';
import { forTwoFs, longStep, mdpDifferences, mdpValue } from '../src/lib/build/mdp';
import { DEFAULT_PLAN, systemsOf, type BuildPlan, type Systems } from '../src/lib/build/plan';
import { EMPTY_BUILD, takenOut } from '../src/buildDraft';
import { stepsLeft } from '../src/lib/build/retry';
import { planSystem } from '../src/lib/build/steps';
import { baseFolder as fakeBase, notMade } from './helpers';
import { builder, now, opts } from './umbrella-system';

const Q = 'hhhhhhhh', PLAN = notMade();
const systems = (...methods: string[]): Systems => ({ methods, saccharides: ['o111'], sequences: [Q], repeats: 0 });
const on = (p: BuildPlan, ...ids: string[]): BuildPlan => ({ ...p, stages: p.stages.map(s => ({ ...s, on: ids.includes(s.id) })) });
const at = (b: string, m: string) => join(b, 'solutions', m, 'o111', Q);
const slow = (b: string, f: string, line = 'dt = 0.004') => appendFileSync(join(b, 'inputs', f), line + '\n');
const baseFolder = () => { const b = fakeBase(); writeFileSync(join(b, 'ff/charmm36s-jul2022-prosECCo75.ff/tip3p.itp'), '; yours\n'); return b; };
const go = async (b: string, p: BuildPlan, m: string, more: Parameters<typeof builder>[0] = {}) => (await builder(more).start(p, systems(m), opts(b)).done).systems[0];
const masses = (b: string, m: string) => /#include "(\.\/)?CARB\.itp"/.test(readFileSync(join(at(b, m), Q + '.top'), 'utf8'));
const env = (name: string, value: string) => { process.env[name] = value; };
afterEach(() => { for (const k of ['FAKE_PYTHON_FAIL', 'FAKE_GMX_FATAL', 'FAKE_QQ_LOG']) delete process.env[k]; });

describe('a build done again in part, then stopped', () => {
  it.each([['hmr.py fails', 'FAKE_PYTHON_FAIL', 'hmr.py'], ['the grompp before the salt fails', 'FAKE_GMX_FATAL', '3.pre_salted.tpr']])('%s: the masses of the topology before don\'t count for the new one', async (_w, name, value) => {
    const b = baseFolder(), short = on(PLAN, 'sb', 'min', 'nvt', 'npt'), p = on(PLAN, 'sb', 'min', 'nvt', 'npt', 'pull');
    slow(b, 'pull.mdp');
    expect((await go(b, short, 'hmr+6')).status).toBe('built');
    expect(masses(b, 'hmr+6')).toBe(true);
    // A file of the solution builder is gone: it goes on from there, and writes the topology anew.
    rmSync(join(at(b, 'hmr+6'), '01.conf.gro'));
    env(name, value);
    expect((await go(b, p, 'hmr+6')).status).toBe('failed');
    delete process.env[name];
    expect([masses(b, 'hmr+6'), repartitioned(readRecord(at(b, 'hmr+6'))!.steps)]).toEqual([false, false]);
    const s = await go(b, p, 'hmr+6'), from = readRecord(at(b, 'hmr+6'))!.steps.findLastIndex(x => x.status === 'failed');
    expect([s.status, s.error, masses(b, 'hmr+6')]).toEqual(['cluster', undefined, true]);
    expect(readRecord(at(b, 'hmr+6'))!.steps.slice(from + 1).map(x => x.label)).toEqual(expect.arrayContaining(['hydrogen masses (gromologist)', 'grompp 4.minim', 'mdrun 6.eqnpt', 'grompp 8.pull']));
  }, 60_000);
  it('left so by an earlier gmx-cypher, with a run on the cluster: refused, and why is said', async () => {
    const b = baseFolder(), p = on(PLAN, 'sb', 'min', 'nvt', 'npt', 'pull'), root = at(b, 'hmr+6');
    expect((await go(b, p, 'hmr+6')).status).toBe('cluster');
    writeFileSync(join(root, '8.pull/8.pull.xtc'), 'constructed\n');
    // The solution builder's record from the merge on comes last, as if it alone had been done again.
    const rec = readRecord(root)!, late = (s: { stage: string; i: number }) => s.stage === 'sb' && s.i >= 11, files = readdirSync(root, { recursive: true }).length;
    writeJson(join(root, 'build.json'), { ...rec, steps: [...rec.steps.filter(s => !late(s)), ...rec.steps.filter(late)] });
    const s = await go(b, p, 'hmr+6');
    expect(s.status).toBe('failed');
    expect(s.error).toMatch(/^stopped before its first step, and nothing was changed: [\s\S]*8\.pull holds 8\.pull\.xtc[\s\S]*\nMIN · qq script: steps before it \(solution builder\) were done again since, so it and what follows it are of the system before · choose repeat to build it anew beside this one$/);
    expect(readdirSync(root, { recursive: true })).toHaveLength(files);
  }, 60_000);
  const sys = systemsOf(systems('hmr+6'))[0], steps = planSystem(on(PLAN, 'sb', 'min', 'nvt', 'npt', 'awh', 'pull', 'walkers'), sys, { base: '' });
  const ran = (from: string, to: string) => steps.map((s, i) => ({ i, stage: s.stage, label: s.label, status: 'done' })).slice(steps.findIndex(s => s.label === from), steps.findIndex(s => s.label === to) + 1);
  const left = (...done: ReturnType<typeof ran>[]) => stepsLeft(steps, { steps: done.flat(), files: {} }, () => true).map(i => steps[i]);
  const every = steps.map((s, i) => ({ i, stage: s.stage, label: s.label, status: 'done' }));
  it('a stage counts as done only when it was done after the one before it', () => {
    expect(left(every)).toEqual([]);
    // The solution builder done again and nothing since: minimisation and all after it are of the system before.
    expect(left(every, ran('merge into a 7.0 nm box', 'the topology on Protein.itp and CARB.itp'))[0].label).toBe('qq script');
    expect(new Set(left(every, ran('merge into a 7.0 nm box', 'the topology on Protein.itp and CARB.itp')).map(s => s.stage))).toEqual(new Set(['min', 'nvt', 'npt', 'awh', 'pull', 'walkers']));
    // Everything to npt again: awh, the pull and the walkers are of the npt before.
    expect(new Set(left(every, ran('merge into a 7.0 nm box', 'wait for 6.eqnpt.gro')).map(s => s.stage))).toEqual(new Set(['npt', 'awh', 'pull', 'walkers']));
    // The pull again: its walkers, and not awh.
    expect(new Set(left(every, every.filter(s => s.stage === 'pull')).map(s => s.stage))).toEqual(new Set(['walkers']));
    // One walker rebuilt after the others is no reason to do those again.
    expect(left(every, every.filter(s => s.label.startsWith('walker 2: ')))).toEqual([]);
  });
});

describe('a run input that is already there', () => {
  it('prepared at 4 fs by a gmx-cypher from before the check, not run yet: it isn\'t run, and is prepared again', async () => {
    const b = baseFolder(), p = on(PLAN, 'sb', 'min', 'nvt'), root = at(b, 'original+6'), out = join(root, '5.eqnvt/5.eqnvt_mdout.mdp');
    expect((await go(b, p, 'original+6')).status).toBe('built');
    const rec = readRecord(root)!, ran = rec.steps.findIndex(s => s.label === 'mdrun 5.eqnvt');
    appendFileSync(out, 'dt = 0.004\n');
    writeJson(join(root, 'build.json'), { ...rec, steps: rec.steps.slice(0, ran + 1).map((s, i) => (i === ran ? { ...s, status: 'failed' } : s)) });
    // With the file still at 4 fs it stops before anything is done; at 2 fs it is prepared again, then run.
    slow(b, 'eq_nvt.mdp');
    expect(checkInputs(b, p, systems('original+6')).timestep).toEqual([expect.stringMatching(/^nvt of original\+6: inputs\/eq_nvt\.mdp has a time step of 4 fs/)]);
    slow(b, 'eq_nvt.mdp', 'dt = 0.002');
    const s = await go(b, p, 'original+6'), steps = readRecord(root)!.steps.slice(ran + 1).map(x => x.label);
    expect([s.status, s.error, steps.slice(0, 2), mdpValue(readFileSync(out, 'utf8'), 'dt')]).toEqual(['built', undefined, ['grompp 5.eqnvt', 'mdrun 5.eqnvt'], '0.002']);
  }, 60_000);
  it('an mdp edited while grompp starts: what grompp read is what counts, and it isn\'t run', async () => {
    const b = baseFolder(), p = on(PLAN, 'sb', 'min', 'nvt'), plain = builder(), exec = (plain as unknown as { o: { exec: (x: { title: string }) => unknown } }).o.exec;
    const s = await go(b, p, 'original+6', { exec: ((x: { title: string }) => { if (x.title.endsWith('grompp 5.eqnvt')) slow(b, 'eq_nvt.mdp'); return exec(x); }) as never });
    expect([s.status, s.error]).toEqual(['failed', expect.stringMatching(/^NVT · mdrun 5\.eqnvt: nvt: its run input has a time step of 4 fs, without hydrogen masses repartitioned: 2 fs at most/)]);
    expect(readRecord(at(b, 'original+6'))!.steps.at(-1)).toMatchObject({ label: 'mdrun 5.eqnvt', status: 'refused' });
  }, 60_000);
});

describe('an mdp as GROMACS reads it', () => {
  it.each([['dt = 0.004\ndt = ; 0.002\n', 0.004], ['d-t = 0.004\n', 0.004], ['D_T = 0.004\n', 0.004], ['dt = 0.002\n', null], ['dt = \n', null],
    ['integrator = steep\ndt = 0.004\n', null], ['integrator = l-bfgs\ndt = 0.004\n', null], ['integrator = md\ndt = 0.004\n', 0.004]])('%j: a time step too long, %s', (text, dt) => { expect(longStep(text)).toBe(dt); });
  it('a minimisation whose file is a run at 4 fs counts as well', () => {
    const b = baseFolder(), p = on(PLAN, 'sb', 'min');
    slow(b, 'minim.mdp', 'integrator = steep\ndt = 0.004');
    expect(checkInputs(b, p, systems('original+6')).timestep).toEqual([]);
    slow(b, 'minim.mdp', 'integrator = md');
    expect(checkInputs(b, p, systems('original+6')).timestep).toEqual([expect.stringMatching(/^minimisation of original\+6: inputs\/minim\.mdp has a time step of 4 fs/)]);
    expect(checkInputs(b, p, systems('hmr+6')).timestep).toEqual([]);
  });
  it('made for 2 fs: every spelling is doubled, and nothing is set twice', () => {
    const made = forTwoFs('d-t = 0.004\ndt = ; empty\nnsteps = 1000\nnstxoutcompressed = 5000\nnst-log = 500\nnstenergy =\nnst_calc_energy = 100\n');
    expect(made.why).toBeUndefined();
    expect(made.text).toBe('d-t = 0.002\ndt = ; empty\nnsteps = 2000\nnstxoutcompressed = 10000\nnst-log = 1000\nnstenergy =\nnst_calc_energy = 100\nnstenergy = 2000 ; GROMACS\'s 1000 steps at 4 fs\n');
    expect(made.left.map(l => l.value)).toEqual(['100']);
  });
  it('two spellings of one setting are the same setting', () => {
    expect(mdpDifferences('nstxoutcompressed = 5000\nref-t = 300\ntcoupl =\n', 'nstxout-compressed = 5000\nref_t = 310\n').changes).toEqual([{ key: 'ref_t', now: '300', then: '310' }]);
  });
});

describe('nothing else differs, only when it is so', () => {
  const windows = { windows: [0.4, 0.6].map((x, i) => ({ n: i + 1, at: x, k: 1000 })), last: 2 };
  const P: BuildPlan = { ...on(DEFAULT_PLAN, 'sb', 'min', 'nvt', 'npt', 'pull', 'us'), science: { ...DEFAULT_PLAN.science, umbrella: windows } };
  /** hmr+6 and original+6 with two windows each; `between` is done to the base folder after the first. */
  const two = async (between: (b: string) => Promise<unknown> | unknown = () => {}) => {
    const b = baseFolder();
    copyFileSync(new URL('./fixtures/build/us/10.us.1.mdp', import.meta.url), join(b, 'inputs/10.us.1.mdp'));
    writeFileSync(join(b, 'inputs/pull.mdp'), 'dt = 0.004\nnstxout-compressed = 10000\n');
    for (const m of ['hmr+6', 'original+6']) {
      await go(b, P, m);
      writeFileSync(join(at(b, m), '8.pull/pullx.xvg'), Array.from({ length: 1501 }, (_, i) => (20 * i).toFixed(1) + '\t' + (0.4 + 3 * i / 1500).toFixed(4)).join('\n') + '\n');
      writeFileSync(join(at(b, m), '8.pull/8.pull.xtc'), 'constructed\n');
      const s = await go(b, P, m);
      expect([s.status, s.error]).toEqual(['cluster', undefined]);
      if (m === 'hmr+6') await between(b);
    }
    return b;
  };
  const said = (b: string) => besides(at(b, 'original+6'), at(b, 'hmr+6'))!;
  const again = async (b: string, why: 'same' | 'template') => { const builds = builder({ jobsNow: now() }), run = await builds.start(P, systems('hmr+6'), opts(b)).done; return rerun(builds, { run: run.id, dir: 'solutions/hmr+6/o111/' + Q, window: 2 }, { why } as never); };
  it('two windows made from two texts of the template', async () => {
    const b = await two();
    expect(said(b)).toMatchObject({ differs: [], unknown: [], todo: false });
    const c = await two(async b => { const f = join(b, 'inputs/10.us.1.mdp'); writeFileSync(f, readFileSync(f, 'utf8').replace(/^nsteps.*$/m, 'nsteps = 50000000')); await again(b, 'template'); });
    expect(said(c).unknown).toEqual(['inputs/10.us.1.mdp, which its steps read in 2 texts']);
  }, 60_000);
  it('a window with an mdp of its own, in either', async () => {
    const b = await two(b => again(b, 'same'));
    expect(said(b).unknown).toEqual(['window 2 of hmr+6, by its own mdp']);
    expect(besides(at(b, 'hmr+6'), at(b, 'original+6'))!.unknown).toEqual(['window 2 of hmr+6, by its own mdp']);
  }, 60_000);
  it('one that isn\'t as far as the first: so far', async () => {
    const b = baseFolder();
    await go(b, on(DEFAULT_PLAN, 'sb', 'min', 'nvt'), 'original+6'); await go(b, on(DEFAULT_PLAN, 'sb'), 'hmr+6');
    expect(said(b)).toMatchObject({ differs: [], unknown: [], todo: true });
  }, 60_000);
});

describe('names, and what is taken out', () => {
  it('a second PMF of one of the four keeps its method\'s name, and the two of it theirs', () => {
    const rec = (m: string, stem = 'awh_7.awh') => ({ label: stem, path: '/b/solutions/' + m + '/o111/' + Q + '/7.awh/awh/' + stem + '.run.json' });
    expect(recordNames([rec('original+6'), rec('hmr+6', 'awh_7.awh (2)'), rec('fast+6')])).toEqual(['awh_7.awh · original+6', 'awh_7.awh (2) · hmr+6', 'awh_7.awh · fast+6']);
    expect(recordNames([rec('hmr+6'), rec('hmr+6', 'awh_7.awh (2)'), rec('fast+6')])).toEqual(['awh_7.awh · hmr+6', 'awh_7.awh (2) · hmr+6', 'awh_7.awh · fast+6']);
    expect(recordNames([rec('hmr+6'), rec('hmr+6', 'awh_7.awh (2)')])).toEqual(['awh_7.awh', 'awh_7.awh (2)']);
  });
  it('opening a plan names the methods it takes out of systems', () => {
    const draft = { ...EMPTY_BUILD, systems: systems('mine', 'hmr+6', 'hmr+fast+6') };
    expect(takenOut(draft, { ...DEFAULT_PLAN, variants: { end: '6', ticked: ['hmr'] } })).toBe(' · no longer in systems, as it was saved: hmr+fast+6');
    expect(takenOut(draft, { ...DEFAULT_PLAN, variants: { end: '6', ticked: ['hmr', 'hmr+fast'] } })).toBe('');
    expect(takenOut(draft, DEFAULT_PLAN)).toBe('');
  });
});
