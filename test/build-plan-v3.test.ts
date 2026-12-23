// Build plan format 3 (8b R1, T356): an umbrella window has a number of its own, given once, which its folder has too.
// The frozen files come first, made with the code before format 3: build-plan-v2.json, a version 2 plan whose last
// window in its list, 0.5 nm at k 2000, is the second by centre; and build-json-plan-v2.json, the build.json of one
// system built with it by the fakes up to its nine prepared windows (its base folder written as /base).
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readRecord } from '../server/build-run';
import { planProblems } from '../src/lib/build/plan';
import { tmp } from './helpers';

const fixture = (f: string) => new URL('./fixtures/build/' + f, import.meta.url);
const V2 = JSON.parse(readFileSync(fixture('build-plan-v2.json'), 'utf8'));
const S = 'solutions/hmr+fast+6/o111/hhhhhhhh', PLACES = [0.4, 0.5, 0.6, 0.8, 1, 1.5, 2, 2.5, 3];
/** The frozen build.json in a system's folder of its own. */
function frozen(): string {
  const root = join(tmp('base'), S);
  mkdirSync(root, { recursive: true }); copyFileSync(fixture('build-json-plan-v2.json'), join(root, 'build.json'));
  return root;
}

describe('the frozen version 2 files', () => {
  it('the plan: version 2, its windows without a number, listed out of order, no problem', () => {
    expect(V2.version).toBe(2);
    expect(V2.science.umbrella).toEqual({ windows: [0.4, 0.6, 0.8, 1, 1.5, 2, 2.5, 3].map(at => ({ at, k: 1000 })).concat({ at: 0.5, k: 2000 }) });
    expect(planProblems(V2)).toEqual([]);
  });
  it('the build.json: gmx-cypher\'s own, its windows prepared in the folders their places by centre gave', () => {
    const root = frozen(), before = readFileSync(join(root, 'build.json'), 'utf8'), rec = readRecord(root)!;
    expect(JSON.parse(before).plan).toEqual(V2);
    expect(rec.status).toBe('cluster');
    expect(rec.windows!.map(w => [w.window, w.centre])).toEqual(PLACES.map((at, i) => [i + 1, at]));
    expect(rec.folders.filter(f => /\/9\.us\/\d+$/.test(f))).toEqual(PLACES.map((_, i) => S + '/9.us/' + (i + 1)));
    expect(readFileSync(join(root, 'build.json'), 'utf8')).toBe(before);
  });
});
