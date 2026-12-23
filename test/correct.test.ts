// What a PMF's numbers rest on (R5): which points count, and the correction. The reference values were computed twice
// (gmx-cypher's pmfNumbers and a script of its own) on the fixture pair: one water box and one distance, by AWH and by
// nine umbrella windows, at 300 K.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ENTROPY, parseTable, transformXY } from '../../matrix/src/lib/seq';
import { bandOf, cleanRange, corrected, differenceOf, integral, needsTemp, numbersOf, parseFormula, PMF_RANGE, rangeText, sharedRange, shifted, uncentred, umbrellaRange, valueAt, within, zeroOf, type Correction, type Formula, type Zero } from '../src/lib/correct';
import { RUNNER } from './helpers';

const curve = (f: string) => { const t = parseTable(readFileSync(RUNNER + 'test/fixtures/' + f, 'utf8')); return { x: t.cols[0], y: t.cols[1] }; };
const WHAM = curve('wham/out/profile.xvg'), AWH = curve('awh/out/awh_t20.xvg'), T = 300;
const CENTRES = [0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7];
const four = (v: unknown) => ({ ...(v as object), ...Object.fromEntries(Object.entries(v as Record<string, number | boolean>).filter(([, x]) => typeof x === 'number').map(([k, x]) => [k, Number((x as number).toFixed(4))])) });

describe('the points of a PMF that count, and its numbers (R5a, T320)', () => {
  it('the reference values at 300 K with +2kT ln r and the tail at zero, each on its own points', () => {
    const at = (c: typeof WHAM, r?: { from: number; to: number }) => four(numbersOf(corrected(r ? within(c, r) : c, '2kT', T)));
    expect(at(WHAM)).toEqual({ min: -5.7605, at: 0.2763, edge: false, area: -0.7671, points: 200, from: 0.2574, to: 0.7946 });
    expect(at(WHAM, { from: 0.3, to: 0.7 })).toEqual({ min: -2.142, at: 0.3006, edge: true, area: -0.0941, points: 148, from: 0.3006, to: 0.6974 });
    // Your choice (T320): from 0.25 nm, as AWH, to the last window's centre.
    expect(at(WHAM, umbrellaRange(CENTRES, 'nm'))).toEqual({ min: -4.3247, at: 0.2763, edge: false, area: -0.1798, points: 164, from: 0.2574, to: 0.6974 });
    expect(at(AWH)).toEqual({ min: -5.6527, at: 0.3, edge: true, area: -0.9671, points: 115, from: 0.3, to: 0.8 });
  });

  it('+2kT ln r is the Matrix\'s own; none leaves the curve as gmx wrote it', () => {
    expect(corrected(AWH, '2kT', T).y).toEqual(transformXY(ENTROPY, AWH.x, AWH.y, T).y);
    expect(corrected(AWH, 'none', T)).toEqual(AWH);
  });

  it('the umbrella range: 0.25 nm to the last centre unless set; to the end when no centre is known; between the centres where ξ is not in nm', () => {
    expect(umbrellaRange(CENTRES, 'nm')).toEqual({ from: 0.25, to: 0.7, said: "from 0.25 nm to the last window's centre, 0.7 nm" });
    // The windows' centres in any order: a window added later stands last in the lists.
    expect(umbrellaRange([0.7, 0.3, 0.5], 'nm').to).toBe(0.7);
    expect(umbrellaRange(CENTRES, 'nm', { from: 0.3, to: 0.6 })).toEqual({ from: 0.3, to: 0.6, said: 'from 0.3 nm to 0.6 nm' });
    expect(umbrellaRange([], 'nm')).toEqual({ from: 0.25, to: Infinity, said: "from 0.25 nm to the profile's end: its record has no window's centre" });
    expect(umbrellaRange([60, 120, 90], 'deg', { from: 0.3, to: 0.6 })).toEqual({ from: 60, to: 120, said: "between the first and last window's centre, 60 and 120 deg" });
    expect(umbrellaRange([], 'deg')).toEqual({ from: -Infinity, to: Infinity, said: "the whole profile: its record has no window's centre" });
  });

  it('a range that is no range is the default; points without a number are left out; too few points are said', () => {
    expect([cleanRange({ from: 0.3, to: 0.6 }), cleanRange({ from: 0.3 }), cleanRange(null), cleanRange({ from: -1, to: 'x' }), cleanRange({ from: 0.5, to: 0.4 }), cleanRange({ from: '0.3', to: '0.6' })])
      .toEqual([{ from: 0.3, to: 0.6 }, { from: 0.3, to: null }, PMF_RANGE, PMF_RANGE, { from: 0.5, to: null }, PMF_RANGE]);
    expect(within({ x: [1, 2, 3, 4], y: [0, NaN, 5, Infinity] }, { from: 1, to: 4 })).toEqual({ x: [1, 3], y: [0, 5] });
    // A last centre of 0.7 is in, though its bin's middle is written 0.70000000001.
    expect(within({ x: [0.70000000001], y: [1] }, { from: 0, to: 0.7 }).x).toHaveLength(1);
    expect(numbersOf(within(WHAM, { from: 0.25, to: 0.262 }))).toEqual({ error: 'fewer than four points from 0.257 to 0.260 nm' });
    expect(numbersOf({ x: [60, 90], y: [0, 1] }, 'deg')).toEqual({ error: 'fewer than four points from 60.000 to 90.000 deg' });
    expect(numbersOf({ x: [], y: [] })).toEqual({ error: 'fewer than four points' });
    expect(rangeText({ from: 0.2574028, to: 0.6974458 })).toBe('0.257–0.697 nm');
  });
});

describe('a value between two points', () => {
  it('is found as quickly on a long curve as on a short one (review: a difference was quadratic)', () => {
    const n = 200_000, x = Array.from({ length: n }, (_, i) => i / 100), y = x.map(v => 2 * v), t0 = performance.now();
    const d = differenceOf({ x, y }, { x, y: y.map(v => v + 1) }, { from: 0, to: n }) as Exclude<ReturnType<typeof differenceOf>, { error: string }>;
    expect([d.curve.x.length, d.mean]).toEqual([n, expect.closeTo(1, 6)]);
    expect(performance.now() - t0).toBeLessThan(3000);
    expect([valueAt({ x: [1, 2, 2, 3], y: [0, 1, 5, 6] }, 2), valueAt({ x: [], y: [] }, 1), valueAt({ x: [1], y: [7] }, 1)]).toEqual([1, null, 7]);
  });
});

describe('the zero of a graph of several methods (R5a, T321), at 300 K on the fixture pair', () => {
  // The points that count (T320): AWH's all, umbrella's from 0.25 nm to the last centre; they share 0.3000 to 0.6974 nm.
  const U = within(WHAM, umbrellaRange(CENTRES, 'nm')), span = sharedRange([{ from: AWH.x[0], to: AWH.x.at(-1)! }, { from: U.x[0], to: U.x.at(-1)! }])!;
  const at = (c: typeof WHAM, how: 'none' | '2kT', zero: Zero) => { const plus = uncentred(c, how, T), off = zeroOf(plus, zero, span, 0.5) as number; const n = four(numbersOf({ x: plus.x, y: plus.y.map(v => v - off) })) as Record<string, number>; return [n.min, n.at, n.area] };
  it.each([
    // [correction, zero, AWH's minimum, where, area; umbrella's], each over its own range: 0.300–0.800 and 0.257–0.697 nm.
    ['none', 'written', [0, 0.3, 0], [-7.2899, 0.6893, -1.7363]],
    ['none', 'minimum', [0, 0.3, 0], [0, 0.6893, 0]],
    ['none', 'tail', [-0.9126, 0.3, -0.0241], [-1.5186, 0.6893, -0.0137]],
    ['none', 'line', [-0.9414, 0.3, -0.0333], [-1.8541, 0.6893, -0.0316]],
    ['2kT', 'written', [-6.0062, 0.3, -1.1422], [-12.0363, 0.2763, -3.4426]],
    ['2kT', 'minimum', [0, 0.3, 0], [0, 0.2763, 0]],
    ['2kT', 'tail', [-4.9736, 0.3, -0.6789], [-4.3296, 0.2763, -0.1809]],
    ['2kT', 'line', [-3.4897, 0.3, -0.2523], [-3.1426, 0.2763, -0.0461]],
  ] as const)('%s, %s', (how, zero, a, u) => { expect(at(AWH, how, zero)).toEqual(a); expect(at(U, how, zero)).toEqual(u) });

  it('the tail at zero over a curve\'s own points is the Matrix\'s correction; a zero that has no meaning is said', () => {
    const plus = uncentred(AWH, '2kT', T), off = zeroOf(plus, 'tail', { from: 0.3, to: 0.8 }, null) as number, m = corrected(AWH, '2kT', T).y;
    plus.y.forEach((v, i) => expect(v - off).toBeCloseTo(m[i], 10));
    expect(zeroOf(AWH, 'tail', null, null)).toEqual({ error: 'they share no range, so there is no tail to put at 0' });
    expect(zeroOf(AWH, 'line', span, 0.25)).toEqual({ error: 'the line at 0.25 is outside its points' });
    // Its points on either side of the range the others share, none in it (review).
    expect(zeroOf({ x: [1, 2, 8, 9], y: [0, 1, 2, 3] }, 'tail', { from: 4, to: 5 }, null)).toEqual({ error: 'it has no points in the range they share, so there is no tail to put at 0' });
    expect([valueAt({ x: [1, 2, 4], y: [0, 2, 0] }, 1.5), valueAt({ x: [1, 2, 4], y: [0, 2, 0] }, 3), valueAt({ x: [1, 2, 4], y: [0, 2, 0] }, 4), valueAt({ x: [1, 2], y: [0, 2] }, 2.1)]).toEqual([1, 1, 0, null]);
  });
});

describe('differences: the others minus one, on its own points in the range they share (R5a, T284)', () => {
  const d = (ref: typeof WHAM, other: typeof WHAM, r: { from: number; to: number }) => { const v = differenceOf(ref, other, r); return 'error' in v ? v.error : [v.curve.x.length, v.curve.x[0], v.curve.x.at(-1)!, v.mean, v.rms, Math.abs(v.max), v.at].map(n => Number(n.toFixed(4))) };
  const all = { from: 0.3, to: WHAM.x.at(-1)! }, U = within(WHAM, umbrellaRange(CENTRES, 'nm')), C = within(WHAM, { from: 0.3, to: 0.7 });
  it('the reference values: [points, from, to, mean, RMS and largest once the mean is out, where]; the grid and the range change them', () => {
    // umbrella − AWH on AWH's points, the whole profile; the same on umbrella's points (AWH − umbrella).
    expect(d(AWH, WHAM, all)).toEqual([113, 0.3, 0.7912, -5.1126, 1.5782, 3.9258, 0.3614]);
    expect(d(WHAM, AWH, all)).toEqual([184, 0.3006, 0.7946, 5.1323, 1.7693, 5.4534, 0.3762]);
    // Your range (T320), to the last window's centre: what compare shows.
    expect(d(AWH, U, { from: 0.3, to: U.x.at(-1)! })).toEqual([91, 0.3, 0.6947, -4.8902, 1.5644, 3.7033, 0.3614]);
    expect(d(U, AWH, { from: 0.3, to: U.x.at(-1)! })).toEqual([148, 0.3006, 0.6974, 4.8944, 1.693, 5.2156, 0.3762]);
    // Between the first and last window's centre.
    expect(d(AWH, C, { from: C.x[0], to: C.x.at(-1)! })).toEqual([90, 0.3044, 0.6947, -4.8992, 1.5708, 3.7123, 0.3614]);
  });
  it('a correction at one temperature changes none of it; no range in common is said', () => {
    expect(d(uncentred(AWH, '2kT', T), uncentred(U, '2kT', T), { from: 0.3, to: U.x.at(-1)! })).toEqual([91, 0.3, 0.6947, -4.8902, 1.5644, 3.7033, 0.3614]);
    expect(d(AWH, { x: [2, 3], y: [0, 0] }, { from: 2, to: 3 })).toBe('no points in the range they share');
  });
});

describe('the corrections (R5b, T279), at 300 K', () => {
  const U = within(WHAM, umbrellaRange(CENTRES, 'nm'));
  it('+kT ln r: half of +2kT ln r, with the tail at zero as the Matrix puts it; the reference script\'s values', () => {
    const at = (c: typeof WHAM) => { const n = four(numbersOf(corrected(c, 'kT', T))) as Record<string, number>; return [n.min, n.at, n.area, n.points] };
    expect([at(AWH), at(U)]).toEqual([[-3.283, 0.3, -0.4915, 115], [-2.0891, 0.2763, -0.0355, 164]]);
    // By hand: kT = 0.008314463 · 300 kJ/mol; ln 1 = 0, and a point at or below 0 has no logarithm, so it stays as it is.
    expect(uncentred({ x: [0, 1, Math.E], y: [5, 1, 1] }, 'kT', T).y).toEqual([5, 1, 1 + 0.008314463 * 300]);
    expect((['none', 'kT', '2kT'] as Correction[]).map(needsTemp)).toEqual([false, true, true]);
  });
});

describe('your formula (R5b, T280): read into a tree, never run as code', () => {
  const read = (t: string) => { const f = parseFormula(t); if ('error' in f) throw new Error(f.error); return f }, why = (t: string) => { const f = parseFormula(t); return 'error' in f ? f.error : 'read as ' + JSON.stringify(f.tree) };
  // At one point: x = 2, y = -3, T = 300, so kT = 2.4943389.
  const at = (t: string) => uncentred({ x: [2], y: [-3] }, read(t), T).y[0], kT = 0.008314463 * 300, KNOWN = ' is not known: x, y, kT, T, ln, log10, exp, sqrt, abs, min, max';
  it.each([
    ['y - 2.5', -5.5], ['y−2.5', -5.5], ['y + 2*kT*ln(x)', -3 + 2 * kT * Math.log(2)], ['y + 2 × kT · ln(x) ÷ 1', -3 + 2 * kT * Math.log(2)],
    ['1 + 2 * 3 ^ 2', 19], ['2 ^ 3 ^ 2', 512], ['-x ^ 2', -4], ['2 ^ -1', 0.5], ['8 / 4 / 2', 1], ['8 - 4 - 2', 2], ['(8 - (4 - 2)) * x', 12], ['--x', 2], ['+y', -3],
    ['min(y, x, 1)', -3], ['max(y, min(x, 1))', 1], ['abs(y)', 3], ['sqrt(x + 2)', 2], ['log10(1e3) + ln(exp(1))', 4], ['T / 100', 3], ['.5 + 1.', 1.5], ['1.5E-1', 0.15],
  ])('%s = %d', (t, v) => expect(at(t)).toBeCloseTo(v, 12));

  it('+2kT ln r typed as a formula is the correction', () => {
    const f = uncentred(AWH, read('y + 2*kT*ln(x)'), T), c = uncentred(AWH, '2kT', T);
    f.y.forEach((v, i) => expect(v).toBeCloseTo(c.y[i], 12));
    expect([read('y - 2.5'), read('y + kT'), read('min(1, T)')].map(needsTemp)).toEqual([false, true, true]);
    expect(read(' y−2.5·x ')).toMatchObject({ text: 'y-2.5*x' });
  });

  it.each([
    ['', 'no formula yet'],
    ['constructor', '"constructor"' + KNOWN], ['__proto__', '"__proto__"' + KNOWN], ['toString(1)', '"toString"' + KNOWN], ['alert(1)', '"alert"' + KNOWN], ['kt', '"kt"' + KNOWN], ['x2', '"x2"' + KNOWN],
    ['x.y', '"." is not allowed'], ['y[0]', '"[" is not allowed'], ['[]', '"[" is not allowed'], ['y; x', '";" is not allowed'], ['`y`', '"`" is not allowed'], ['y = 2', '"=" is not allowed'], ["'y'", '"\'" is not allowed'], ['y => y', '"=" is not allowed'], ['y < x', '"<" is not allowed'],
    ['(y + 1', 'a parenthesis is not closed'], ['y + 1)', 'a ")" has no "("'], ['min(y, 1', 'a parenthesis is not closed'], ['()', 'a value is missing before ")"'],
    ['y +', 'it ends where a value should stand'], ['* y', 'a value is missing before "*"'], ['y ** 2', 'a value is missing before "*"'],
    ['2kT', 'an operator is missing before "kT"'], ['y (2)', 'an operator is missing before "("'], ['1.2.3', 'an operator is missing before ".3"'],
    ['y - 2,5', 'a comma stands only between the values of min and max: write 2.5, not 2,5'], ['min(y, 2,5)', 'a comma between two digits can be read two ways: write 2.5, or 2, 5 with a space'],
    ['ln x', 'ln needs parentheses: ln(…)'], ['ln', 'ln needs parentheses: ln(…)'], ['sqrt(x, y)', 'sqrt takes one value'], ['min(y)', 'min takes two values or more'], ['ln()', 'a value is missing before ")"'],
  ])('refused in words: %s', (t, w) => expect(why(t)).toBe(w));

  it('its limits: 200 characters and 50 levels of parentheses', () => {
    expect(why('y' + '+1'.repeat(100))).toBe('it is 201 characters long, and 200 is the most');
    expect(at('y' + '+1'.repeat(99) + ' ')).toBe(96);
    expect(at('('.repeat(50) + 'y' + ')'.repeat(50))).toBe(-3);
    expect(why('('.repeat(51) + 'y' + ')'.repeat(51))).toBe('more than 50 levels of parentheses');
    expect(at('-'.repeat(198) + 'y')).toBe(-3);
  });

  it('a point where it gives no number is left out', () => {
    expect(uncentred({ x: [0, 1, 2, 3], y: [1, 4, -1, 9] }, read('sqrt(y) / x'), T)).toEqual({ x: [1, 3], y: [2, 1] });
    expect(uncentred({ x: [1], y: [1] }, read('1e999'), T).x).toEqual([]);
    // Only the names the parser knows are ever looked up.
    expect(() => uncentred({ x: [1], y: [1] }, { text: '', tree: { of: 'constructor', args: [] } } as Formula, T)).toThrow();
  });
});

describe('the integral between two lines (R5c, T282)', () => {
  const line = { x: [0, 0.25, 0.5, 0.75, 1], y: [0, 0.5, 1, 1.5, 2] }, n4 = (v: number | { error: string }) => (typeof v === 'number' ? Number(v.toFixed(4)) : v.error);
  it('a straight line, y = 2x: b² − a², also between the points, and whichever line was placed first', () => {
    expect([integral(line, 0, 1), integral(line, 0.25, 0.75), integral(line, 0.1, 0.9), integral(line, 0.3, 0.4), integral(line, 0.9, 0.1)].map(n4)).toEqual([1, 0.5, 0.8, 0.07, 0.8]);
    // Above and below zero both count, unlike the area.
    expect(n4(integral({ x: [0, 1, 2], y: [-1, 0, 3] }, 0, 2))).toBe(1);
  });

  it('the fixture\'s profiles, against the reference script', () => {
    const S = { from: 0.3, to: 0.6974458 }, U = within(WHAM, umbrellaRange(CENTRES, 'nm')), at = (c: typeof WHAM) => { const k = uncentred(c, '2kT', T); return shifted(k, zeroOf(k, 'tail', S, null) as number) };
    expect([integral(at(AWH), 0.5, 0.6), integral(at(AWH), 0.35, 0.65), integral(at(U), 0.5, 0.6), integral(at(U), 0.35, 0.65)].map(n4)).toEqual([-0.1067, -0.4779, -0.0027, 0.0151]);
    expect([integral(AWH, 0.5, 0.6), integral(U, 0.5, 0.6)].map(n4)).toEqual([0.089, -0.4744]);
  });

  it('a line outside its points: refused in words', () => {
    expect([integral(line, 0.5, 1.2), integral(line, -0.1, 0.5), integral(line, 3, 2), integral({ x: [], y: [] }, 0, 1)].map(n4)).toEqual([
      '1.2 nm is outside its points, 0.000–1.000 nm', '-0.1 nm is outside its points, 0.000–1.000 nm', '2 nm is outside its points, 0.000–1.000 nm', 'it has no points']);
  });
});

describe('a band from repeats (R5c, T281): off the page until two real repeats are here', () => {
  it('two made-up curves on grids of their own: the mean and the standard deviation on the points of the first, where both are', () => {
    const b = bandOf([{ x: [0, 1, 2, 3], y: [0, 1, 2, 3] }, { x: [0.5, 1.5, 2.5], y: [2.5, 3.5, 4.5] }]);
    if ('error' in b) throw new Error(b.error);
    // y = x and y = x + 2: the mean x + 1, and a sample's standard deviation of 0 and 2, √2.
    expect([b.curve, b.sd.map(v => Number(v.toFixed(4)))]).toEqual([{ x: [1, 2], y: [2, 3] }, [1.4142, 1.4142]]);
    expect(b.said).toBe('± one standard deviation over 2 repeats');
    expect(b.said).not.toMatch(/bootstrap/);
  });
  it('three: 1, 2 and 6 at every point: 3 ± √7; one run, or repeats that share no range, have none', () => {
    const c = (y: number) => ({ x: [0, 1], y: [y, y] }), b = bandOf([c(1), c(2), c(6)]);
    expect(b).toMatchObject({ curve: { x: [0, 1], y: [3, 3] }, sd: [expect.closeTo(Math.sqrt(7), 12), expect.closeTo(Math.sqrt(7), 12)] });
    expect([bandOf([c(1)]), bandOf([c(1), { x: [2, 3], y: [0, 0] }])]).toEqual([{ error: 'one run gives no band' }, { error: 'the repeats share no range' }]);
  });
});

describe('the reference values handed to sessions 3 and 5 (batch-7-report.md, section 16)', () => {
  const U = within(WHAM, umbrellaRange(CENTRES, 'nm')), S = sharedRange([AWH, U].map(c => ({ from: c.x[0], to: c.x.at(-1)! })))!, own = { from: -Infinity, to: Infinity };
  const minus = parseFormula('y - 2.5') as Formula, drawn = (c: typeof WHAM, how: Correction | Formula, zero: Zero, span = own) => { const u = uncentred(c, how, T); return shifted(u, zeroOf(u, zero, span, 0.5) as number) };
  it.each<[string, Correction | Formula, Zero, typeof own, number[], number[]]>([
    ['none, its own tail', 'none', 'tail', own, [-0.9133, 0.3, -0.0243], [-1.5238, 0.6893, -0.0139]],
    ['+2kT ln r, its own tail', '2kT', 'tail', own, [-5.6527, 0.3, -0.9671], [-4.3247, 0.2763, -0.1798]],
    ['+2kT ln r, the tail over the shared range', '2kT', 'tail', S, [-4.9736, 0.3, -0.6789], [-4.3296, 0.2763, -0.1809]],
    ['+2kT ln r, equal at 0.5 nm', '2kT', 'line', S, [-3.4897, 0.3, -0.2523], [-3.1426, 0.2763, -0.0461]],
    ['+kT ln r, its own tail', 'kT', 'tail', own, [-3.283, 0.3, -0.4915], [-2.0891, 0.2763, -0.0355]],
    ['+kT ln r, the tail over the shared range', 'kT', 'tail', S, [-2.9431, 0.3, -0.3475], [-2.0889, 0.2763, -0.0355]],
    ['y - 2.5, the zero it gives', minus, 'written', S, [-2.5, 0.3, -0.8092], [-9.7899, 0.6893, -2.8364]],
  ])('at 300 K, each over its own range: %s', (_, how, zero, span, awh, umbrella) => {
    expect([AWH, U].map(c => { const n = four(numbersOf(drawn(c, how, zero, span))) as Record<string, number>; return [n.min, n.at, n.area] })).toEqual([awh, umbrella]);
  });
  it('umbrella minus AWH with +2kT ln r, on AWH\'s 91 points of the shared range', () => {
    expect(four(differenceOf(drawn(AWH, '2kT', 'tail', S), drawn(U, '2kT', 'tail', S), S))).toMatchObject({ mean: 1.7837, rms: 1.5644, max: 3.7033, at: 0.3614 });
  });
});
