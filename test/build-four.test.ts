// The four variants of a build plan (8d R2b): a tick in build makes one a method in systems, under a name whose end is
// typed once for all four; a saved plan keeps the ticks. steps-8d.txt is every step of the four, from a new plan with
// every stage on, for one system; steps-before-8d.txt the same as the planner before 8d made it from the plan of then.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readRecord } from '../server/build-run';
import { listPlans, readPlan, savePlan } from '../server/builds';
import { EMPTY_BUILD, opened, toSave, type BuildDraft } from '../src/buildDraft';
import { mdpSummary, stageFile } from '../src/lib/build/mdp';
import { DEFAULT_PLAN, endProblem, fourName, methodVariant, planProblems, systemsOf, tickFour, tickedFour, variantKey, VARIANTS, withMdp, type BuildPlan, type Systems, type VariantKey } from '../src/lib/build/plan';
import { planSystem } from '../src/lib/build/steps';
import { baseFolder, tmp } from './helpers';
import { builder, opts } from './umbrella-system';

const read = (f: string) => readFileSync(new URL('./fixtures/build/' + f, import.meta.url), 'utf8');
const ALL = VARIANTS.map(variantKey), one = (more: Partial<Systems> = {}): Systems => ({ methods: ['hmr+fast+6'], saccharides: ['o111'], sequences: ['aaaaaaaa'], repeats: 0, ...more });
const dirs = (s: Systems) => systemsOf(s).map(x => x.dir.replace('solutions/', ''));

describe('a tick is a method in systems', () => {
  it('a tick adds the method, once, in its variant; unticked, it goes', () => {
    const s = tickFour(one(), { end: '6', ticked: ALL });
    expect(s.methods).toEqual(['hmr+fast+6', 'original+6', 'fast+6', 'hmr+6']);
    expect(systemsOf(s).map(x => [x.method, variantKey(x.variant)])).toEqual([['hmr+fast+6', 'hmr+fast'], ['original+6', 'original'], ['fast+6', 'fast'], ['hmr+6', 'hmr']]);
    expect(tickedFour(s, '6')).toEqual(ALL);
    expect(tickFour(s, { end: '6', ticked: ALL })).toEqual(s);
    expect(tickFour(s, { end: '6', ticked: ['original'] }).methods).toEqual(['original+6']);
    expect(tickFour(tickFour(one({ saccharides: [], sequences: [] }), { end: '6', ticked: [] }), { end: '6', ticked: ['hmr'] })).toEqual({ methods: ['hmr+6'], saccharides: [], sequences: [], repeats: 0 });
  });
  it('it is ticked for the systems the other methods have, and your own methods stay as they are', () => {
    const s = one({ methods: ['mine', 'hmr+fast+6'], saccharides: ['o111', 'pg'], only: ['mine/pg/aaaaaaaa', 'hmr+fast+6/o111/aaaaaaaa'], sequences: ['aaaaaaaa', 'pppppppp'], variants: { mine: { hmr: true, fast: false } } });
    const t = tickFour(s, { end: '6', ticked: ['fast', 'hmr+fast'] });
    expect(dirs(t)).toEqual(['mine/pg/aaaaaaaa', 'hmr+fast+6/o111/aaaaaaaa', 'fast+6/o111/aaaaaaaa', 'fast+6/pg/aaaaaaaa']);
    expect(dirs(tickFour(t, { end: '6', ticked: [] }))).toEqual(['mine/pg/aaaaaaaa']);
    expect(t.variants).toEqual({ mine: { hmr: true, fast: false } });
  });
  it('a method of that name with another variant chosen isn\'t that variant: not ticked, left alone, and its own again once ticked', () => {
    const s = one({ methods: ['original+6', 'hmr+fast+6'], variants: { 'original+6': { hmr: true, fast: false } } });
    expect(tickedFour(s, '6')).toEqual(['hmr+fast']);
    const other = tickFour(s, { end: '6', ticked: ['hmr+fast', 'fast'] });
    expect([other.methods, methodVariant(other, 'original+6')]).toEqual([['original+6', 'hmr+fast+6', 'fast+6'], { hmr: true, fast: false }]);
    expect(variantKey(methodVariant(tickFour(s, { end: '6', ticked: ['hmr+fast', 'original'] }), 'original+6'))).toBe('original');
  });
  it('the end of the names, typed once: the ticked ones are renamed with their systems', () => {
    const s = tickFour(one({ saccharides: ['o111', 'pg'], only: ['hmr+fast+6/pg/aaaaaaaa'] }), { end: '6', ticked: ['original', 'hmr+fast'] });
    const t = tickFour({ ...s, methods: [...s.methods, 'other+6'] }, { end: '7.2', ticked: tickedFour(s, '6') }, '6');
    expect([t.methods, dirs(t)]).toEqual([['hmr+fast+7.2', 'original+7.2', 'other+6'], ['hmr+fast+7.2/pg/aaaaaaaa', 'original+7.2/pg/aaaaaaaa']]);
    expect(VARIANTS.map(v => fourName(variantKey(v), '6'))).toEqual(['original+6', 'fast+6', 'hmr+6', 'hmr+fast+6']);
  });
  it('an end that can\'t be a folder\'s, or would make a name say another variant, is refused in words', () => {
    expect(['6', '7.2', 'b8'].map(endProblem)).toEqual([null, null, null]);
    expect(endProblem('')).toBe('the four names need an end');
    expect(endProblem('a/b')).toMatch(/^a method is letters, digits and \+ \. _ -/);
    expect(endProblem('fast')).toMatch(/^original\+fast: its name says fast/);
  });
});

describe('a saved plan keeps the ticks', () => {
  const draft = (more: Partial<BuildDraft> = {}): BuildDraft => ({ ...EMPTY_BUILD, systems: one(), ...more });
  it('saved, opened again: the same ones ticked with the same end; the plan being built holds no methods', () => {
    const home = tmp('home'), d = draft({ end: '7', plan: { ...DEFAULT_PLAN, name: 'mine' }, systems: tickFour(one({ methods: [] }), { end: '7', ticked: ['original', 'hmr'] }) });
    const { id } = savePlan(home, toSave(d)), saved = readPlan(home, id);
    expect(saved.variants).toEqual({ end: '7', ticked: ['original', 'hmr'] });
    expect(listPlans(home)).toEqual([{ id, name: 'mine', problems: [] }]);
    const now = opened(draft({ systems: one({ methods: ['hmr+fast+6', 'own'] }) }), saved);
    expect([now.end, now.systems.methods, now.plan]).toEqual(['7', ['own', 'original+7', 'hmr+7'], d.plan]);
    expect('variants' in now.plan).toBe(false);
  });
  it('a plan saved before leaves the methods alone', () => {
    const d = draft({ systems: one({ methods: ['hmr+fast+6', 'own'] }) }), v3 = JSON.parse(read('build-plan-v3.json')) as BuildPlan, home = tmp('home');
    mkdirSync(join(home, 'builds')); writeFileSync(join(home, 'builds/old.json'), JSON.stringify(v3));
    const now = opened(d, readPlan(home, 'old'));
    expect([now.systems, now.end]).toEqual([d.systems, undefined]);
  });
  it('ticks that aren\'t the four\'s are refused', () => {
    const bad = (variants: unknown) => planProblems({ ...DEFAULT_PLAN, variants });
    expect(bad({ end: '6', ticked: ['original'] })).toEqual([]);
    for (const v of [null, {}, { end: '6', ticked: ['orig'] }, { end: '../x', ticked: [] }, { end: 6, ticked: [] }]) expect(bad(v)).toEqual(['its variants are not the end of the four names and which are ticked']);
  });
});

describe('each of the four is complete', () => {
  const plan: BuildPlan = { ...DEFAULT_PLAN, stages: DEFAULT_PLAN.stages.map(s => ({ ...s, on: true })) }, parts = (f: string) => read(f).split('\n\n').map(p => p.trim().split('\n'));
  const steps = (k: VariantKey) => { const [sys] = systemsOf(tickFour(one({ methods: [], sequences: ['hhhhhhhh'] }), { end: '6', ticked: [k] })); return ['# ' + sys.method, ...planSystem(plan, sys, { base: '/base' }).map(x => JSON.stringify([x.stage, x.cwd, x.program, ...x.argv].concat(x.stdin ? ['<', x.stdin] : [])))]; };
  it.each(ALL)('%s: its steps in full', k => { expect(steps(k)).toEqual(parts('steps-8d.txt').find(p => p[0] === '# ' + fourName(k, '6'))); });
  // That plan has the walkers' file under another name, awh_multi.mdp.
  it.each(['hmr', 'hmr+fast'] as const)('%s: as the planner before 8d made them, argument for argument', k => { expect(steps(k)).toEqual(parts('steps-before-8d.txt').find(p => p[0] === '# ' + fourName(k, '6'))!.map(l => l.replace('/base/inputs/awh_multi.mdp', '/base/inputs/hmr_multi.mdp'))); });
});

describe('all four ticked, one build', () => {
  it('each in its own folder up to the cluster, from the same inputs/, with its own masses, water and mdp', async () => {
    const b = baseFolder(), s = tickFour(one({ methods: [], sequences: ['hhhhhhhh'] }), { end: '6', ticked: ALL });
    writeFileSync(join(b, 'ff/charmm36s-jul2022-prosECCo75.ff/tip3p.itp'), '; yours\n');
    for (const [f, dt] of [['pull', '0.004'], ['awh', '0.002'], ['awh_hmr', '0.004']]) writeFileSync(join(b, 'inputs/' + f + '.mdp'), 'dt = ' + dt + '\nnsteps = 1000\n');
    const run = await builder().start(DEFAULT_PLAN, s, opts(b)).done;
    expect(run.systems.map(x => [x.method, x.status])).toEqual(ALL.map(k => [fourName(k, '6'), 'cluster']));
    const at = (k: VariantKey, f: string) => join(b, 'solutions', fourName(k, '6'), 'o111/hhhhhhhh', f), dts = (k: VariantKey) => ['7.awh/7.awh_mdout.mdp', '8.pull/8.pull_mdout.mdp'].map(f => mdpSummary(readFileSync(at(k, f), 'utf8')).dt);
    expect(ALL.map(k => [dts(k), existsSync(at(k, '8.pull/8.pull.mdp')), /TIP3PF/.test(readFileSync(at(k, 'hhhhhhhh.top'), 'utf8')), readRecord(at(k, ''))!.steps.some(x => x.label.startsWith('hydrogen masses'))]))
      .toEqual([[[0.002, 0.002], true, false, false], [[0.002, 0.002], true, true, false], [[0.004, 0.004], false, false, true], [[0.004, 0.004], false, true, true]]);
  });
});

describe('a stage\'s file in a variant, by the build check\'s rows', () => {
  const row = (path: string, dt: number | null, found = true) => ({ path: 'inputs/' + path, stages: [], found, summary: dt == null ? null : { dt } }) as never;
  const rows = [row('awh.mdp', 0.002), row('awh_hmr.mdp', 0.004), row('pull.mdp', 0.004), row('minim.mdp', 0.01), row('10.us.1.mdp', null, false)], sc = DEFAULT_PLAN.science;
  it('used as it is, made for 2 fs, too long for it, or missing', () => {
    const at = (stage: 'min' | 'awh' | 'pull' | 'us', v = VARIANTS[0], s = sc) => { const f = stageFile(s, stage, v, rows); return [f.path.slice(7), f.made, f.long, (f.row as { found: boolean } | undefined)?.found]; };
    expect(at('pull')).toEqual(['pull.mdp', true, false, true]);
    expect(at('pull', VARIANTS[2])).toEqual(['pull.mdp', false, false, true]);
    expect([at('awh'), at('min'), at('us')]).toEqual([['awh.mdp', false, false, true], ['minim.mdp', false, false, true], ['10.us.1.mdp', false, false, false]]);
    expect(at('pull', VARIANTS[0], withMdp(sc, 'pull', VARIANTS[0], 'awh_hmr.mdp'))).toEqual(['awh_hmr.mdp', false, true, true]);
  });
  it('one that can\'t be made for 2 fs is still too long', () => {
    const f = stageFile(sc, 'pull', VARIANTS[1], [row('pull.mdp', 0.005)]);
    expect([f.made, f.long, f.why]).toEqual([false, true, expect.stringContaining('5 fs')]);
  });
});
