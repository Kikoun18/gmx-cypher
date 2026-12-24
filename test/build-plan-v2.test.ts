// Build plan format 2 (R2a, T234, T246): the umbrella stage and its windows. A version 1 plan is read as today's by
// one function wherever a plan is read (saved plans, the build check, the draft in this browser, each system's
// build.json); no file is rewritten for it. The frozen files come first: build-plan-v1.json, and a build.json that
// gmx-cypher wrote before R2a (build-json-plan-v1.json, from one system built with the fakes, its base folder /base).
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { checkBuild } from '../server/build-check';
import { Builder, jobsExec, readRecord } from '../server/build-run';
import { listPlans, readPlan, savePlan } from '../server/builds';
import { Jobs } from '../server/jobs';
import { readBuildDraft } from '../src/buildDraft';
import { DEFAULT_PLAN, PLAN_VERSION, planProblems, upgradePlan, type BuildPlan } from '../src/lib/build/plan';
import { baseFolder, FAKE_GMX, notMade, RUNNER, tmp } from './helpers';

const fixture = (f: string) => new URL('./fixtures/build/' + f, import.meta.url);
const V1 = JSON.parse(readFileSync(fixture('build-plan-v1.json'), 'utf8'));
const S = 'solutions/hmr+fast+6/o111/hhhhhhhh', ONE = { methods: ['hmr+fast+6'], saccharides: ['o111'], sequences: ['hhhhhhhh'], repeats: 0 };
const WALKER_WINDOWS = [0.4, 0.6, 0.8, 1.0, 1.5, 2.0, 2.5, 3.0].map((at, i) => ({ n: i + 1, at, k: 1000 }));

describe('a version 1 plan, read as version 4', () => {
  it('gains the umbrella stage, off, after the walkers; the template 10.us.1.mdp; the walkers\' distances as windows at k = 1000', () => {
    const p = upgradePlan(V1) as BuildPlan;
    expect([p.version, PLAN_VERSION]).toEqual([4, 4]);
    expect(p.stages.map(s => [s.id, s.on])).toEqual([['sb', true], ['min', true], ['nvt', true], ['npt', true], ['awh', true], ['pull', true], ['walkers', false], ['us', false]]);
    expect(p.stages.at(-1)!.tiles).toEqual([{ type: 'us', on: true }]);
    expect(p.science.mdp.us).toBe('10.us.1.mdp');
    expect(p.science.umbrella.windows).toEqual(WALKER_WINDOWS);
    expect(planProblems(p)).toEqual([]);
    expect(p).toEqual(notMade());
  });
  it('keeps everything it had, and the object read is left as it was', () => {
    const mine = { ...V1, name: 'mine', science: { ...V1.science, maxwarn: 3, walkers: [0.5, 1.5] } };
    const before = JSON.stringify(mine), p = upgradePlan(mine) as BuildPlan;
    expect([p.name, p.science.maxwarn, p.science.walkers]).toEqual(['mine', 3, [0.5, 1.5]]);
    // The windows' default is the walkers' distances as the notebook's plan has them, not this plan's (T234).
    expect(p.science.umbrella.windows).toEqual(WALKER_WINDOWS);
    expect(JSON.stringify(mine)).toBe(before);
    expect(upgradePlan(p)).toEqual(p);
  });
  it('anything that is not a version 1 plan is left as it is, so its problems are said as before', () => {
    expect(upgradePlan(null)).toBeNull();
    expect(planProblems({ ...V1, version: 5 })).toEqual(['this build plan was made by a newer gmx-cypher (version 5); this one reads version 4']);
    expect(planProblems({ ...V1, format: 'x' })[0]).toMatch(/^not a build plan/);
    expect(planProblems({ ...V1, science: { ...V1.science, mdp: null } })).toEqual(['science value mdp is missing or of another kind']);
  });
});

describe('the windows, checked as what they become', () => {
  const sc = (windows: unknown) => planProblems({ ...DEFAULT_PLAN, science: { ...DEFAULT_PLAN.science, umbrella: { windows, last: 65 } } });
  it.each([
    ['none', [], 'science value umbrella.windows holds 1 to 64 windows'],
    ['65', Array.from({ length: 65 }, (_, i) => ({ n: i + 1, at: 0.1 * (i + 1), k: 1000 })), 'science value umbrella.windows holds 1 to 64 windows'],
    ['not a list', {}, 'science value umbrella.windows is not a list of windows'],
    ['a centre at 0', [{ n: 1, at: 0, k: 1000 }], 'science value umbrella.windows: window 1 needs a centre above 0 nm and a force constant above 0'],
    ['a negative force constant', [{ n: 1, at: 0.5, k: -1 }], 'science value umbrella.windows: window 1 needs a centre above 0 nm and a force constant above 0'],
    ['a centre that is not a number', [{ n: 1, at: '0.5', k: 1000 }], 'science value umbrella.windows: window 1 needs a centre above 0 nm and a force constant above 0'],
    ['two at one centre', [{ n: 1, at: 0.5, k: 1000 }, { n: 2, at: 0.5, k: 500 }], 'science value umbrella.windows: two windows at 0.5 nm'],
  ])('refuses %s, in words', (_w, windows, why) => {
    expect(sc(windows)).toEqual([why]);
  });
  it('a template outside inputs/ is refused as the other mdp files are', () => {
    expect(planProblems({ ...DEFAULT_PLAN, science: { ...DEFAULT_PLAN.science, mdp: { ...DEFAULT_PLAN.science.mdp, us: '../us.mdp' } } })).toEqual(['science value mdp.us is not an mdp file name in inputs/: "../us.mdp"']);
  });
});

describe('every reader reads a version 1 plan as version 4', () => {
  afterEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage; });
  it('saved plans: listed without problems, read as version 4, the file left as it was', () => {
    const home = tmp('builds'), file = join(home, 'builds', 'mine.json'), text = JSON.stringify({ ...V1, name: 'mine' }, null, 2) + '\n';
    mkdirSync(join(home, 'builds')); writeFileSync(file, text);
    expect(listPlans(home)).toEqual([{ id: 'mine', name: 'mine', problems: [] }]);
    expect(readPlan(home, 'mine')).toMatchObject({ version: 4, name: 'mine', science: { umbrella: { windows: WALKER_WINDOWS } } });
    expect(readFileSync(file, 'utf8')).toBe(text);
    // Saved again, it is saved as what this gmx-cypher reads.
    savePlan(home, { ...V1, name: 'again' });
    expect(JSON.parse(readFileSync(join(home, 'builds', 'again.json'), 'utf8')).version).toBe(4);
  });
  it('the build check: a plan from the page as version 4', () => {
    expect(checkBuild(V1, ONE).version).toBe(4);
  });
  it('the draft in this browser: kept, not reset', () => {
    const draft = { plan: { ...V1, name: 'mine' }, systems: ONE, ifExists: 'continue', onFailure: 'next' };
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => JSON.stringify(draft), setItem: () => {} };
    expect(readBuildDraft().plan).toMatchObject({ version: 4, name: 'mine' });
  });
  it('a build.json written before R2a: still gmx-cypher\'s, its plan read as version 4', () => {
    const base = tmp('base'), root = join(base, S);
    mkdirSync(root, { recursive: true }); copyFileSync(fixture('build-json-plan-v1.json'), join(root, 'build.json'));
    const before = readFileSync(join(root, 'build.json'), 'utf8'), r = readRecord(root);
    expect(r).not.toBeNull();
    expect(r!.plan.version).toBe(4);
    expect(r!.plan.stages.find(s => s.id === 'us')).toEqual({ id: 'us', on: false, tiles: [{ type: 'us', on: true }] });
    expect(readFileSync(join(root, 'build.json'), 'utf8')).toBe(before);
  });
  it('a build over a system whose build.json was written before R2a continues it, as gmx-cypher\'s own', async () => {
    const base = baseFolder(), home = tmp('home'), jobs = new Jobs(join(home, 'builds/jobs')), { exec, cancel } = jobsExec(jobs);
    mkdirSync(join(base, S), { recursive: true }); copyFileSync(fixture('build-json-plan-v1.json'), join(base, S, 'build.json'));
    const b = new Builder({ home, version: '0', exec, cancel, tools: () => ({ gmx: FAKE_GMX, python: RUNNER + 'test/fake-python.mjs' }), wait: { every: 20, max: 2000 } });
    const run = await b.start(DEFAULT_PLAN, ONE, { base, ifExists: 'continue', onFailure: 'next' }).done;
    expect(run.systems[0].status).toBe('cluster');
    expect(run.systems[0].notes.some(n => n.startsWith('continued at step 1 of '))).toBe(true);
  }, 60_000);
});
