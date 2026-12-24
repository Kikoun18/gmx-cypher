// An mdp made for 2 fs from a 4 fs file (8d R3): twice the steps and twice every output interval, so the same length and
// the same spacing in ps, and every other byte as it was. The 4 fs files are your 10.us.1.mdp and lines in your files' format.
import { appendFileSync, copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkInputs } from '../server/build-check';
import { longIn, readRecord, type BuildRecord } from '../server/build-run';
import { buildAgain, previewChange } from '../server/change-system';
import { add, previewAdd, previewRerun, rerun } from '../server/window-actions';
import { howBuilt, type BuiltRecord } from '../src/lib/build/howBuilt';
import { forTwoFs, longStep, longSteps, madeText } from '../src/lib/build/mdp';
import { DEFAULT_PLAN, FOR_2FS, madeFor2fs, mdpAsked, mdpFile, ownMdps, planProblems, systemsOf, upgradePlan, VARIANTS, withMdp, type BuildPlan, type MdpStage, type Systems } from '../src/lib/build/plan';
import { planSystem } from '../src/lib/build/steps';
import { windowMdp } from '../src/lib/build/text';
import { baseFolder as fakeBase, notMade } from './helpers';
import { builder, opts } from './umbrella-system';

const fixture = (f: string) => readFileSync(new URL('./fixtures/build/' + f, import.meta.url), 'utf8');
const US = fixture('us/10.us.1.mdp'), V3 = upgradePlan(JSON.parse(fixture('build-plan-v3.json'))) as BuildPlan;
const rows = (t: string) => forTwoFs(t).changes.map(c => [c.key, c.added ? 'not set: ' + c.was : c.was, c.now]);

describe('the 2 fs rule', () => {
  it('10.us.1.mdp: the table of the plan, and every other byte as it was', () => {
    const made = forTwoFs(US);
    expect(rows(US)).toEqual([['dt', '0.004', '0.002'], ['nsteps', '125000000', '250000000'], ['nstlog', '500000', '1000000'], ['nstxout-compressed', '500000', '1000000'], ['nstenergy', '500000', '1000000'], ['pull-nstxout', 'not set: 50', '100'], ['pull-nstfout', 'not set: 50', '100']]);
    expect(made.left).toEqual([['nstcalcenergy', '100'], ['nstlist', '20'], ['nsttcouple', '10'], ['nstpcouple', '10'], ['nstcomm', '100']].map(([key, value]) => ({ key, value })));
    expect(made.why).toBeUndefined();
    const was = US.split('\n'), now = made.text.split('\n');
    const other = was.flatMap((l, i) => (l === now[i] ? [] : [[l, now[i]]]));
    expect(other).toEqual([
      ['dt                      = 0.004', 'dt                      = 0.002'], ['nsteps \t\t\t= 125000000', 'nsteps \t\t\t= 250000000'], ['nstlog                  = 500000', 'nstlog                  = 1000000'],
      ['nstxout-compressed      = 500000', 'nstxout-compressed      = 1000000'], ['nstenergy               = 500000', 'nstenergy               = 1000000'],
      ['pull_coord1_k           = 1000 # FORCE CONSTANT, CAN BE CHANGED FOR DIFFERENT WINDOWS', 'pull_coord1_k           = 1000 ; FORCE CONSTANT, CAN BE CHANGED FOR DIFFERENT WINDOWS'],
      ['pull_coord1_init        = 0.5 # THE EQUILIBRIUM DISTANCE FOR THE UMBRELLA SAMPLING WINDOWS, DIFFERENT FOR DIFFERENT WINDOWS', 'pull_coord1_init        = 0.5 ; THE EQUILIBRIUM DISTANCE FOR THE UMBRELLA SAMPLING WINDOWS, DIFFERENT FOR DIFFERENT WINDOWS'],
      ...(was.at(-1) === '' ? [['', 'pull-nstxout = 100 ; GROMACS\'s 50 steps at 4 fs']] : []),
    ]);
    expect(now.slice(was.length)).toEqual([...(was.at(-1) === '' ? [] : ['pull-nstxout = 100 ; GROMACS\'s 50 steps at 4 fs']), 'pull-nstfout = 100 ; GROMACS\'s 50 steps at 4 fs', '']);
  });
  it('a window\'s own mdp has both changes in one text', () => {
    const w = windowMdp(forTwoFs(US).text, { at: 1.5, k: 2000 }, 'x');
    expect([/^pull_coord1_k .*/m, /^pull_coord1_init .*/m, /^nsteps.*/m].map(r => r.exec(w)![0])).toEqual([
      'pull_coord1_k           = 2000 ; FORCE CONSTANT, CAN BE CHANGED FOR DIFFERENT WINDOWS',
      'pull_coord1_init        = 1.5 ; THE EQUILIBRIUM DISTANCE FOR THE UMBRELLA SAMPLING WINDOWS, DIFFERENT FOR DIFFERENT WINDOWS', 'nsteps \t\t\t= 250000000']);
  });
  it('CRLF, capital letters, - and _, # and ; comments', () => {
    expect(forTwoFs('DT = 0.004 # 4 fs\r\nNsteps=10 ; ten\r\nNSTLOG = 5\r\nnst-energy = 7\r\nnstxout_compressed = 3;x\r\nnstenergy = 5').text)
      .toBe('DT = 0.002 ; 4 fs\r\nNsteps=20 ; ten\r\nNSTLOG = 10\r\nnst-energy = 7\r\nnstxout_compressed = 6;x\r\nnstenergy = 10\r\n'.replace(/\r\n$/, ''));
    expect(forTwoFs('dt = 0.004\r\nnstlog = 5').text).toBe('dt = 0.002\r\nnstlog = 10\r\nnstenergy = 2000 ; GROMACS\'s 1000 steps at 4 fs\r\n');
  });
  it('no dt (GROMACS\'s 1 fs), or 2 fs already: the same text, a # in it too', () => {
    for (const t of ['nsteps = 100 # x\nnstlog = 5\n', 'dt = 0.002 # x\nnsteps = 100\n', 'dt = 1e-3\n', '; dt = 0.004\n', '']) expect([t, forTwoFs(t)]).toEqual([t, { text: t, changes: [], left: [] }]);
  });
  it('a step that isn\'t whole 2 fs steps, or an interval that is no whole number, can\'t be made', () => {
    for (const dt of ['0.005', '0.0025', '0.003']) expect(forTwoFs('dt = ' + dt + '\nnsteps = 10\n')).toMatchObject({ changes: [], why: expect.stringMatching(/isn't a whole number of 2 fs steps/) });
    expect(rows('dt = 0.006\nnsteps = 10\nnstlog = 1\nnstenergy = 1\n').map(r => r[2])).toEqual(['0.002', '30', '3', '3']);
    expect(forTwoFs('dt = 0.004\nnsteps = 5e8\n').why).toBe('nsteps = 5e8 is not a whole number');
  });
  it('nsteps -1 and an interval of 0 stay', () => {
    expect(rows('dt = 0.004\nnsteps = -1\nnstxout = 0\nnstlog = 0\nnstenergy = 100\n')).toEqual([['dt', '0.004', '0.002'], ['nstenergy', '100', '200']]);
  });
  it('awh\'s two intervals, set and not set; awh-nsamples-update counts samples and stays', () => {
    const awh = 'dt = 0.004\nnstlog = 100\nnstenergy = 100\npull = yes\npull-nstxout = 10\npull-nstfout = 0\nawh = yes\n';
    expect(rows(awh + 'awh-nstout = 50000\nawh_nstsample = 100\nawh-nsamples-update = 10\n').slice(4)).toEqual([['awh-nstout', '50000', '100000'], ['awh-nstsample', '100', '200']]);
    expect(rows(awh).slice(4)).toEqual([['awh-nstout', 'not set: 100000', '200000'], ['awh-nstsample', 'not set: 10', '20']]);
    expect(forTwoFs(awh + 'awh-nsamples-update = 10\n')).toMatchObject({ left: [], text: expect.stringMatching(/^awh-nsamples-update = 10$/m) });
    // Neither is written out where awh or the pull is off.
    expect(rows('dt = 0.004\nnstlog = 1\nnstenergy = 1\npull = no\n').map(r => r[0])).toEqual(['dt', 'nstlog', 'nstenergy']);
  });
  it('a setting in steps that the rule doesn\'t know is listed, and left', () => {
    const t = 'dt = 0.004\nnstlog = 1\nnstenergy = 1\nnstdhdl = 50\nrot-nstrout = 100\ndelta-lambda = 1e-6\n';
    expect(forTwoFs(t)).toMatchObject({ left: [{ key: 'nstdhdl', value: '50' }, { key: 'rot-nstrout', value: '100' }, { key: 'delta-lambda', value: '1e-6' }], text: expect.stringContaining('nstdhdl = 50\nrot-nstrout = 100\ndelta-lambda = 1e-6\n') });
  });
  it('nstxtcout is nstxout-compressed\'s older name', () => { expect(rows('dt = 0.004\nnstlog = 1\nnstenergy = 1\nnstxtcout = 5\n').at(-1)).toEqual(['nstxtcout', '5', '10']); });
  it('in lines, for the record and the export', () => {
    expect(madeText(forTwoFs('dt = 0.004\nnstlog = 5\nnstlist = 20\n'))).toEqual(['dt 0.004 → 0.002', 'nstlog 5 → 10', 'nstenergy not set, GROMACS\'s 1000 → 2000', 'left as they are, counted in steps: nstlist 20']);
  });
});

const on = (p: BuildPlan, ...ids: string[]): BuildPlan => ({ ...p, stages: p.stages.map(s => ({ ...s, on: !ids.length || ids.includes(s.id) })) });
const systems = (...methods: string[]): Systems => ({ methods, saccharides: ['o111'], sequences: ['hhhhhhhh'], repeats: 0 });
/** The plan with nothing made for 2 fs. */
const PLAIN = on(notMade());
const [ORIG, FAST, HMR] = VARIANTS, STAGES4: MdpStage[] = ['awh', 'pull', 'walkers', 'us'];

describe('made for 2 fs, in a build plan', () => {
  it('a new plan has it for the pull, the walkers and the windows of the two without hydrogen masses; an older one for nothing', () => {
    const made = (p: BuildPlan) => VARIANTS.map(v => STAGES4.filter(s => madeFor2fs(mdpAsked(p.science, s, v))));
    expect(made(DEFAULT_PLAN)).toEqual([['pull', 'walkers', 'us'], ['pull', 'walkers', 'us'], [], []]);
    expect(made(V3)).toEqual([[], [], [], []]);
    expect([ORIG, HMR].map(v => mdpFile(DEFAULT_PLAN.science, 'pull', v))).toEqual(['pull.mdp', 'pull.mdp']);
    expect(ownMdps(DEFAULT_PLAN.science, 'pull')).toEqual(['original, fast water: pull.mdp made for 2 fs']);
  });
  it('it follows the stage\'s file; an own file is used instead, or made for 2 fs itself', () => {
    const sc = { ...DEFAULT_PLAN.science, mdp: { ...DEFAULT_PLAN.science.mdp, pull: 'slow.mdp' } };
    expect(VARIANTS.map(v => mdpAsked(sc, 'pull', v))).toEqual(['slow.mdp made for 2 fs', 'slow.mdp made for 2 fs', 'slow.mdp', 'slow.mdp']);
    const own = withMdp(sc, 'pull', ORIG, 'mine_2fs.mdp');
    expect(VARIANTS.map(v => mdpAsked(own, 'pull', v))).toEqual(['mine_2fs.mdp', 'slow.mdp made for 2 fs', 'slow.mdp', 'slow.mdp']);
    // The other one still follows the stage's file.
    expect(mdpAsked({ ...own, mdp: { ...own.mdp, pull: 'pull.mdp' } }, 'pull', FAST)).toBe('pull.mdp made for 2 fs');
    const awh = withMdp(sc, 'awh', FAST, 'awh.mdp' + FOR_2FS);
    expect([mdpAsked(awh, 'awh', FAST), mdpFile(awh, 'awh', FAST), mdpAsked(awh, 'awh', ORIG)]).toEqual(['awh.mdp made for 2 fs', 'awh.mdp', 'awh.mdp']);
    for (const s of [sc, own, awh]) expect(planProblems({ ...DEFAULT_PLAN, science: s })).toEqual([]);
  });
  it.each([
    [{ mdpOwn: { hmr: { pull: 'pull.mdp made for 2 fs' } } }, 'science value mdpOwn.hmr.pull is not an mdp file name in inputs/: "pull.mdp made for 2 fs"'],
    [{ mdpOwn: { fast: { nvt: 'eq_nvt.mdp made for 2 fs' } } }, 'science value mdpOwn.fast.nvt is not an mdp file name in inputs/: "eq_nvt.mdp made for 2 fs"'],
    [{ mdpOwn: { fast: { us: '../x.mdp made for 2 fs' } } }, 'science value mdpOwn.fast.us is not an mdp file name in inputs/: "../x.mdp made for 2 fs"'],
    [{ mdp: { ...DEFAULT_PLAN.science.mdp, pull: 'pull.mdp made for 2 fs' }, mdpOwn: {} }, 'science value mdp.pull is not an mdp file name in inputs/: "pull.mdp made for 2 fs"'],
  ])('only for those four stages without hydrogen masses, from a file name: %j is refused', (more, why) => { expect(planProblems({ ...DEFAULT_PLAN, science: { ...DEFAULT_PLAN.science, ...more } })).toEqual([why]); });
  it('a step before the stage\'s grompp writes it, in the stage\'s folder; with the masses every step is as it was', () => {
    const p = on({ ...DEFAULT_PLAN, science: withMdp(DEFAULT_PLAN.science, 'awh', ORIG, 'awh.mdp' + FOR_2FS) }), steps = (x: BuildPlan, m: string) => planSystem(x, systemsOf(systems(m))[0], { base: '/base' });
    const S = 'solutions/original/o111/hhhhhhhh', made = steps(p, 'original'), at = (label: string) => made.find(s => s.label === label)!;
    expect(made.filter(s => s.for2fs && s.make === 'mdp').map(s => [s.stage, s.label, s.cwd, s.argv, s.reads, s.writes])).toEqual([
      ['awh', 'mdp for 2 fs, from awh.mdp', S + '/7.awh', ['7.awh.mdp'], ['inputs/awh.mdp'], [S + '/7.awh/7.awh.mdp']], ['pull', 'mdp for 2 fs, from pull.mdp', S + '/8.pull', ['8.pull.mdp'], ['inputs/pull.mdp'], [S + '/8.pull/8.pull.mdp']],
      ['walkers', 'mdp for 2 fs, from hmr_multi.mdp', S + '/9.multiwalker', ['9.multiwalker.mdp'], ['inputs/hmr_multi.mdp'], [S + '/9.multiwalker/9.multiwalker.mdp']]]);
    for (const [label, f, read] of [['grompp 7.awh', '7.awh.mdp', '/7.awh/7.awh.mdp'], ['grompp 8.pull', '8.pull.mdp', '/8.pull/8.pull.mdp'], ['walker 1: grompp', '../9.multiwalker.mdp', '/9.multiwalker/9.multiwalker.mdp'], ['walker 8: grompp', '../9.multiwalker.mdp', '/9.multiwalker/9.multiwalker.mdp']])
      expect([label, at(label).argv.slice(0, 3), at(label).reads.filter(r => r.endsWith('.mdp'))]).toEqual([label, ['grompp', '-f', f], [S + read]]);
    expect(made.filter(s => s.make === 'us-mdp').map(s => s.for2fs)).toEqual(Array(8).fill(true));
    // Nothing else is another step than the same variant's as it was.
    const bare = (s: ReturnType<typeof steps>) => s.filter(x => x.make !== 'mdp').map(x => JSON.stringify([x.label, x.cwd, x.argv.map(a => a.replace(/^.*\//, ''))]).replace(/"(7\.awh|8\.pull|9\.multiwalker)\.mdp"/, '"*"').replace(/"(awh|pull|hmr_multi)\.mdp"/, '"*"'));
    expect(bare(made)).toEqual(bare(steps(PLAIN, 'original')));
    for (const m of ['hmr', 'hmr+fast']) expect(steps(p, m)).toEqual(steps(PLAIN, m));
  });
  it('the build\'s check: a 4 fs file stops nothing where it is made for 2 fs, one of 5 fs still does', () => {
    const [sys] = systemsOf(systems('original')), steps = planSystem(on(DEFAULT_PLAN), sys), stage = (t: string) => longSteps(sys, steps, false, () => t).map(x => x.split(' ')[0]);
    expect([stage('dt = 0.004\n'), stage('dt = 0.002\n')]).toEqual([['nvt', 'npt', 'awh'], []]);
    expect(longSteps(sys, steps, false, f => (f.endsWith('/pull.mdp') ? 'dt = 0.005\n' : ''))).toEqual(['pull of original: inputs/pull.mdp can\'t be made for 2 fs: its time step of 5 fs isn\'t a whole number of 2 fs steps · choose a 2 fs file for it in files, or build it with hmr']);
  });
});

/** The test base folder with plain water, whose pull, walkers' and windows' files are at 4 fs as yours are. */
const FOUR = 'dt                      = 0.004\nnsteps                  = 7500000\nnstlog                  = 5000 # every 20 ps\nnstenergy               = 5000\nnstxout-compressed      = 10000\n';
const baseFolder = () => {
  const b = fakeBase();
  writeFileSync(join(b, 'ff/charmm36s-jul2022-prosECCo75.ff/tip3p.itp'), '; yours\n');
  for (const f of ['pull.mdp', 'hmr_multi.mdp']) appendFileSync(join(b, 'inputs', f), FOUR);
  copyFileSync(new URL('./fixtures/build/us/10.us.1.mdp', import.meta.url), join(b, 'inputs/10.us.1.mdp'));
  return b;
};
const M = 'original+6', at = (b: string, m = M) => join(b, 'solutions', m, 'o111/hhhhhhhh'), rec = (b: string, m = M) => readRecord(at(b, m))!;
const go = async (b: string, p: BuildPlan, m = M) => (await builder().start(p, systems(m), opts(b)).done).systems[0];
const step = (r: BuildRecord, label: string) => r.steps.findLast(s => s.label.startsWith(label))!;

describe('a build without hydrogen masses, from 4 fs files', () => {
  const PULL = on(DEFAULT_PLAN, 'sb', 'min', 'nvt', 'npt', 'pull');
  it('the pull at 2 fs from its folder; the 4 fs file unchanged and kept; the changes in the record, the check and the export', async () => {
    const b = baseFolder(), was = readFileSync(join(b, 'inputs/pull.mdp'), 'utf8');
    expect(checkInputs(b, PULL, systems(M)).timestep).toEqual([]);
    const s = await go(b, PULL), r = rec(b), made = step(r, 'mdp for 2 fs');
    expect(s.status).toBe('cluster');
    expect(readFileSync(join(at(b), '8.pull/8.pull.mdp'), 'utf8')).toBe(forTwoFs(was).text);
    expect([readFileSync(join(b, 'inputs/pull.mdp'), 'utf8'), readFileSync(join(at(b), 'inputs/pull.mdp'), 'utf8')]).toEqual([was, was]);
    expect(made).toMatchObject({ program: 'write', argv: ['8.pull.mdp'], status: 'done', changes: madeText(forTwoFs(was)) });
    expect(made.changes).toContain('nsteps 7500000 → 15000000');
    expect(step(r, 'grompp 8.pull').argv.slice(0, 3)).toEqual(['grompp', '-f', '8.pull.mdp']);
    // GROMACS's own account of the run input: nothing is over 2 fs, so progress and the overview warn of nothing.
    expect(longStep(readFileSync(join(at(b), '8.pull/8.pull_mdout.mdp'), 'utf8'))).toBeNull();
    expect(longIn(at(b), r.steps)).toEqual([]);
    const text = howBuilt(r as BuiltRecord, '0');
    expect(text).toContain('the mdp of pull: pull.mdp made for 2 fs');
    expect(text).toMatch(/gmx-cypher wrote 8\.pull\.mdp\n[\s\S]{0,40}dt 0\.004 → 0\.002/);
  });
  it('a grompp that failed on it: the file put right is made for 2 fs again on continue', async () => {
    const b = baseFolder(), file = join(b, 'inputs/pull.mdp'), was = readFileSync(file, 'utf8');
    process.env.FAKE_GMX_FATAL = '8.pull.tpr';
    try { expect((await go(b, PULL)).status).toBe('failed'); } finally { delete process.env.FAKE_GMX_FATAL; }
    writeFileSync(file, was.replace('7500000', '5000000'));
    const s = await go(b, PULL);
    expect([s.status, s.notes.filter(n => n.startsWith('not applied'))]).toEqual(['cluster', []]);
    expect(readFileSync(join(at(b), '8.pull/8.pull.mdp'), 'utf8')).toMatch(/^nsteps +=  *10000000$/m);
  });
  it('one built before, or from its own file, is left as it was made: continued, compared, and built again', async () => {
    const b = baseFolder(), own = { ...PULL, science: withMdp(PULL.science, 'pull', ORIG, 'pull_2fs.mdp') };
    writeFileSync(join(b, 'inputs/pull_2fs.mdp'), forTwoFs(readFileSync(join(b, 'inputs/pull.mdp'), 'utf8')).text.replace('15000000', '16000000'));
    await go(b, own);
    expect(existsSync(join(at(b), '8.pull/8.pull.mdp'))).toBe(false);
    const steps = rec(b).steps.length, c = previewChange(builder(), { folder: at(b), plan: PULL });
    expect(c.differs).toEqual([{ what: 'the mdp of pull', was: 'pull_2fs.mdp', now: 'pull.mdp made for 2 fs · nsteps 16000000 → 15000000', step: 'pull: grompp 8.pull' }]);
    const s = await go(b, PULL);
    expect([s.status, rec(b).steps.length, existsSync(join(at(b), '8.pull/8.pull.mdp'))]).toEqual(['cluster', steps, false]);
    expect(s.notes).toContain('not applied to what was done before: the mdp of pull pull_2fs.mdp → pull.mdp made for 2 fs');
    expect(rec(b).plan.science.mdpOwn.original!.pull).toBe('pull_2fs.mdp');
    // The other way round, and once more.
    await go(b, PULL, 'fast+6');
    const d = previewChange(builder(), { folder: at(b, 'fast+6'), plan: { ...own, science: withMdp(own.science, 'pull', FAST, 'pull_2fs.mdp') } });
    expect([d.differs, d.stages.find(x => x.stage === 'pull')!.fate]).toEqual([[expect.objectContaining({ was: 'pull.mdp made for 2 fs', now: 'pull_2fs.mdp · nsteps 15000000 → 16000000' })], 'submit']);
    expect(previewChange(builder(), { folder: at(b, 'fast+6'), plan: PULL }).word).toBe('as the plan');
    await buildAgain(builder(), { folder: at(b, 'fast+6') }).done;
    expect(readFileSync(join(at(b, 'fast+6r'), '8.pull/8.pull.mdp'), 'utf8')).toBe(readFileSync(join(at(b, 'fast+6'), '8.pull/8.pull.mdp'), 'utf8'));
  });
  it('the walkers and the windows: one mdp for all walkers, each window\'s with both changes; one added, and one from the template edited since', async () => {
    const b = baseFolder(), p = on({ ...PULL, science: { ...PULL.science, walkers: [0.4, 1], umbrella: { windows: [{ n: 1, at: 0.4, k: 1000 }, { n: 2, at: 1, k: 500 }], last: 2 } } }, 'sb', 'min', 'nvt', 'npt', 'pull', 'walkers', 'us'), S = at(b), read = (f: string) => readFileSync(join(S, f), 'utf8');
    await go(b, p);
    writeFileSync(join(S, '8.pull/pullx.xvg'), Array.from({ length: 1501 }, (_, i) => (20 * i).toFixed(1) + '\t' + (0.4 + i / 1000).toFixed(4)).join('\n') + '\n');
    for (const f of ['8.pull.xtc', '8.pull.edr']) writeFileSync(join(S, '8.pull', f), 'constructed\n');
    const run = builder(), { run: r, done } = run.start(p, systems(M), opts(b)), s = (await done).systems[0], walkers = readFileSync(join(b, 'inputs/hmr_multi.mdp'), 'utf8');
    expect([s.status, s.error]).toEqual(['cluster', undefined]);
    expect(read('9.multiwalker/9.multiwalker.mdp')).toBe(forTwoFs(walkers).text);
    expect(rec(b).steps.filter(x => x.label.endsWith('grompp') && x.stage === 'walkers').map(x => x.argv.slice(0, 3).join(' '))).toEqual(Array(2).fill('grompp -f ../9.multiwalker.mdp'));
    const window = (k: number, init: number) => forTwoFs(US).text.replace(/^(pull_coord1_k +=) 1000/m, '$1 ' + k).replace(/^(pull_coord1_init +=) 0.5/m, '$1 ' + init);
    expect([read('9.us/1/9.us.mdp'), read('9.us/2/9.us.mdp')]).toEqual([window(1000, 0.4), window(500, 1)]);
    expect(step(rec(b), 'window 2: 9.us.mdp').changes).toEqual(madeText(forTwoFs(US)));
    // Said once for all windows, in progress and in the text of how it was built (these walkers' file has the pull's lines).
    const text = howBuilt(rec(b) as BuiltRecord, '0');
    expect(s.notes.filter(n => n.includes('made for 2 fs'))).toEqual(['pull.mdp', 'hmr_multi.mdp', '10.us.1.mdp'].map((f, i) => 'inputs/' + f + ' is made for 2 fs in ' + ['8.pull', '9.multiwalker', '9.us'][i] + '/: each line that changes is in export how it was built'));
    expect([text.match(/nsteps 125000000 → 250000000/g)!.length, text.match(/changed as in step \d+/g)!.length]).toEqual([1, 2]);
    // The pull's frames are as many ps apart as at 4 fs: 20000 steps of 2 fs.
    expect(rec(b).windows!.map(w => w.time)).toEqual([0, 12000]);
    // The window's own page, once its plan is this one.
    const where = { run: r.id, dir: 'solutions/' + M + '/o111/hhhhhhhh' };
    expect(previewAdd(run, where, { at: 0.7, k: 800 }).mdp).toEqual({ from: 'inputs/10.us.1.mdp made for 2 fs as it is now', differs: [] });
    const { window: n } = await add(run, where, { at: 0.7, k: 800 });
    expect(read('9.us/' + n + '/9.us.mdp')).toBe(window(800, 0.7));
    writeFileSync(join(b, 'inputs/10.us.1.mdp'), US.replace('= 125000000', '= 50000000'));
    expect(previewRerun(run, { ...where, window: 1 }, { why: 'template' }).mdp.changes).toEqual([{ key: 'nsteps', now: '250000000', then: '100000000' }]);
    await rerun(run, { ...where, window: 1 }, { why: 'template' }, true);
    expect(read('9.us/1/9.us.mdp')).toBe(window(1000, 0.4).replace('250000000', '100000000'));
    // Its own values: from the window's own mdp, at 2 fs already.
    await rerun(run, { ...where, window: 2 }, { why: 'values', k: 700 }, true);
    expect(read('9.us/2/9.us.mdp')).toBe(window(700, 1));
    writeFileSync(join(b, 'inputs/10.us.1.mdp'), US.replace('0.004', '0.005'));
    expect(() => previewRerun(run, { ...where, window: 1 }, { why: 'template' })).toThrow('inputs/10.us.1.mdp can\'t be made for 2 fs: its time step of 5 fs isn\'t a whole number of 2 fs steps');
  });
});
