// Results in a folder that is set aside stay where they are (8c, T409): rerunning a window or taking it out moves its
// run, and an analysis's own folder, or its files beside the run, keep their paths. Fake tools, constructed results.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { goes, renameAll } from '../server/set-aside';
import { previewRerun, putBack, rerun, takeOut } from '../server/window-actions';
import { tmp } from './helpers';
import { finished, ONE, opts, PLAN, prepared, record, S, stamps, US } from './umbrella-system';

const put = (root: string, ...files: string[]) => { for (const f of files) { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), f + '\n'); } };
/** Window 3 with an RDF in its own folder, 9.us/3/rdf/, and a distance written beside the run. */
const RESULTS = ['rdf/rdf_9.us.xvg', 'rdf/rdf_9.us_cn.xvg', 'rdf/rdf_9.us.run.json', 'distance_9.us.xvg', 'distance_9.us.run.json'];
async function withResults(...more: Parameters<typeof finished>) { const g = await finished(...more); put(join(g.base, US, '3'), ...RESULTS); return { ...g, was: stamps(g.base) }; }
const three = (all: Record<string, string>, at = '9.us/3/') => Object.fromEntries(Object.entries(all).filter(([p]) => p.startsWith(at)).map(([p, h]) => [p.slice(at.length), h]));
const only = (all: Record<string, string>, is: boolean) => Object.fromEntries(Object.entries(all).filter(([p]) => RESULTS.includes(p) === is));
beforeAll(async () => { await prepared(PLAN); }, 60_000);
afterEach(() => { delete process.env.FAKE_GMX_FATAL; });

describe('what goes along', () => {
  it('all of a folder without results; else all but the results\' folders, and their files beside a run', () => {
    const d = tmp('goes');
    put(d, 'a/7.awh.tpr', 'a/x/note.txt', 'b/7.awh.tpr', 'b/awh/awh_7.awh.run.json', 'b/awh/awh_7.awh_t20.xvg', 'b/x/note.txt', 'c/1/9.tpr', 'c/2/9.tpr', 'c/2/9.run.json', 'c/2/9.xvg', 'c/2/9_pullx.xvg', 'c/s.sh', 'd/rdf/r.run.json');
    mkdirSync(join(d, 'e'));
    // A record called like the run itself: only the files it names are its.
    writeFileSync(join(d, 'c/2/9.run.json'), JSON.stringify({ outputs: [{ path: '/x/9.xvg' }] }));
    expect([goes(join(d, 'a')), goes(join(d, 'b')).sort(), goes(join(d, 'c')).sort(), goes(join(d, 'd')), goes(join(d, 'e'))]).toEqual([[''], ['7.awh.tpr', 'x'], ['1', '2/9.tpr', '2/9_pullx.xvg', 's.sh'], [], ['']]);
  });
  it('a rename that fails takes back those before it, and the folders made for them', () => {
    const d = tmp('renames'), at = (f: string) => join(d, f), all = () => readdirSync(d, { recursive: true }).map(String).sort();
    put(d, 'a/1.txt', 'a/2.txt', 'b/2.txt', 'c/3.txt');
    const was = all();
    expect(() => renameAll([[at('c'), at('new/deep/c')], [at('a'), at('b')]])).toThrow(/b\/2\.txt exists already/);
    expect(all()).toEqual(was);
    renameAll([[at('c'), at('b/c')], [at('b/2.txt'), at('b/4.txt')], [at('a'), at('b')]]);
    expect(all()).toEqual(['b', 'b/1.txt', 'b/2.txt', 'b/4.txt', 'b/c', 'b/c/3.txt']);
  });
});

describe('a window with results', () => {
  it('rerun: its run is in replaced/, whole, and its results are where they were, the same by SHA-256 and time; said before the press', async () => {
    const { base, b, at, was } = await withResults(), p = previewRerun(b, at, { why: 'same' });
    expect(p.moved).toMatchObject({ files: Object.keys(only(three(was), false)).length, stay: 2 });
    const { moved } = await rerun(b, at, { why: 'same' }), is = stamps(base);
    expect(three(is, moved + '/')).toEqual(only(three(was), false));
    expect(only(three(is), true)).toEqual(only(three(was), true));
    expect(record(base).changing).toBeUndefined();
    expect((await b.start(PLAN, ONE, opts(base)).done).systems[0].notes).toContain('every step was done before');
  }, 60_000);
  it('taken out, its results stay; put back, all is as it was', async () => {
    const { base, b, at, was } = await withResults(), { moved } = await takeOut(b, at), is = stamps(base);
    expect([three(is), three(is, moved + '/')]).toEqual([only(three(was), true), only(three(was), false)]);
    await putBack(b, at);
    expect({ ...stamps(base), 'build.json': '' }).toEqual({ ...was, 'build.json': '' });
    expect(readdirSync(join(base, US, 'removed'))).toEqual([]);
  }, 60_000);
  it('a rerun whose step fails: the run is back beside its results', async () => {
    const { base, b, at, was } = await withResults();
    process.env.FAKE_GMX_FATAL = '3/9.us.tpr';
    await expect(rerun(b, at, { why: 'same' })).rejects.toThrow(/its folder is back as it was/);
    expect(three(stamps(base))).toEqual(three(was));
    const [half] = readdirSync(join(base, US, 'failed'));
    expect(readdirSync(join(base, US, 'failed', half))).not.toContain('rdf');
  }, 60_000);
  it.each([['rerun', 'replaced', 'as it was', 'was not rerun (as it was)'], ['taken out', 'removed', 'taken out', 'was not taken out']])('%s, stopped between two of its files\' moves: all of it is back at the next build', async (_, into, why, said) => {
    const { base, b, was } = await withResults(), rec = record(base), to = '9.us/' + into + '/3_20261223_101500', half = goes(join(base, US, '3')).slice(0, 3);
    mkdirSync(join(base, S, to), { recursive: true });
    for (const f of half) renameSync(join(base, US, '3', f), join(base, S, to, f));
    writeFileSync(join(base, S, 'build.json'), JSON.stringify({ ...rec, moved: [{ from: US + '/3', to: S + '/' + to, window: 3 }], changing: { window: 3, to, why, was: rec, moving: { from: US + '/3', to: S + '/' + to } } }));
    const run = await b.start(PLAN, ONE, opts(base)).done;
    expect(run.systems[0].notes).toContain('window 3 ' + said + ': gmx-cypher stopped in the middle, and its folder is back as it was');
    expect({ ...stamps(base), 'build.json': '' }).toEqual({ ...was, 'build.json': '' });
    expect([record(base).moved, record(base).changing, existsSync(join(base, S, to)), readFileSync(join(base, US, '3/rdf/rdf_9.us.xvg'), 'utf8')]).toEqual([[], undefined, false, 'rdf/rdf_9.us.xvg\n']);
  }, 60_000);
});
