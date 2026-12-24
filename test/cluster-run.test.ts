import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { Cluster } from '../server/cluster';
import { capture } from '../server/gmx';
import { DEFAULT_PLAN } from '../src/lib/build/plan';
import { apiServer, baseFolder, RUNNER, tmp } from './helpers';

// The cluster runner (R10a) with fakes that print your samples: qq jobs and gmx-eta -a, on this machine, one at a time.
const QQ = RUNNER + 'test/fake-qq.mjs', ETA = RUNNER + 'test/fake-gmx-eta.mjs';
const env = (k: string, v: string | undefined) => { if (v === undefined) delete process.env[k]; else process.env[k] = v; };
afterEach(() => { for (const k of ['FAKE_QQ_LOG', 'FAKE_QQ_SLOW', 'FAKE_QQ_FAIL', 'FAKE_QQ_OUT']) env(k, undefined); });
const log = () => { const f = join(tmp('qq'), 'log'); writeFileSync(f, ''); env('FAKE_QQ_LOG', f); return () => readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map(l => { const r = JSON.parse(l); delete r.cwd; return r; }); };

describe('reading the cluster (R10a)', () => {
  it('qq jobs and gmx-eta -a, parsed; qq drawn wide; gmx-eta kept with its path and SHA-256', async () => {
    const calls = log(), c = new Cluster(() => ({ qq: QQ, gmxEta: ETA }));
    const r = await c.read(false);
    expect(r.qq.ok && r.qq.table.jobs).toHaveLength(11);
    expect(r.qq).toMatchObject({ ok: true, path: QQ, args: ['jobs', '-e'] });
    expect(r.eta).toMatchObject({ ok: true, path: ETA, sha256: expect.stringMatching(/^[0-9a-f]{64}$/) });
    expect(r.eta.ok && r.eta.lines).toHaveLength(17);
    expect(calls()).toEqual([{ args: ['jobs', '-e'], columns: '250' }]);
  });

  it('"show finished" runs qq jobs -a; nothing else is ever run', async () => {
    const calls = log(), c = new Cluster(() => ({ qq: QQ, gmxEta: ETA }));
    expect((await c.read(true)).qq).toMatchObject({ ok: true, args: ['jobs', '-a'] });
    expect(calls().map(x => x.args)).toEqual([['jobs', '-a']]);
  });

  it('reads never overlap, and a recent one is reused', async () => {
    const calls = log(), c = new Cluster(() => ({ qq: QQ, gmxEta: ETA }));
    env('FAKE_QQ_SLOW', '300');
    const [a, b] = await Promise.all([c.read(false), c.read(false, 0)]);
    expect(a).toBe(b);
    expect(await c.read(false)).toBe(a);
    expect(calls()).toHaveLength(1);
    await c.read(false, 0);
    expect(calls()).toHaveLength(2);
    // The other list asked for during a read: run after it, never alongside, and never answered with it.
    const [now, finished] = await Promise.all([c.read(false, 0), c.read(true)]);
    expect([now.finished, finished.finished]).toEqual([false, true]);
    expect(calls().map(x => x.args)).toEqual([['jobs', '-e'], ['jobs', '-e'], ['jobs', '-e'], ['jobs', '-a']]);
  });

  it('the jobs now: qq jobs -e alone, begun after the call though a read is under way; the last list read follows it, the tab\'s own read stays', async () => {
    const out = join(tmp('qq'), 'out.txt'), calls = log(), c = new Cluster(() => ({ qq: QQ, gmxEta: ETA })), sample = readFileSync(RUNNER + 'test/fixtures/cluster-tools/qq-jobs-e.txt', 'utf8');
    writeFileSync(out, sample); env('FAKE_QQ_OUT', out); env('FAKE_QQ_SLOW', '300');
    const reading = c.read(false), asked = Date.now(), now = c.now();
    // The read under way began before the call: what it says is not taken for now's.
    const [tab, r] = await Promise.all([reading, now]);
    expect(Date.parse(tab.at)).toBeLessThanOrEqual(asked);
    expect(Date.parse(r.at)).toBeGreaterThanOrEqual(asked);
    expect(calls().map(x => x.args)).toEqual([['jobs', '-e'], ['jobs', '-e']]);
    expect([c.jobsRead!.at, c.last]).toEqual([r.at, tab]);
    // A read asked for meanwhile waits, and asks gmx-eta as ever.
    const later = c.now(), next = await c.read(false, 0);
    expect(next.eta.ok).toBe(true);
    expect(Date.parse(next.at)).toBeGreaterThanOrEqual(Date.parse((await later).at));
    env('FAKE_QQ_FAIL', '1');
    expect((await c.now()).qq).toMatchObject({ ok: false, error: expect.stringContaining('kinit') });
    expect(c.jobsRead!.at).toBe(next.at);
  });

  it('what went wrong, in words: not on PATH, its own message with the ticket hint, too slow', async () => {
    const missing = await new Cluster(() => ({ qq: 'qq-not-here', gmxEta: 'gmx-eta-not-here' })).read(false);
    expect(missing.qq).toEqual({ ok: false, error: 'qq-not-here is not on PATH: start gmx-cypher from a shell where qq jobs works (after kinit), or set its path in settings' });
    expect(missing.eta).toEqual({ ok: false, error: 'gmx-eta-not-here is not on PATH: the ETA column shows — (set its path in settings)' });
    env('FAKE_QQ_FAIL', '1');
    const failed = await new Cluster(() => ({ qq: QQ, gmxEta: ETA })).read(false);
    expect(failed.qq).toEqual({ ok: false, error: 'qq jobs -e failed (exit 1): fake qq (invented text): could not authenticate: no valid Kerberos ticket\nyour Kerberos ticket may have expired: run kinit in a terminal, then refresh' });
    // gmx-eta still ran: its column is filled even when qq failed.
    expect(failed.eta.ok).toBe(true);
  });

  it('a tool past its time is stopped with everything it started (review): no program left behind to overlap the next read', async () => {
    const dir = tmp('hang'), script = join(dir, 'hang.mjs'), pidFile = join(dir, 'child.pid');
    // Starts a child that holds the output open, as a tool calling ssh or cat might, then waits.
    writeFileSync(script, "import { spawn } from 'node:child_process'; import { writeFileSync } from 'node:fs';\n"
      + "const c = spawn('sleep', ['30'], { stdio: 'inherit' }); writeFileSync(" + JSON.stringify(pidFile) + ", String(c.pid)); setTimeout(() => {}, 30000);\n");
    const started = Date.now(), r = await capture(process.execPath, [script], { timeoutMs: 500, group: true });
    expect(r.timedOut).toBe(true);
    expect(Date.now() - started).toBeLessThan(5000);
    // Stopped, not running: gone, or a zombie nobody reaps in a container (Linux's /proc says which).
    const pid = Number(readFileSync(pidFile, 'utf8'));
    await new Promise(res => setTimeout(res, 200));
    let state = 'gone';
    try { state = /State:\s+(\S)/.exec(readFileSync('/proc/' + pid + '/status', 'utf8'))![1]; } catch { /* gone, or no /proc */ }
    expect(['gone', 'Z', 'X']).toContain(state);
  });

  it('the API: POST /api/cluster, and the tools set in settings (a name or a path, nothing a shell would read)', async () => {
    const s = await apiServer();
    s.ctx.config = { ...s.ctx.config, qq: QQ, gmxEta: ETA };
    const r = await s.call('/api/cluster', { finished: false });
    expect(r.status).toBe(200);
    expect(r.json.qq.table.counts).toEqual({ R: 9, Q: 2, 'Σ': 11 });
    const refused = { error: 'qq: qq (found on PATH), or the absolute path of a program that exists' };
    for (const qq of ['qq; rm -rf ~', 'rm', 'test/fake-qq.mjs', '/no/such/qq']) expect((await s.call('/api/config', { qq })).json).toEqual(refused);
    expect((await s.call('/api/config', { qq: 'qq' })).status).toBe(200);
    expect((await s.call('/api/config', { gmxEta: ETA })).status).toBe(200);
    await s.close();
  });
});

// From the cluster tab to analysis (R15, T169): your `qq jobs -e` sample, read twice, a job gone in between.
const E = readFileSync(RUNNER + 'test/fixtures/cluster-tools/qq-jobs-e.txt', 'utf8');
/** The sample without one job's row and the lines -e prints under it. */
const without = (key: string, text = E) => { const l = text.split('\n'), i = l.findIndex(x => x.includes(' ' + key + ' ')); return [...l.slice(0, i), ...l.slice(i + 5)].join('\n'); };
const PEP1 = '/storage/store1-shard/home/user2/project-a/systems/PEP1-POPC/5_md';

describe('a cluster job that ended (R15)', () => {
  it('is said with the input folder qq -e printed, once, and nothing is run but the reads', async () => {
    const out = join(tmp('qq'), 'out.txt'), calls = log(), c = new Cluster(() => ({ qq: QQ, gmxEta: ETA }));
    writeFileSync(out, E); env('FAKE_QQ_OUT', out);
    expect((await c.read(false)).ended).toEqual([]);
    writeFileSync(out, without('1523727'));
    const r = await c.read(false, 0);
    expect(r.ended).toEqual([{ key: '1523727', name: 'qq_loop_md+0001', word: 'no longer running', inputDir: PEP1, at: r.at }]);
    // Still gone at the next read: said once. Shown finished by qq jobs -a: finished.
    expect((await c.read(false, 0)).ended).toHaveLength(1);
    writeFileSync(out, without('1523727').replace(/│  R  1523728/, '│  F  1523728'));
    const all = await c.read(true, 0);
    expect(all.ended.map(e => [e.key, e.word])).toEqual([['1523728', 'finished'], ['1523727', 'no longer running']]);
    expect(calls().map(x => x.args)).toEqual([['jobs', '-e'], ['jobs', '-e'], ['jobs', '-e'], ['jobs', '-a']]);
  });

  it('a job that failed (X, T241): said failed, also once a list shows it so after it went', async () => {
    const out = join(tmp('qq'), 'out.txt'), c = new Cluster(() => ({ qq: QQ, gmxEta: ETA }));
    writeFileSync(out, E); env('FAKE_QQ_OUT', out);
    await c.read(false);
    // 1523728 goes from R to X; 1523727 leaves the list, then qq jobs -a shows it failed.
    writeFileSync(out, without('1523727').replace(/│  R  1523728/, '│  X  1523728'));
    expect((await c.read(false, 0)).ended.map(e => [e.key, e.word])).toEqual([['1523728', 'failed'], ['1523727', 'no longer running']]);
    writeFileSync(out, E.replace(/│  R  1523727/, '│  X  1523727').replace(/│  R  1523728/, '│  X  1523728'));
    expect((await c.read(true, 0)).ended.map(e => [e.key, e.word])).toEqual([['1523728', 'failed'], ['1523727', 'failed']]);
  });

  it('the API offers a batch only on a folder inside the allowed ones; any other is refused in words', async () => {
    const s = await apiServer(), sims = tmp('sims'), md = join(sims, 'PEP2-POPC', '5_md'), out = join(tmp('qq'), 'out.txt');
    mkdirSync(md, { recursive: true });
    s.ctx.config = { ...s.ctx.config, qq: QQ, gmxEta: ETA, allow: [sims] };
    // PEP2's folder is here, on this machine and allowed; PEP1's is not.
    const here = E.replace('/storage/store1-shard/home/user2/project-a/systems/PEP2-POPC/5_md', md);
    writeFileSync(out, here); env('FAKE_QQ_OUT', out);
    await s.call('/api/cluster', { finished: false, refresh: true });
    writeFileSync(out, without('1523728', without('1523727', here)));
    const r = await s.call('/api/cluster', { finished: false, refresh: true });
    const by = Object.fromEntries(r.json.ended.map((e: { key: string }) => [e.key, e]));
    expect(by['1523728']).toMatchObject({ word: 'no longer running', inputDir: md, offer: { root: realpathSync(md) } });
    expect(by['1523727']).toMatchObject({ inputDir: PEP1, offer: null, refused: expect.stringContaining('not offered: ') });
    // A job that failed (T241) is never offered, though its folder is allowed.
    writeFileSync(out, here.replace(/│  R  1523729/, '│  X  1523729'));
    const f = await s.call('/api/cluster', { finished: false, refresh: true });
    expect(f.json.ended.find((e: { key: string }) => e.key === '1523729')).toMatchObject({ word: 'failed', offer: null, refused: 'not offered: qq says the job failed' });
    await s.close();
  });
});

describe('a build\'s umbrella windows, for progress (R4b)', () => {
  it('GET /api/build/runs/<id>/windows: its rows and when qq jobs were last read; that read is the cluster tab\'s, none started here', async () => {
    const s = await apiServer(), base = baseFolder(), calls = log();
    await s.call('/api/config', { allow: [join(base, '..')], base, python: RUNNER + 'test/fake-python.mjs', buildWait: { every: 1, max: 5 } });
    s.ctx.config = { ...s.ctx.config, qq: QQ, gmxEta: ETA };
    await s.call('/api/build/start', { plan: DEFAULT_PLAN, systems: { methods: ['hmr+fast+6'], saccharides: ['o111'], sequences: ['hhhhhhhh'], repeats: 0 }, ifExists: 'continue', onFailure: 'next' });
    let run: { id: string; status: string; systems: { dir: string }[] } | undefined;
    for (const end = Date.now() + 30_000; Date.now() < end && (!run || run.status === 'running'); await new Promise(r => setTimeout(r, 50))) [run] = (await s.call('/api/build/runs')).json;
    expect((await s.call('/api/build/runs/' + run!.id + '/windows')).json).toEqual({ read: null, rows: [], long: { [run!.systems[0].dir]: [] } });
    expect(calls()).toEqual([]);
    const read = (await s.call('/api/cluster', { finished: false, refresh: true })).json;
    expect((await s.call('/api/build/runs/' + run!.id + '/windows')).json).toEqual({ read: read.at, rows: [], long: { [run!.systems[0].dir]: [] } });
    expect(calls().map(c => c.args)).toEqual([['jobs', '-e']]);
    expect((await s.call('/api/build/runs/nothing/windows')).status).toBe(404);
    await s.close();
  }, 60_000);
});
