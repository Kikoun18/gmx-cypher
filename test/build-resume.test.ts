// Failures, retries, repeats and resume (R6), with the fake tools: the notebook's real AWH box error stops a system
// with its hint; resume continues it in its folder at the step that stopped, nothing before rewritten; rebuild moves
// the folder to failed/<sequence>_<stamp>/ with FAILED.txt and builds anew; a folder that exists is continued (if a
// gmx-cypher build made it), skipped, or built beside as a repeat; a walker whose grompp fails (walker 8's real
// pbcatom error) is set aside and rebuilt once from the nearest working walker, and an umbrella window the same way.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { umbrellaRows, stamp } from '../server/build-report';
import { Builder, jobsExec, type BuildRecord } from '../server/build-run';
import { Cluster } from '../server/cluster';
import { Jobs } from '../server/jobs';
import { DEFAULT_PLAN, type BuildPlan, type Umbrella } from '../src/lib/build/plan';
import { whamOffer } from '../src/lib/build/analyse';
import { addWindow, leaveOut, windowsInOrder } from '../src/lib/build/windows';
import { findWindows } from '../server/wham';
import { baseFolder, FAKE_GMX, RUNNER, tmp } from './helpers';

const ONE = { methods: ['hmr+fast+6'], saccharides: ['o111'], sequences: ['hhhhhhhh'], repeats: 0 };
const S = 'solutions/hmr+fast+6/o111/hhhhhhhh';
const hash = (p: string) => createHash('sha256').update(readFileSync(p)).digest('hex');
const opts = (base: string, ifExists: 'continue' | 'skip' | 'repeat' = 'continue') => ({ base, ifExists, onFailure: 'next' as const });

function builder(more: Partial<ConstructorParameters<typeof Builder>[0]> = {}) {
  const home = tmp('home'), jobs = new Jobs(join(home, 'builds/jobs')), { exec, cancel } = jobsExec(jobs);
  return new Builder({ home, version: '0', exec, cancel, tools: () => ({ gmx: FAKE_GMX, python: RUNNER + 'test/fake-python.mjs' }), wait: { every: 20, max: 2000 }, ...more });
}
/** The fake grompp fails for this output until the marker file exists (it makes it at the first failure). */
function failOnce(output: string) { process.env.FAKE_GMX_FATAL = output; process.env.FAKE_GMX_FATAL_ONCE = join(tmp('once'), 'failed'); }
afterEach(() => { delete process.env.FAKE_GMX_FATAL; delete process.env.FAKE_GMX_FATAL_ONCE; delete process.env.FAKE_QQ_LOG; delete process.env.FAKE_QQ_OUT; delete process.env.FAKE_QQ_FAIL; });

describe('a failed system, again', () => {
  it('stops with the AWH box error and its hint; resume continues at that step, nothing before it rewritten', async () => {
    const base = baseFolder(), b = builder();
    failOnce('7.awh.tpr');
    const first = await b.start(DEFAULT_PLAN, ONE, opts(base)).done;
    expect(first.systems[0]).toMatchObject({ status: 'failed', error: expect.stringMatching(/^AWH · grompp 7\.awh: Fatal error:\nDistance between pull groups/) });
    expect(first.systems[0].notes.at(-1)).toMatch(/^hint: the pull groups are farther apart than 0\.49 times the box: set pull-pbc-ref-prev-step-com = yes/);
    const salted = hash(join(base, S, '3.salted.gro')), top = hash(join(base, S, 'hhhhhhhh.top'));
    const again = b.retry(first.id, S, 'resume');
    expect(() => b.retry(first.id, S, 'resume')).toThrow(/was taken again by build b\w+: retry that one/);
    const second = await again.done;
    expect(second.systems[0]).toMatchObject({ status: 'cluster', attempt: 2 });
    // It keeps its earlier notes (the ions), then says where it continued.
    expect(second.systems[0].notes[0]).toBe('net charge 0.00 e: 30 NA_s and 30 CL_2s');
    expect(second.systems[0].notes.find(n => n.startsWith('continued'))).toMatch(/^continued at step \d+ of \d+: grompp 7\.awh$/);
    expect(b.get(first.id)!.systems[0].retried).toBe(second.id);
    expect([hash(join(base, S, '3.salted.gro')), hash(join(base, S, 'hhhhhhhh.top'))]).toEqual([salted, top]);
    const rec: BuildRecord = JSON.parse(readFileSync(join(base, S, 'build.json'), 'utf8'));
    expect(rec.build).toBe(second.id);
    expect(rec.steps.filter(x => x.label === 'grompp 7.awh').map(x => x.status)).toEqual(['failed', 'done']);
    expect(existsSync(join(base, S, '8.pull/8.pull.tpr'))).toBe(true);
    expect(() => b.retry(second.id, S, 'resume')).toThrow('only a failed or cancelled system is retried');
  }, 60_000);

  it('rebuild moves the folder to failed/ with FAILED.txt, never deleting it, and builds anew', async () => {
    const base = baseFolder(), b = builder();
    failOnce('7.awh.tpr');
    const first = await b.start(DEFAULT_PLAN, ONE, opts(base)).done;
    const second = await b.retry(first.id, S, 'rebuild').done;
    expect(second.systems[0]).toMatchObject({ status: 'cluster', attempt: 2, notes: expect.arrayContaining(['the failed folder was moved to solutions/hmr+fast+6/o111/failed/']) });
    const [moved] = readdirSync(join(base, 'solutions/hmr+fast+6/o111/failed'));
    expect(moved).toMatch(/^hhhhhhhh_\d{8}_\d{6}$/);
    const failed = join(base, 'solutions/hmr+fast+6/o111/failed', moved);
    expect(readFileSync(join(failed, 'FAILED.txt'), 'utf8')).toMatch(/^AWH · grompp 7\.awh: Fatal error:/);
    expect(existsSync(join(failed, '7.awh/7.awh.tpr'))).toBe(false);
    expect(JSON.parse(readFileSync(join(failed, 'build.json'), 'utf8')).build).toBe(first.id);
    expect(JSON.parse(readFileSync(join(base, S, 'build.json'), 'utf8'))).toMatchObject({ build: second.id, status: 'cluster' });
  }, 60_000);
});

describe('a system built before the restraints fix (T233)', () => {
  it('its .itp\'s include from ff/ is put right when it is resumed, said and recorded, and grompp gets through', async () => {
    const base = baseFolder(), b = builder();
    failOnce('3.pre_salted.tpr');
    const first = await b.start(DEFAULT_PLAN, ONE, opts(base)).done;
    expect(first.systems[0]).toMatchObject({ status: 'failed', error: expect.stringMatching(/^SB · grompp before the salt/) });
    // As a build before the fix wrote it: the include as pdb2gmx wrote it, from ff/.
    const itp = join(base, S, 'hhhhhhhh.itp'), fixed = readFileSync(itp, 'utf8');
    writeFileSync(itp, fixed.replace('#include "./hhhhhhhh_restraints.itp"', '#include "../' + S + '/hhhhhhhh_restraints.itp"'));
    const second = await b.retry(first.id, S, 'resume').done;
    expect(second.systems[0].error).toBeUndefined();
    expect(second.systems[0]).toMatchObject({ status: 'cluster', notes: expect.arrayContaining(['hhhhhhhh.itp: its includes of files in this folder now read ./<file> (written from ff/ before, they led nowhere)']) });
    expect(readFileSync(itp, 'utf8')).toBe(fixed);
    const rec: BuildRecord = JSON.parse(readFileSync(join(base, S, 'build.json'), 'utf8'));
    expect(rec.files[S + '/hhhhhhhh.itp'].sha256).toBe(hash(itp));
  }, 60_000);
});

describe('a folder that exists', () => {
  it('skip leaves it; continue leaves one no gmx-cypher build made; repeat builds beside it', async () => {
    const base = baseFolder();
    mkdirSync(join(base, S), { recursive: true });
    writeFileSync(join(base, S, 'notes.txt'), 'the notebook built this\n');
    const skip = await builder().start(DEFAULT_PLAN, ONE, opts(base, 'skip')).done;
    expect(skip.systems[0]).toMatchObject({ status: 'skipped', notes: [S + ' exists: it is left as it is'] });
    const cont = await builder().start(DEFAULT_PLAN, ONE, opts(base, 'continue')).done;
    expect(cont.systems[0]).toMatchObject({ status: 'skipped', notes: [S + ' exists, and no gmx-cypher build made it (no build.json of its own): it is left as it is · choose repeat to build beside it'] });
    expect(readdirSync(join(base, S))).toEqual(['notes.txt']);
    const rep = await builder().start(DEFAULT_PLAN, ONE, opts(base, 'repeat')).done;
    expect(rep.systems[0]).toMatchObject({ status: 'cluster', dir: 'solutions/hmr+fast+6r/o111/hhhhhhhh', method: 'hmr+fast+6r', notes: expect.arrayContaining([S + ' exists: built as the repeat hmr+fast+6r beside it']) });
    expect(existsSync(join(base, 'solutions/hmr+fast+6r/o111/hhhhhhhh/8.pull/8.pull.tpr'))).toBe(true);
  }, 60_000);
});

describe('the walkers', () => {
  // The pull's pullx.xvg as the cluster leaves it: constructed here, the notebook's span (0.64 to 3.27 nm over 15001
  // samples, 2 ps apart), rising evenly; its trajectory as a placeholder the fake trjconv does not read.
  const pull = () => '# constructed: the notebook\'s pull span\n@    title "Pull COM"\n' + Array.from({ length: 15001 }, (_, i) => (2 * i).toFixed(1) + '\t' + (0.64 + (3.27 - 0.64) * i / 15000).toFixed(4)).join('\n') + '\n';
  const WALKERS: BuildPlan = { ...DEFAULT_PLAN, stages: DEFAULT_PLAN.stages.map(s => ({ ...s, on: s.id !== 'us', tiles: s.tiles.map(t => ({ ...t, on: t.type !== 'glucose' })) })) };

  it('wait for the pull; then each is prepared, and one that fails is rebuilt once from the nearest working walker', async () => {
    const base = baseFolder(), b = builder();
    const first = await b.start(WALKERS, ONE, opts(base)).done;
    expect(first.systems[0]).toMatchObject({ status: 'cluster', notes: expect.arrayContaining(['waits for its pull: 8.pull/pullx.xvg']) });
    writeFileSync(join(base, S, '8.pull/pullx.xvg'), pull());
    writeFileSync(join(base, S, '8.pull/8.pull.xtc'), 'placeholder: the pull\'s trajectory\n');
    failOnce('8/9.multiwalker.tpr');
    const second = await b.start(WALKERS, ONE, opts(base)).done;
    const s = second.systems[0];
    expect(s.error).toBeUndefined();
    expect(s.status).toBe('cluster');
    expect(s.notes.find(n => n.startsWith('walker 1 starts'))).toBe('walker 1 starts at 0.640 nm, 0.24 nm from its target 0.4 nm');
    expect(s.notes.find(n => n.startsWith('walker 8 failed'))).toMatch(/^walker 8 failed: WALKERS · walker 8: grompp: ERROR 1 \[file .*hmr_multi\.mdp\]:/);
    expect(s.notes.find(n => n.startsWith('walker 8 ('))).toMatch(/^walker 8 \(3 nm\) rebuilt once from walker 7's start \(2\.5 nm\); its failed folder is solutions\/hmr\+fast\+6\/o111\/hhhhhhhh\/9\.multiwalker\/failed\/8_\d{8}_\d{6}$/);
    expect(s.submit.at(-1)).toBe('qq submit -q gpu ' + S + '/9.multiwalker/hmr+fast+6_awh_multi_hhhhhhhh.sh');
    for (let n = 1; n <= 8; n++) expect(existsSync(join(base, S, '9.multiwalker', String(n), '9.multiwalker.tpr'))).toBe(true);
    const [moved] = readdirSync(join(base, S, '9.multiwalker/failed'));
    // grompp writes its mdout before it fails, as the real one does; both stay in the folder moved aside.
    expect(readdirSync(join(base, S, '9.multiwalker/failed', moved)).sort()).toEqual(['9.multiwalker_mdout.mdp', 'start.gro']);
    const rec: BuildRecord = JSON.parse(readFileSync(join(base, S, 'build.json'), 'utf8'));
    expect(rec.moved).toEqual([{ from: S + '/9.multiwalker/8', to: S + '/9.multiwalker/failed/' + moved, walker: 8, donor: 7 }]);
    expect(rec.files[S + '/9.multiwalker/failed/' + moved + '/start.gro']).toBeDefined();
  }, 60_000);
});

describe('the submit lines, on continue', () => {
  it('a script written again with another queue: its line is replaced, not printed twice (batch 6 review, finding 5)', async () => {
    const base = baseFolder(), line = (q: string) => [S + '/7.awh/hmr+fast+6_awh_hhhhhhhh.sh', S + '/8.pull/hmr+fast+6_pull_hhhhhhhh.sh'].map(f => 'qq submit -q ' + q + ' ' + f);
    expect((await builder({ queue: () => 'cpu' }).start(DEFAULT_PLAN, ONE, opts(base)).done).systems[0].submit).toEqual(line('cpu'));
    unlinkSync(join(base, S, '7.awh/7.awh.tpr'));
    const s = (await builder({ queue: () => 'long' }).start(DEFAULT_PLAN, ONE, opts(base)).done).systems[0];
    expect(s.notes.find(n => n.startsWith('continued'))).toMatch(/: grompp 7\.awh$/);
    // awh by itself: the pull, which reads nothing of it, keeps its script and its line (T411).
    const lines = [line('long')[0], line('cpu')[1]];
    expect(s.submit).toEqual(lines);
    expect((JSON.parse(readFileSync(join(base, S, 'build.json'), 'utf8')) as BuildRecord).submit).toEqual(lines);
  }, 60_000);
});

describe('the umbrella windows', () => {
  // The pull as the cluster leaves it: a pullx.xvg row every 2 ps over the notebook's span; .xtc frames every 40 ps.
  const pull = () => Array.from({ length: 15001 }, (_, i) => (2 * i).toFixed(1) + '\t' + (0.64 + (3.27 - 0.64) * i / 15000).toFixed(4)).join('\n') + '\n';
  const UMBRELLA: BuildPlan = { ...DEFAULT_PLAN, stages: DEFAULT_PLAN.stages.map(s => ({ ...s, on: s.id !== 'walkers', tiles: s.tiles.map(t => ({ ...t, on: t.type !== 'glucose' })) })) };

  it('a window whose grompp fails is set aside and rebuilt once from the nearest working window (T248)', async () => {
    const base = baseFolder(), b = builder();
    writeFileSync(join(base, 'inputs/10.us.1.mdp'), readFileSync(new URL('./fixtures/build/us/10.us.1.mdp', import.meta.url), 'utf8'));
    writeFileSync(join(base, 'inputs/pull.mdp'), '; pull.mdp\ndt                      = 0.004\nnstxout-compressed      = 10000\n');
    expect((await b.start(UMBRELLA, ONE, opts(base)).done).systems[0].status).toBe('cluster');
    writeFileSync(join(base, S, '8.pull/pullx.xvg'), pull());
    writeFileSync(join(base, S, '8.pull/8.pull.xtc'), 'placeholder: the pull\'s trajectory\n');
    failOnce('3/9.us.tpr');
    const s = (await b.start(UMBRELLA, ONE, opts(base)).done).systems[0];
    expect(s.error).toBeUndefined();
    expect(s.notes.find(n => n.startsWith('window 3 failed'))).toMatch(/^window 3 failed: US · window 3: grompp: ERROR 1 /);
    // Windows 2 and 4 are as near (0.6 and 1.0 nm); the first is taken, as for the walkers.
    expect(s.notes.find(n => n.startsWith('window 3 ('))).toMatch(/^window 3 \(0\.8 nm\) rebuilt once from window 2's start \(0\.6 nm\); its failed folder is solutions\/hmr\+fast\+6\/o111\/hhhhhhhh\/9\.us\/failed\/3_\d{8}_\d{6}$/);
    for (let n = 1; n <= 8; n++) expect(existsSync(join(base, S, '9.us', String(n), '9.us.tpr'))).toBe(true);
    const [moved] = readdirSync(join(base, S, '9.us/failed'));
    expect(readdirSync(join(base, S, '9.us/failed', moved)).sort()).toEqual(['9.us.mdp', '9.us_mdout.mdp', 'start.gro']);
    // Its own mdp written again, with its own centre; its start the donor's.
    expect(readFileSync(join(base, S, '9.us/3/9.us.mdp'), 'utf8')).toContain('pull_coord1_init        = 0.8 ;');
    expect(hash(join(base, S, '9.us/3/start.gro'))).toBe(hash(join(base, S, '9.us/2/start.gro')));
    const rec: BuildRecord = JSON.parse(readFileSync(join(base, S, 'build.json'), 'utf8'));
    expect(rec.moved).toEqual([{ from: S + '/9.us/3', to: S + '/9.us/failed/' + moved, window: 3, donor: 2 }]);
    expect(rec.windows![2]).toMatchObject({ window: 3, centre: 0.8, donor: 2, reference: 0.8 });
    expect(rec.windows!.filter(w => w.donor != null)).toHaveLength(1);
    // Then each window's qq script, kept in scripts/us/ and copied into its folder; its submit line printed (R4a).
    const line = (n: number) => 'qq submit -q gpu ' + S + '/9.us/' + n + '/hmr+fast+6_us_hhhhhhhh_' + n + '.sh';
    expect(s.submit.slice(2)).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map(line));
    for (let n = 1; n <= 8; n++) expect(hash(join(base, S, '9.us', String(n), 'hmr+fast+6_us_hhhhhhhh_' + n + '.sh'))).toBe(hash(join(base, 'scripts/us/hmr+fast+6_us_hhhhhhhh_' + n + '.sh')));
    expect(s.status).toBe('cluster');
  }, 60_000);

  it('each window\'s state: done by its 9.us.gro, else its newest job in qq jobs -e as last read (either storage spelling), else a failure seen, else prepared or missing (R4b)', async () => {
    const base = baseFolder(), b = builder(), out = join(tmp('qq'), 'out.txt');
    writeFileSync(join(base, 'inputs/10.us.1.mdp'), readFileSync(new URL('./fixtures/build/us/10.us.1.mdp', import.meta.url), 'utf8'));
    writeFileSync(join(base, 'inputs/pull.mdp'), '; pull.mdp\ndt                      = 0.004\nnstxout-compressed      = 10000\n');
    expect((await b.start(UMBRELLA, ONE, opts(base)).done).systems[0].status).toBe('cluster');
    writeFileSync(join(base, S, '8.pull/pullx.xvg'), pull());
    writeFileSync(join(base, S, '8.pull/8.pull.xtc'), 'placeholder: the pull\'s trajectory\n');
    const run = await b.start(UMBRELLA, ONE, opts(base)).done;
    expect(run.systems[0].status).toBe('cluster');
    writeFileSync(join(base, S, '9.us/1/9.us.gro'), 'placeholder: window 1 ran\n');
    unlinkSync(join(base, S, '9.us/8/9.us.tpr'));
    // Your qq jobs -e sample, its jobs moved into the windows' folders: [job, its state, window, storage spelling].
    const E = readFileSync(RUNNER + 'test/fixtures/cluster-tools/qq-jobs-e.txt', 'utf8');
    const as = (jobs: [string, string, number, string][]) => jobs.reduce((t, [key, letter, n, at]) => {
      const l = t.split('\n'), i = l.findIndex(x => x.includes(' ' + key + ' '));
      l[i] = l[i].replace(/^│  R/, '│  ' + letter);
      l[i + 2] = l[i + 2].replace(/Input directory: \S+/, 'Input directory: ' + at + '/innit_tests/' + S + '/9.us/' + n);
      return l.join('\n');
    }, E);
    const ST = '/storage/brno/you', MNT = '/mnt/storage-brno/you';
    writeFileSync(out, as([['1523728', 'R', 1, ST], ['1523408', 'R', 2, ST], ['1523410', 'X', 3, MNT], ['1523413', 'R', 4, ST], ['1523411', 'H', 5, MNT], ['1523727', 'R', 7, ST]]));
    process.env.FAKE_QQ_OUT = out;
    const c = new Cluster(() => ({ qq: RUNNER + 'test/fake-qq.mjs', gmxEta: null }));
    await c.read(false);
    // Then window 4's job fails and it is submitted again; window 7's fails.
    writeFileSync(out, as([['1523728', 'R', 1, ST], ['1523408', 'R', 2, ST], ['1523410', 'X', 3, MNT], ['1523413', 'X', 4, ST], ['1523414', 'Q', 4, MNT], ['1523411', 'H', 5, MNT], ['1523727', 'X', 7, ST]]));
    const read = await c.read(false, 0), [row] = umbrellaRows(b.get(run.id)!, read);
    expect(row).toMatchObject({ name: 'hmr+fast+6/o111/hhhhhhhh', dir: S });
    expect(row.windows.map(w => [w.n, w.state, w.job?.key ?? null, w.job?.word ?? null])).toEqual([
      [1, 'done', null, null], [2, 'running', '1523408', 'running'], [3, 'failed', '1523410', 'failed'], [4, 'queued', '1523414', 'queued'],
      [5, 'queued', '1523411', 'held'], [6, 'prepared', null, null], [7, 'failed', '1523727', 'failed'], [8, 'missing', null, null]]);
    expect(row.windows.map(w => w.at)).toEqual(windowsInOrder(UMBRELLA.science.umbrella.windows).map(w => w.at));
    // Each window's run input and pull forces, for WHAM (R5a): none has run, so no 9.us_pullf.xvg yet.
    expect(row.windows.map(w => [w.tpr, w.pullf])).toEqual([1, 2, 3, 4, 5, 6, 7].map(() => [true, false]).concat([[false, false]]));
    // Without a read of qq: the files alone.
    expect(umbrellaRows(b.get(run.id)!, null)[0].windows.map(w => w.state)).toEqual(['done', 'prepared', 'prepared', 'prepared', 'prepared', 'prepared', 'prepared', 'missing']);
    // A system without the windows has no row.
    expect(umbrellaRows({ ...b.get(run.id)!, systems: [] }, read)).toEqual([]);
    // The review: a read that failed (an expired ticket) and one of the finished list (qq jobs -a prints no folders)
    // leave the windows as the last answered qq jobs -e had them, with its time.
    const states = ['done', 'running', 'failed', 'queued', 'queued', 'prepared', 'failed', 'missing'];
    process.env.FAKE_QQ_FAIL = '1';
    expect((await c.read(false, 0)).qq.ok).toBe(false);
    expect(c.jobsRead!.at).toBe(read.at);
    expect(umbrellaRows(b.get(run.id)!, c.jobsRead)[0].windows.map(w => w.state)).toEqual(states);
    delete process.env.FAKE_QQ_FAIL;
    // The finished list (the fake prints your -e sample for it too; the real one prints no folders): not the windows' read.
    await c.read(true, 0);
    expect(c.last!.finished).toBe(true);
    expect(c.jobsRead!.at).toBe(read.at);
  }, 60_000);

  it('set-up\'s WHAM finds a built system\'s windows: 9.us/<n>/9.us.tpr in natural order, each with its 9.us_pullf.xvg; a window moved to failed/ is not one (R5a)', async () => {
    const base = baseFolder(), b = builder();
    writeFileSync(join(base, 'inputs/10.us.1.mdp'), readFileSync(new URL('./fixtures/build/us/10.us.1.mdp', import.meta.url), 'utf8'));
    writeFileSync(join(base, 'inputs/pull.mdp'), '; pull.mdp\ndt                      = 0.004\nnstxout-compressed      = 10000\n');
    expect((await b.start(UMBRELLA, ONE, opts(base)).done).systems[0].status).toBe('cluster');
    writeFileSync(join(base, S, '8.pull/pullx.xvg'), pull());
    writeFileSync(join(base, S, '8.pull/8.pull.xtc'), 'placeholder: the pull\'s trajectory\n');
    failOnce('3/9.us.tpr');
    const run = await b.start(UMBRELLA, ONE, opts(base)).done;
    expect(run.systems[0].status).toBe('cluster');
    // The cluster ran windows 1 to 7; window 8's pull forces are missing. A run input in the failed folder, as if one had been made there.
    for (let n = 1; n <= 7; n++) writeFileSync(join(base, S, '9.us', String(n), '9.us_pullf.xvg'), '0 0\n');
    const [moved] = readdirSync(join(base, S, '9.us/failed'));
    writeFileSync(join(base, S, '9.us/failed', moved, '9.us.tpr'), 'placeholder\n');
    const o = whamOffer(base, S), found = findWindows(o.root, o.glob, o.pull, [base]);
    expect(found.map(f => [f.rel, f.pull && f.pull.slice(base.length + 1)])).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map(n => [n + '/9.us.tpr', n < 8 ? S + '/9.us/' + n + '/9.us_pullf.xvg' : null]));
    expect(umbrellaRows(b.get(run.id)!, null)[0].windows.map(w => w.pullf)).toEqual([true, true, true, true, true, true, true, false]);
    // The offer the summary's button carries; inside the allowed folders it is made, outside them the reason is given.
    expect(umbrellaRows(b.get(run.id)!, null, [base])[0]).toMatchObject({ wham: o, refused: null });
    expect(umbrellaRows(b.get(run.id)!, null, [tmp('elsewhere')])[0].refused).toMatch(/^not offered: \/.*\/9\.us is outside the allowed folders · add the base folder's folder in settings$/);
  }, 60_000);

  it('the summary\'s umbrella PMF (R5b): the newest finished WHAM job in 9.us/wham/, its profile checked and read by the Matrix\'s code at its -temp; each window as the build prepared it', async () => {
    const base = baseFolder(), b = builder();
    writeFileSync(join(base, 'inputs/10.us.1.mdp'), readFileSync(new URL('./fixtures/build/us/10.us.1.mdp', import.meta.url), 'utf8'));
    writeFileSync(join(base, 'inputs/pull.mdp'), '; pull.mdp\ndt                      = 0.004\nnstxout-compressed      = 10000\n');
    expect((await b.start(UMBRELLA, ONE, opts(base)).done).systems[0].status).toBe('cluster');
    writeFileSync(join(base, S, '8.pull/pullx.xvg'), pull());
    writeFileSync(join(base, S, '8.pull/8.pull.xtc'), 'placeholder: the pull\'s trajectory\n');
    const run = await b.start(UMBRELLA, ONE, opts(base)).done, rows = () => umbrellaRows(b.get(run.id)!, null);
    expect(rows()[0].pmf).toBeNull();
    // Each window as build.json has it: its k, the pull's frame time and distance, grompp's distance at start.
    const rec: BuildRecord = JSON.parse(readFileSync(join(base, S, 'build.json'), 'utf8'));
    expect(rows()[0].windows.map(w => w.built)).toEqual(rec.windows!.map(w => ({ k: w.k, time: w.time, pullx: w.pullx, start: w.start ?? null, donor: w.donor ?? null })));
    // Two WHAM jobs as set-up leaves them (their records and profiles; the fixture's real profile), and one still running.
    const out = join(base, S, '9.us/wham'), profile = readFileSync(RUNNER + 'test/fixtures/wham/out/profile.xvg');
    mkdirSync(out, { recursive: true });
    const job = (stem: string, ended: string | null, temp: string, status = 'done', centres: number[] = [], dim?: number[]) => {
      writeFileSync(join(out, stem + '_profile.xvg'), profile);
      writeFileSync(join(out, stem + '.run.json'), JSON.stringify({ format: 'gmx-cypher run', version: 3, analysis: 'wham', record: stem + '.run.json', job: 'job-' + stem, status, complete: status !== 'running', ended,
        ...(centres.length ? { windows: centres.map(init => ({ coord: { type: 'umbrella', geometry: 'distance', start: false, init, rate: 0, k: 2000, ...(dim ? { dim } : {}) } })) } : {}),
        options: [{ flag: 'temp', value: temp, default: '298', isDefault: false }], outputs: [{ kind: 'xvg', path: join(out, stem + '_profile.xvg'), size: profile.length, sha256: createHash('sha256').update(profile).digest('hex') }] }));
    };
    job('wham_9.us', '2026-12-09T10:00:00Z', '310');
    job('wham_9.us (2)', '2026-12-09T11:00:00Z', '300');
    job('wham_9.us (3)', null, '300', 'running');
    expect(rows()[0].pmf).toEqual({ file: S + '/9.us/wham/wham_9.us (2)_profile.xvg', job: 'job-wham_9.us (2)', temp: 300, tempFrom: 'the WHAM job\'s -temp', correction: "+2kT ln r: its pull coordinate isn't known: its record has none",
      range: "from 0.25 nm to the profile's end: its record has no window's centre", below: null, unit: 'nm',
      numbers: { min: expect.closeTo(-5.7605, 4), at: expect.closeTo(0.2763, 4), area: expect.closeTo(-0.7671, 4), points: 200, from: expect.closeTo(0.2574, 4), to: expect.closeTo(0.7946, 4), edge: false }, problem: null,
      // For compare, and how its windows differ from those now (8b R5): its record names none, so nothing is said.
      how: '2kT', when: stamp('2026-12-09T11:00:00Z'), since: [], record: join(out, 'wham_9.us (2).run.json'), before: join(out, 'wham_9.us.run.json') });
    // With its windows' centres (T320): from 0.25 nm to the last one, unless you set the range; a minimum below the first centre is said to be.
    job('wham_9.us (4)', '2026-12-09T12:00:00Z', '300', 'done', [0.7, 0.3, 0.5]);
    expect(rows()[0].pmf).toMatchObject({ range: "from 0.25 nm to the last window's centre, 0.7 nm", below: 0.3, numbers: { min: expect.closeTo(-4.3247, 4), at: expect.closeTo(0.2763, 4), area: expect.closeTo(-0.1798, 4), points: 164 } });
    expect(umbrellaRows(b.get(run.id)!, null, null, { from: 0.3, to: 0.7 })[0].pmf).toMatchObject({ range: 'from 0.3 nm to 0.7 nm', below: null, numbers: { min: expect.closeTo(-2.142, 4), points: 148, edge: true } });
    // A pull that isn't a distance in space (T330): no correction, as the card starts, the tail still at zero; the reference script's numbers.
    job('wham_9.us (5)', '2026-12-09T13:00:00Z', '300', 'done', [0.7, 0.3, 0.5], [1, 1, 0]);
    expect(rows()[0].pmf).toMatchObject({ correction: 'no correction: a distance in a plane (dim 1 1 0), where +kT ln r is the one suggested', numbers: { min: expect.closeTo(-1.5238, 4), at: expect.closeTo(0.6893, 4), area: expect.closeTo(-0.0139, 4), points: 164 } });
    unlinkSync(join(out, 'wham_9.us (5).run.json'));
    unlinkSync(join(out, 'wham_9.us (4).run.json'));
    writeFileSync(join(out, 'wham_9.us (2)_profile.xvg'), 'changed\n');
    expect(rows()[0].pmf).toMatchObject({ numbers: null, problem: 'wham_9.us (2)_profile.xvg changed since its job wrote it' });
    unlinkSync(join(out, 'wham_9.us (2)_profile.xvg'));
    expect(rows()[0].pmf).toMatchObject({ numbers: null, problem: 'wham_9.us (2)_profile.xvg is gone from ' + S + '/9.us/wham' });
  }, 60_000);

  it('with submit them for me on: once every window is prepared (window 3 rebuilt first), one qq submit per window, in its own folder (R4a, T237)', async () => {
    const base = baseFolder(), log = join(tmp('qq'), 'log'), b = builder({ submit: () => ({ qq: RUNNER + 'test/fake-qq.mjs', queue: 'long' }) });
    writeFileSync(join(base, 'inputs/10.us.1.mdp'), readFileSync(new URL('./fixtures/build/us/10.us.1.mdp', import.meta.url), 'utf8'));
    writeFileSync(join(base, 'inputs/pull.mdp'), '; pull.mdp\ndt                      = 0.004\nnstxout-compressed      = 10000\n');
    expect((await b.start(UMBRELLA, ONE, opts(base)).done).systems[0].status).toBe('cluster');
    writeFileSync(join(base, S, '8.pull/pullx.xvg'), pull());
    writeFileSync(join(base, S, '8.pull/8.pull.xtc'), 'placeholder: the pull\'s trajectory\n');
    failOnce('3/9.us.tpr');
    process.env.FAKE_QQ_LOG = log;
    const s = (await b.start(UMBRELLA, ONE, opts(base)).done).systems[0];
    expect(s.error).toBeUndefined();
    const ran: { args: string[]; cwd: string }[] = readFileSync(log, 'utf8').trim().split('\n').map(l => JSON.parse(l));
    expect(ran.map(r => r.args)).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map(n => ['submit', '-q', 'long', 'hmr+fast+6_us_hhhhhhhh_' + n + '.sh']));
    ran.forEach((r, i) => expect(r.cwd.endsWith('/' + S + '/9.us/' + (i + 1))).toBe(true));
    const said = s.notes.filter(n => /^window \d+: qq job \S+ submitted$/.test(n));
    expect(said).toHaveLength(8);
    expect(s.notes.findIndex(n => n.startsWith('window 3 (0.8 nm) rebuilt'))).toBeLessThan(s.notes.indexOf(said[0]));
    expect(s.status).toBe('cluster');
  }, 60_000);

  it('a failed window whose folder is a dangling link: the rebuild refuses it in words, and writes nothing through it (batch 6 review, finding 8)', async () => {
    const base = baseFolder(), b = builder(), out = join(tmp('out'), 'nowhere');
    writeFileSync(join(base, 'inputs/10.us.1.mdp'), readFileSync(new URL('./fixtures/build/us/10.us.1.mdp', import.meta.url), 'utf8'));
    writeFileSync(join(base, 'inputs/pull.mdp'), '; pull.mdp\ndt                      = 0.004\nnstxout-compressed      = 10000\n');
    expect((await b.start(UMBRELLA, ONE, opts(base)).done).systems[0].status).toBe('cluster');
    writeFileSync(join(base, S, '8.pull/pullx.xvg'), pull());
    writeFileSync(join(base, S, '8.pull/8.pull.xtc'), 'placeholder: the pull\'s trajectory\n');
    mkdirSync(join(base, S, '9.us'));
    symlinkSync(out, join(base, S, '9.us/3'));
    const s = (await b.start(UMBRELLA, ONE, opts(base)).done).systems[0];
    expect(s.notes.find(n => n.startsWith('window 3 failed'))).toBe('window 3 failed: US · window 3: its start frame, nearest 0.8 nm: ' + S + '/9.us/3 is a link: nothing is written through it');
    expect(s).toMatchObject({ status: 'failed', error: 'US · window 3: ' + S + '/9.us/3 is a link: nothing is written through it' });
    expect(existsSync(out)).toBe(false);
  }, 60_000);

  it('a window\'s centre changed: on continue its start frame is taken again, nearest its new centre; the windows before it keep what was recorded (batch 6 review, findings 2 and 4)', async () => {
    const base = baseFolder(), b = builder();
    writeFileSync(join(base, 'inputs/10.us.1.mdp'), readFileSync(new URL('./fixtures/build/us/10.us.1.mdp', import.meta.url), 'utf8'));
    writeFileSync(join(base, 'inputs/pull.mdp'), '; pull.mdp\ndt                      = 0.004\nnstxout-compressed      = 10000\n');
    expect((await b.start(UMBRELLA, ONE, opts(base)).done).systems[0].status).toBe('cluster');
    writeFileSync(join(base, S, '8.pull/pullx.xvg'), pull());
    writeFileSync(join(base, S, '8.pull/8.pull.xtc'), 'placeholder: the pull\'s trajectory\n');
    failOnce('3/9.us.tpr');
    expect((await b.start(UMBRELLA, ONE, opts(base)).done).systems[0].error).toBeUndefined();
    const was: BuildRecord = JSON.parse(readFileSync(join(base, S, 'build.json'), 'utf8'));
    const moved = { ...UMBRELLA, science: { ...UMBRELLA.science, umbrella: { ...UMBRELLA.science.umbrella, windows: UMBRELLA.science.umbrella.windows.map(w => (w.at === 1.5 ? { ...w, at: 1.4 } : w)) } } };
    const s = (await b.start(moved, ONE, opts(base)).done).systems[0];
    expect(s.error).toBeUndefined();
    expect(s.notes.find(n => n.startsWith('continued'))).toBe('continued at step ' + (was.steps.find(x => x.label === 'window 5: its start frame, nearest 1.5 nm')!.i + 1) + ' of ' + s.steps + ': window 5: its start frame, nearest 1.4 nm · only window 5: the others stay as they are');
    const rec: BuildRecord = JSON.parse(readFileSync(join(base, S, 'build.json'), 'utf8')), w5 = rec.windows![4];
    expect(w5).toMatchObject({ window: 5, centre: 1.4, reference: 1.4 });
    expect(Math.abs(w5.pullx! - 1.4)).toBeLessThan(0.01);
    expect(w5.time).not.toBe(was.windows![4].time);
    const dump = rec.steps.findLast(x => x.label === 'window 5: its start frame, nearest 1.4 nm')!;
    expect(dump.argv[dump.argv.indexOf('-dump') + 1]).toBe(String(w5.time));
    // Window 3, rebuilt from window 2 before, keeps its donor and grompp's reference; windows 1 to 4 are as they were.
    expect(rec.windows!.slice(0, 4)).toEqual(was.windows!.slice(0, 4));
    expect(rec.windows![2]).toMatchObject({ window: 3, donor: 2, reference: 0.8 });
  }, 60_000);

  it('resume after the template is put right writes the failed window\'s mdp again, from the template as it is now (batch 6 review, finding 1)', async () => {
    const base = baseFolder(), b = builder(), tpl = readFileSync(new URL('./fixtures/build/us/10.us.1.mdp', import.meta.url), 'utf8');
    writeFileSync(join(base, 'inputs/10.us.1.mdp'), tpl.replace(/^pull_coord1_start(\s*)= no/m, 'pull_coord1_start$1= yes'));
    writeFileSync(join(base, 'inputs/pull.mdp'), '; pull.mdp\ndt                      = 0.004\nnstxout-compressed      = 10000\n');
    expect((await b.start(UMBRELLA, ONE, opts(base)).done).systems[0].status).toBe('cluster');
    writeFileSync(join(base, S, '8.pull/pullx.xvg'), pull());
    writeFileSync(join(base, S, '8.pull/8.pull.xtc'), 'placeholder: the pull\'s trajectory\n');
    const first = await b.start(UMBRELLA, ONE, opts(base)).done;
    expect(first.systems[0]).toMatchObject({ status: 'failed', error: expect.stringMatching(/^US · window 1: grompp: grompp's reference at t=0 is [\d.]+ nm, not the window's centre 0\.4 nm: .* · no working window to rebuild it from$/) });
    writeFileSync(join(base, 'inputs/10.us.1.mdp'), tpl);
    const s = (await b.retry(first.id, S, 'resume').done).systems[0];
    expect(s.error).toBeUndefined();
    // It continues at window 1's mdp, not at its grompp with the mdp the old template made.
    expect(s.notes.find(n => n.startsWith('continued'))).toMatch(/^continued at step \d+ of \d+: window 1: 9\.us\.mdp, centre 0\.4 nm, k [\d.]+$/);
    expect(readFileSync(join(base, S, '9.us/1/9.us.mdp'), 'utf8')).toMatch(/^pull_coord1_start\s*= no/m);
    const rec: BuildRecord = JSON.parse(readFileSync(join(base, S, 'build.json'), 'utf8'));
    expect(rec.moved).toBeUndefined();
    expect(rec.windows!.filter(w => w.donor != null || w.reference !== w.centre)).toEqual([]);
  }, 60_000);

  // T376: each window's steps by themselves. The windows prepared once, then continued with another plan's windows.
  const windowed = async (): Promise<{ base: string; b: Builder }> => {
    const base = baseFolder(), b = builder();
    writeFileSync(join(base, 'inputs/10.us.1.mdp'), readFileSync(new URL('./fixtures/build/us/10.us.1.mdp', import.meta.url), 'utf8'));
    writeFileSync(join(base, 'inputs/pull.mdp'), '; pull.mdp\ndt                      = 0.004\nnstxout-compressed      = 10000\n');
    await b.start(UMBRELLA, ONE, opts(base)).done;
    writeFileSync(join(base, S, '8.pull/pullx.xvg'), pull());
    writeFileSync(join(base, S, '8.pull/8.pull.xtc'), 'placeholder: the pull\'s trajectory\n');
    expect((await b.start(UMBRELLA, ONE, opts(base)).done).systems[0].error).toBeUndefined();
    return { base, b };
  };
  const having = (u: Umbrella): BuildPlan => ({ ...UMBRELLA, science: { ...UMBRELLA.science, umbrella: u } }), U = UMBRELLA.science.umbrella;
  const rec = (base: string): BuildRecord => JSON.parse(readFileSync(join(base, S, 'build.json'), 'utf8'));
  /** Every file of the system but its record and window `n`'s, with its SHA-256 and its time. */
  const others = (base: string, n: number) => Object.fromEntries(readdirSync(join(base, S), { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => join(e.parentPath, e.name))
    .filter(p => !p.endsWith('/build.json') && !p.includes('/9.us/' + n + '/')).map(p => [p, hash(p) + ' ' + statSync(p).mtimeMs]));

  it('A → B → A: a k changed and changed back prepares the window each time, and its files say the plan\'s (T376)', async () => {
    const { base, b } = await windowed(), B = having({ ...U, windows: U.windows.map(w => (w.n === 3 ? { ...w, k: 2000 } : w)) }), was = others(base, 3), first = rec(base).windows!;
    for (const [plan, k] of [[B, 2000], [UMBRELLA, 1000]] as const) {
      const s = (await b.start(plan, ONE, opts(base)).done).systems[0];
      expect(s).toMatchObject({ status: 'cluster', step: s.steps });
      expect(readFileSync(join(base, S, '9.us/3/9.us.mdp'), 'utf8')).toMatch(new RegExp('^pull_coord1_k\\s*= ' + k + '\\b', 'm'));
      expect(rec(base).windows).toEqual(first.map(w => (w.window === 3 ? { ...w, k } : w)));
    }
    expect(rec(base).steps.filter(x => x.label === 'window 3: grompp')).toHaveLength(3);
    expect(rec(base).steps.filter(x => x.label === 'window 4: grompp')).toHaveLength(1);
    expect(others(base, 3)).toEqual(was);
  }, 60_000);

  it('window 9 added between two runs window 9\'s steps and nothing else; taken out, nothing runs, its folder stays and its submit line goes; one more is window 10 (T376)', async () => {
    const { base, b } = await windowed(), was = others(base, 9), before = rec(base), U9 = { windows: [...U.windows, { n: 9, at: 0.9, k: 1000 }], last: 9 };
    const s = (await b.start(having(U9), ONE, opts(base)).done).systems[0], after = rec(base);
    expect(s.status).toBe('cluster');
    expect(after.steps.slice(before.steps.length).map(x => x.label)).toEqual(['window 9: its start frame, nearest 0.9 nm', 'window 9: 9.us.mdp, centre 0.9 nm, k 1000', 'window 9: grompp', 'qq script for window 9']);
    expect(others(base, 9)).toEqual(was);
    // Its record stands by centre, between windows 3 (0.8 nm) and 4 (1 nm), which are as they were.
    expect(after.windows!.map(w => w.window)).toEqual([1, 2, 3, 9, 4, 5, 6, 7, 8]);
    expect(after.windows!.filter(w => w.window !== 9)).toEqual(before.windows);
    expect(s.submit.at(-1)).toBe('qq submit -q gpu ' + S + '/9.us/9/hmr+fast+6_us_hhhhhhhh_9.sh');
    const out = (await b.start(having(leaveOut(U9, 9)), ONE, opts(base)).done).systems[0];
    expect(out.notes).toContain('every step was done before');
    expect(out).toMatchObject({ status: 'cluster', step: out.steps });
    expect(out.submit).toEqual(before.submit);
    expect(existsSync(join(base, S, '9.us/9/9.us.tpr'))).toBe(true);
    // Put back as it was, it is as prepared, its submit line with it.
    expect((await b.start(having(U9), ONE, opts(base)).done).systems[0]).toMatchObject({ notes: expect.arrayContaining(['every step was done before']), submit: s.submit });
    const ten = (await b.start(having(addWindow(leaveOut(U9, 9))), ONE, opts(base)).done).systems[0];
    expect(ten.notes.find(n => n.startsWith('continued'))).toMatch(/: window 10: its start frame, nearest 3\.5 nm · only window 10: the others stay as they are$/);
  }, 60_000);

  it('the walkers turned on after the windows are prepared; the windows, which they share only the pull with, stay as they are (T376)', async () => {
    const { base, b } = await windowed(), was = others(base, 0);
    const s = (await b.start({ ...UMBRELLA, stages: UMBRELLA.stages.map(x => (x.id === 'walkers' ? { ...x, on: true } : x)) }, ONE, opts(base)).done).systems[0], now = others(base, 0);
    expect(s.status).toBe('cluster');
    expect(existsSync(join(base, S, '9.multiwalker/8/9.multiwalker.tpr'))).toBe(true);
    for (const [p, h] of Object.entries(was)) expect([p, now[p]]).toEqual([p, h]);
  }, 60_000);
});
