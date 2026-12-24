// What the fresh-context review of batch 8b found, each with the sequence that showed it: a change made in another base
// folder, one that gmx-cypher stopped in the middle of, a system that couldn't be read any more, and what qq says.
// Fake tools; what a run left is constructed.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { umbrellaRows } from '../server/build-report';
import { readRecord } from '../server/build-run';
import { add, leaveOut, previewRerun, putBack, rerun, takeOut, Unanswered } from '../server/window-actions';
import type { ClusterRead } from '../server/cluster';
import type { BuildPlan } from '../src/lib/build/plan';
import { RUNNER, tmp } from './helpers';
import { builder, copied, finished, known, now, ONE, opts, PLAN, prepared, QQINFO, queued, record, refused, S, stamps, US } from './umbrella-system';

const text = (base: string, f: string) => readFileSync(join(base, S, f), 'utf8'), setting = (mdp: string, key: string) => new RegExp('^\\s*' + key + '\\s*=\\s*(\\S+)', 'm').exec(mdp)?.[1];
const template = (base: string, nsteps: number) => { const f = join(base, 'inputs/10.us.1.mdp'); writeFileSync(f, readFileSync(f, 'utf8').replace(/^(nsteps\s*=\s*)\d+/m, '$1' + nsteps)); };
const not = (was: Record<string, string>, is: Record<string, string>, but: RegExp) => [...new Set([...Object.keys(was), ...Object.keys(is)])].filter(p => was[p] !== is[p] && !but.test(p)).sort();
beforeAll(async () => { await prepared(PLAN); }, 60_000);
afterEach(() => { for (const k of ['FAKE_GMX_FATAL', 'FAKE_QQ_LOG']) delete process.env[k]; });

/** A finished system whose builder hangs in the step `at` names, as a gmx-cypher that is stopped there; and the next one, started on the same home. */
async function stopped(at: (args: string[], file: string) => boolean, more: Parameters<typeof known>[2] = {}) {
  const home = tmp('home'), inner = builder();
  let reached = () => {};
  const there = new Promise<void>(r => { reached = r; });
  const g = await finished({ home, ...more, exec: s => (at(s.args, s.file) ? (reached(), { id: 'hung', done: new Promise(() => {}) }) : inner.o.exec(s)) });
  return { ...g, there, next: () => builder({ home, jobsNow: now() }) };
}

describe('only the base folder of the page is changed', () => {
  it('a system whose build.json names a build of another base folder is refused, in both folders as it was', async () => {
    const { base, b } = await finished(), two = await copied(base), run = (await b.start(PLAN, ONE, opts(two)).done).id;
    cpSync(join(base, S), join(two, S), { recursive: true, preserveTimestamps: true });
    const was = stamps(base);
    await refused(two, () => takeOut(b, { run, dir: S, window: 5 }), /was made by a build in another base folder.*continue the system first/);
    await refused(two, () => rerun(b, { run, dir: S, window: 3 }, { why: 'same' }), /another base folder/);
    expect(stamps(base)).toEqual(was);
  }, 60_000);
});

describe('a change gmx-cypher was stopped in the middle of', () => {
  it('a rerun stopped in grompp: at the next start the window\'s own folder is back, whole, and what was half prepared is in 9.us/failed/', async () => {
    const g = await stopped(a => a[0] === 'grompp'), { base, at } = g, was = stamps(base), plan = record(base).plan;
    template(base, 1000);
    void rerun(g.b, at, { why: 'values', k: 2000 });
    await g.there;
    expect(existsSync(join(base, US, '3/9.us.gro'))).toBe(false);
    const b = g.next(), is = stamps(base), [half] = readdirSync(join(base, US, 'failed'));
    expect(not(was, is, /^(build\.json|9\.us\/failed\/)/)).toEqual([]);
    expect(half).toMatch(/^3_\d{8}_\d{6}$/);
    const rec = record(base);
    expect(rec.plan).toEqual(plan);
    expect(rec.changing).toBeUndefined();
    expect(rec.windowsChanged).toBeUndefined();
    expect(rec.files[US + '/3/9.us.tpr'].sha256).toBe(was['9.us/3/9.us.tpr'].split(' ')[0]);
    const said = 'window 3 was not rerun (k 1000 → 2000): gmx-cypher stopped in the middle, and its folder is back as it was';
    expect(rec.notes).toContain(said);
    expect(b.get(at.run)!.systems[0].notes).toContain(said);
    // A build continued finds nothing to do; and the window can be rerun.
    const again = await b.start(PLAN, ONE, opts(base)).done;
    expect(again.systems[0].notes).toContain('every step was done before');
    expect(not(is, stamps(base), /^build\.json$/)).toEqual([]);
    await rerun(b, { ...at, run: again.id }, { why: 'same' });
    expect(setting(text(base, '9.us/3/9.us.mdp'), 'nsteps')).toBe('125000000');
  }, 60_000);

  it('one added, stopped in grompp, is not a window of the system; a second start does nothing more', async () => {
    const g = await stopped(a => a[0] === 'grompp'), { base, at } = g, was = stamps(base);
    void add(g.b, at, { at: 1.25, k: 1000, mdp: 4 });
    await g.there;
    g.next();
    expect(not(was, stamps(base), /^(build\.json|9\.us\/failed\/)/)).toEqual([]);
    expect(record(base).plan.science.umbrella.windows.map(w => w.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(record(base).notes).toContain('window 10 was not added: gmx-cypher stopped in the middle');
    const is = stamps(base);
    g.next();
    expect(stamps(base)).toEqual(is);
  }, 60_000);

  it('one in whose half-prepared folder a job was started by hand since is not undone: nothing moves under a job', async () => {
    const g = await stopped(a => a[0] === 'grompp'), { base, at } = g;
    void rerun(g.b, at, { why: 'values', k: 2000 });
    await g.there;
    writeFileSync(join(base, US, '3/by-hand.qqinfo'), 'job_id: 1\njob_state: running\n');
    const is = stamps(base), b = g.next();
    expect(not(is, stamps(base), /^build\.json$/)).toEqual([]);
    await refused(base, () => takeOut(b, { ...at, window: 5 }), /window 3 was not finished, and could not be undone: its folder is whole in 9\.us\/replaced\/3_/);
    expect((await b.start(PLAN, ONE, opts(base)).done).systems[0]).toMatchObject({ status: 'failed', error: expect.stringMatching(/9\.us\/3 holds a qq job's files, by-hand\.qqinfo: it is not moved/) });
    expect(not(is, stamps(base), /^build\.json$/)).toEqual([]);
  }, 60_000);

  it('stopped before the folder moved, or its folder put back by hand: the record is the one it had', async () => {
    const g = await stopped(a => a[0] === 'grompp'), { base, at } = g, had = record(base);
    void rerun(g.b, at, { why: 'values', k: 2000 });
    await g.there;
    // As between the record's writing and the move: the folder is where it was, and nothing is in 9.us/replaced/.
    const [to] = readdirSync(join(base, US, 'replaced'));
    rmSync(join(base, US, '3'), { recursive: true });
    renameSync(join(base, US, 'replaced', to), join(base, US, '3'));
    expect(readRecord(join(base, S))!.plan).toEqual(had.plan);
    const row = umbrellaRows(g.next().get(at.run)!, null)[0].windows[2];
    expect(row).toMatchObject({ n: 3, k: 1000, state: 'done', said: [] });
    expect(record(base).changing).toBeUndefined();
  }, 60_000);

  it('stopped while the window was submitted: the change is made, and its folder stays, for its job may run there', async () => {
    const g = await stopped((_, file) => file.endsWith('fake-qq.mjs'), { submit: () => ({ qq: RUNNER + 'test/fake-qq.mjs', queue: 'short' }) }), { base, at } = g;
    void rerun(g.b, at, { why: 'values', k: 2000 });
    await g.there;
    const is = stamps(base);
    g.next();
    expect(not(is, stamps(base), /^build\.json$/)).toEqual([]);
    expect(record(base).plan.science.umbrella.windows[2]).toEqual({ n: 3, at: 0.8, k: 2000 });
  }, 60_000);

  it('a folder that could not be put back is, once you moved it, that run\'s again; and nothing is left of a change that was made', async () => {
    const { base, b, at } = await finished(), had = record(base).plan;
    writeFileSync(join(base, US, 'failed'), '');
    process.env.FAKE_GMX_FATAL = '3/9.us.tpr';
    await expect(rerun(b, at, { why: 'values', k: 2000 })).rejects.toThrow(/could not be put back.*it is whole in 9\.us\/replaced/s);
    delete process.env.FAKE_GMX_FATAL;
    // Until then no window of the system is changed.
    await refused(base, () => takeOut(b, { ...at, window: 5 }), /window 3 was not finished, and could not be undone/);
    const [to] = readdirSync(join(base, US, 'replaced'));
    rmSync(join(base, US, '3'), { recursive: true });
    renameSync(join(base, US, 'replaced', to), join(base, US, '3'));
    expect(umbrellaRows(b.get(at.run)!, null)[0].windows[2]).toMatchObject({ k: 1000, state: 'done', said: [] });
    unlinkSync(join(base, US, 'failed'));
    expect((await b.start(PLAN, ONE, opts(base)).done).systems[0]).toMatchObject({ status: 'cluster', notes: expect.arrayContaining(['every step was done before']) });
    expect(record(base).plan).toEqual(had);
    const run = b.list()[0].id;
    for (const does of [() => rerun(b, { ...at, run }, { why: 'same' }), () => takeOut(b, { ...at, run }), () => putBack(b, { ...at, run }), () => add(b, { run, dir: S }, { at: 1.25, k: 1000 })]) { await does(); expect(record(base).changing).toBeUndefined(); }
  }, 60_000);

  it('a window with an mdp of its own keeps it when its run input is gone and the system is continued; one from the template takes the template', async () => {
    const { base, b, at } = await finished();
    await rerun(b, at, { why: 'same' });
    await rerun(b, { ...at, window: 5 }, { why: 'values', k: 2000 });
    await rerun(b, { ...at, window: 6 }, { why: 'template' });
    await add(b, at, { at: 1.25, k: 1000, mdp: 4 });
    template(base, 1000);
    for (const n of [3, 5, 6, 10]) unlinkSync(join(base, US, n + '/9.us.tpr'));
    unlinkSync(join(base, US, '5/start.gro'));
    expect((await b.start(PLAN, ONE, opts(base)).done).systems[0].error).toBeUndefined();
    expect([3, 5, 6, 10].map(n => setting(text(base, '9.us/' + n + '/9.us.mdp'), 'nsteps'))).toEqual(['125000000', '125000000', '1000', '125000000']);
    expect([3, 5, 6, 10].every(n => existsSync(join(base, US, n + '/9.us.tpr')))).toBe(true);
    expect(setting(text(base, '9.us/5/9.us.mdp'), 'pull[-_]coord1[-_]k')).toBe('2000');
  }, 60_000);
});

describe('refused before anything moves', () => {
  it('a window put back when the system has 64', async () => {
    const { base, b, at } = await finished();
    await takeOut(b, { ...at, window: 8 });
    const rec = record(base), u = rec.plan.science.umbrella;
    u.windows.push(...Array.from({ length: 57 }, (_, i) => ({ n: 20 + i, at: 0.401 + i / 1000, k: 1000 }))); u.last = 80;
    writeFileSync(join(base, S, 'build.json'), JSON.stringify(rec));
    await refused(base, () => putBack(b, { ...at, window: 8 }), /at most 64 windows/);
    expect(readRecord(join(base, S))).not.toBeNull();
  }, 60_000);

  it('any change while the umbrella stage is off in the system\'s plan', async () => {
    const { base, b, at } = await finished(), off: BuildPlan = { ...PLAN, stages: PLAN.stages.map(s => (s.id === 'us' ? { ...s, on: false } : s)) };
    const run = (await b.start(off, ONE, opts(base)).done).id;
    for (const does of [() => rerun(b, { ...at, run }, { why: 'same' }), () => add(b, { run, dir: S }, { at: 1.25, k: 1000 }), () => takeOut(b, { ...at, run })]) await refused(base, does, /umbrella windows are off in its build plan/);
  }, 60_000);

  it('a job whose folder qq did not print, and an answer that is not a list of jobs: qq has not said that the window isn\'t running', async () => {
    let qq: unknown;
    const { base, b, at } = await finished({ jobsNow: async () => ({ ...(await now()()), qq } as ClusterRead) }), table = (jobs: unknown[], other: string[]) => ({ ok: true, path: 'qq', args: [], table: { jobs, other } });
    unlinkSync(join(base, US, '3', QQINFO));
    const job = { ...(queued('', 'R').qq as { table: { jobs: object[] } }).table.jobs[0], inputDir: null };
    for (const [q, words] of [[table([job], []), /qq gave no folder for its job 1500135/], [table([], ['ERROR    cannot connect to server']), /cannot connect to server/]] as const) {
      qq = q;
      await refused(base, () => rerun(b, at, { why: 'same' }), words);
      await expect(rerun(b, at, { why: 'same' })).rejects.toBeInstanceOf(Unanswered);
    }
    // What it prints when there is none, and nothing at all: qq writes that line to its log.
    qq = table([], ['INFO     No jobs found.']);
    await rerun(b, at, { why: 'same' });
    // Its folder's name has the second in it.
    await new Promise(r => setTimeout(r, 1100));
    qq = table([], []);
    await rerun(b, at, { why: 'same' });
  }, 60_000);

  it('a link in the window\'s folder that would lead nowhere from its new place; one that is absolute, or stays inside, moves along', async () => {
    const { base, b, at } = await finished(), xtc = join(base, US, '3/9.us.xtc');
    mkdirSync(join(base, 'big')); renameSync(xtc, join(base, 'big/3.xtc'));
    symlinkSync('../../../../../../big/3.xtc', xtc);
    await refused(base, () => rerun(b, at, { why: 'same' }), /9\.us\/3\/9\.us\.xtc is a link to \.\.\/.*would lead nowhere/);
    expect(() => previewRerun(b, at, { why: 'same' })).toThrow(/would lead nowhere/);
    await refused(base, () => takeOut(b, at), /would lead nowhere/);
    unlinkSync(xtc); symlinkSync(join(base, 'big/3.xtc'), xtc); symlinkSync('9.us.gro', join(base, US, '3/last.gro'));
    const { moved } = await rerun(b, at, { why: 'same' });
    expect([text(base, moved + '/9.us.xtc'), text(base, moved + '/last.gro')]).toEqual([readFileSync(join(base, 'big/3.xtc'), 'utf8'), text(base, moved + '/9.us.gro')]);
  }, 60_000);

  it('an mdp whose k is not the window\'s: it was edited since, and build.json would say another k than it runs with', async () => {
    const { base, b, at } = await finished(), f = join(base, US, '3/9.us.mdp');
    writeFileSync(f, readFileSync(f, 'utf8').replace(/^(pull[-_]coord1[-_]k\s*=\s*)\S+/m, '$11500'));
    for (const ask of [{ why: 'same' }, { why: 'start', from: 'pull' }] as const) await refused(base, () => rerun(b, at, ask), /9\.us\/3\/9\.us\.mdp has the centre 0\.8 nm and k 1500, not window 3's 0\.8 nm and k 1000.*with another k or centre/);
    await rerun(b, at, { why: 'values', at: 0.8, k: 1500 });
    expect([record(base).plan.science.umbrella.windows[2].k, setting(text(base, '9.us/3/9.us.mdp'), 'pull[-_]coord1[-_]k')]).toEqual([1500, '1500']);
  }, 60_000);

  it('a folder to put back that build.json names outside 9.us/removed/', async () => {
    const { base, b, at } = await finished();
    await takeOut(b, at);
    mkdirSync(join(base, 'solutions/other'));
    const rec = record(base);
    rec.moved!.at(-1)!.to = US + '/removed/../../../../../other';
    writeFileSync(join(base, S, 'build.json'), JSON.stringify(rec));
    await refused(base, () => putBack(b, at), /window 3 is not taken out/);
    expect(existsSync(join(base, 'solutions/other'))).toBe(true);
  }, 60_000);
});

describe('what the page says', () => {
  it('a window that failed on the cluster and was rerun is prepared: the job that failed ran in the folder that was moved', async () => {
    const { base, b, at } = await finished({}, [3]), ended = (when: string) => ({ ...queued('', 'R'), qq: { ok: false, error: '' }, ended: [{ key: '1500135', name: '', word: 'failed', inputDir: '/x/' + US + '/3', at: when }] } as unknown as ClusterRead);
    const state = (r: ClusterRead) => umbrellaRows(b.get(at.run)!, r)[0].windows[2].state, before = new Date().toISOString();
    expect(state(ended(before))).toBe('failed');
    // Taken out and put back, it is the folder of that job still.
    await takeOut(b, at); await putBack(b, at);
    expect(state(ended(before))).toBe('failed');
    await new Promise(r => setTimeout(r, 15));
    await rerun(b, at, { why: 'same' });
    expect([state(ended(before)), state(ended(new Date(Date.now() + 1000).toISOString()))]).toEqual(['prepared', 'failed']);
    expect(existsSync(join(base, US, '3/9.us.gro'))).toBe(false);
  }, 60_000);

  it('a window not submitted for you is said with why', async () => {
    process.env.FAKE_QQ_LOG = join(tmp('qq'), 'log'); writeFileSync(process.env.FAKE_QQ_LOG, '');
    const { b, at } = await finished({ submit: () => ({ qq: RUNNER + 'test/fake-qq.mjs', queue: 'short' }), jobs: () => queued('9.us/3', 'R'), jobsNow: async () => ({ ...(await now()()), qq: { ok: false as const, error: 'no ticket' } }) });
    expect((await rerun(b, at, { why: 'same' }, true)).submitted).toMatch(/^window 3: not submitted again: 9\.us\/3 holds qq job 1500135, running/);
    expect(readFileSync(process.env.FAKE_QQ_LOG, 'utf8')).toBe('');
  }, 60_000);

  it('a window left out before 8b\'s review, a number alone, is still left out', async () => {
    const { base, b, at } = await finished();
    await leaveOut(b, { ...at, window: 6 });
    const rec = record(base) as unknown as { whamWithout: unknown };
    rec.whamWithout = [6];
    writeFileSync(join(base, S, 'build.json'), JSON.stringify(rec));
    expect(umbrellaRows(b.get(at.run)!, null)[0].windows.filter(w => w.leftOut).map(w => w.n)).toEqual([6]);
    await putBack(b, { ...at, window: 6 });
    expect(record(base).whamWithout).toEqual([]);
  }, 60_000);
});
