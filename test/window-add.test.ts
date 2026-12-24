// An umbrella window added to a built system, taken out, left out of WHAM and put back, from the page (8b R4). The other
// windows' files stay as they are, by SHA-256 and by time; a number is never given twice in a system's folder; the
// summary, the overview, the cluster's jobs and WHAM's offer follow. Fake tools; what a run left is constructed.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { umbrellaRows } from '../server/build-report';
import { listOverview } from '../server/overview';
import { findWindows } from '../server/wham';
import { add, leaveOut, previewAdd, putBack, rerun, takeOut, Unanswered } from '../server/window-actions';
import { whamOffer } from '../src/lib/build/analyse';
import { jobSystem, jobSystemText } from '../src/lib/build/jobs';
import { OVERVIEW_TEMPLATE, overviewRows } from '../src/lib/build/overview';
import { ticked } from '../src/lib/wham';
import { RUNNER } from './helpers';
import { EIGHT, finished, now, ONE, opts, PLAN, prepared, put, record, refused, RUN, S, stamps, US } from './umbrella-system';

type Got = Awaited<ReturnType<typeof finished>>;
const text = (base: string, f: string) => readFileSync(join(base, S, f), 'utf8'), sys = (g: Got) => ({ run: g.at.run, dir: S }), win = (g: Got, window: number) => ({ ...sys(g), window });
/** The paths that changed, build.json and `own` aside. */
const others = (base: string, was: Record<string, string>, own: RegExp) => { const is = stamps(base); return [...new Set([...Object.keys(was), ...Object.keys(is)])].filter(p => p !== 'build.json' && was[p] !== is[p] && !own.test(p)); };
/** What the pages say of the system's windows: the summary's and progress's numbers in their order, the overview's count and what its plan doesn't have, WHAM's windows found and ticked, a job's words. */
function pages({ base, b, at }: Got, job = 3) {
  const row = umbrellaRows(b.get(at.run)!, null)[0], o = overviewRows(listOverview(join(base, 'solutions'), OVERVIEW_TEMPLATE, [base])).rows[0], us = o.stages.find(s => s.id === 'us')!, w = whamOffer(base, S), found = findWindows(w.root, w.glob, w.pull, [base]);
  const n = (rel: string) => Number(rel.split('/')[0]);
  return { summary: row.windows.map(x => x.n), states: row.windows.map(x => x.state), overview: us.done + ' of ' + us.of, extra: o.notInPlan, found: found.map(f => n(f.rel)), wham: ticked(found).map(f => Number(f.tpr.split('/').at(-2))),
    cluster: jobSystemText(jobSystem('/mnt/storage/x/' + US + '/' + job, [{ dir: S }])!) };
}
const ALL = [1, 2, 3, 4, 5, 6, 7, 8];
beforeAll(async () => { await prepared(PLAN); }, 60_000);
afterEach(() => { for (const k of ['FAKE_GMX_FATAL', 'FAKE_QQ_LOG']) delete process.env[k]; });

describe('add a window', () => {
  it('between two finished windows: its own number, the pull\'s frame nearest its centre, the template with its centre and k; every other file as it was', async () => {
    const g = await finished(), { base, b, at } = g, was = stamps(base), p = previewAdd(b, sys(g), { at: 1.25, k: 1000 });
    expect(p).toMatchObject({ window: { n: 10, at: 1.25, k: 1000 }, submits: false, temp: expect.any(Number), submit: 'qq submit -q gpu ' + US + '/10/hmr+fast+6_us_hhhhhhhh_10.sh' });
    expect(p.start).toMatch(/^the pull's frame nearest 1\.25 nm: \d+ ps, 1\.2\d\d nm in 8\.pull\/pullx\.xvg$/);
    expect(p.mdp.from).toBe('inputs/10.us.1.mdp as it is now');
    expect(p.mdp.differs).toEqual([]);
    expect(p.prepared).toEqual(['start.gro', '9.us.mdp', '9.us.tpr', '9.us_mdout.mdp', 'hmr+fast+6_us_hhhhhhhh_10.sh']);
    expect(stamps(base)).toEqual(was);
    const done = await add(b, sys(g), { at: 1.25, k: 1000 });
    expect(done).toMatchObject({ window: 10, submit: p.submit, submitted: null });
    expect(readdirSync(join(base, US, '10')).sort()).toEqual(['9.us.mdp', '9.us.tpr', '9.us_mdout.mdp', 'hmr+fast+6_us_hhhhhhhh_10.sh', 'start.gro']);
    expect(text(base, '9.us/10/9.us.mdp')).toMatch(/^pull[-_]coord1[-_]init\s*=\s*1\.25\b/m);
    expect(others(base, was, /^9\.us\/10\//)).toEqual([]);
    // The plan in build.json follows, and says when; the submit line is the build's, beside the others'.
    const rec = record(base);
    expect(rec.plan.science.umbrella).toEqual({ windows: [...PLAN.science.umbrella.windows, { n: 10, at: 1.25, k: 1000 }], last: 10 });
    expect(rec.windows!.find(w => w.window === 10)).toMatchObject({ centre: 1.25, k: 1000, added: expect.stringMatching(/^\d{4}-/) });
    expect(b.get(at.run)!.systems[0].submit).toContain(p.submit);
    expect(umbrellaRows(b.get(at.run)!, null)[0].windows.find(w => w.n === 10)!.said).toEqual([expect.stringMatching(/^added \d{4}-\d\d-\d\d \d\d:\d\d$/)]);
    expect(pages(g, 10)).toEqual({ summary: [1, 2, 3, 4, 10, 5, 6, 7, 8], states: ['done', 'done', 'done', 'done', 'prepared', 'done', 'done', 'done', 'done'], overview: '8 of 9', extra: [], found: [...ALL, 10], wham: ALL, cluster: 'hmr+fast+6 / o111 / hhhhhhhh · umbrella window 10' });
    // Your saved plan continued: the system keeps its nine, and nothing is done again.
    const had = stamps(base), s = (await b.start(PLAN, ONE, opts(base)).done).systems[0];
    expect(s).toMatchObject({ status: 'cluster', notes: expect.arrayContaining(['every step was done before']) });
    expect(others(base, had, /^$/)).toEqual([]);
  }, 60_000);

  it('at both ends, one after the other', async () => {
    const g = await finished(), { base, b } = g, was = stamps(base);
    await add(b, sys(g), { at: 0.3, k: 2000 }); await add(b, sys(g), { at: 3.2, k: 800 });
    expect(others(base, was, /^9\.us\/1[01]\//)).toEqual([]);
    expect(pages(g)).toMatchObject({ summary: [10, 1, 2, 3, 4, 5, 6, 7, 8, 11], overview: '8 of 10', wham: ALL });
    expect(record(base).plan.science.umbrella.last).toBe(11);
  }, 60_000);

  it('a number that the system\'s folder has had is not given again: in 9.us/, failed/, replaced/ or removed/', async () => {
    const g = await finished(), { base, b } = g, next = () => previewAdd(b, sys(g), { at: 1.25, k: 1000 }).window.n;
    for (const [f, n] of [['12', 13], ['failed/14_20261201_100000', 15], ['replaced/16_20261201_100000', 17], ['removed/18_20261201_100000', 19]] as const) { mkdirSync(join(base, US, f), { recursive: true }); expect(next()).toBe(n); }
  }, 60_000);

  it('the pull\'s trajectory is gone: the nearest finished neighbour\'s last frame, said; with neither finished it is refused', async () => {
    const g = await finished({}, [5]), { base, b } = g;
    unlinkSync(join(base, S, '8.pull/8.pull.xtc'));
    const p = previewAdd(b, sys(g), { at: 1.3, k: 1000 });
    expect(p.start).toBe('window 4\'s last frame, 9.us/4/9.us.gro: 8.pull/8.pull.xtc isn\'t there · the two windows then no longer start independently');
    await add(b, sys(g), { at: 1.3, k: 1000 });
    expect(text(base, '9.us/10/start.gro')).toBe(text(base, '9.us/4/9.us.gro'));
    expect(umbrellaRows(b.get(g.at.run)!, null)[0].windows.find(w => w.n === 10)!.built).toMatchObject({ time: null, pullx: null, donor: 4, last: true });
    unlinkSync(join(base, US, '4/9.us.gro'));
    await refused(base, () => add(b, sys(g), { at: 1.4, k: 1000 }), /^the pull's frames can't be read \(8\.pull\/8\.pull\.xtc isn't there\), and no neighbour is finished: windows 10 and 5$/);
  }, 60_000);

  it('the template changed since: what differs from each neighbour is said before, and a neighbour\'s settings can be taken instead', async () => {
    const g = await finished(), { base, b } = g, tpl = join(base, 'inputs/10.us.1.mdp');
    writeFileSync(tpl, readFileSync(tpl, 'utf8').replace(/^nsteps\s*=.*$/m, 'nsteps = 1000'));
    const p = previewAdd(b, sys(g), { at: 1.25, k: 1000 });
    expect(p.mdp.differs.map(d => [d.n, d.changes.map(c => c.key), d.changes[0].then])).toEqual([[4, ['nsteps'], '1000'], [5, ['nsteps'], '1000']]);
    const own = previewAdd(b, sys(g), { at: 1.25, k: 1000, mdp: 4 });
    expect(own.mdp).toEqual({ from: 'window 4\'s, with this centre and k', differs: [] });
    await add(b, sys(g), { at: 1.25, k: 1000, mdp: 4 });
    expect(text(base, '9.us/10/9.us.mdp')).toBe(text(base, '9.us/4/9.us.mdp').replace(/^(pull[-_]coord1[-_]init\s*=\s*)1\b/m, '$11.25'));
  }, 60_000);

  it('refused in words, with every file as it was: a centre taken, past the box, not a distance; a template that can\'t work', async () => {
    const g = await finished(), { base, b } = g, tpl = join(base, 'inputs/10.us.1.mdp');
    await refused(base, () => add(b, sys(g), { at: 1.5, k: 1000 }), /^window 5 has the centre 1\.5 nm already$/);
    await refused(base, () => add(b, sys(g), { at: 9, k: 1000 }), /9 nm/);
    await refused(base, () => add(b, sys(g), { at: 0, k: 1000 }), /^a centre is a distance above 0 nm$/);
    await refused(base, () => add(b, sys(g), { at: 1.2, k: 0 }), /^a force constant is a number above 0$/);
    writeFileSync(tpl, readFileSync(tpl, 'utf8').replace(/^pull[-_]coord1[-_]k\b.*$/m, ''));
    await refused(base, () => add(b, sys(g), { at: 1.2, k: 1000 }), /sets no pull[-_]coord1[-_]k/);
  }, 60_000);

  it('a step that fails adds nothing: what was half prepared is in 9.us/failed/, and that number is not given again', async () => {
    const g = await finished(), { base, b } = g, was = stamps(base), plan = record(base).plan;
    process.env.FAKE_GMX_FATAL = '10/9.us.tpr';
    await expect(add(b, sys(g), { at: 1.25, k: 1000 })).rejects.toThrow(/^window 10 was not added · [\s\S]*what was half prepared is in 9\.us\/failed\/10_\d{8}_\d{6}$/);
    delete process.env.FAKE_GMX_FATAL;
    expect(others(base, was, /^9\.us\/failed\/10_/)).toEqual([]);
    expect(existsSync(join(base, US, '10'))).toBe(false);
    expect(record(base).plan).toEqual(plan);
    expect(previewAdd(b, sys(g), { at: 1.25, k: 1000 }).window.n).toBe(11);
  }, 60_000);
});

describe('take one out, leave it out of WHAM, put it back', () => {
  it.each([['the first', 1], ['a middle one', 4], ['the last', 8]])('%s: its folder moves whole, the plan follows, the others stay; put back, all is as it was', async (_, n) => {
    const g = await finished(), { base, b } = g, was = stamps(base), rec = record(base), left = ALL.filter(x => x !== n);
    const { moved } = await takeOut(b, win(g, n)), is = stamps(base);
    expect(moved).toMatch(new RegExp('^9\\.us/removed/' + n + '_\\d{8}_\\d{6}$'));
    for (const [p, h] of Object.entries(was)) if (p.startsWith('9.us/' + n + '/')) expect([p, is[p.replace('9.us/' + n, moved)]]).toEqual([p, h]);
    expect(others(base, was, new RegExp('^9\\.us/(' + n + '|removed)/'))).toEqual([]);
    expect(record(base).plan.science.umbrella).toEqual({ windows: PLAN.science.umbrella.windows.filter(w => w.n !== n), last: 9 });
    expect(record(base).moved!.at(-1)).toMatchObject({ from: US + '/' + n, to: S + '/' + moved, window: n, why: 'taken out' });
    expect(b.get(g.at.run)!.systems[0].submit.some(l => l.endsWith('_' + n + '.sh'))).toBe(false);
    expect(pages(g)).toMatchObject({ summary: left, overview: '7 of 7', extra: [], found: left, wham: left });
    expect(umbrellaRows(b.get(g.at.run)!, null)[0].removed).toEqual([{ n, at: rec.windows!.find(w => w.window === n)!.centre, k: 1000, said: expect.stringMatching(/^taken out \d{4}-/) }]);
    // Its number is not given again, and your saved plan continued neither brings it back nor touches the others.
    expect(previewAdd(b, sys(g), { at: 1.25, k: 1000 }).window.n).toBe(10);
    expect((await b.start(PLAN, ONE, opts(base)).done).systems[0].notes).toContain('every step was done before');
    expect(others(base, is, /^$/)).toEqual([]);
    await putBack(b, win(g, n));
    expect(others(base, was, /^$/)).toEqual([]);
    expect(record(base).plan.science.umbrella.windows).toEqual(PLAN.science.umbrella.windows);
    expect(pages(g)).toMatchObject({ summary: ALL, overview: '8 of 8', extra: [], found: ALL, wham: ALL });
    expect(umbrellaRows(b.get(g.at.run)!, null)[0]).toMatchObject({ removed: [], aside: { folders: 0 } });
    expect((await b.start(PLAN, ONE, opts(base)).done).systems[0].notes).toContain('every step was done before');
  }, 60_000);

  it('taking one out is refused while its job runs, without qq\'s answer, or when it is the only one', async () => {
    const running = await finished({ jobsNow: now('9.us/4', 'R') });
    await refused(running.base, () => takeOut(running.b, win(running, 4)), /^window 4 is not touched: qq job 1500135 is running, as qq says now, /);
    const g = await finished({ jobsNow: async () => ({ ...(await now()()), qq: { ok: false, error: 'qq: command not found' } }) as never });
    await expect(takeOut(g.b, win(g, 4))).rejects.toBeInstanceOf(Unanswered);
    for (const n of ALL.slice(0, 7)) await takeOut(g.b, win(g, n), true);
    await refused(g.base, () => takeOut(g.b, win(g, 8), true), /^window 8 is the only one left: turn the umbrella stage off in the build plan instead$/);
  }, 60_000);

  it('put back is refused when another window has its centre, or its folder is gone', async () => {
    const g = await finished(), { base, b } = g;
    const { moved } = await takeOut(b, win(g, 4));
    await add(b, sys(g), { at: 1, k: 1500 });
    await refused(base, () => putBack(b, win(g, 4)), /^window 10 has the centre 1 nm already$/);
    await takeOut(b, win(g, 10));
    rmSync(join(base, S, moved), { recursive: true });
    await refused(base, () => putBack(b, win(g, 4)), /^window 4 is not in 9\.us\/removed\/ any more$/);
    expect(umbrellaRows(b.get(g.at.run)!, null)[0].removed.map(r => r.n)).toEqual([10]);
  }, 60_000);

  it('left out of WHAM only: nothing moves, WHAM names it and leaves it unticked; put back, it is ticked', async () => {
    const g = await finished(), { base, b } = g, was = stamps(base);
    await leaveOut(b, win(g, 6));
    expect(others(base, was, /^$/)).toEqual([]);
    expect(pages(g)).toMatchObject({ summary: ALL, overview: '8 of 8', extra: [], found: ALL, wham: ALL.filter(n => n !== 6) });
    const w = whamOffer(base, S);
    expect(findWindows(w.root, w.glob, w.pull, [base]).filter(f => f.leftOut).map(f => f.rel)).toEqual(['6/9.us.tpr']);
    expect(umbrellaRows(b.get(g.at.run)!, null)[0].windows.filter(x => x.leftOut).map(x => x.n)).toEqual([6]);
    // Rerun, it stays left out: only you put it back.
    await rerun(b, win(g, 6), { why: 'same' }); put(base, '9.us/6', RUN);
    expect(pages(g).wham).toEqual(ALL.filter(n => n !== 6));
    await putBack(b, win(g, 6));
    expect(pages(g).wham).toEqual(ALL);
    await refused(base, () => putBack(b, win(g, 6)), /^window 6 is not taken out$/);
  }, 60_000);
});

describe('what WHAM sampled, for the window offered', () => {
  it('the newest WHAM job\'s histograms by window; not those of a window rerun since, nor from a file that changed', async () => {
    const g = await finished(), { base, b } = g, out = join(base, US, 'wham'), histo = readFileSync(RUNNER + 'test/fixtures/wham/out/histo.xvg'), sampled = () => umbrellaRows(b.get(g.at.run)!, null)[0].sampled;
    expect(sampled()).toBeNull();
    mkdirSync(out);
    const file = (path: string, bytes: Buffer) => { writeFileSync(path, bytes); return { kind: 'xvg', path, size: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') }; };
    const profile = readFileSync(RUNNER + 'test/fixtures/wham/out/profile.xvg'), tpr = (n: number) => ({ tpr: { path: join(base, US, String(n), '9.us.tpr') }, coord: { type: 'umbrella', geometry: 'distance', start: false, init: EIGHT[n - 1].at, rate: 0, k: 1000 } });
    const outputs = [file(join(out, 'wham_9.us_profile.xvg'), profile), file(join(out, 'wham_9.us_histo.xvg'), histo)];
    // Nine columns, by the lists' order: 8, 7 … 1, and one of another folder.
    const job = (windows = [8, 7, 6, 5, 4, 3, 2, 1].map(tpr)) => writeFileSync(join(out, 'wham_9.us.run.json'), JSON.stringify({ format: 'gmx-cypher run', version: 3, analysis: 'wham', record: 'wham_9.us.run.json', job: 'j1', status: 'done', complete: true, ended: new Date().toISOString(),
      windows: [...windows, { ...tpr(1), tpr: { path: '/elsewhere/9.us.tpr' } }], options: [{ flag: 'temp', value: '300' }], outputs }));
    job();
    const s = sampled()!;
    expect(s).toMatchObject({ job: 'j1' });
    expect(Object.keys(s.of).map(Number)).toEqual(ALL);
    for (const n of ALL) expect(s.of[n].reduce((a, v) => a + v, 0)).toBeCloseTo(1, 9);
    expect(s.x[s.of[8].indexOf(Math.max(...s.of[8]))]).toBeLessThan(s.x[s.of[1].indexOf(Math.max(...s.of[1]))]);
    // One whose run input had another centre or k than the window has was not this window.
    job([8, 7, 6, 5, 4, 3, 2, 1].map(n => { const t = tpr(n); return n === 5 ? { ...t, coord: { ...t.coord, init: 1.4 } } : n === 6 ? { ...t, coord: { ...t.coord, k: 2000 } } : t; }));
    expect(Object.keys(sampled()!.of).map(Number)).toEqual([1, 2, 3, 4, 7, 8]);
    job();
    await new Promise(r => setTimeout(r, 5));
    await rerun(b, win(g, 3), { why: 'same' });
    expect(Object.keys(sampled()!.of).map(Number)).toEqual(ALL.filter(n => n !== 3));
    writeFileSync(join(out, 'wham_9.us_histo.xvg'), 'changed\n');
    expect(sampled()).toBeNull();
  }, 60_000);
});

describe('the batch\'s acceptance: eight finished windows; window 5 rerun with another k, one added at 0.9 nm, window 8 taken out', () => {
  it('the other six are the same by SHA-256 and time, every folder holds one run with its own run input, and WHAM uses the windows chosen', async () => {
    const g = await finished(), { b, base } = g, was = stamps(base), root = join(base, US), tpr = (d: string) => readFileSync(join(root, d, '9.us.tpr'), 'utf8'), ran = { 5: tpr('5'), 8: tpr('8') };
    await rerun(b, win(g, 5), { why: 'values', at: 1.5, k: 2000 });
    const { window } = await add(b, sys(g), { at: 0.9, k: 1000 });
    await takeOut(b, win(g, 8));
    expect(others(base, was, /^9\.us\/(5|10|8|replaced|removed)\//)).toEqual([]);
    // What ran is whole in its new folder, beside the run input it ran with; the two made anew hold no file of a run.
    const [five] = readdirSync(join(root, 'replaced')), [eight] = readdirSync(join(root, 'removed'));
    expect([tpr('replaced/' + five), tpr('removed/' + eight)]).toEqual([ran[5], ran[8]]);
    for (const d of ['replaced/' + five, 'removed/' + eight]) expect(RUN.every(f => existsSync(join(root, d, f)))).toBe(true);
    for (const n of [5, window]) expect(RUN.filter(f => existsSync(join(root, String(n), f)))).toEqual([]);
    expect(readFileSync(join(root, '5/9.us.mdp'), 'utf8')).toMatch(/pull[_-]coord1[_-]k\s*=\s*2000/);
    expect([window, existsSync(join(root, '8')), record(base).plan.science.umbrella.windows.map(w => w.n).sort((a, b) => a - b)]).toEqual([10, false, [1, 2, 3, 4, 5, 6, 7, 10]]);
    expect(pages(g).wham).toEqual([1, 2, 3, 4, 6, 7]);
    for (const n of ['5', '10']) put(base, '9.us/' + n, RUN);
    expect(pages(g).wham).toEqual([1, 2, 3, 4, 5, 6, 7, 10]);
  }, 60_000);
});
