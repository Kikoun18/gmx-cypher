// G1: continue never writes a new run input where a run already is. A stage's, a walker's or a window's folder that
// holds files no build wrote (a run's outputs, or qq's own), or whose job the cluster tab's last read has queued or
// running, stops the system in words before its first step, every file as it was. Fake tools, constructed runs.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { umbrellaRows } from '../server/build-report';
import { Builder, jobsExec, type BuildRecord } from '../server/build-run';
import type { ClusterRead } from '../server/cluster';
import { Jobs } from '../server/jobs';
import { stateOf } from '../src/lib/cluster';
import { DEFAULT_PLAN, type BuildPlan, type Window } from '../src/lib/build/plan';
import { baseFolder, FAKE_GMX, RUNNER, tmp } from './helpers';

const ONE = { methods: ['hmr+fast+6'], saccharides: ['o111'], sequences: ['hhhhhhhh'], repeats: 0 };
const S = 'solutions/hmr+fast+6/o111/hhhhhhhh', RUN = ['9.us.gro', '9.us.xtc', '9.us_pullf.xvg'];
const EIGHT: Window[] = [0.4, 0.6, 0.8, 1, 1.5, 2, 2.5, 3].map((at, i) => ({ n: i + 1, at, k: 1000 }));
const plan = (windows: Window[], stages: string[] = ['us'], walkers = DEFAULT_PLAN.science.walkers): BuildPlan => ({
  ...DEFAULT_PLAN, science: { ...DEFAULT_PLAN.science, walkers, umbrella: { windows, last: 9 } },
  stages: DEFAULT_PLAN.stages.map(s => ({ ...s, on: !['walkers', 'us'].includes(s.id) || stages.includes(s.id), tiles: s.tiles.map(t => ({ ...t, on: t.type !== 'glucose' })) })),
});
const opts = (base: string) => ({ base, ifExists: 'continue' as const, onFailure: 'next' as const });
function builder(more: Partial<ConstructorParameters<typeof Builder>[0]> = {}) {
  const home = tmp('home'), jobs = new Jobs(join(home, 'builds/jobs')), { exec, cancel } = jobsExec(jobs);
  return new Builder({ home, version: '0', exec, cancel, tools: () => ({ gmx: FAKE_GMX, python: RUNNER + 'test/fake-python.mjs' }), wait: { every: 20, max: 2000 }, ...more });
}
/** Every file under a system's folder with its SHA-256. */
function hashes(base: string): Record<string, string> {
  const root = join(base, S);
  return Object.fromEntries(readdirSync(root, { recursive: true, withFileTypes: true }).filter(e => e.isFile())
    .map(e => join(e.parentPath, e.name)).sort().map(p => [relative(root, p), createHash('sha256').update(readFileSync(p)).digest('hex')]));
}
const record = (base: string): BuildRecord => JSON.parse(readFileSync(join(base, S, 'build.json'), 'utf8'));
const put = (base: string, folder: string, names: string[]) => names.forEach(n => writeFileSync(join(base, S, folder, n), 'constructed: left by a run on the cluster\n'));
/** The cluster tab's last read, with one job in a step's folder (as qq prints it from the storage). */
const queued = (folder: string, letter: string): ClusterRead => ({ at: '2026-12-22T10:00:00.000Z', finished: false, ended: [], eta: { ok: true, path: '', sha256: '', lines: [], other: [] },
  qq: { ok: true, path: 'qq', args: ['jobs', '-e'], table: { jobs: [{ id: '1500135.robox', key: '1500135', state: stateOf(letter), inputDir: '/mnt/storage-brno12/home/x/' + S + '/' + folder }], other: [] } } } as unknown as ClusterRead);

/** A base folder whose system waits for the cluster, its windows (and walkers) prepared; built once per plan, copied for each test. */
const made = new Map<string, Promise<string>>();
async function prepared(p: BuildPlan): Promise<string> {
  const key = JSON.stringify(p);
  if (!made.has(key)) made.set(key, (async () => {
    const base = baseFolder(), b = builder();
    cpSync(new URL('./fixtures/build/us/10.us.1.mdp', import.meta.url), join(base, 'inputs/10.us.1.mdp'));
    writeFileSync(join(base, 'inputs/pull.mdp'), '; pull.mdp\ndt                      = 0.004\nnstxout-compressed      = 10000\n');
    await b.start(p, ONE, opts(base)).done;
    // The pull as the cluster leaves it: a pullx.xvg row every 2 ps over the notebook's span, its trajectory a placeholder.
    writeFileSync(join(base, S, '8.pull/pullx.xvg'), Array.from({ length: 15001 }, (_, i) => (2 * i).toFixed(1) + '\t' + (0.4 + (3.27 - 0.4) * i / 15000).toFixed(4)).join('\n') + '\n');
    put(base, '8.pull', ['8.pull.xtc', '8.pull.edr']);
    const s = (await b.start(p, ONE, opts(base)).done).systems[0];
    if (s.status !== 'cluster' || s.error) throw new Error('not prepared: ' + s.error);
    return base;
  })());
  return copied(await made.get(key)!);
}
async function copied(base: string): Promise<string> {
  const copy = tmp('held');
  cpSync(base, copy, { recursive: true, preserveTimestamps: true });
  return copy;
}
/** Continues a system with a plan, and checks that it stopped with every file as it was; its words. */
async function stopped(base: string, p: BuildPlan, more: Parameters<typeof builder>[0] = {}): Promise<string> {
  const was = hashes(base), run = await builder(more).start(p, ONE, opts(base)).done, s = run.systems[0];
  expect(s).toMatchObject({ status: 'failed', step: 0, steps: 0, submit: [] });
  expect(run.status).toBe('failed');
  expect(hashes(base)).toEqual(was);
  expect(s.error).toMatch(/^stopped before its first step, and nothing was changed: /);
  return s.error!;
}
const ADDED = [...EIGHT, { n: 9, at: 0.9, k: 1000 }], LAST = [...EIGHT, { n: 9, at: 3.2, k: 1000 }];
/** The eight windows, some of them with twice the force constant. */
const changed = (...n: number[]) => EIGHT.map(w => (n.includes(w.n) ? { ...w, k: 2000 } : w));
beforeAll(async () => { await Promise.all([prepared(plan(EIGHT)), prepared(plan(EIGHT, ['walkers', 'us']))]); }, 60_000);
afterEach(() => { delete process.env.FAKE_QQ_LOG; delete process.env.FAKE_GMX_FATAL; });

describe('continue, where windows already ran', () => {
  it('two windows changed: stopped, each folder named with what it was prepared for and what the plan asks', async () => {
    const base = await prepared(plan(EIGHT));
    put(base, '9.us/4', RUN); put(base, '9.us/5', RUN);
    expect((await stopped(base, plan(changed(4, 5, 6)))).split('\n')).toEqual([
      'stopped before its first step, and nothing was changed: the plan writes a new run input where a cluster job already ran, runs or waits',
      '9.us/4 holds 9.us.gro, 9.us.xtc, 9.us_pullf.xvg · prepared for 1 nm, k 1000 · the plan now asks for 1 nm, k 2000',
      '9.us/5 holds 9.us.gro, 9.us.xtc, 9.us_pullf.xvg · prepared for 1.5 nm, k 1000 · the plan now asks for 1.5 nm, k 2000',
      'the plan these were prepared with still continues, and so does it with windows added or taken out',
    ]);
  }, 60_000);

  it.each([
    ['a window added between', ADDED, 9],
    ['a window taken out', EIGHT.filter(w => w.n !== 3), null],
    ['another window\'s k changed, which didn\'t run', changed(2), 2],
  ])('%s: carried out, and every file of the windows that ran stays as it was (T376)', async (_, windows, n) => {
    const base = await prepared(plan(EIGHT));
    for (const w of EIGHT) if (w.n !== n) put(base, '9.us/' + w.n, RUN);
    const was = hashes(base), s = (await builder().start(plan(windows), ONE, opts(base)).done).systems[0], now = hashes(base);
    expect(s).toMatchObject({ status: 'cluster' });
    expect(s.error).toBeUndefined();
    for (const [p, h] of Object.entries(was)) if (p !== 'build.json' && !p.startsWith('9.us/' + n + '/')) expect([p, now[p]]).toEqual([p, h]);
    if (n) expect(existsSync(join(base, S, '9.us/' + n + '/9.us.tpr'))).toBe(true);
  }, 60_000);

  it('a window added after the last: it is prepared, and every file that was there stays as it was', async () => {
    const base = await prepared(plan(EIGHT));
    for (let n = 1; n <= 8; n++) put(base, '9.us/' + n, RUN);
    const was = hashes(base), s = (await builder().start(plan(LAST), ONE, opts(base)).done).systems[0];
    expect(s).toMatchObject({ status: 'cluster' });
    expect(s.notes.find(n => n.startsWith('continued'))).toMatch(/: window 9: its start frame, nearest 3\.2 nm · only window 9: the others stay as they are$/);
    const now = hashes(base);
    for (const [p, h] of Object.entries(was)) if (p !== 'build.json') expect([p, now[p]]).toEqual([p, h]);
    expect(existsSync(join(base, S, '9.us/9/9.us.tpr'))).toBe(true);
  }, 60_000);

  it('GROMACS\'s backups alone are no run: continued', async () => {
    const base = await prepared(plan(EIGHT));
    put(base, '9.us/6', ['#9.us.tpr.1#']);
    expect((await builder().start(plan(changed(6)), ONE, opts(base)).done).systems[0]).toMatchObject({ status: 'cluster' });
    expect(readFileSync(join(base, S, '9.us/6/9.us.mdp'), 'utf8')).toMatch(/^pull_coord1_k\s*= 2000\b/m);
  }, 60_000);

  it('a file of qq\'s alone, or an empty folder whose job is queued or running: stopped; a job that ended, or no read: continued', async () => {
    const base = await prepared(plan(EIGHT));
    expect((await stopped(base, plan(changed(5)), { jobs: () => queued('9.us/5', 'Q') })).split('\n')[1]).toMatch(/^9\.us\/5 holds qq job 1500135, queued as qq said at 2026-12-22 \d\d:\d\d · in \S+\/9\.us\/5 · prepared for 1\.5 nm, k 1000 · the plan now asks for 1\.5 nm, k 2000$/);
    expect(await stopped(base, plan(changed(8)), { jobs: () => queued('9.us/8', 'R') })).toContain('\n9.us/8 holds qq job 1500135, running as qq said at ');
    const finished = await prepared(plan(EIGHT));
    expect((await builder({ jobs: () => queued('9.us/5', 'F') }).start(plan(changed(5)), ONE, opts(finished)).done).systems[0].status).toBe('cluster');
    put(base, '9.us/5', ['hmr+fast+6_us_hhhhhhhh_5.qqinfo']);
    expect(await stopped(base, plan(changed(5)))).toContain('\n9.us/5 holds hmr+fast+6_us_hhhhhhhh_5.qqinfo · prepared for 1.5 nm');
  }, 60_000);

  it('a job of the same system in another folder of the cluster\'s: its folder is named, since only the end of it is compared', async () => {
    const base = await prepared(plan(EIGHT));
    expect(await stopped(base, plan(changed(5)), { jobs: () => queued('9.us/5', 'R') })).toContain(' · in /mnt/storage-brno12/home/x/' + S + '/9.us/5 · ');
  }, 60_000);

  it('files no job leaves (the system\'s hidden ones, gmx-cypher\'s own unfinished copy) are no run: continued', async () => {
    const base = await prepared(plan(EIGHT));
    put(base, '9.us/5', ['.DS_Store', '.nfs000001', '9.us.mdp.part']);
    expect((await builder().start(plan(changed(5)), ONE, opts(base)).done).systems[0]).toMatchObject({ status: 'cluster' });
  }, 60_000);

  it('a window whose start frame failed and was rebuilt from a neighbour\'s: its own plan continues after it ran; another centre takes the frame again', async () => {
    const base = await prepared(plan(EIGHT));
    process.env.FAKE_GMX_FATAL = '9/start.gro';
    const built = (await builder().start(plan(LAST), ONE, opts(base)).done).systems[0];
    delete process.env.FAKE_GMX_FATAL;
    expect(built).toMatchObject({ status: 'cluster', notes: expect.arrayContaining([expect.stringMatching(/^window 9 \(3\.2 nm\) rebuilt once from window 8's start/)]) });
    const moved = (await builder().start(plan([...EIGHT, { n: 9, at: 3.1, k: 1000 }]), ONE, opts(await copied(base))).done).systems[0];
    expect(moved.notes.find(n => n.startsWith('continued'))).toMatch(/: window 9: its start frame, nearest 3\.1 nm · only window 9: the others stay as they are$/);
    for (let n = 1; n <= 9; n++) put(base, '9.us/' + n, RUN);
    const was = hashes(base), s = (await builder().start(plan(LAST), ONE, opts(base)).done).systems[0], now = hashes(base);
    expect(s).toMatchObject({ status: 'cluster', notes: expect.arrayContaining(['every step was done before']) });
    for (const [p, h] of Object.entries(was)) if (p !== 'build.json') expect([p, now[p]]).toEqual([p, h]);
  }, 60_000);

  it('a file a step needs is gone from a window that ran: stopped, and the file named', async () => {
    const base = await prepared(plan(EIGHT));
    put(base, '9.us/2', RUN);
    unlinkSync(join(base, S, '9.us/2/start.gro'));
    const said = (await stopped(base, plan(EIGHT))).split('\n');
    expect(said[1]).toMatch(/^9\.us\/2 holds .* · prepared for 0\.6 nm, k 1000 · the plan now asks for the same$/);
    expect(said.at(-1)).toBe('9.us/2/start.gro, which a build wrote, is gone, so window 2 would be prepared again: put it back');
  }, 60_000);

  it('a run input an interrupted build left unrecorded is no run: the window is set aside and prepared again, as before', async () => {
    const base = await prepared(plan(EIGHT)), rec = record(base), at = rec.steps.findIndex(x => x.label === 'window 8: grompp');
    rec.steps = rec.steps.slice(0, at);
    for (const f of ['9.us.tpr', '9.us_mdout.mdp']) delete rec.files[S + '/9.us/8/' + f];
    writeFileSync(join(base, S, 'build.json'), JSON.stringify(rec));
    const s = (await builder().start(plan(EIGHT), ONE, opts(base)).done).systems[0];
    expect(s).toMatchObject({ status: 'cluster' });
    expect(s.notes.find(n => n.startsWith('window 8 ('))).toMatch(/rebuilt once from window 7's start/);
  }, 60_000);
});

describe('continue, where the walkers or the pull already ran', () => {
  const WALKERS = DEFAULT_PLAN.science.walkers;
  it('a walker added with a qq file in 9.multiwalker/ itself, or a run in one walker\'s folder: stopped, as they run as one job', async () => {
    const base = await prepared(plan(EIGHT, ['walkers', 'us'])), more = plan(EIGHT, ['walkers', 'us'], [...WALKERS, 3.2]);
    put(base, '9.multiwalker', ['hmr+fast+6_awh_multi_hhhhhhhh.qqinfo']);
    expect((await stopped(base, more)).split('\n')).toEqual([
      'stopped before its first step, and nothing was changed: the plan writes a new run input where a cluster job already ran, runs or waits',
      '9.multiwalker holds hmr+fast+6_awh_multi_hhhhhhhh.qqinfo · prepared for walkers at ' + WALKERS.join(', ') + ' nm · the plan now asks for walkers at ' + [...WALKERS, 3.2].join(', ') + ' nm',
      'the plan these were prepared with still continues',
    ]);
    rmSync(join(base, S, '9.multiwalker/hmr+fast+6_awh_multi_hhhhhhhh.qqinfo'));
    put(base, '9.multiwalker/3', ['9.multiwalker.xtc']);
    expect(await stopped(base, more)).toContain('\n9.multiwalker holds 3/9.multiwalker.xtc · ');
    rmSync(join(base, S, '9.multiwalker/3/9.multiwalker.xtc'));
    expect(await stopped(base, more, { jobs: () => queued('9.multiwalker', 'H') })).toContain('\n9.multiwalker holds qq job 1500135, queued as qq said at ');
  }, 60_000);

  it('the walkers turned on after a window ran: they are prepared, and the windows stay as they are (T376)', async () => {
    const base = await prepared(plan(EIGHT));
    put(base, '9.us/1', RUN);
    const was = hashes(base), s = (await builder().start(plan(EIGHT, ['walkers', 'us']), ONE, opts(base)).done).systems[0], now = hashes(base);
    expect(s).toMatchObject({ status: 'cluster' });
    for (const [p, h] of Object.entries(was)) if (p !== 'build.json') expect([p, now[p]]).toEqual([p, h]);
    expect(existsSync(join(base, S, '9.multiwalker/1/9.multiwalker.tpr'))).toBe(true);
  }, 60_000);

  it('the pull\'s run input gone after it ran: stopped', async () => {
    const base = await prepared(plan(EIGHT));
    put(base, '9.us/3', RUN);
    unlinkSync(join(base, S, '8.pull/8.pull.tpr'));
    const said = (await stopped(base, plan(EIGHT))).split('\n');
    // Every window starts from the pull, so one that ran is named too.
    expect(said[2]).toMatch(/^9\.us\/3 holds .* · the plan now asks for the same$/);
    expect(said[1]).toBe('8.pull holds 8.pull.edr, 8.pull.xtc, pullx.xvg · the plan prepares it again');
    expect(said.at(-1)).toMatch(/^8\.pull\/8\.pull\.tpr, which a build wrote, is gone/);
  }, 60_000);
});

describe('after a stop', () => {
  it('the system is as before: its windows shown as the record has them, nothing to resume or rebuild, and its own plan continues', async () => {
    const base = await prepared(plan(EIGHT)), b = builder(), was = record(base);
    put(base, '9.us/4', RUN);
    const run = await b.start(plan(changed(4)), ONE, opts(base)).done;
    expect(umbrellaRows(run, null)[0].windows.map(w => [w.at, w.state])).toEqual(EIGHT.map(w => [w.at, w.at === 1 ? 'done' : 'prepared']));
    for (const how of ['resume', 'rebuild'] as const) expect(() => b.retry(run.id, S, how)).toThrow(S + ' stopped before its first step, its folder as it was: nothing to resume or rebuild');
    expect(record(base)).toEqual(was);
    expect((await b.start(plan(EIGHT), ONE, opts(base)).done).systems[0]).toMatchObject({ status: 'cluster', notes: expect.arrayContaining(['every step was done before']) });
  }, 60_000);

  it('go on that stops does not take the system from the build it waits in', async () => {
    const base = await prepared(plan(EIGHT, ['walkers', 'us'])), b = builder();
    const waits = await b.start(plan(EIGHT, ['walkers', 'us']), ONE, opts(base)).done;
    put(base, '9.multiwalker', ['x.qqinfo']);
    unlinkSync(join(base, S, '9.multiwalker/1/start.gro'));
    expect((await b.goOn(waits.id, S).done).systems[0].error).toMatch(/^stopped before its first step/);
    expect(b.get(waits.id)!.systems[0]).toMatchObject({ status: 'cluster' });
    expect(b.get(waits.id)!.systems[0].wentOn).toBeUndefined();
  }, 60_000);
});

describe('submit them for me, on continue (G1)', () => {
  it('a window added is submitted, and no other; a script written again where a run or a job is, is not, and the note says so', async () => {
    const base = await prepared(plan(EIGHT)), log = join(tmp('qq'), 'log'), sh = (n: number) => join(base, S, '9.us/' + n + '/hmr+fast+6_us_hhhhhhhh_' + n + '.sh');
    put(base, '9.us/1', RUN);
    for (const n of [1, 7]) unlinkSync(sh(n));
    process.env.FAKE_QQ_LOG = log;
    const s = (await builder({ submit: () => ({ qq: RUNNER + 'test/fake-qq.mjs', queue: 'gpu' }), jobs: () => queued('9.us/7', 'Q') }).start(plan(ADDED), ONE, opts(base)).done).systems[0];
    expect(s).toMatchObject({ status: 'cluster' });
    expect(readFileSync(log, 'utf8').trim().split('\n').map(l => (JSON.parse(l) as { cwd: string }).cwd.split('/').pop())).toEqual(['9']);
    expect(s.notes).toEqual(expect.arrayContaining(['window 1: not submitted again: 9.us/1 holds 9.us.gro, 9.us.xtc, 9.us_pullf.xvg', 'window 9: qq job 1500135.robox.cluster.test submitted']));
    expect(s.notes.find(n => n.startsWith('window 7: not submitted'))).toMatch(/^window 7: not submitted again: 9\.us\/7 holds qq job 1500135, queued as qq said at /);
    expect(s.notes.filter(n => /submitted/.test(n))).toHaveLength(3);
    for (const n of [1, 7]) expect(existsSync(sh(n))).toBe(true);
  }, 60_000);
});
