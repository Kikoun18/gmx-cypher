// Which mdp file each stage of a variant reads, and the time step the build checks (8d R2a): 4 fs holds only with the
// hydrogens' masses repartitioned. A 4 fs file of the tests is your 10.us.1.mdp, or a line in your files' format.
import { appendFileSync, copyFileSync, cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkInputs } from '../server/build-check';
import { jobsExec, longIn, readRecord, writeJson, type BuildRecord } from '../server/build-run';
import { changeHere, previewChange } from '../server/change-system';
import { Jobs } from '../server/jobs';
import { listOverview } from '../server/overview';
import { add, previewAdd, previewRerun, rerun } from '../server/window-actions';
import { longSteps } from '../src/lib/build/mdp';
import { overviewRows, OVERVIEW_TEMPLATE } from '../src/lib/build/overview';
import { mdpFile, ownMdps, planProblems, systemsOf, upgradePlan, VARIANTS, variantName, withMdp, type BuildPlan, type MdpStage, type Science, type Systems } from '../src/lib/build/plan';
import { planSystem } from '../src/lib/build/steps';
import { apiServer, baseFolder as fakeBase, notMade, tmp } from './helpers';
import { builder, finished, ONE, opts, record, refused, S as DIR } from './umbrella-system';

const V3 = JSON.parse(readFileSync(new URL('./fixtures/build/build-plan-v3.json', import.meta.url), 'utf8')), US = new URL('./fixtures/build/us/10.us.1.mdp', import.meta.url);
/** With nothing made for 2 fs (8d R3; build-2fs.test.ts has those). */
const PLAN = notMade();
const systems = (...methods: string[]): Systems => ({ methods, saccharides: ['o111'], sequences: ['hhhhhhhh'], repeats: 0 });
const on = (p: BuildPlan, ...ids: string[]): BuildPlan => ({ ...p, stages: p.stages.map(s => ({ ...s, on: !ids.length || ids.includes(s.id) })) });
const files = (sc: Science, stage: MdpStage) => VARIANTS.map(v => mdpFile(sc, stage, v));
/** The test base folder with plain water, and one of its mdp files at 4 fs. */
const baseFolder = (...four: string[]) => { const b = fakeBase(); writeFileSync(join(b, 'ff/charmm36s-jul2022-prosECCo75.ff/tip3p.itp'), '; yours\n'); for (const f of four) slow(b, f); return b; };
const slow = (b: string, f: string, dt = '0.004') => appendFileSync(join(b, 'inputs', f), 'dt                      = ' + dt + '\n');
const at = (b: string, m: string) => join(b, 'solutions', m, 'o111/hhhhhhhh');
const said = (stage: string, method: string, file: string) => stage + ' of ' + method + ': ' + file + ' has a time step of 4 fs, which needs hydrogen masses (2 fs at most without them) · ' + (stage[0] === 'n' ? '' : 'make it for 2 fs or ') + 'choose a 2 fs file for it in files, or build it with hmr';
const go = async (b: string, p: BuildPlan, s: Systems, more: Parameters<typeof builder>[0] = {}) => (await builder(more).start(p, s, opts(b)).done).systems[0];

describe('the mdp file of a stage, by variant', () => {
  it('a version 3 plan reads the same files: awh\'s two, every other stage one for all four', () => {
    const p = upgradePlan(V3) as BuildPlan, mdp = V3.science.mdp;
    expect(p.version).toBe(4);
    expect(files(p.science, 'awh')).toEqual([mdp.awh, mdp.awh, mdp.awhHmr, mdp.awhHmr]);
    for (const k of ['min', 'nvt', 'npt', 'pull', 'walkers', 'us'] as const) expect([k, files(p.science, k)]).toEqual([k, Array(4).fill(mdp[k])]);
    expect(planProblems(V3)).toEqual([]);
    expect((upgradePlan({ ...V3, science: { ...V3.science, mdp: { ...mdp, awh: mdp.awhHmr } } }) as BuildPlan).science.mdpOwn).toEqual({});
  });
  it('one variant\'s own file changes its steps, and no other\'s', () => {
    const p = on(PLAN), q = { ...p, science: withMdp(p.science, 'pull', VARIANTS[1], 'pull_2fs.mdp') };
    const steps = (x: BuildPlan, m: string) => planSystem(x, systemsOf(systems(m))[0], { base: '/base' }).map(s => JSON.stringify([s.label, s.argv, s.reads]));
    for (const m of ['original', 'hmr', 'hmr+fast']) expect(steps(q, m)).toEqual(steps(p, m));
    expect(steps(q, 'fast').filter((s, i) => s !== steps(p, 'fast')[i])).toEqual([expect.stringMatching(/^\["grompp 8\.pull".*inputs\/pull_2fs\.mdp/)]);
    expect(ownMdps(q.science, 'pull')).toEqual(['fast water: pull_2fs.mdp']);
  });
  it('the same file for all four is the stage\'s own again', () => {
    const sc = VARIANTS.reduce((s, v) => withMdp(s, 'awh', v, 'mine.mdp'), PLAN.science);
    expect([sc.mdp.awh, sc.mdpOwn]).toEqual(['mine.mdp', {}]);
  });
  it.each([
    [{ original: { awh: '../x.mdp' } }, 'science value mdpOwn.original.awh is not an mdp file name in inputs/: "../x.mdp"'],
    [{ slow: { awh: 'x.mdp' } }, 'science value mdpOwn.slow is not the mdp files of a variant'],
    [{ fast: { sb: 'x.mdp' } }, 'science value mdpOwn.fast is not the mdp files of a variant'], [{ hmr: null }, 'science value mdpOwn.hmr is not the mdp files of a variant'],
  ])('a plan with %j is refused', (mdpOwn, why) => { expect(planProblems({ ...PLAN, science: { ...PLAN.science, mdpOwn } })).toEqual([why]); });
});

describe('a time step over 2 fs without hydrogen masses', () => {
  it('nvt to the windows, each by the file it reads; minimisation and the charge check take no step', () => {
    const [sys] = systemsOf(systems('original+6')), steps = planSystem(on(PLAN), sys), all = longSteps(sys, steps, false, p => (p.endsWith('/minim.mdp') ? 'integrator = steep\n' : '') + 'dt = 0.004\n');
    expect(all).toEqual([said('nvt', 'original+6', 'inputs/eq_nvt.mdp'), said('npt', 'original+6', 'inputs/eq_npt.mdp'), said('awh', 'original+6', 'inputs/awh.mdp'), said('pull', 'original+6', 'inputs/pull.mdp'), said('multiwalker', 'original+6', 'inputs/hmr_multi.mdp'), said('umbrella', 'original+6', 'inputs/10.us.1.mdp')]);
    expect(longSteps(sys, steps, true, () => 'dt = 0.004\n')).toEqual([]);
    for (const t of ['dt = 0.002\n', 'DT = 2e-3\n', '; dt = 0.004\n', '', 'dt = 0.001 ; 0.004\n']) expect([t, longSteps(sys, steps, false, () => t)]).toEqual([t, []]);
    for (const t of ['dt = 0.0025\n', 'Dt=0.004 # 4 fs with hmr\n', 'dt = 0.002\ndt = 0.004\n']) expect([t, longSteps(sys, steps, false, () => t)]).toEqual([t, expect.arrayContaining([expect.stringMatching(/^nvt of original\+6/)])]);
  });
  it('the page is told before the button, methods of a variant together, a repeat not named', () => {
    const b = baseFolder('pull.mdp', 'minim.mdp'), check = (s: Systems) => checkInputs(b, PLAN, s).timestep;
    expect(check({ ...systems('original+6', 'plain', 'fast+6', 'hmr+6', 'hmr+fast+6'), repeats: 1 })).toEqual([said('pull', 'original+6, plain', 'inputs/pull.mdp'), said('pull', 'fast+6', 'inputs/pull.mdp')]);
    expect(check(systems('hmr+6', 'hmr+fast+6'))).toEqual([]);
    // The files of a variant no system has are there for the table, and no fault of this build.
    expect(checkInputs(b, PLAN, systems('hmr+6')).mdps.find(r => r.path === 'inputs/awh.mdp')).toMatchObject({ stages: [], found: true });
  });
  it('POST /api/build/start refuses it, in words, with nothing written', async () => {
    const b = baseFolder('pull.mdp'), api = await apiServer();
    api.ctx.config.base = b; api.ctx.config.allow = [b];
    try {
      const r = await api.call<{ error: string }>('/api/build/start', { plan: PLAN, systems: systems('hmr+6', 'original+6') });
      expect([r.status, r.json.error, existsSync(join(b, 'solutions'))]).toEqual([409, said('pull', 'original+6', 'inputs/pull.mdp'), false]);
    } finally { await api.close(); }
  });
  it('a file edited since the build began: its step stops before grompp, and nothing of it is there', async () => {
    const b = baseFolder(), real = jobsExec(new Jobs(join(tmp('home'), 'jobs')));
    const s = await go(b, on(PLAN, 'sb', 'min', 'nvt'), systems('original+6'), { ...real, exec: x => { if (x.title.endsWith('mdrun 4.minim')) slow(b, 'eq_nvt.mdp'); return real.exec(x); } });
    expect([s.status, s.error]).toEqual(['failed', 'NVT · grompp 5.eqnvt: ' + said('nvt', 'original+6', 'inputs/eq_nvt.mdp')]);
    expect(existsSync(join(at(b, 'original+6'), '5.eqnvt/5.eqnvt.tpr'))).toBe(false);
    expect(readRecord(at(b, 'original+6'))!.steps.at(-1)).toMatchObject({ label: 'grompp 5.eqnvt', status: 'refused' });
    // Resumed with the file as it is, it is refused; put right, it goes on.
    const run = builder(), old = readRecord(at(b, 'original+6'))!.build;
    expect(() => run.retry(old, 'solutions/original+6/o111/hhhhhhhh', 'resume')).toThrow(/^no system/);
    expect(() => run.start(on(PLAN, 'sb', 'min', 'nvt'), systems('original+6'), opts(b))).toThrow(said('nvt', 'original+6', 'inputs/eq_nvt.mdp'));
    slow(b, 'eq_nvt.mdp', '0.001');
    expect((await run.start(on(PLAN, 'sb', 'min', 'nvt'), systems('original+6'), opts(b)).done).systems[0].status).toBe('built');
  });
  it('rebuilding one anew is refused before its folder moves', async () => {
    const b = baseFolder(), p = on(PLAN, 'sb', 'min', 'nvt'), real = jobsExec(new Jobs(join(tmp('home'), 'jobs')));
    const run = builder({ ...real, exec: x => { if (x.title.endsWith('mdrun 4.minim')) slow(b, 'eq_nvt.mdp'); return real.exec(x); } }), r = await run.start(p, systems('original+6'), opts(b)).done;
    for (const how of ['resume', 'rebuild'] as const) expect(() => run.retry(r.id, r.systems[0].dir, how)).toThrow(said('nvt', 'original+6', 'inputs/eq_nvt.mdp'));
    expect([existsSync(join(at(b, 'original+6'), 'build.json')), existsSync(join(at(b, 'original+6'), '../failed')), run.get(r.id)!.systems[0].retried]).toEqual([true, false, undefined]);
  });
  it('one that stopped before its hydrogen masses goes on: they are still to come, whatever its other steps have done', async () => {
    const b = baseFolder('eq_nvt.mdp'), p = on(PLAN, 'sb', 'min', 'nvt'), run = builder(), s = systems('hmr+6');
    process.env.FAKE_PYTHON_FAIL = 'hmr.py';
    try { expect((await run.start(p, s, opts(b)).done).systems[0]).toMatchObject({ status: 'failed', error: expect.stringMatching(/hydrogen masses/) }); } finally { delete process.env.FAKE_PYTHON_FAIL; }
    expect(checkInputs(b, p, s).timestep).toEqual([]);
    expect(previewChange(run, { folder: at(b, 'hmr+6'), plan: { ...p, science: { ...p.science, box: 8 } } }).stuck).toBeUndefined();
    expect((await run.start(p, s, opts(b)).done).systems[0]).toMatchObject({ status: 'built' });
  });
  it('one there that is left as it is, or that reads its own copies, isn\'t refused for a file it doesn\'t read', async () => {
    const b = baseFolder(), p = on(PLAN, 'sb', 'min', 'nvt'), more = on(PLAN, 'sb', 'min', 'nvt', 'npt'), root = at(b, 'mine');
    expect((await go(b, p, { ...systems('mine'), variants: { mine: { hmr: true, fast: false } } })).status).toBe('built');
    slow(b, 'eq_npt.mdp');
    // Built with the masses, asked without: left as it is, which its build says.
    expect(checkInputs(b, more, systems('mine')).timestep).toEqual([]);
    expect((await go(b, p, systems('original+6'))).status).toBe('built');
    expect(checkInputs(b, more, systems('original+6')).timestep).toEqual([said('npt', 'original+6', 'inputs/eq_npt.mdp')]);
    const own = 'solutions/original+6/o111/hhhhhhhh/inputs/eq_npt.mdp', rec = readRecord(at(b, 'original+6'))!;
    writeFileSync(join(b, own), 'dt = 0.002\n');
    writeJson(join(at(b, 'original+6'), 'build.json'), { ...rec, from: { 'inputs/eq_npt.mdp': own } });
    expect(checkInputs(b, more, systems('original+6')).timestep).toEqual([]);
    expect(existsSync(root)).toBe(true);
  });
  it('whether the masses are there is asked of the record: hmr in the name doesn\'t say it', async () => {
    const { b, base, at: window } = await light(), again = (why: 'same' | 'template') => ({ why }) as never;
    for (const why of ['same', 'template'] as const) {
      const words = why === 'same' ? /^umbrella of hmr\+fast\+6: 9\.us\/3\/9\.us\.mdp has a time step of 4 fs/ : /^umbrella of hmr\+fast\+6: inputs\/10\.us\.1\.mdp has a time step of 4 fs/;
      expect(() => previewRerun(b, window, again(why))).toThrow(words);
      await refused(base, () => rerun(b, window, again(why)), words);
    }
    expect(() => previewAdd(b, window, { at: 0.5, k: 1000 })).toThrow(/^umbrella of hmr\+fast\+6: inputs\/10\.us\.1\.mdp/);
    await refused(base, () => add(b, window, { at: 0.5, k: 1000 }), /^umbrella of hmr\+fast\+6: inputs\/10\.us\.1\.mdp/);
    // The same template at 2 fs is taken.
    writeFileSync(join(base, 'inputs/10.us.1.mdp'), readFileSync(US, 'utf8').replace(/^(dt\s*=\s*)0\.004/m, '$10.002'));
    expect((await rerun(b, window, again('template'))).moved).toMatch(/^9\.us\/replaced\/3_/);
  }, 60_000);
  it('changing a system here says it before anything moves', async () => {
    const b = baseFolder(), p = on(PLAN, 'sb', 'min', 'nvt'), run = builder();
    expect((await run.start(p, systems('original+6'), opts(b)).done).systems[0].status).toBe('built');
    slow(b, 'eq_nvt.mdp');
    const ask = { folder: at(b, 'original+6'), plan: { ...p, science: { ...p.science, box: 8 } } };
    expect(previewChange(run, ask).stuck).toBe(said('nvt', 'original+6', 'inputs/eq_nvt.mdp'));
    await expect(changeHere(run, ask, true)).rejects.toThrow(said('nvt', 'original+6', 'inputs/eq_nvt.mdp'));
    expect(existsSync(join(ask.folder, 'replaced'))).toBe(false);
    // A stage it hasn't done yet counts as well: the build would stop at it after the change.
    slow(b, 'eq_nvt.mdp', '0.001'); slow(b, 'eq_npt.mdp');
    expect(previewChange(run, { ...ask, plan: on(ask.plan, 'sb', 'min', 'nvt', 'npt') }).stuck).toBe(said('npt', 'original+6', 'inputs/eq_npt.mdp'));
  });
});

/** The eight windows prepared from your 4 fs template, in a system whose record says its hydrogen masses were never repartitioned. */
async function light(more: Parameters<typeof finished>[0] = {}, not: number[] = []) {
  const f = await finished(more, not), file = join(f.base, DIR, 'build.json'), rec: BuildRecord = record(f.base);
  writeJson(file, { ...rec, steps: rec.steps.filter(s => !s.label.startsWith('hydrogen masses')) });
  return f;
}
describe('a system built before the check (T459)', () => {
  it('is said in the overview and in progress; one with the masses isn\'t', async () => {
    const { base } = await light(), root = join(base, 'solutions'), words = 'umbrella: its run inputs have a time step of 4 fs, without hydrogen masses repartitioned: 2 fs at most';
    expect(overviewRows(listOverview(root, OVERVIEW_TEMPLATE, [base]), []).rows.map(r => r.long)).toEqual([[expect.stringMatching(/^pull: its run input has a time step of 4 fs/), words]]);
    expect(longIn(join(base, DIR), record(base).steps, '9.us/')).toEqual([words]);
    const heavy = await finished();
    expect(overviewRows(listOverview(join(heavy.base, 'solutions'), OVERVIEW_TEMPLATE, [heavy.base]), []).rows.map(r => r.long)).toEqual([[]]);
  }, 60_000);
  it('a folder gmx-cypher has no record of is never said to have no masses: that isn\'t known', async () => {
    const f = await light(), api = await apiServer();
    api.ctx.config.base = f.base; api.ctx.config.allow = [f.base]; api.ctx.config.python = new URL('./fake-python.mjs', import.meta.url).pathname;
    try {
      const p = record(f.base).plan; writeFileSync(join(f.base, DIR, 'build.json'), '{}');
      const { id } = (await api.call<{ id: string }>('/api/build/start', { plan: p, systems: ONE, ifExists: 'continue', onFailure: 'next' })).json;
      expect((await api.call('/api/build/runs/' + id + '/windows')).json.long).toEqual({});
    } finally { await api.close(); }
  }, 60_000);
  it('continued: nothing of it is done again, its submit line stays, and gmx-cypher doesn\'t submit it itself', async () => {
    const log = process.env.FAKE_QQ_LOG = join(tmp('qq'), 'log'), b = baseFolder(), p = on(PLAN, 'sb', 'min', 'nvt', 'npt', 'pull'), s0 = await go(b, p, systems('original+6')), root = at(b, 'original+6');
    expect([s0.status, s0.error, s0.submit.length]).toEqual(['cluster', undefined, 1]);
    // As one built before the check left it: a 4 fs run input, its qq script still to do.
    appendFileSync(join(root, '8.pull/8.pull_mdout.mdp'), 'dt                      = 0.004\n');
    const rec = readRecord(root)!;
    writeJson(join(root, 'build.json'), { ...rec, steps: rec.steps.filter(s => !(s.stage === 'pull' && s.label === 'qq script')) });
    const was = readFileSync(join(root, '8.pull/8.pull.tpr')), s = await go(b, p, systems('original+6'), { submit: () => ({ qq: new URL('./fake-qq.mjs', import.meta.url).pathname, queue: 'gpu' }) });
    expect([s.status, s.error, s.submit]).toEqual(['cluster', undefined, s0.submit]);
    expect(s.notes).toContain('pull: not submitted for you: pull: its run input has a time step of 4 fs, without hydrogen masses repartitioned: 2 fs at most');
    expect([existsSync(log), readFileSync(join(root, '8.pull/8.pull.tpr')).equals(was)]).toEqual([false, true]);
  }, 60_000);
});

describe('the umbrella template of each variant', () => {
  it('two of them are both checked, each by its name', () => {
    const b = baseFolder(), p = on(PLAN, 'sb', 'us'), own = { ...p, science: withMdp(p.science, 'us', VARIANTS[0], 'us_2fs.mdp') };
    copyFileSync(US, join(b, 'inputs/10.us.1.mdp')); cpSync(US, join(b, 'inputs/us_2fs.mdp'));
    const texts = (x: BuildPlan, ...m: string[]) => checkInputs(b, x, systems(...m)).umbrella!.checks.map(c => c.text), one = texts(p, 'original+6', 'hmr+6'), two = texts(own, 'original+6', 'hmr+6');
    expect(one.filter(t => t.includes('10.us.1.mdp')).length).toBeGreaterThan(0);
    for (const f of ['inputs/10.us.1.mdp', 'inputs/us_2fs.mdp']) expect([f, two.some(t => t.startsWith(f + ': pull-coord1-k'))]).toEqual([f, true]);
    expect(two.length).toBeGreaterThan(one.length);
    expect(VARIANTS.map(variantName)).toEqual(['original', 'fast water', 'hmr', 'hmr + fast water']);
  });
});
