// WHAM again after an umbrella window was rerun, added, taken out or left out (8b R5): what the newest PMF lacks, and when
// each window changed; which windows set-up ticks; the last two profiles for compare. The WHAM records are constructed,
// with the real sizes, times and SHA-256 of the windows' files; what a run left is constructed.
import { createHash } from 'node:crypto';
import { appendFileSync, mkdirSync, readFileSync, statSync, unlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { umbrellaRows } from '../server/build-report';
import { findWindows } from '../server/wham';
import { add, leaveOut, putBack, rerun, takeOut } from '../server/window-actions';
import { whamOffer } from '../src/lib/build/analyse';
import { windowsForWham } from '../src/lib/build/windows';
import { ticked } from '../src/lib/wham';
import { RUNNER } from './helpers';
import { EIGHT, finished, put, RUN, S, US } from './umbrella-system';

type Got = Awaited<ReturnType<typeof finished>>;
const win = (g: Got, window: number) => ({ run: g.at.run, dir: S, window }), row = (g: Got) => umbrellaRows(g.b.get(g.at.run)!, null)[0], later = () => new Promise(r => setTimeout(r, 5));
const info = (path: string) => { const st = statSync(path); return { path, size: st.size, mtime: st.mtime.toISOString(), sha256: createHash('sha256').update(readFileSync(path)).digest('hex') }; };
/** A finished WHAM job of set-up's over these windows as they are now; `more`: what its record says else. */
function wham({ base }: Got, ns: number[], stem = 'wham_9.us', more: object = {}) {
  const out = join(base, US, 'wham'), profile = join(out, stem + '_profile.xvg'), now = new Date().toISOString();
  mkdirSync(out, { recursive: true });
  writeFileSync(profile, readFileSync(RUNNER + 'test/fixtures/wham/out/profile.xvg'));
  writeFileSync(join(out, stem + '.run.json'), JSON.stringify({ format: 'gmx-cypher run', version: 3, analysis: 'wham', record: stem + '.run.json', job: stem, status: 'done', complete: true, started: now, ended: now,
    windows: ns.map(n => ({ tpr: info(join(base, US, String(n), '9.us.tpr')), pull: info(join(base, US, String(n), '9.us_pullf.xvg')), coord: { type: 'umbrella', geometry: 'distance', start: false, dim: [1, 1, 1], init: EIGHT[n - 1]?.at ?? 1.25, rate: 0, k: 1000 } })),
    options: [{ flag: 'temp', value: '300' }], outputs: [info(profile)], ...more }));
}
/** What the PMF is older than, without the dates' digits. */
const since = (g: Got) => row(g).pmf!.since.map(s => s.replace(/\d{4}-\d\d-\d\d \d\d:\d\d/, 'DATE'));

describe('a PMF older than its windows (8b R5)', () => {
  it('a window rerun, one added, one taken out, one left out: each named, with its date; put back as they were, none is', async () => {
    const g = await finished({}, [8]), { b } = g;
    wham(g, [1, 2, 3, 4, 5, 6, 7]);
    // Window 8 hasn't finished: the PMF isn't older for that.
    expect(row(g).pmf).toMatchObject({ since: [], when: expect.stringMatching(/^\d{4}-\d\d-\d\d \d\d:\d\d$/) });
    await later();
    await takeOut(b, win(g, 5)); await leaveOut(b, win(g, 6));
    expect(since(g)).toEqual(['window 6 left out by you DATE', 'window 5 taken out DATE']);
    // Ticked by hand all the same, in a WHAM made since: that PMF lacks nothing, and has nothing it shouldn't.
    await later();
    wham(g, [1, 2, 3, 4, 6, 7], 'wham_9.us (0)');
    expect(since(g)).toEqual([]);
    unlinkSync(join(g.base, US, 'wham/wham_9.us (0).run.json'));
    await putBack(b, win(g, 5)); await putBack(b, win(g, 6));
    expect(since(g)).toEqual([]);
    await rerun(b, win(g, 3), { why: 'values', at: 0.8, k: 1500 });
    await add(b, { run: g.at.run, dir: S }, { at: 1.25, k: 1000 });
    expect(since(g)).toEqual(['window 3 rerun DATE, k 1000 → 1500', 'window 10 added DATE']);
    // Taken out and put back since, they are still what the PMF lacks: one rerun, one added.
    for (const n of [3, 10]) { await takeOut(b, win(g, n)); await putBack(b, win(g, n)); }
    expect(since(g)).toEqual(['window 3 rerun DATE, k 1000 → 1500', 'window 10 added DATE']);
    // WHAM again, once both have finished: nothing is newer than it, and the one before stays for compare.
    for (const n of ['3', '10']) put(g.base, '9.us/' + n, RUN);
    expect(row(g).pmf!.before).toBeNull();
    await later();
    wham(g, [1, 2, 3, 4, 5, 6, 7, 10], 'wham_9.us (2)');
    const p = row(g).pmf!;
    expect(p).toMatchObject({ since: [], job: 'wham_9.us (2)', how: '2kT', record: join(g.base, US, 'wham/wham_9.us (2).run.json'), before: join(g.base, US, 'wham/wham_9.us.run.json') });
  }, 60_000);

  it('one that has finished since, or ran on; one whose run input was replaced by hand; one never in it. A file copied back unchanged is no change', async () => {
    const g = await finished({}, [8]), f = (n: number, name: string) => join(g.base, US, String(n), name);
    wham(g, [1, 2, 3, 4, 5, 6]);
    await later();
    utimesSync(f(2, '9.us.tpr'), new Date(), new Date(Date.now() + 5000));
    expect(since(g)).toEqual(['window 7 is not in it']);
    put(g.base, '9.us/8', RUN);
    utimesSync(f(8, '9.us.gro'), new Date(), new Date(Date.now() + 5000));
    appendFileSync(f(1, '9.us_pullf.xvg'), '20.0 1.0\n'); writeFileSync(f(4, '9.us.tpr'), 'another run input\n');
    expect(since(g)).toEqual(['window 1 ran on, to DATE', 'window 4 has another run input, of DATE', 'window 7 is not in it', 'window 8 finished DATE']);
  }, 60_000);
});

describe('a window rerun with the seed it had (8b R5)', () => {
  it('is another run even when its run input and the length of its pull file are the same', async () => {
    const g = await finished(), f = (name: string) => join(g.base, US, '4', name), was = readFileSync(f('9.us.tpr'));
    wham(g, [1, 2, 3, 4, 5, 6, 7, 8]);
    await later();
    await rerun(g.b, win(g, 4), { why: 'same' });
    writeFileSync(f('9.us.tpr'), was); put(g.base, '9.us/4', RUN);
    expect(since(g)).toEqual(['window 4 rerun DATE, as it was']);
  }, 60_000);
});

describe('the windows WHAM starts with (8b R5, T368)', () => {
  it('those that haven\'t finished are named and not ticked, the first time too; the ones that started anew are said, with when', async () => {
    const g = await finished({}, [8]), w = whamOffer(g.base, S), found = () => findWindows(w.root, w.glob, w.pull, [g.base]);
    put(g.base, '9.us/8', ['9.us_pullf.xvg']);
    expect(found().map(f => [f.n, !!f.unfinished, f.anew])).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map(n => [n, n === 8, undefined]));
    expect(ticked(found()).map(f => f.tpr.split('/').at(-2))).toEqual(['1', '2', '3', '4', '5', '6', '7']);
    await rerun(g.b, win(g, 3), { why: 'same' });
    await leaveOut(g.b, win(g, 6));
    await add(g.b, { run: g.at.run, dir: S }, { at: 1.25, k: 1000 });
    expect(windowsForWham(row(g))).toEqual({ ticked: [1, 2, 4, 5, 7], out: 'not ticked: 3, 10, 8 (prepared) · 6 (left out by you)' });
    for (const n of ['3', '10']) put(g.base, '9.us/' + n, RUN);
    const now = found();
    expect(now.filter(f => f.anew).map(f => [f.n, f.anew!.replace(/ \d{4}-.*$/, '')])).toEqual([[3, 'rerun'], [10, 'added']]);
    expect(ticked(now).map(f => Number(f.tpr.split('/').at(-2)))).toEqual(windowsForWham(row(g)).ticked.sort((a, b) => a - b));
  }, 60_000);
});
