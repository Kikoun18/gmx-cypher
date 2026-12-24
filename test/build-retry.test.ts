// What R6 decides: the hint on the notebook's two real box errors, the failed folder's name, where a build resumes,
// and a repeat's name.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PLAN, systemsOf, type Window } from '../src/lib/build/plan';
import { freeRepeat, hint, quarantineName, resumeAt, stamp, stepsLeft } from '../src/lib/build/retry';
import { planSystem } from '../src/lib/build/steps';

const real = (n: string) => readFileSync(new URL('./fixtures/build/notebook/' + n, import.meta.url), 'utf8');

describe('the hint, on the real text', () => {
  it('the AWH box error (hhhhhhhh), which the notebook\'s pattern misses', () => {
    expect(hint(real('grompp-awh-fatal.txt'))).toMatch(/^the pull groups are farther apart than 0\.49 times the box: set pull-pbc-ref-prev-step-com = yes/);
  });
  it('the walker\'s pbcatom error (rrrrrrrr, walker 8)', () => {
    expect(hint(real('grompp-walker-fatal.txt'))).toMatch(/^a pull group is wider than half the box: choose a central atom as its pbcatom/);
  });
  it('nothing for any other error', () => {
    expect(hint('Fatal error:\nThere was 1 error in input file(s)')).toBeNull();
  });
});

describe('names and places', () => {
  it('the notebook\'s stamp, and a failed folder\'s name', () => {
    const d = new Date(2026, 8, 25, 22, 14, 3);
    expect(stamp(d)).toBe('20260925_221403');
    expect(quarantineName('hhhhhhhh', d)).toBe('hhhhhhhh_20260925_221403');
    expect(quarantineName('8', d)).toBe('8_20260925_221403');
  });
  it.each([[[], 'hmr+fast+6r'], [['hmr+fast+6r'], 'hmr+fast+6r1'], [['hmr+fast+6r', 'hmr+fast+6r1'], 'hmr+fast+6r2']] as const)('taken %j: the next repeat is %s', (taken, m) => {
    expect(freeRepeat('hmr+fast+6', x => taken.includes(x as never))).toBe(m);
  });
});

describe('where a build resumes', () => {
  const sys = systemsOf({ methods: ['hmr+fast+6'], saccharides: ['o111'], sequences: ['hhhhhhhh'], repeats: 0 })[0];
  const steps = planSystem(DEFAULT_PLAN, sys, { base: '' }), awh = steps.findIndex(s => s.label === 'grompp 7.awh');
  const done = (n: number) => steps.slice(0, n).map((s, i) => ({ i, stage: s.stage, label: s.label, status: 'done' }));
  const none = () => false;
  it.each([
    ['a build that stopped at the AWH grompp resumes there', done(awh), none, awh],
    ['a build with every step done has nothing left', done(steps.length), none, steps.length],
    ['an output it wrote, removed since: from its step', done(steps.length), (p: string) => p.endsWith('2.solvated.gro'), steps.findIndex(s => s.label === 'add water')],
    ['nothing recorded: from the start', [], none, 0],
  ] as const)('%s', (_w, d, gone, at) => {
    expect(resumeAt(steps, d as never, gone)).toBe(at);
  });
  it('any other step that failed is where it resumes', () => {
    expect(resumeAt(steps, done(awh - 1).concat({ i: awh - 1, stage: steps[awh - 1].stage, label: steps[awh - 1].label, status: 'failed' }), none)).toBe(awh - 1);
  });
});

describe('the steps left, an umbrella window\'s by themselves (T376)', () => {
  const sys = systemsOf({ methods: ['hmr+fast+6'], saccharides: ['o111'], sequences: ['hhhhhhhh'], repeats: 0 })[0], S = sys.dir + '/9.us/';
  const W: Window[] = [0.4, 0.6, 0.8].map((at, i) => ({ n: i + 1, at, k: 1000 }));
  const plan = (windows: Window[], walkers = false) => planSystem({ ...DEFAULT_PLAN, science: { ...DEFAULT_PLAN.science, umbrella: { windows, last: 9 } }, stages: DEFAULT_PLAN.stages.map(s => (s.id === 'us' ? { ...s, on: true } : s.id === 'walkers' ? { ...s, on: walkers } : s)) }, sys, { base: '' });
  type Rec = { i: number; stage: string; label: string; status: string };
  const ran = (steps: ReturnType<typeof plan>, only: (label: string) => boolean = () => true, status = 'done'): Rec[] => steps.flatMap((s, i) => (only(s.label) ? [{ i, stage: s.stage, label: s.label, status }] : []));
  const left = (steps: ReturnType<typeof plan>, done: Rec[], gone: string[] = [], files: Record<string, { step: number }> = {}) =>
    stepsLeft(steps, { steps: done, files: { ...Object.fromEntries(steps.flatMap(s => s.writes.map(p => [p, { step: 1 }]))), ...files } }, p => !gone.includes(p)).map(i => steps[i].label);
  const k3 = W.map(w => (w.n === 3 ? { ...w, k: 2000 } : w)), A = plan(W), B = plan(k3), three = (l: string) => /window 3\b/.test(l), from = (l: string, x: string) => three(l) && !l.includes(x);

  it('nothing is left of a build that is done; window 9 added between two leaves its own steps', () => {
    expect(left(A, ran(A))).toEqual([]);
    expect(left(plan([...W, { n: 9, at: 0.5, k: 1000 }]), ran(A))).toEqual(['window 9: its start frame, nearest 0.5 nm', 'window 9: 9.us.mdp, centre 0.5 nm, k 1000', 'window 9: grompp', 'qq script for window 9']);
    expect(left(plan(W.slice(1)), ran(A))).toEqual([]);
  });
  it('a k changed leaves that window\'s mdp and what comes after it; changed back, the same again: the newest record of a step counts', () => {
    const again = ['window 3: 9.us.mdp, centre 0.8 nm, k 2000', 'window 3: grompp', 'qq script for window 3'], first = ran(A), second = ran(B, l => from(l, 'start frame'));
    expect(left(B, first)).toEqual(again);
    expect(left(B, [...first, ...second])).toEqual([]);
    expect(left(A, [...first, ...second])).toEqual(again.map(l => l.replace('2000', '1000')));
    expect(left(A, [...first, ...second, ...ran(A, l => from(l, 'start frame'))])).toEqual([]);
  });
  it('a grompp recorded before the window\'s newest mdp is not that mdp\'s; one that failed runs again from its mdp, which the template, maybe put right since, writes (batch 6 review, finding 1)', () => {
    const mdp = (l: string) => /^window 3: 9\.us\.mdp/.test(l), g = (l: string) => l === 'window 3: grompp';
    expect(left(B, [...ran(A), ...ran(B, mdp)])).toEqual(['window 3: 9.us.mdp, centre 0.8 nm, k 2000', 'window 3: grompp', 'qq script for window 3']);
    expect(left(A, [...ran(A), ...ran(A, g, 'failed')])).toEqual(['window 3: 9.us.mdp, centre 0.8 nm, k 1000', 'window 3: grompp', 'qq script for window 3']);
  });
  it('a file that isn\'t there leaves that window alone, also when the record doesn\'t have it; a trajectory of the pull or a script in scripts/ is not needed', () => {
    expect(left(A, ran(A), [S + '2/9.us.tpr'])).toEqual(['window 2: 9.us.mdp, centre 0.6 nm, k 1000', 'window 2: grompp', 'qq script for window 2']);
    expect(left(A, ran(A), [S + '2/start.gro'])[0]).toBe('window 2: its start frame, nearest 0.6 nm');
    expect(left(A, ran(A), ['scripts/us/hmr+fast+6_us_hhhhhhhh_2.sh', sys.dir + '/8.pull/8.pull.xtc'])).toEqual([]);
    const files = Object.fromEntries(A.flatMap(s => s.writes.filter(p => p !== S + '2/9.us.tpr').map(p => [p, { step: 1 }])));
    expect(stepsLeft(A, { steps: ran(A), files }, p => p !== S + '2/9.us.tpr')).toHaveLength(3);
  });
  it('a stage before the windows that runs again leaves them all, then and at the next continue; the walkers, which they don\'t read, leave none', () => {
    const pull = (l: string) => l === 'grompp 8.pull', at = A.findIndex(s => s.stage === 'us');
    expect(left(A, ran(A), [sys.dir + '/8.pull/8.pull.tpr'])).toEqual(expect.arrayContaining(A.slice(at).map(s => s.label)));
    // The pull's own qq script follows its grompp (T488).
    expect(left(A, [...ran(A), ...ran(A, pull)])).toEqual(['qq script', ...A.slice(at).map(s => s.label)]);
    const both = plan(W, true);
    expect(left(both, ran(A))).toEqual(both.filter(s => s.stage === 'walkers').map(s => s.label));
    expect(left(both, [...ran(A), ...ran(both, l => /walker|qq script$/.test(l)).filter(r => r.stage === 'walkers')])).toEqual([]);
  });
  it('a start frame copied from a neighbour stands for the window\'s own, while the plan asks for the same one', () => {
    const start = (l: string) => /^window 3: its start frame/.test(l), done = [...ran(A, l => !three(l)), ...ran(A, start, 'failed'), ...ran(A, l => from(l, 'start frame'))], copy = { [S + '3/start.gro']: { step: -1 } };
    expect(left(A, done, [], copy)).toEqual([]);
    expect(left(A, done)).toHaveLength(4);
    expect(left(plan(W.map(w => (w.n === 3 ? { ...w, at: 0.9 } : w))), done, [], copy)[0]).toBe('window 3: its start frame, nearest 0.9 nm');
  });
});
