// Building from the page (R5c): the server starts a build of the systems it is sent, in the base folder, one at a
// time, refuses what can't be built, and cancels a build's running step and every system after it. The page follows
// it by events; here the runs are read until the build ends. The fake gmx and python answer (R5b).
import { copyFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_PLAN } from '../src/lib/build/plan';
import { apiServer, baseFolder, RUNNER } from './helpers';

const SYSTEMS = { methods: ['hmr+fast+6'], saccharides: ['o111'], sequences: ['hhhhhhhh', 'cccccccc'], repeats: 0 };
const until = async <T>(f: () => Promise<T | undefined>, ms = 30_000): Promise<T> => {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise(r => setTimeout(r, 50))) { const v = await f(); if (v !== undefined) return v; }
  throw new Error('waited ' + ms + ' ms');
};

async function server() {
  const s = await apiServer(), base = baseFolder(), allowed = join(base, '..');
  return { s, base, ready: async () => s.call('/api/config', { allow: [allowed], base, python: RUNNER + 'test/fake-python.mjs', buildWait: { every: 1, max: 5 } }) };
}

describe('POST /api/build/start', () => {
  // The fake grompp's distance at start for every window, when a test sets it.
  afterEach(() => { delete process.env.FAKE_GMX_US_START; });
  it('refuses with no base folder, then builds every system, one at a time, and keeps the run', async () => {
    const { s, base, ready } = await server();
    const body = { plan: DEFAULT_PLAN, systems: SYSTEMS, ifExists: 'continue', onFailure: 'next' };
    expect(await s.call('/api/build/start', body)).toMatchObject({ status: 409, json: { error: 'no base folder: set it in settings → symbuilder' } });
    expect((await ready()).status).toBe(200);
    expect((await s.call('/api/build/start', { ...body, systems: { ...SYSTEMS, repeats: 99 } })).status).toBe(400);
    const started = await s.call('/api/build/start', body);
    expect(started.json).toMatchObject({ status: 'running', base, systems: [{ dir: 'solutions/hmr+fast+6/o111/hhhhhhhh' }, { dir: 'solutions/hmr+fast+6/o111/cccccccc', status: 'waiting' }] });
    expect(await s.call('/api/build/start', body)).toMatchObject({ status: 409, json: { error: 'a build is running: one at a time' } });
    const run = await until(async () => { const [r] = (await s.call('/api/build/runs')).json; return r.status !== 'running' ? r : undefined; });
    expect(run.systems.map((x: { status: string }) => x.status)).toEqual(['cluster', 'cluster']);
    expect(existsSync(join(base, 'solutions/hmr+fast+6/o111/cccccccc/8.pull/8.pull.tpr'))).toBe(true);
    // A step's log, from the build's own job list.
    const rec = JSON.parse(readFileSync(join(base, 'solutions/hmr+fast+6/o111/hhhhhhhh/build.json'), 'utf8'));
    const genion = rec.steps.find((x: { label: string }) => x.label === 'add salt').job;
    expect((await s.call('/api/build/jobs/' + genion + '/log')).json.text).toContain('Will try to add 30 NA_s ions and 30 CL_2s ions.');
    // mdrun's head comes with its log (T232): its number of steps, which a long run's tail no longer holds.
    const minim = rec.steps.find((x: { label: string }) => x.label === 'mdrun 4.minim').job;
    expect((await s.call('/api/build/jobs/' + minim + '/log?from=900000')).json).toMatchObject({ text: '', head: { kind: 'em', total: 5000, tolerance: 1000 } });
    expect((await s.call('/api/build/jobs/' + genion + '/log')).json.head).toBeNull();
    expect((await s.call('/api/jobs')).json).toEqual([]);
    await s.close();
  }, 60_000);

  it('cancel stops the running step\'s process group and every system after it', async () => {
    const { s, base, ready } = await server();
    await ready();
    process.env.FAKE_GMX_SLOW = '20000';
    try {
      const { json: run } = await s.call('/api/build/start', { plan: DEFAULT_PLAN, systems: SYSTEMS, ifExists: 'continue', onFailure: 'next' });
      await until(async () => { const [r] = (await s.call('/api/build/runs')).json; return r.systems[0].label === 'mdrun 4.minim' && r.systems[0].job ? r : undefined; });
      expect((await s.call('/api/build/runs/' + run.id + '/cancel', {})).status).toBe(200);
      // mdrun would sleep 20 s: the build ends long before, so the kill reached it (the review: not just the status).
      const t0 = Date.now();
      const done = await until(async () => { const [r] = (await s.call('/api/build/runs')).json; return r.status !== 'running' ? r : undefined; }, 8000);
      expect(Date.now() - t0).toBeLessThan(8000);
      expect(done).toMatchObject({ status: 'cancelled', systems: [{ status: 'cancelled', error: 'MIN · mdrun 4.minim: cancelled' }, { status: 'cancelled' }] });
      expect(existsSync(join(base, 'solutions/hmr+fast+6/o111/cccccccc'))).toBe(false);
      expect((await s.call('/api/build/runs/' + run.id + '/cancel', {})).status).toBe(409);
    } finally { delete process.env.FAKE_GMX_SLOW; }
    await s.close();
  }, 60_000);

  it('a retry says what it needs: resume or rebuild, of a failed system of a known build', async () => {
    const { s } = await server();
    expect((await s.call('/api/build/retry', { run: 'b1', dir: 'x', how: 'again' })).status).toBe(400);
    expect(await s.call('/api/build/retry', { run: 'b1', dir: 'solutions/m/c/q', how: 'resume' })).toMatchObject({ status: 409, json: { error: 'no system solutions/m/c/q in build b1' } });
    await s.close();
  });

  it('submits the cluster stages\' scripts when the setting says so, with qq\'s own answer (R7a, T206)', async () => {
    const { s, base, ready } = await server();
    await ready();
    const qq = RUNNER + 'test/fake-qq.mjs';
    expect((await s.call('/api/config', { qq, qqBuild: { profiles: { walkers: 'mc2022' }, submit: true, queue: 'gpu' } })))
      .toMatchObject({ status: 400, json: { error: 'walkers: the walkers run together with mdrun -multidir, which needs an MPI gmx (gmx_mpi): MetaCentrum · GROMACS 2022.3 plumed has gmx' } });
    expect((await s.call('/api/config', { qqBuild: { profiles: {}, submit: true, queue: 'gpu; rm' } })).status).toBe(400);
    expect((await s.call('/api/config', { qq, qqBuild: { profiles: { awh: 'mc2022' }, submit: true, queue: 'gpu' } })).json.config.qqBuild)
      .toEqual({ profiles: { min: 'mc2025', nvt: 'mc2025', npt: 'mc2025', awh: 'mc2022', pull: 'mc2025', walkers: 'lumi', us: 'mc2025' }, submit: true, queue: 'gpu' });
    await s.call('/api/build/start', { plan: DEFAULT_PLAN, systems: { ...SYSTEMS, sequences: ['hhhhhhhh'] }, ifExists: 'continue', onFailure: 'next' });
    const run = await until(async () => { const [r] = (await s.call('/api/build/runs')).json; return r.status !== 'running' ? r : undefined; });
    expect(run.systems[0].notes).toEqual(expect.arrayContaining(['awh: qq job 1500135.robox.cluster.test submitted', 'pull: qq job 1500135.robox.cluster.test submitted']));
    // awh's script is MetaCentrum 2022's, as set; the pull's 2025's.
    expect(readFileSync(join(base, 'scripts/awh/hmr+fast+6_awh_hhhhhhhh.sh'), 'utf8')).toContain('module add gromacs:2022.3-plumed');
    expect(readFileSync(join(base, 'scripts/pull/hmr+fast+6_pull_hhhhhhhh.sh'), 'utf8')).toContain('metamodule add gromacs/2025.4-cuda');
    await s.close();
  }, 60_000);

  it('with the umbrella windows on, a system waits for its pull, then prepares each window from the pull\'s frame nearest its centre (R3a, R3b)', async () => {
    const { s, base, ready } = await server();
    await ready();
    copyFileSync(new URL('./fixtures/build/us/10.us.1.mdp', import.meta.url), join(base, 'inputs/10.us.1.mdp'));
    // The pull's frame times come from its processed mdp: an .xtc frame every 10000 × 0.004 ps = 40 ps, from 0.
    writeFileSync(join(base, 'inputs/pull.mdp'), '; pull.mdp\ndt                      = 0.004\nnstxout-compressed      = 10000\n');
    const plan = { ...DEFAULT_PLAN, stages: DEFAULT_PLAN.stages.map(st => (st.id === 'us' ? { ...st, on: true } : st)) }, S = 'solutions/hmr+fast+6/o111/hhhhhhhh';
    const one = { ...SYSTEMS, sequences: ['hhhhhhhh'] }, ended = async () => until(async () => { const [r] = (await s.call('/api/build/runs')).json; return r.status !== 'running' ? r : undefined; });
    await s.call('/api/build/start', { plan, systems: one, ifExists: 'continue', onFailure: 'next' });
    const run = await ended();
    expect(run.systems[0]).toMatchObject({ status: 'cluster', notes: expect.arrayContaining(['waits for its pull: 8.pull/pullx.xvg']) });
    expect(run.systems[0].notes.filter((n: string) => n.startsWith('walker'))).toEqual([]);
    expect(existsSync(join(base, S, '9.us'))).toBe(false);
    // The pull has ended (a pullx.xvg constructed with the notebook's span, a row every 100 ps; a placeholder trajectory).
    writeFileSync(join(base, S, '8.pull/pullx.xvg'), Array.from({ length: 301 }, (_, i) => (100 * i) + '\t' + (0.64 + (3.27 - 0.64) * i / 300).toFixed(4)).join('\n') + '\n');
    writeFileSync(join(base, S, '8.pull/8.pull.xtc'), 'placeholder\n');
    await s.call('/api/build/start', { plan, systems: one, ifExists: 'continue', onFailure: 'next' });
    const again = await ended();
    const rec = JSON.parse(readFileSync(join(base, S, 'build.json'), 'utf8'));
    expect(again.systems[0].error).toBeUndefined();
    for (let n = 1; n <= 8; n++) for (const f of ['start.gro', '9.us.mdp', '9.us.tpr']) expect(existsSync(join(base, S, '9.us', String(n), f))).toBe(true);
    // Rows at both 100 ps and the .xtc's 40 ps: every 200 ps. Window 3's centre is 0.8 nm.
    expect(rec.windows).toHaveLength(8);
    expect(rec.windows.every((w: { time: number }) => w.time % 200 === 0)).toBe(true);
    expect(rec.windows[2]).toMatchObject({ window: 3, centre: 0.8, k: 1000, reference: 0.8, start: 0.8 });
    expect(Math.abs(rec.windows[2].pullx - 0.8)).toBeLessThan(0.01);
    const dump = rec.steps.find((x: { label: string }) => x.label === 'window 3: its start frame, nearest 0.8 nm');
    expect(dump.argv[dump.argv.indexOf('-dump') + 1]).toBe(String(rec.windows[2].time));
    expect(readFileSync(join(base, S, '9.us/3/9.us.mdp'), 'utf8')).toContain('pull_coord1_init        = 0.8 ; THE EQUILIBRIUM DISTANCE');
    // Window 1's centre, 0.4 nm, is below the pull's first distance: said, once. grompp's distance at start agrees.
    expect(again.systems[0].notes.filter((n: string) => n.startsWith('window '))).toEqual(['window 1 starts at 0.640 nm, 0.24 nm from its centre 0.4 nm']);
    // Nothing written outside the system's folder (and scripts/, which the windows don't use).
    expect(Object.keys(rec.files).every((f: string) => f.startsWith(S + '/') || f.startsWith('scripts/'))).toBe(true);
    await s.close();
  }, 60_000);

  it('a window whose grompp distance at start is far from its centre, though its pullx frame is near, says so (R3b)', async () => {
    const { s, base, ready } = await server();
    await ready();
    copyFileSync(new URL('./fixtures/build/us/10.us.1.mdp', import.meta.url), join(base, 'inputs/10.us.1.mdp'));
    writeFileSync(join(base, 'inputs/pull.mdp'), '; pull.mdp\ndt                      = 0.004\nnstxout-compressed      = 10000\n');
    const plan = { ...DEFAULT_PLAN, stages: DEFAULT_PLAN.stages.map(st => (st.id === 'us' ? { ...st, on: true } : st)) }, S = 'solutions/hmr+fast+6/o111/hhhhhhhh';
    const one = { ...SYSTEMS, sequences: ['hhhhhhhh'] }, ended = async () => until(async () => { const [r] = (await s.call('/api/build/runs')).json; return r.status !== 'running' ? r : undefined; });
    await s.call('/api/build/start', { plan, systems: one, ifExists: 'continue', onFailure: 'next' });
    await ended();
    writeFileSync(join(base, S, '8.pull/pullx.xvg'), Array.from({ length: 301 }, (_, i) => (100 * i) + '\t' + (0.64 + (3.27 - 0.64) * i / 300).toFixed(4)).join('\n') + '\n');
    writeFileSync(join(base, S, '8.pull/8.pull.xtc'), 'placeholder\n');
    // grompp reads 0.705 nm (the walker's real distance) from every window's start.gro.
    process.env.FAKE_GMX_US_START = '0.705';
    await s.call('/api/build/start', { plan, systems: one, ifExists: 'continue', onFailure: 'next' });
    const notes: string[] = (await ended()).systems[0].notes;
    expect(notes).toContain('window 2: grompp\'s distance at start is 0.705 nm, 0.105 nm from its centre 0.6 nm, though its frame in pullx.xvg is at 0.640 nm');
    // Window 1's frame was said far already; window 3's 0.705 nm is within 0.10 nm of 0.8.
    expect(notes.filter(n => /^window [13]: grompp/.test(n))).toEqual([]);
    await s.close();
  }, 60_000);

  it('a window whose grompp reference is not its centre fails in words; with every window failed, none can stand in (R3b)', async () => {
    const { s, base, ready } = await server();
    await ready();
    // pull-coord1-start = yes: grompp adds the distance at start (here the walker's real 0.705 nm) to each window's centre.
    writeFileSync(join(base, 'inputs/10.us.1.mdp'), readFileSync(new URL('./fixtures/build/us/10.us.1.mdp', import.meta.url), 'utf8').replace(/^pull_coord1_start(\s*)= no/m, 'pull_coord1_start$1= yes'));
    writeFileSync(join(base, 'inputs/pull.mdp'), '; pull.mdp\ndt                      = 0.004\nnstxout-compressed      = 10000\n');
    const plan = { ...DEFAULT_PLAN, stages: DEFAULT_PLAN.stages.map(st => (st.id === 'us' ? { ...st, on: true } : st)) }, S = 'solutions/hmr+fast+6/o111/hhhhhhhh';
    const one = { ...SYSTEMS, sequences: ['hhhhhhhh'] }, ended = async () => until(async () => { const [r] = (await s.call('/api/build/runs')).json; return r.status !== 'running' ? r : undefined; });
    await s.call('/api/build/start', { plan, systems: one, ifExists: 'continue', onFailure: 'next' });
    await ended();
    writeFileSync(join(base, S, '8.pull/pullx.xvg'), Array.from({ length: 301 }, (_, i) => (100 * i) + '\t' + (0.64 + (3.27 - 0.64) * i / 300).toFixed(4)).join('\n') + '\n');
    writeFileSync(join(base, S, '8.pull/8.pull.xtc'), 'placeholder\n');
    process.env.FAKE_GMX_US_START = '0.705';
    await s.call('/api/build/start', { plan, systems: one, ifExists: 'continue', onFailure: 'next' });
    const again = await ended();
    expect(again.systems[0].status).toBe('failed');
    expect(again.systems[0].error).toBe('US · window 1: grompp: grompp\'s reference at t=0 is 1.105 nm, not the window\'s centre 0.4 nm: with pull-coord1-start = yes grompp adds the distance at start to it; the template must set no · no working window to rebuild it from');
    await s.close();
  }, 60_000);

  it('go on, on a press: a system that waits for the cluster takes on what its plan has after the pull once its pull has ended (R7b, T247)', async () => {
    const { s, base, ready } = await server();
    await ready();
    const one = { ...SYSTEMS, sequences: ['hhhhhhhh'] }, S = 'solutions/hmr+fast+6/o111/hhhhhhhh';
    const walkers = { ...DEFAULT_PLAN, stages: DEFAULT_PLAN.stages.map(st => (st.id === 'walkers' ? { ...st, on: true } : st)) };
    const ended = async () => until(async () => { const [r] = (await s.call('/api/build/runs')).json; return r.status !== 'running' ? r : undefined; });
    const first = (await s.call('/api/build/start', { plan: walkers, systems: one, ifExists: 'continue', onFailure: 'next' })).json;
    expect(first.afterPull).toEqual(['walkers']);
    await ended();
    // The pull's outputs are not there yet: it goes on to wait for them.
    const waiting = (await s.call('/api/build/go-on', { run: first.id, dir: S })).json;
    expect((await ended()).systems[0]).toMatchObject({ status: 'cluster', notes: expect.arrayContaining(['waits for its pull: 8.pull/pullx.xvg']) });
    expect((await s.call('/api/build/go-on', { run: 'nope', dir: S })).status).toBe(409);
    // The cluster left them (a pullx.xvg constructed with the notebook's span; a placeholder trajectory).
    writeFileSync(join(base, S, '8.pull/pullx.xvg'), Array.from({ length: 301 }, (_, i) => (100 * i) + '\t' + (0.64 + (3.27 - 0.64) * i / 300).toFixed(4)).join('\n') + '\n');
    writeFileSync(join(base, S, '8.pull/8.pull.xtc'), 'placeholder\n');
    await s.call('/api/build/go-on', { run: waiting.id, dir: S });
    const done = await ended();
    expect(done.systems[0].submit.at(-1)).toBe('qq submit -q gpu ' + S + '/9.multiwalker/hmr+fast+6_awh_multi_hhhhhhhh.sh');
    expect(existsSync(join(base, S, '9.multiwalker/8/9.multiwalker.tpr'))).toBe(true);
    expect(existsSync(join(base, S, '9.us'))).toBe(false);
    expect((await s.call('/api/build/runs')).json.find((r: { id: string }) => r.id === first.id).systems[0].wentOn).toBe(waiting.id);
    await s.close();
  }, 60_000);

  it('go on with neither the walkers nor the windows on starts nothing and says so; with only the windows on, it prepares the windows (T247)', async () => {
    const { s, base, ready } = await server();
    await ready();
    copyFileSync(new URL('./fixtures/build/us/10.us.1.mdp', import.meta.url), join(base, 'inputs/10.us.1.mdp'));
    writeFileSync(join(base, 'inputs/pull.mdp'), '; pull.mdp\ndt                      = 0.004\nnstxout-compressed      = 10000\n');
    const one = { ...SYSTEMS, sequences: ['hhhhhhhh'] }, S = 'solutions/hmr+fast+6/o111/hhhhhhhh';
    const ended = async () => until(async () => { const [r] = (await s.call('/api/build/runs')).json; return r.status !== 'running' ? r : undefined; });
    // The default plan, as the notebook: the walkers and the windows off.
    const first = (await s.call('/api/build/start', { plan: DEFAULT_PLAN, systems: one, ifExists: 'continue', onFailure: 'next' })).json;
    expect(first.afterPull).toEqual([]);
    expect((await ended()).systems[0].status).toBe('cluster');
    writeFileSync(join(base, S, '8.pull/pullx.xvg'), Array.from({ length: 301 }, (_, i) => (100 * i) + '\t' + (0.64 + (3.27 - 0.64) * i / 300).toFixed(4)).join('\n') + '\n');
    writeFileSync(join(base, S, '8.pull/8.pull.xtc'), 'placeholder\n');
    expect(await s.call('/api/build/go-on', { run: first.id, dir: S })).toMatchObject({ status: 409, json: { error: S + ': its build plan has neither the walkers nor the umbrella windows on, so there is no stage after the pull to prepare' } });
    expect((await s.call('/api/build/runs')).json).toHaveLength(1);
    // Built again with the windows on (continued), then the pull ends: go on prepares the windows, not the walkers.
    const us = { ...DEFAULT_PLAN, stages: DEFAULT_PLAN.stages.map(st => (st.id === 'us' ? { ...st, on: true } : st)) };
    rmSync(join(base, S, '8.pull/pullx.xvg'));
    const second = (await s.call('/api/build/start', { plan: us, systems: one, ifExists: 'continue', onFailure: 'next' })).json;
    expect((await ended()).systems[0]).toMatchObject({ status: 'cluster', notes: expect.arrayContaining(['waits for its pull: 8.pull/pullx.xvg']) });
    writeFileSync(join(base, S, '8.pull/pullx.xvg'), Array.from({ length: 301 }, (_, i) => (100 * i) + '\t' + (0.64 + (3.27 - 0.64) * i / 300).toFixed(4)).join('\n') + '\n');
    const third = (await s.call('/api/build/go-on', { run: second.id, dir: S })).json;
    expect(third.afterPull).toEqual(['us']);
    const done = await ended();
    expect(done.systems[0].error).toBeUndefined();
    for (let n = 1; n <= 8; n++) expect(existsSync(join(base, S, '9.us', String(n), '9.us.tpr'))).toBe(true);
    expect(existsSync(join(base, S, '9.multiwalker'))).toBe(false);
    await s.close();
  }, 90_000);

  it('the wait for mdrun\'s .gro is a setting, checked', async () => {
    const { s } = await server();
    expect((await s.call('/api/config', { buildWait: { every: 0, max: 10 } })).status).toBe(400);
    expect((await s.call('/api/config', { buildWait: { every: 20, max: 10 } })).status).toBe(400);
    expect((await s.call('/api/config', { buildWait: { every: 10, max: 600 } })).json.config.buildWait).toEqual({ every: 10, max: 600 });
    await s.close();
  });
});

describe('the windows of a built system (8b R2, R4)', () => {
  it('GET /api/build/windows by a system\'s folder; POST /api/build/window/<action>: what it can\'t do in words, 400 for no question, 404 for no such action', async () => {
    const { s, base, ready } = await server(), dir = 'solutions/hmr+fast+6/o111/hhhhhhhh', at = { run: 'b0', dir, window: 3 };
    await ready();
    expect((await s.call('/api/build/windows?system=' + encodeURIComponent('/etc'))).status).toBe(403);
    const plan = { ...DEFAULT_PLAN, stages: DEFAULT_PLAN.stages.map(x => (x.id === 'us' ? { ...x, on: true } : x)) }, run = (await s.call('/api/build/start', { plan, systems: { ...SYSTEMS, sequences: ['hhhhhhhh'] }, ifExists: 'continue', onFailure: 'next' })).json.id;
    await until(async () => ((await s.call('/api/build/runs')).json[0].status !== 'running' ? true : undefined));
    expect((await s.call('/api/build/windows?system=' + encodeURIComponent(join(base, dir)))).json).toMatchObject({ run, read: null, rows: [{ dir, removed: [], sampled: null, windows: expect.arrayContaining([expect.objectContaining({ n: 3, state: 'missing', said: [] })]) }] });
    for (const action of ['preview', 'rerun']) for (const ask of [undefined, { why: 'because' }]) expect((await s.call('/api/build/window/' + action, { ...at, ask })).status).toBe(400);
    expect((await s.call('/api/build/window/add', at)).status).toBe(400);
    expect((await s.call('/api/build/window/take-out', at)).json.error).toMatch(/^this gmx-cypher doesn't know build b0: continue the system first/);
    expect(await s.call('/api/build/window/take-out', { ...at, run })).toMatchObject({ status: 409, json: { error: 'window 3 has no folder 9.us/3: continue the system to prepare it' } });
    expect(await s.call('/api/build/window/preview-add', { ...at, run, ask: { at: 0.8, k: 1000 } })).toMatchObject({ status: 409, json: { error: 'window 3 has the centre 0.8 nm already' } });
    for (const action of ['constructor', 'kill']) expect((await s.call('/api/build/window/' + action, at)).status).toBe(404);
  }, 60_000);
});
