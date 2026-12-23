// One umbrella window of a built system rerun from the page (8b R2): its folder moves whole to 9.us/replaced/ and it is
// prepared again, as it was, from another start frame, with another k or centre, or from the mdp template as it is now.
// Refused in words, with every file as it was, while its job waits or runs as qq says at that very moment. Fake tools;
// what a run left is constructed, but qq's own file, which is a finished window's real one with invented names.
import { copyFileSync, existsSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { umbrellaCheck } from '../server/build-check';
import { umbrellaRows } from '../server/build-report';
import { previewRerun, rerun, Unanswered } from '../server/window-actions';
import type { BuildPlan } from '../src/lib/build/plan';
import type { RerunAsk } from '../src/lib/build/windows';
import { RUNNER, tmp } from './helpers';
import { copied, EIGHT, known, now, ONE, opts, plan, prepared, put, queued, record, RUN, S, stamps } from './umbrella-system';

const PLAN = plan(EIGHT), US = S + '/9.us', QQINFO = 'hmr+fast+6_us_hhhhhhhh_3.qqinfo', REPLACED = /^9\.us\/replaced\/3_\d{8}_\d{6}$/;
const AS_IT_WAS: RerunAsk = { why: 'same' };
const text = (base: string, f: string) => readFileSync(join(base, S, f), 'utf8');
/** The eight windows as the cluster leaves them, all but `not` done; window 3 with qq's own file, and a start frame that is its own. */
async function finished(more: Parameters<typeof known>[2] = {}, not: number[] = []) {
  const base = await prepared(PLAN);
  for (const w of EIGHT) if (!not.includes(w.n)) put(base, '9.us/' + w.n, RUN);
  writeFileSync(join(base, S, '9.us/4/9.us.gro'), 'constructed: window 4\'s last frame\n');
  copyFileSync(RUNNER + 'test/fixtures/build/us/finished/job.qqinfo', join(base, US, '3', QQINFO));
  const { b, run } = await known(base, PLAN, { jobsNow: now(), ...more });
  return { base, b, at: { run, dir: S, window: 3 } };
}
/** What changed: the paths that are new, gone or not the same by SHA-256 and time, build.json aside; and where window 3 went. */
function changes(base: string, was: Record<string, string>) {
  const is = stamps(base), to = record(base).moved?.at(-1)?.to.slice(S.length + 1) ?? '';
  const of = [...new Set([...Object.keys(was), ...Object.keys(is)])].filter(p => p !== 'build.json' && was[p] !== is[p]).sort();
  return { is, to, elsewhere: of.filter(p => !p.startsWith('9.us/3/') && !p.startsWith(to + '/')) };
}
/** Refused: in these words, with every file as it was, by SHA-256 and by time. */
async function refused(base: string, does: () => Promise<unknown>, words: RegExp) {
  const was = stamps(base);
  await expect(does()).rejects.toThrow(words);
  expect(stamps(base)).toEqual(was);
}
const wait = () => new Promise(r => setTimeout(r, 15));
beforeAll(async () => { await prepared(PLAN); }, 60_000);
afterEach(() => { for (const k of ['FAKE_GMX_FATAL', 'FAKE_QQ_LOG']) delete process.env[k]; });

describe('rerun one window', () => {
  it('as it was: its folder moves whole, with its run input; the same start frame and mdp, a new run input and its script; every other file as it was', async () => {
    const { base, b, at } = await finished(), start = text(base, '9.us/3/start.gro');
    writeFileSync(join(base, US, '3/start.gro'), start + 'its own\n');
    const had = stamps(base), before = Date.now();
    await wait();
    const done = await rerun(b, at, AS_IT_WAS), { is, to, elsewhere } = changes(base, had);
    expect(to).toMatch(REPLACED);
    expect(elsewhere).toEqual([]);
    // What it was, whole: each file with its SHA-256 and its time.
    for (const [p, h] of Object.entries(had)) if (p.startsWith('9.us/3/')) expect([p, is[p.replace('9.us/3', to)]]).toEqual([p, h]);
    expect(readdirSync(join(base, US, '3')).sort()).toEqual(['9.us.mdp', '9.us.tpr', '9.us_mdout.mdp', 'hmr+fast+6_us_hhhhhhhh_3.sh', 'start.gro']);
    expect([text(base, '9.us/3/start.gro'), text(base, '9.us/3/9.us.mdp')]).toEqual([start + 'its own\n', text(base, to + '/9.us.mdp')]);
    expect(done.submit).toBe('qq submit -q gpu ' + US + '/3/hmr+fast+6_us_hhhhhhhh_3.sh');
    // The record: what was replaced, when and why, its files where they are now; the plan as it was.
    const rec = record(base), m = rec.moved!.at(-1)!;
    expect(m).toEqual({ from: US + '/3', to: S + '/' + to, window: 3, when: m.when, why: 'as it was' });
    expect(Date.parse(m.when!)).toBeGreaterThanOrEqual(before);
    expect(rec.files[S + '/' + to + '/9.us.tpr'].sha256).toBe(had['9.us/3/9.us.tpr'].split(' ')[0]);
    expect(rec.files[US + '/3/9.us.tpr'].sha256).toBe(is['9.us/3/9.us.tpr'].split(' ')[0]);
    expect(rec.plan).toEqual(PLAN);
    expect(rec.folders).toEqual(expect.arrayContaining([US + '/3', US + '/replaced']));
    // It is prepared again, the others done; and a build continued finds nothing to do.
    expect(umbrellaRows(b.get(at.run)!, null)[0].windows.map(w => w.state)).toEqual(['done', 'done', 'prepared', 'done', 'done', 'done', 'done', 'done']);
    const again = await b.start(PLAN, ONE, opts(base)).done;
    expect(again.systems[0]).toMatchObject({ status: 'cluster', notes: expect.arrayContaining(['every step was done before']) });
    expect(changes(base, is).elsewhere).toEqual([]);
    expect(stamps(base)['9.us/3/9.us.tpr']).toBe(is['9.us/3/9.us.tpr']);
  }, 60_000);

  it('a window only prepared can be rerun too, and twice: each folder is kept', async () => {
    const { base, b, at } = await finished({}, [3]);
    await rerun(b, at, AS_IT_WAS);
    await new Promise(r => setTimeout(r, 1100)); // a folder's name holds the second it was moved
    await rerun(b, at, AS_IT_WAS);
    expect(readdirSync(join(base, US, 'replaced'))).toHaveLength(2);
    expect(record(base).moved!.map(m => m.window)).toEqual([3, 3]);
  }, 60_000);

  it('from another start frame: the pull\'s nearest its centre, or a finished neighbour\'s last', async () => {
    const { base, b, at } = await finished();
    writeFileSync(join(base, US, '3/start.gro'), 'constructed: a start frame of its own\n');
    const pull = previewRerun(b, at, { why: 'start', from: 'pull' });
    expect(pull.start).toMatch(/^the pull's frame nearest 0\.8 nm: \d+ ps, 0\.8\d* nm in 8\.pull\/pullx\.xvg · it is the frame it had: only the random seed is new$/);
    await rerun(b, at, { why: 'start', from: 'pull' });
    expect(text(base, '9.us/3/start.gro')).not.toContain('of its own');
    expect(record(base).moved!.at(-1)).toMatchObject({ why: 'from the pull\'s frame nearest its centre' });

    const other = await finished(), was = stamps(other.base), last = previewRerun(other.b, other.at, { why: 'start', from: 4 });
    expect(last.start).toBe('window 4\'s last frame, 9.us/4/9.us.gro · the two windows then no longer start independently');
    await rerun(other.b, other.at, { why: 'start', from: 4 });
    expect(text(other.base, '9.us/3/start.gro')).toBe('constructed: window 4\'s last frame\n');
    expect(changes(other.base, was).elsewhere).toEqual([]);
    const rec = record(other.base);
    expect(rec.windows!.find(w => w.window === 3)).toMatchObject({ donor: 4, last: true, start: 0.8, reference: 0.8 });
    expect(umbrellaRows(other.b.get(other.at.run)!, null)[0].windows[2]).toMatchObject({ built: { donor: 4, last: true }, said: [expect.stringMatching(/^rerun \d{4}-\d\d-\d\d \d\d:\d\d, from window 4's last frame$/)] });
    expect((await other.b.start(PLAN, ONE, opts(other.base)).done).systems[0].notes).toContain('every step was done before');
  }, 60_000);

  it('a start frame that isn\'t there is refused: a neighbour that isn\'t finished, a window that is no neighbour, the pull\'s trajectory gone', async () => {
    const { base, b, at } = await finished({}, [2]);
    await refused(base, () => rerun(b, at, { why: 'start', from: 2 }), /^window 2 isn't finished \(no 9\.us\.gro in 9\.us\/2\): only a finished neighbour's last frame is taken$/);
    await refused(base, () => rerun(b, at, { why: 'start', from: 7 }), /^window 7 is not a neighbour of window 3: its neighbours are windows 2 and 4$/);
    unlinkSync(join(base, S, '8.pull/8.pull.xtc'));
    await refused(base, () => rerun(b, at, { why: 'start', from: 'pull' }), /^the pull's frames can't be read: 8\.pull\/8\.pull\.xtc isn't there/);
  }, 60_000);

  it('with another k: its own mdp with that value, its start frame kept, the plan in build.json follows; with another centre: the pull\'s frame there', async () => {
    const { base, b, at } = await finished(), was = stamps(base), mdp = text(base, '9.us/3/9.us.mdp');
    // Its own mdp, not the template: a line of its own stays.
    writeFileSync(join(base, US, '3/9.us.mdp'), mdp + 'nstenergy = 123\n');
    const p = previewRerun(b, at, { why: 'values', k: 2000 });
    expect(p.mdp).toEqual({ from: 'its own, with these values', changes: [{ key: 'pull_coord1_k', now: '1000', then: '2000' }], same: p.mdp.same });
    expect(p.overlaps.map(o => [o.n, +o.now.toFixed(3), +o.then.toFixed(3)])).toEqual([[2, 0.049, 0.021], [4, 0.049, 0.021]]);
    expect(p.start).toBe('the start frame it had');
    await rerun(b, at, { why: 'values', k: 2000 });
    expect(text(base, '9.us/3/9.us.mdp')).toBe((mdp + 'nstenergy = 123\n').replace(/^(pull_coord1_k\s*= )1000/m, '$12000'));
    expect(record(base).moved!.at(-1)).toMatchObject({ why: 'k 1000 → 2000' });
    expect(record(base).plan.science.umbrella).toEqual({ windows: EIGHT.map(w => (w.n === 3 ? { ...w, k: 2000 } : w)), last: 9 });
    expect(record(base).windows!.find(w => w.window === 3)).toMatchObject({ centre: 0.8, k: 2000, reference: 0.8 });
    expect(changes(base, was).elsewhere).toEqual([]);

    const c = await finished();
    writeFileSync(join(c.base, US, '3/start.gro'), 'constructed: a start frame of its own\n');
    expect(previewRerun(c.b, c.at, { why: 'values', at: 0.7 }).start).toMatch(/^the pull's frame nearest 0\.7 nm: /);
    await rerun(c.b, c.at, { why: 'values', at: 0.7 });
    expect(text(c.base, '9.us/3/start.gro')).not.toContain('of its own');
    expect(text(c.base, '9.us/3/9.us.mdp')).toMatch(/^pull_coord1_init\s*= 0\.7\b/m);
    expect(record(c.base).moved!.at(-1)).toMatchObject({ why: 'centre 0.8 → 0.7 nm' });
    expect(record(c.base).windows!.find(w => w.window === 3)).toMatchObject({ centre: 0.7, reference: 0.7 });
  }, 60_000);

  it.each<[string, RerunAsk, RegExp]>([
    ['the values it has', { why: 'values', at: 0.8, k: 1000 }, /^0\.8 nm and k 1000 are what window 3 has: change one, or rerun it as it was$/],
    ['another window\'s centre', { why: 'values', at: 1 }, /^window 4 has the centre 1 nm already$/],
    ['a k of 0', { why: 'values', k: 0 }, /^a force constant is a number above 0$/],
    ['a centre below 0', { why: 'values', at: -1 }, /^a centre is a distance above 0 nm$/],
    ['a centre past the box', { why: 'values', at: 30 }, /window 3 at 30 nm is past 0\.49 × the smallest box edge/],
  ])('%s: refused', async (_, ask, words) => {
    const { base, b, at } = await finished();
    await refused(base, () => rerun(b, at, ask), words);
  }, 60_000);

  it('after I changed the mdp template: the template as it is now, its differences said before; one that can\'t work is refused', async () => {
    const { base, b, at } = await finished(), file = join(base, 'inputs/10.us.1.mdp'), tpl = readFileSync(file, 'utf8');
    writeFileSync(file, tpl.replace(/^nsteps.*$/m, 'nsteps = 1000') + '\nemtol = 50\n');
    const p = previewRerun(b, at, { why: 'template' });
    expect(p.mdp.from).toBe('inputs/10.us.1.mdp as it is now');
    expect(p.mdp.changes.map(c => c.key + ' ' + (c.now === null) + ' ' + c.then)).toEqual(['nsteps false 1000', 'emtol true 50']);
    await rerun(b, at, { why: 'template' });
    expect(text(base, '9.us/3/9.us.mdp')).toMatch(/^emtol = 50$/m);
    expect(text(base, '9.us/3/9.us.mdp')).toMatch(/^pull_coord1_init\s*= 0\.8\b/m);
    expect(record(base).moved!.at(-1)).toMatchObject({ why: 'after the mdp template changed: nsteps, emtol' });

    const c = await finished();
    writeFileSync(join(c.base, 'inputs/10.us.1.mdp'), tpl.replace(/^pull[-_]coord1[-_]k.*$/m, ''));
    await refused(c.base, () => rerun(c.b, c.at, { why: 'template' }), /^inputs\/10\.us\.1\.mdp sets no pull-coord1-k/);
    unlinkSync(join(c.base, 'inputs/10.us.1.mdp'));
    await refused(c.base, () => rerun(c.b, c.at, { why: 'template' }), /^inputs\/10\.us\.1\.mdp/);
  }, 60_000);

  it('before the press: what is moved, what is prepared, and the submit line; nothing is written', async () => {
    const { base, b, at } = await finished(), was = stamps(base), p = previewRerun(b, at, AS_IT_WAS), files = readdirSync(join(base, US, '3'));
    expect(p).toMatchObject({ was: EIGHT[2], window: EIGHT[2], temp: 310.15, job: null, submits: false, submit: 'qq submit -q gpu ' + US + '/3/hmr+fast+6_us_hhhhhhhh_3.sh' });
    expect(p.moved).toEqual({ from: '9.us/3', to: '9.us/replaced/3_<date>_<time>', files: files.length, size: files.reduce((n, f) => n + readFileSync(join(base, US, '3', f)).length, 0) });
    expect(p.prepared).toEqual(['start.gro', '9.us.mdp', '9.us.tpr', '9.us_mdout.mdp', 'hmr+fast+6_us_hhhhhhhh_3.sh']);
    expect(p.mdp).toMatchObject({ from: 'its own', changes: [] });
    expect(stamps(base)).toEqual(was);
  }, 60_000);

  it('what it had and hasn\'t any more is refused: no start frame, no mdp; a window with no folder', async () => {
    const { base, b, at } = await finished();
    renameSync(join(base, US, '3/start.gro'), join(base, US, '3/gone.gro'));
    await refused(base, () => rerun(b, at, AS_IT_WAS), /^9\.us\/3 has no start\.gro: choose another start frame$/);
    renameSync(join(base, US, '3/9.us.mdp'), join(base, US, '3/gone.mdp'));
    await refused(base, () => rerun(b, at, { why: 'start', from: 'pull' }), /^9\.us\/3 has no 9\.us\.mdp: rerun it from the mdp template$/);
    rmSync(join(base, US, '5'), { recursive: true });
    await refused(base, () => rerun(b, { ...at, window: 5 }, AS_IT_WAS), /^window 5 has no folder 9\.us\/5: continue the system to prepare it$/);
    await refused(base, () => rerun(b, { ...at, window: 12 }, AS_IT_WAS), /^this system has no window 12$/);
  }, 60_000);
});

describe('never under a job', () => {
  it.each([['Q', 'queued'], ['R', 'running'], ['H', 'queued'], ['E', 'running']])('a job submitted since the last read (%s) is refused, by the read made on the press', async (letter, word) => {
    const { base, b, at } = await finished({ jobs: () => null, jobsNow: now('9.us/3', letter) });
    await refused(base, () => rerun(b, at, AS_IT_WAS), new RegExp('^window 3 is not touched: qq job 1500135 is ' + word + ', as qq says now, in \\S+/9\\.us/3 · wait for it, or end it yourself with qq kill 1500135 · gmx-cypher doesn\'t kill jobs$'));
  }, 60_000);

  it('another window\'s job, or one that ended, is no reason; the last read is said before the press', async () => {
    const { b, at } = await finished({ jobs: () => queued('9.us/3', 'R'), jobsNow: now('9.us/4', 'R') });
    expect(previewRerun(b, at, AS_IT_WAS).job).toMatch(/^qq job 1500135 was running at \d{4}-\d\d-\d\d \d\d:\d\d, in \S+\/9\.us\/3$/);
    await rerun(b, at, AS_IT_WAS);
    const c = await finished({ jobsNow: now('9.us/3', 'F') });
    await rerun(c.b, c.at, AS_IT_WAS);
  }, 60_000);

  it('qq not answering moves nothing, until you say for this window that it isn\'t running; what qq says counts before that', async () => {
    const no = async () => ({ ...(await now()()), qq: { ok: false as const, error: 'qq jobs -e failed (exit 1): no valid Kerberos ticket' } });
    const { base, b, at } = await finished({ jobsNow: no }), was = stamps(base);
    await expect(rerun(b, at, AS_IT_WAS)).rejects.toThrow(Unanswered);
    await refused(base, () => rerun(b, at, AS_IT_WAS), /^qq can't be read, so nothing was moved: qq jobs -e failed \(exit 1\): no valid Kerberos ticket$/);
    await rerun(b, at, AS_IT_WAS, true);
    expect(changes(base, was)).toMatchObject({ to: expect.stringMatching(REPLACED), elsewhere: [] });
    const c = await finished({ jobsNow: now('9.us/3', 'R') });
    await refused(c.base, () => rerun(c.b, c.at, AS_IT_WAS, true), /^window 3 is not touched: qq job 1500135 is running/);
  }, 60_000);

  it('qq\'s own file in the folder of a job that hasn\'t ended counts as running, though qq lists none; finished, failed or killed, it has ended', async () => {
    const { base, b, at } = await finished(), info = join(base, US, '3', QQINFO), real = readFileSync(info, 'utf8');
    // The words of the other states are qq 0.10.1's own (its NaiveState); only a finished job's file is a real one.
    for (const word of ['running', 'queued', 'unknown']) {
      writeFileSync(info, real.replace('job_state: finished', 'job_state: ' + word));
      await refused(base, () => rerun(b, at, AS_IT_WAS), new RegExp('^window 3 is not touched: 9\\.us/3/hmr\\+fast\\+6_us_hhhhhhhh_3\\.qqinfo says its job 1500375 is ' + word + ', and qq jobs doesn\'t list it as ended · if it is gone, qq clear in 9\\.us/3 takes qq\'s files away$'));
    }
    writeFileSync(info, 'not a job\'s file\n');
    await refused(base, () => rerun(b, at, AS_IT_WAS), /says its job \? is unknown/);
    for (const word of ['failed', 'killed']) {
      const c = await finished(), f = join(c.base, US, '3', QQINFO);
      writeFileSync(f, real.replace('job_state: finished', 'job_state: ' + word));
      await rerun(c.b, c.at, AS_IT_WAS);
      expect(existsSync(f)).toBe(false);
    }
  }, 60_000);

  it('a folder no build of gmx-cypher made, and a link in the way: refused', async () => {
    const { base, b, at } = await finished(), file = join(base, S, 'build.json'), rec = record(base);
    writeFileSync(file, JSON.stringify({ ...rec, folders: rec.folders.filter(f => f !== US + '/3') }));
    await refused(base, () => rerun(b, at, AS_IT_WAS), /^9\.us\/3 was not made by gmx-cypher: it is left as it is$/);
    writeFileSync(file, JSON.stringify(rec));
    symlinkSync(tmp('elsewhere'), join(base, US, 'replaced'));
    await refused(base, () => rerun(b, at, AS_IT_WAS), /9\.us\/replaced is a link: nothing is moved through it$/);
    const c = await finished();
    renameSync(join(c.base, US, '3'), join(c.base, 'three'));
    symlinkSync(join(c.base, 'three'), join(c.base, US, '3'));
    await refused(c.base, () => rerun(c.b, c.at, AS_IT_WAS), /9\.us\/3 is a link: nothing is moved through it$/);
  }, 60_000);

  it('one thing at a time: not while a build runs, and no build while a window is prepared; a build it doesn\'t know is named', async () => {
    let answer = () => {};
    const { base, b, at } = await finished({ jobsNow: () => new Promise(r => { answer = () => void now()().then(r); }) });
    const first = rerun(b, at, AS_IT_WAS);
    await wait();
    expect(() => b.start(PLAN, ONE, opts(base))).toThrow('a window of ' + S + ' is being changed: one at a time');
    await expect(rerun(b, { ...at, window: 4 }, AS_IT_WAS)).rejects.toThrow('a window of ' + S + ' is being changed: one at a time');
    answer();
    await first;
    const going = b.start(PLAN, ONE, opts(base));
    await expect(rerun(b, at, AS_IT_WAS)).rejects.toThrow('a build is running: one at a time');
    await going.done;
    // That build has the system now: a press on the older one's page works on it too.
    expect(previewRerun(b, at, AS_IT_WAS).moved.from).toBe('9.us/3');
    const other = await known(await copied(base), PLAN);
    await expect(rerun(other.b, at, AS_IT_WAS)).rejects.toThrow(/^this gmx-cypher doesn't know build b\w+: continue the system first \(systems, if a folder already exists: continue\)$/);
  }, 60_000);
});

describe('a failure half-way', () => {
  it('grompp fails: the old folder is back, by SHA-256 and time, what was half prepared is in failed/, and a build continued finds nothing to do', async () => {
    const { base, b, at } = await finished(), was = stamps(base), rec = record(base);
    process.env.FAKE_GMX_FATAL = '3/9.us.tpr';
    await expect(rerun(b, at, { why: 'values', k: 2000 })).rejects.toThrow(/^window 3 was not prepared, and its folder is back as it was · US · window 3: grompp: [\s\S]+ · what was half prepared is in 9\.us\/failed\/3_\d{8}_\d{6}$/);
    delete process.env.FAKE_GMX_FATAL;
    const { is, to, elsewhere } = changes(base, was);
    expect(to).toMatch(/^9\.us\/failed\/3_\d{8}_\d{6}$/);
    expect(elsewhere).toEqual([]);
    for (const p of Object.keys(was)) if (p !== 'build.json') expect([p, is[p]]).toEqual([p, was[p]]);
    expect(existsSync(join(base, S, to, '9.us.mdp'))).toBe(true);
    const after = record(base);
    expect([after.plan, after.steps, after.windows]).toEqual([rec.plan, rec.steps, rec.windows]);
    expect(after.moved!.at(-1)).toMatchObject({ window: 3, why: 'rerun, k 1000 → 2000: not prepared' });
    expect(umbrellaRows(b.get(at.run)!, null)[0].windows[2].state).toBe('done');
    expect((await b.start(PLAN, ONE, opts(base)).done).systems[0].notes).toContain('every step was done before');
  }, 60_000);

  it('the old folder can\'t come back: where it is, is named, and the record says it', async () => {
    const { base, b, at } = await finished(), was = stamps(base);
    process.env.FAKE_GMX_FATAL = '3/9.us.tpr';
    // A file where 9.us/failed/ would be made: the half prepared folder can't leave, so the old one can't come back.
    writeFileSync(join(base, US, 'failed'), 'constructed: in the way\n');
    await expect(rerun(b, at, AS_IT_WAS)).rejects.toThrow(/^window 3 was not prepared: US · window 3: grompp: [\s\S]+\nand its folder could not be put back \([^\n]+\): it is whole in 9\.us\/replaced\/3_\d{8}_\d{6} · move what is in 9\.us\/3 away, and that folder back there$/);
    const { is, to } = changes(base, was);
    expect(to).toMatch(REPLACED);
    for (const [p, h] of Object.entries(was)) if (p.startsWith('9.us/3/')) expect(is[p.replace('9.us/3', to)]).toBe(h);
  }, 60_000);
});

describe('what follows a rerun', () => {
  it('submitted for me, when the setting says so: this window\'s script alone', async () => {
    const log = process.env.FAKE_QQ_LOG = join(tmp('qq'), 'log');
    const { base, b, at } = await finished({ submit: () => ({ qq: RUNNER + 'test/fake-qq.mjs', queue: 'short' }) });
    expect(previewRerun(b, at, AS_IT_WAS)).toMatchObject({ submits: true, submit: expect.stringMatching(/^qq submit -q short /) });
    const done = await rerun(b, at, AS_IT_WAS);
    const calls = readFileSync(log, 'utf8').trim().split('\n').map(l => JSON.parse(l));
    expect(calls.map(c => [c.args.join(' '), c.cwd.slice(base.length + 1)])).toEqual([['submit -q short hmr+fast+6_us_hhhhhhhh_3.sh', US + '/3']]);
    expect(done.submitted).toMatch(/^window 3: qq job 1500135\S* submitted$/);
  }, 60_000);

  it('a saved plan continued: the system keeps its own windows, and says so before and after; the plan\'s other values apply', async () => {
    const { base, b, at } = await finished(), sys = { dir: S, method: 'hmr+fast+6', saccharide: 'o111', sequence: 'hhhhhhhh' };
    const saved: BuildPlan = { ...PLAN, science: { ...PLAN.science, maxwarn: 7 } }, kept = /^hmr\+fast\+6 \/ o111 \/ hhhhhhhh, continued: its own 8 umbrella windows are kept, as changed on the page on \d{4}-\d\d-\d\d \d\d:\d\d$/;
    expect(umbrellaCheck(base, saved, [sys as never])!.checks.filter(c => kept.test(c.text))).toEqual([]);
    await rerun(b, at, { why: 'values', k: 2000 });
    expect(umbrellaCheck(base, saved, [sys as never])!.checks.filter(c => kept.test(c.text))).toMatchObject([{ level: 'info' }]);
    const was = stamps(base), s = (await b.start(saved, ONE, opts(base)).done).systems[0];
    expect(s.error).toBeUndefined();
    expect(s.notes).toEqual(expect.arrayContaining([expect.stringMatching(/^its own 8 umbrella windows are kept, as changed on the page on \d{4}-\d\d-\d\d \d\d:\d\d: the build plan's are not used$/)]));
    expect(changes(base, was).elsewhere).toEqual([]);
    expect(stamps(base)['9.us/3/9.us.tpr']).toBe(was['9.us/3/9.us.tpr']);
    expect(record(base).plan.science).toMatchObject({ maxwarn: 7, umbrella: { windows: expect.arrayContaining([{ n: 3, at: 0.8, k: 2000 }]) } });
    // And once more: the mark stays in build.json, and the note is said once.
    const twice = (await b.start(saved, ONE, opts(base)).done).systems[0];
    expect(twice.error).toBeUndefined();
    expect(twice.notes.filter(n => n.startsWith('its own 8 '))).toHaveLength(1);
  }, 60_000);

  it('what replaced runs take up is counted, for you to delete', async () => {
    const { base, b, at } = await finished(), size = previewRerun(b, at, AS_IT_WAS).moved.size;
    expect(umbrellaRows(b.get(at.run)!, null)[0].aside).toEqual({ folders: 0, size: 0 });
    await rerun(b, at, AS_IT_WAS);
    expect(umbrellaRows(b.get(at.run)!, null)[0].aside).toEqual({ folders: 1, size });
    rmSync(join(base, US, 'replaced'), { recursive: true });
    expect(umbrellaRows(b.get(at.run)!, null)[0].aside).toEqual({ folders: 0, size: 0 });
    // Deleted by you: nothing misses it.
    expect((await b.start(PLAN, ONE, opts(base)).done).systems[0].notes).toContain('every step was done before');
  }, 60_000);
});
