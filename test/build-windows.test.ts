// The umbrella windows (R2b, T234, T253): each window's width on a flat profile, the spacing to the next and the
// predicted overlap of neighbours, with how it is calculated, in words; the checks of your template (its own file,
// test/fixtures/build/us/10.us.1.mdp); the box's limit.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkInputs } from '../server/build-check';
import { DEFAULT_PLAN, numberWindows } from '../src/lib/build/plan';
import { pills } from '../src/lib/build/tiles';
import { boxLimit, boxProblems, byLevel, centreText, erfc, failedWindowText, lowPairs, offers, overlap, overlapHow, overlapIn, predictedCurves, predictedLow, PRESETS, sigma, templateChecks, windowRows, windowsInOrder, windowState } from '../src/lib/build/windows';
import { stateOf } from '../src/lib/cluster';
import { baseFolder } from './helpers';

/** Windows numbered from 1 by centre. */
const num = (w: { at: number; k: number }[]) => numberWindows(w).windows;
const T = 310.15, MDP = readFileSync(new URL('./fixtures/build/us/10.us.1.mdp', import.meta.url), 'utf8');
/** The area two normal curves share, by the trapezoid rule on a fine grid: what overlap() must agree with. */
function shared(m1: number, s1: number, m2: number, s2: number): number {
  const lo = Math.min(m1 - 9 * s1, m2 - 9 * s2), hi = Math.max(m1 + 9 * s1, m2 + 9 * s2), n = 200_000, h = (hi - lo) / n;
  const p = (x: number, m: number, s: number) => Math.exp(-((x - m) ** 2) / (2 * s * s)) / (s * Math.sqrt(2 * Math.PI));
  let a = 0;
  for (let i = 0; i <= n; i++) { const x = lo + i * h; a += (i === 0 || i === n ? 0.5 : 1) * Math.min(p(x, m1, s1), p(x, m2, s2)); }
  return a * h;
}

describe('a window\'s width and the predicted overlap of two neighbours', () => {
  it('σ = √(kT/k): 0.0508 nm at k = 1000 kJ mol⁻¹ nm⁻² and 310.15 K', () => {
    expect(sigma(1000, T)).toBeCloseTo(0.05078, 5);
    expect(sigma(75, T)).toBeCloseTo(0.1854, 4);
  });
  it.each([[0, 1], [0.5, 0.4795001221869535], [1, 0.15729920705028513], [2, 0.004677734981047266], [-1, 1.8427007929497148], [4, 1.54172579e-8]])('erfc(%s) = %s', (x, v) => {
    expect(Math.abs(erfc(x) - v) / v).toBeLessThan(1.3e-7);
  });
  it('one force constant: erfc(d / (2√2 σ)): 0.1 nm apart 0.325, 0.2 nm 0.049, 0.5 nm 8.5 × 10⁻⁷', () => {
    const w = (at: number) => ({ at, k: 1000 });
    expect(overlap(w(0.4), w(0.5), T)).toBeCloseTo(0.3248, 4);
    expect(overlap(w(0.4), w(0.6), T)).toBeCloseTo(0.0489, 4);
    expect(overlap(w(1.0), w(1.5), T) / 8.53e-7).toBeCloseTo(1, 2);
    expect(overlap(w(0.6), w(0.6), T)).toBeCloseTo(1, 12);
  });
  it.each([[0.5, 1000, 0.6, 500], [0.5, 2000, 0.65, 300], [0.8, 100, 0.8, 1000], [1.0, 75, 1.37, 1000]])('two force constants: the area the two Gaussians share, as an integral gives it (%s nm at %s, %s nm at %s)', (a, ka, b, kb) => {
    const o = overlap({ at: a, k: ka }, { at: b, k: kb }, T);
    expect(o).toBeCloseTo(shared(a, sigma(ka, T), b, sigma(kb, T)), 5);
    expect(overlap({ at: b, k: kb }, { at: a, k: ka }, T)).toBeCloseTo(o, 12);
  });
});

describe('the windows table', () => {
  it.each([[0.4, '0.40'], [1, '1.00'], [0.425, '0.425'], [1.4375, '1.4375'], [0.12345, '0.1235']] as const)('a centre of %s nm is written %s: two decimals, up to four when it has them (batch 6 review, finding 6)', (at, text) => {
    expect(centreText(at)).toBe(text);
  });
  it('the umbrella tile\'s pills write the centres the same way, in order', () => {
    const sc = { ...DEFAULT_PLAN.science, umbrella: { last: 2, windows: [{ n: 1, at: 0.425, k: 1000 }, { n: 2, at: 0.4, k: 1000 }] } };
    expect(pills('us', sc)).toEqual([sc.mdp.us, 'original, fast water: for 2 fs', '2 windows', '0.40', '0.425', 'k 1000']);
  });
  it('in order of centre, each with its own number, and its neighbour\'s beside the overlap (T356)', () => {
    const w = [{ n: 1, at: 0.4, k: 1000 }, { n: 2, at: 1.0, k: 1000 }, { n: 5, at: 0.7, k: 500 }];
    expect(windowsInOrder(w).map(x => x.n)).toEqual([1, 5, 2]);
    expect(windowRows(w, T).map(r => [r.n, r.at, r.next?.n ?? null])).toEqual([[1, 0.4, 5], [5, 0.7, 2], [2, 1.0, null]]);
    expect(lowPairs(w, T).map(t => t.slice(0, 15))).toEqual(['windows 1 and 5', 'windows 5 and 2']);
    expect(predictedLow(w, T).map(b => b.more)).toEqual(['windows 1 and 5', 'windows 5 and 2']);
    expect(predictedCurves(w, T).map(c => [c.n, c.at])).toEqual([[1, 0.4], [5, 0.7], [2, 1.0]]);
    expect(overlapHow([w[0], { ...w[1], n: 7 }], T, 'x')[3]).toMatch(/^windows 1 and 7, one k: /);
  });
  it('the default windows (the walkers\' distances at k = 1000): every pair below 0.05, so every pair is named', () => {
    const rows = windowRows(DEFAULT_PLAN.science.umbrella.windows, T);
    expect(rows.map(r => r.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(rows.map(r => r.next && [+r.next.d.toFixed(2), +r.next.inSigma.toFixed(1), +r.next.overlap.toPrecision(2), r.next.low])).toEqual([
      [0.2, 3.9, 0.049, true], [0.2, 3.9, 0.049, true], [0.2, 3.9, 0.049, true], [0.5, 9.8, 8.5e-7, true], [0.5, 9.8, 8.5e-7, true], [0.5, 9.8, 8.5e-7, true], [0.5, 9.8, 8.5e-7, true], null,
    ]);
    expect(windowRows(DEFAULT_PLAN.science.umbrella.windows, T, 0.04).filter(r => r.next?.low).map(r => r.n)).toEqual([4, 5, 6, 7]);
  });
  it('the second preset, 0.40 to 1.10 nm 0.10 apart: 0.325 for each pair, none below 0.05', () => {
    expect(PRESETS.map(p => p.name)).toEqual(['the walkers\' distances, k 1000', '0.40 to 1.10 nm, 0.10 apart, k 1000']);
    expect(PRESETS[0].windows).toEqual(DEFAULT_PLAN.science.umbrella.windows);
    const rows = windowRows(PRESETS[1].windows, T);
    expect(rows.map(r => r.at)).toEqual([0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.1]);
    expect(rows.slice(0, -1).every(r => r.next!.overlap.toFixed(3) === '0.325' && !r.next!.low)).toBe(true);
  });
  it('how the overlap is calculated, in words, with the numbers of a pair of each kind', () => {
    const how = overlapHow(num([{ at: 0.4, k: 1000 }, { at: 0.6, k: 1000 }, { at: 0.8, k: 500 }]), T, 'ref_t of inputs/10.us.1.mdp');
    expect(how).toEqual([
      'σ = √(kT/k) is a window\'s width on a flat profile: kT = 0.008314463 kJ mol⁻¹ K⁻¹ × 310.15 K = 2.579 kJ/mol (ref_t of inputs/10.us.1.mdp)',
      'at k = 1000 kJ mol⁻¹ nm⁻², σ = √(2.579 / 1000) = 0.0508 nm · at k = 500, σ = √(2.579 / 500) = 0.0718 nm',
      'two neighbours\' overlap is the area their two Gaussians share, ∫ min(p₁, p₂) dx: 1 for one window twice, 0 for none',
      'windows 1 and 2, one k: erfc(d / (2√2 σ)) = erfc(0.200 / (2√2 × 0.0508)) = erfc(1.392) = 0.049',
      'windows 2 and 3, two k: the two Gaussians cross twice, and the shared area is summed between and beyond the crossings = 0.101',
      'an estimate for a flat profile: where the PMF slopes, a window\'s histogram moves off its centre, and WHAM\'s own histograms show the real overlap · pairs below 0.05 are named, and the build goes on',
    ]);
  });
});

describe('the window offered between two whose overlap is low (8b R4)', () => {
  it('one k: halfway between them; two: where both predicted overlaps are equal, with the smaller k', () => {
    const one = offers(num([{ at: 0.8, k: 1000 }, { at: 0.9, k: 1000 }, { at: 1.35, k: 1000 }]), T, 0.05);
    expect(one).toEqual([{ a: 2, b: 3, overlap: expect.closeTo(9.4e-6, 6), sampled: null, at: 1.125, k: 1000 }]);
    const [two] = offers(num([{ at: 1, k: 4000 }, { at: 1.4, k: 1000 }]), T, 0.05), o = (at: number, k: number) => overlap({ at, k }, { at: two.at, k: two.k }, T);
    expect(two).toMatchObject({ a: 1, b: 2, k: 1000 });
    expect(two.at).toBeLessThan(1.2);
    expect(o(1, 4000)).toBeCloseTo(o(1.4, 1000), 2);
    expect(offers(num([{ at: 0.8, k: 1000 }, { at: 0.9, k: 1000 }]), T, 0.05)).toEqual([]);
  });
  it('from what WHAM sampled, where it has them: the pair\'s own overlap, and a centre moved to where the windows were', () => {
    // Window 1 sampled around 0.60 nm, not its centre 0.50; window 2 where it was held, 0.90 nm.
    const w = num([{ at: 0.5, k: 1000 }, { at: 0.9, k: 1000 }]), x = Array.from({ length: 200 }, (_, i) => 0.3 + 0.004 * i), bell = (m: number) => { const y = x.map(z => Math.exp(-((z - m) ** 2) / (2 * 0.03 ** 2))), s = y.reduce((a, v) => a + v, 0); return y.map(v => v / s); };
    const [o] = offers(w, T, 0.05, { job: 'j', x, of: { 1: bell(0.6), 2: bell(0.9) } });
    expect(o).toMatchObject({ a: 1, b: 2, sampled: 'both', k: 1000 });
    expect(o.at).toBeCloseTo(0.75, 2);
    // The new window has no histogram: its predicted curve against theirs.
    expect(overlapIn(w[0], { n: 3, at: 0.6, k: 1000 }, T, { job: 'j', x, of: { 1: bell(0.6) } })).toEqual({ overlap: expect.closeTo(0.75, 1), sampled: 'one' });
    expect(overlapIn(w[0], w[1], T, null)).toEqual({ overlap: overlap(w[0], w[1], T), sampled: null });
  });
});

describe('your template, checked before anything runs', () => {
  it('10.us.1.mdp: each value set once; the # comments named; no velocities; 500 ns a window; 2.5 million pull lines', () => {
    expect(templateChecks(MDP, 'inputs/10.us.1.mdp', 8)).toEqual([
      { level: 'info', text: 'inputs/10.us.1.mdp, lines 54 and 56: a # comment, which grompp would read as part of the value · each window\'s mdp writes it with ; instead' },
      { level: 'info', text: 'each window starts from its frame without velocities: continuation = yes and gen_vel not set, as your template says' },
      { level: 'info', text: '500 ns per window (nsteps 125000000 × dt 0.004 ps), 4.0 µs for 8 windows · pull-nstxout and pull-nstfout not set: every 50 steps, 2,500,000 lines per window in each pull file' },
      { level: 'ok', text: 'pull-coord1-k and pull-coord1-init set once each · type umbrella, start no, one pull coordinate' },
    ]);
  });
  const without = (key: string) => MDP.split('\n').filter(l => !l.startsWith(key)).join('\n');
  it.each([
    ['no force constant', without('pull_coord1_k'), 'inputs/u.mdp sets no pull-coord1-k: each window\'s mdp sets its own force constant there'],
    ['two centres', MDP + 'pull-coord1-init = 0.7\n', 'inputs/u.mdp sets pull-coord1-init 2 times: grompp takes the last one; set it once'],
    ['start yes', MDP.replace('pull_coord1_start       = no', 'pull_coord1_start       = yes'), 'inputs/u.mdp: pull-coord1-start = yes adds each centre to the distance the window starts at; set it to no, so that each centre is the window\'s'],
    ['two pull coordinates', MDP.replace('pull_ncoords            = 1', 'pull_ncoords            = 2'), 'inputs/u.mdp: pull-ncoords = 2; the windows use one pull coordinate'],
    ['another potential', MDP.replace('pull_coord1_type        = umbrella', 'pull_coord1_type        = constraint'), 'inputs/u.mdp: pull-coord1-type = constraint; the windows are umbrella potentials'],
  ])('%s: an error, in words, first', (_w, text, why) => {
    expect(templateChecks(text, 'inputs/u.mdp', 8)[0]).toEqual({ level: 'error', text: why });
  });
  it('pull output set: its lines per window; set to 0, said', () => {
    const set = MDP + 'pull-nstxout = 500\npull-nstfout = 500\n';
    expect(templateChecks(set, 'inputs/u.mdp', 8).find(c => c.text.includes('pull file'))!.text).toContain('pull-nstxout 500 and pull-nstfout 500: 250,000 and 250,000 lines per window');
    expect(templateChecks(MDP + 'pull-nstxout = 0\n', 'inputs/u.mdp', 8).find(c => c.level === 'warning')!.text).toBe('inputs/u.mdp: pull-nstxout = 0 writes no pullx file, which WHAM reads with -ix');
  });
});

describe('the box', () => {
  it('0.49 × the smallest box edge of a .gro; a centre past it named, with its system', () => {
    const gro = 'npt\n    1\n    1SOL     OW    1   0.126   1.624   1.723\n   6.95300   7.10000   6.98000\n';
    expect(boxLimit(gro)).toBeCloseTo(3.40697, 5);
    expect(boxLimit('not a gro')).toBeNull();
    expect(boxProblems([{ n: 1, at: 3.0, k: 1000 }, { n: 4, at: 3.5, k: 1000 }, { n: 2, at: 0.4, k: 1000 }], 3.40697, 'hmr+fast+6 / o111 / hhhhhhhh')).toEqual([
      'hmr+fast+6 / o111 / hhhhhhhh: window 4 at 3.5 nm is past 0.49 × the smallest box edge of 6.eqnpt.gro (3.407 nm): grompp refuses a longer distance',
    ]);
  });
});

describe('the pairs below 0.05, in words', () => {
  it('your default windows: all 7 pairs, in one line; two pairs, one line each; the recommended set: none', () => {
    expect(lowPairs(DEFAULT_PLAN.science.umbrella.windows, T)).toEqual(['7 of 7 pairs predicted below 0.05, marked in the table: windows 1 and 2, 2 and 3, 3 and 4, 4 and 5, 5 and 6, 6 and 7, 7 and 8 · a window between them, or a smaller k, widens it']);
    expect(lowPairs(num([{ at: 0.4, k: 1000 }, { at: 0.6, k: 1000 }, { at: 0.7, k: 1000 }, { at: 1.2, k: 1000 }]), T)).toEqual([
      'windows 1 and 2: 0.20 nm apart (3.9 σ), predicted overlap 0.049, below 0.05 · a window between them, or a smaller k, widens it',
      'windows 3 and 4: 0.50 nm apart (9.8 σ), predicted overlap 8.5e-7, below 0.05 · a window between them, or a smaller k, widens it']);
    expect(lowPairs(PRESETS[1].windows, T)).toEqual([]);
  });
  it('the threshold of settings → charts is the one they use and name (T303)', () => {
    expect(lowPairs(PRESETS[1].windows, T, 0.33)[0]).toMatch(/^7 of 7 pairs predicted below 0\.33, marked in the table/);
    expect(lowPairs(PRESETS[1].windows.slice(0, 2), T, 0.33)).toEqual(['windows 1 and 2: 0.10 nm apart (2.0 σ), predicted overlap 0.325, below 0.33 · a window between them, or a smaller k, widens it']);
    expect(overlapHow(PRESETS[1].windows, T, 'x', 0.33).at(-1)).toContain('pairs below 0.33 are named');
  });
  it('checks in the order they are read: errors, warnings, notes, what is fine; their own order kept within a level', () => {
    expect(byLevel([{ level: 'ok', text: 'a' }, { level: 'info', text: 'b' }, { level: 'error', text: 'c' }, { level: 'info', text: 'd' }, { level: 'warning', text: 'e' }]).map(c => c.text)).toEqual(['c', 'e', 'b', 'd', 'a']);
  });
});

describe('POST /api/build/check, with the umbrella windows on (R2b)', () => {
  const US = { ...DEFAULT_PLAN, stages: DEFAULT_PLAN.stages.map(s => (s.id === 'us' ? { ...s, on: true } : s)) };
  const TWO = { methods: ['hmr+fast+6'], saccharides: ['o111'], sequences: ['hhhhhhhh', 'gggggggg'], repeats: 0 };
  it('your template\'s checks at its ref_t, and a system whose box is too small for a centre, named', () => {
    const base = baseFolder();
    copyFileSync(new URL('./fixtures/build/us/10.us.1.mdp', import.meta.url), join(base, 'inputs/10.us.1.mdp'));
    mkdirSync(join(base, 'solutions/hmr+fast+6/o111/gggggggg/6.eqnpt'), { recursive: true });
    writeFileSync(join(base, 'solutions/hmr+fast+6/o111/gggggggg/6.eqnpt/6.eqnpt.gro'), 'npt\n    1\n    1SOL     OW    1   0.126   1.624   1.723\n   5.00000   5.00000   5.00000\n');
    const u = checkInputs(base, US, TWO).umbrella!;
    expect([u.temp, u.tempFrom]).toEqual([310.15, 'ref_t of inputs/10.us.1.mdp']);
    expect(u.checks).toEqual([
      { level: 'error', text: 'hmr+fast+6 / o111 / gggggggg: window 7 at 2.5 nm is past 0.49 × the smallest box edge of 6.eqnpt.gro (2.450 nm): grompp refuses a longer distance' },
      { level: 'error', text: 'hmr+fast+6 / o111 / gggggggg: window 8 at 3 nm is past 0.49 × the smallest box edge of 6.eqnpt.gro (2.450 nm): grompp refuses a longer distance' },
      ...templateChecks(MDP, 'inputs/10.us.1.mdp', 8).slice(0, -1),
      { level: 'info', text: '1 of 2 systems has no 6.eqnpt.gro yet: the box is checked against the centres once npt has run' },
      templateChecks(MDP, 'inputs/10.us.1.mdp', 8).at(-1),
    ]);
  });
  it('without the template: its checks wait for it, at 310.15 K until it can be read; with the stage off, nothing', () => {
    const base = baseFolder(), u = checkInputs(base, US, TWO).umbrella!;
    expect([u.temp, u.tempFrom, u.checks]).toEqual([310.15, '310.15 K until inputs/10.us.1.mdp can be read', [
      { level: 'info', text: 'inputs/10.us.1.mdp is not in the base folder: its checks wait for it' },
      { level: 'info', text: '2 of 2 systems have no 6.eqnpt.gro yet: the box is checked against the centres once npt has run' }]]);
    expect(checkInputs(base, DEFAULT_PLAN, TWO).umbrella).toBeNull();
  });
  it('a version 1 plan from the page is read as version 2 (R2a)', () => {
    const v1 = JSON.parse(readFileSync(new URL('./fixtures/build/build-plan-v1.json', import.meta.url), 'utf8'));
    expect(checkInputs(baseFolder(), v1, TWO).umbrella).toBeNull();
  });
});

describe('the box, from the last bytes of a large 6.eqnpt.gro', () => {
  it('a .gro of 40,000 atoms: its box line read, the centres past it named', () => {
    const base = baseFolder(), dir = join(base, 'solutions/hmr+fast+6/o111/gggggggg/6.eqnpt'), atom = '    1SOL     OW    1   0.126   1.624   1.723\n';
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, '6.eqnpt.gro'), 'npt\n40000\n' + atom.repeat(40000) + '   6.00000   6.00000   6.00000\n');
    const US = { ...DEFAULT_PLAN, stages: DEFAULT_PLAN.stages.map(s => (s.id === 'us' ? { ...s, on: true } : s)) };
    expect(checkInputs(base, US, { methods: ['hmr+fast+6'], saccharides: ['o111'], sequences: ['gggggggg'], repeats: 0 }).umbrella!.checks.filter(c => c.level === 'error').map(c => c.text))
      .toEqual(['hmr+fast+6 / o111 / gggggggg: window 8 at 3 nm is past 0.49 × the smallest box edge of 6.eqnpt.gro (2.940 nm): grompp refuses a longer distance']);
  });
});

describe('a window\'s state on the cluster (R4b)', () => {
  const job = (key: string, letter: string) => ({ key, state: stateOf(letter) });
  const none = { gro: false, tpr: true, jobs: [], failed: [] };
  it.each([
    ['its 9.us.gro: done, whatever qq says', { ...none, gro: true, jobs: [job('7', 'R')], failed: ['6'] }, { state: 'done', job: null }],
    ['a job running', { ...none, jobs: [job('7', 'R')] }, { state: 'running', job: { key: '7', word: 'running' } }],
    ['a job exiting is still running', { ...none, jobs: [job('7', 'E')] }, { state: 'running', job: { key: '7', word: 'exiting' } }],
    ['queued, waiting, held, suspended or moving: queued, with qq\'s word', { ...none, jobs: [job('7', 'H')] }, { state: 'queued', job: { key: '7', word: 'held' } }],
    ['a job qq lists as failed', { ...none, jobs: [job('7', 'X')] }, { state: 'failed', job: { key: '7', word: 'failed' } }],
    ['a job seen to fail since gmx-cypher started', { ...none, failed: ['7'] }, { state: 'failed', job: { key: '7', word: 'failed' } }],
    ['submitted again after a failure: the newest job decides', { ...none, jobs: [job('8', 'Q')], failed: ['7'] }, { state: 'queued', job: { key: '8', word: 'queued' } }],
    ['the newest of two jobs, by number', { ...none, jobs: [job('1500140', 'Q'), job('1500135', 'X')] }, { state: 'queued', job: { key: '1500140', word: 'queued' } }],
    ['a finished cycle without 9.us.gro: qq submits it again, so prepared', { ...none, jobs: [job('7', 'F')] }, { state: 'prepared', job: null }],
    ['its run input only', none, { state: 'prepared', job: null }],
    ['nothing yet', { ...none, tpr: false }, { state: 'missing', job: null }],
  ] as const)('%s', (_, input, out) => {
    expect(windowState(input as Parameters<typeof windowState>[0])).toEqual(out);
  });
  it('a failed window says what to do, and that gmx-cypher does neither', () => {
    expect(failedWindowText('solutions/hmr+fast+6/o111/hhhhhhhh', 3)).toBe('qq refuses a folder that holds another job\'s runtime files: run qq clear in solutions/hmr+fast+6/o111/hhhhhhhh/9.us/3, then submit its script there again · gmx-cypher runs neither');
  });
});

describe('the predicted overlap as a picture (R4b): each window\'s Gaussian on a flat profile', () => {
  const sum = (x: number[], y: number[]) => y.reduce((s, v) => s + v, 0) * (x[1] - x[0]);
  it('one curve a window, in order of centre, on one grid; at its centre 1/(σ√2π), an area of 1', () => {
    const c = predictedCurves(num([{ at: 0.6, k: 4000 }, { at: 0.4, k: 1000 }]), T);
    expect(c.map(w => [w.n, w.at])).toEqual([[1, 0.4], [2, 0.6]]);
    expect(c[0].x).toBe(c[1].x);
    // 4 σ of the wider window below the first centre.
    expect(c[0].x[0]).toBeCloseTo(0.4 - 4 * 0.0508, 3);
    expect(c.map(w => +Math.max(...w.y).toFixed(1))).toEqual([7.9, 15.7]);
    for (const w of c) expect(sum(w.x, w.y)).toBeCloseTo(1, 3);
  });
  it('the area two of them share is the overlap in the table, for one k and for two', () => {
    for (const windows of [PRESETS[1].windows.slice(0, 2), num([{ at: 0.4, k: 1000 }, { at: 0.55, k: 500 }]), num([{ at: 0.4, k: 1000 }, { at: 0.6, k: 1000 }])]) {
      const [a, b] = predictedCurves(windows, T);
      // The curves cross between two points of the grid, so to 0.001.
      expect(Math.abs(sum(a.x, a.y.map((v, i) => Math.min(v, b.y[i]))) - overlap(windows[0], windows[1], T))).toBeLessThan(0.001);
    }
  });
  it('64 stiff windows over a long pull stay a picture, not a file; one window, or none, is no error', () => {
    const many = predictedCurves(Array.from({ length: 64 }, (_, i) => ({ n: i + 1, at: 0.3 + i * 0.1, k: 20000 })), T);
    expect(many).toHaveLength(64);
    expect(many[0].x.length).toBeLessThanOrEqual(2000);
    expect(predictedCurves([{ n: 1, at: 0.4, k: 1000 }], T)[0].x.length).toBeGreaterThan(40);
    expect(predictedCurves([], T)).toEqual([]);
  });
  it('low pairs as the WHAM result marks them: the middle half between the two centres, with the number (T303)', () => {
    const low = predictedLow(num([{ at: 0.4, k: 1000 }, { at: 0.6, k: 1000 }, { at: 0.7, k: 1000 }]), T);
    expect(low).toEqual([{ from: expect.closeTo(0.45, 9), to: expect.closeTo(0.55, 9), word: 'predicted 0.049', more: 'windows 1 and 2' }]);
    expect(predictedLow(PRESETS[1].windows, T)).toEqual([]);
    expect(predictedLow(PRESETS[1].windows, T, 0.33)).toHaveLength(7);
    // An overlap of 0 is low whatever the threshold (T315), as on a WHAM result.
    expect(predictedLow(num([{ at: 0.4, k: 1e6 }, { at: 3, k: 1e6 }, { at: 3.001, k: 1e6 }]), T, 0).map(b => b.word)).toEqual(['predicted 0.0']);
    expect(predictedLow(DEFAULT_PLAN.science.umbrella.windows, T)).toHaveLength(7);
  });
});
