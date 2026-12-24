// Build plan format 3 (8b R1, T356): an umbrella window has a number of its own, given once, which its folder has too.
// The frozen files come first, made with the code before format 3: build-plan-v2.json, a version 2 plan whose last
// window in its list, 0.5 nm at k 2000, is the second by centre; and build-json-plan-v2.json, the build.json of one
// system built with it by the fakes up to its nine prepared windows (its base folder written as /base).
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { checkBuild } from '../server/build-check';
import { readRecord } from '../server/build-run';
import { readPlan } from '../server/builds';
import { readBuildDraft } from '../src/buildDraft';
import { DEFAULT_PLAN, numberWindows, planProblems, systemsOf, upgradePlan, type BuildPlan, type Umbrella } from '../src/lib/build/plan';
import { planSystem } from '../src/lib/build/steps';
import { addWindow, leaveOut, windowsInOrder } from '../src/lib/build/windows';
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

const ONE = { methods: ['hmr+fast+6'], saccharides: ['o111'], sequences: ['hhhhhhhh'], repeats: 0 };
const withUmbrella = (umbrella: unknown): BuildPlan => ({ ...DEFAULT_PLAN, science: { ...DEFAULT_PLAN.science, umbrella: umbrella as Umbrella }, stages: DEFAULT_PLAN.stages.map(s => ({ ...s, on: s.on || s.id === 'us' })) });

describe('a version 2 plan, read as version 4', () => {
  afterEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage; });
  it('its windows get the numbers their places by centre gave, and the plan the highest; the rest as it was, the object read untouched', () => {
    const before = JSON.stringify(V2), p = upgradePlan(V2) as BuildPlan;
    expect(p.version).toBe(4);
    expect(p.science.umbrella).toEqual({ last: 9, windows: PLACES.map((at, i) => ({ n: i + 1, at, k: at === 0.5 ? 2000 : 1000 })) });
    const { mdpOwn, ...rest } = p.science;
    expect(mdpOwn).toEqual({ original: { awh: V2.science.mdp.awh }, fast: { awh: V2.science.mdp.awh } });
    expect({ ...p, version: 2, science: { ...rest, mdp: { ...rest.mdp, awh: V2.science.mdp.awh, awhHmr: rest.mdp.awh }, umbrella: V2.science.umbrella } }).toEqual(V2);
    expect(planProblems(p)).toEqual([]);
    expect(upgradePlan(p)).toBe(p);
    expect(JSON.stringify(V2)).toBe(before);
  });
  it('a build.json holding one: each window has the number of the folder it was prepared in; the file is left as it was', () => {
    const root = frozen(), before = readFileSync(join(root, 'build.json'), 'utf8'), rec = readRecord(root)!;
    expect(rec.plan.version).toBe(4);
    expect(rec.plan.science.umbrella.windows.map(w => [w.n, w.at, w.k])).toEqual(rec.windows!.map(w => [w.window, w.centre, w.k]));
    expect(readFileSync(join(root, 'build.json'), 'utf8')).toBe(before);
  });
  it('every reader: a saved plan, the build check, the draft in this browser', () => {
    const home = tmp('builds');
    mkdirSync(join(home, 'builds')); writeFileSync(join(home, 'builds', 'mine.json'), JSON.stringify(V2));
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => JSON.stringify({ plan: V2, systems: ONE }), setItem: () => {} };
    for (const p of [readPlan(home, 'mine'), checkBuild(V2, ONE), readBuildDraft().plan]) expect(p).toEqual(upgradePlan(V2));
  });
  it('windows that can\'t be put in order of centre are left as they are, and their problem is said', () => {
    expect(planProblems({ ...V2, science: { ...V2.science, umbrella: { windows: [{ at: 'x', k: 1 }] } } })[0]).toBe('science value umbrella.windows: window 1 needs a centre above 0 nm and a force constant above 0');
  });
});

describe('a window\'s number is its own (T356)', () => {
  it('added, left out, added again: a number never given before; the others keep theirs', () => {
    const start = numberWindows([{ at: 0.4, k: 1000 }, { at: 0.6, k: 1000 }]), one = addWindow(start), none = leaveOut(one, 3), two = addWindow(none);
    expect(one).toEqual({ last: 3, windows: [{ n: 1, at: 0.4, k: 1000 }, { n: 2, at: 0.6, k: 1000 }, { n: 3, at: 0.8, k: 1000 }] });
    expect(none).toEqual({ ...start, last: 3 });
    expect(two).toEqual({ last: 4, windows: [...start.windows, { n: 4, at: 0.8, k: 1000 }] });
    expect(planProblems(withUmbrella(two))).toEqual([]);
  });
  it('one added between two others: listed by centre, its steps and its script in the folder of its number, the others\' as they were', () => {
    const eight = DEFAULT_PLAN.science.umbrella, nine = { last: 9, windows: [...eight.windows, { n: 9, at: 0.5, k: 2000 }] };
    const steps = (u: Umbrella) => planSystem(withUmbrella(u), systemsOf(ONE)[0], { base: '/base' }).filter(s => s.stage === 'us'), of = (n: number, u: Umbrella) => steps(u).filter(s => s.cwd === S + '/9.us/' + n);
    expect(windowsInOrder(nine.windows).map(w => w.n)).toEqual([1, 9, 2, 3, 4, 5, 6, 7, 8]);
    expect(of(9, nine).map(s => s.label)).toEqual(['window 9: its start frame, nearest 0.5 nm', 'window 9: 9.us.mdp, centre 0.5 nm, k 2000', 'window 9: grompp', 'qq script for window 9']);
    expect(of(9, nine)[0]).toMatchObject({ resolves: ['u9'] });
    expect(of(9, nine)[3].argv[0]).toBe('scripts/us/hmr+fast+6_us_hhhhhhhh_9.sh');
    for (let n = 1; n <= 8; n++) expect(of(n, nine)).toEqual(of(n, eight));
  });
  it.each([
    ['two windows with one number', { last: 2, windows: [{ n: 2, at: 0.4, k: 1000 }, { n: 2, at: 0.6, k: 1000 }] }, 'science value umbrella.windows: two windows have the number 2'],
    ['a window without a number', { last: 1, windows: [{ at: 0.4, k: 1000 }] }, 'science value umbrella.windows: a window needs a number of its own, a whole one from 1'],
    ['a number that is no whole one', { last: 2, windows: [{ n: 1.5, at: 0.4, k: 1000 }] }, 'science value umbrella.windows: a window needs a number of its own, a whole one from 1'],
    ['a highest number below a window\'s', { last: 1, windows: [{ n: 2, at: 0.4, k: 1000 }] }, 'science value umbrella.last is not the highest number a window was given: 1'],
    ['no highest number', { windows: [{ n: 2, at: 0.4, k: 1000 }] }, 'science value umbrella.last is not the highest number a window was given: null'],
  ])('refuses %s, in words', (_, umbrella, why) => {
    expect(planProblems(withUmbrella(umbrella))).toEqual([why]);
  });
});
