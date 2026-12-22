// What a PMF's numbers rest on (R5): which points count, and the correction. The reference values were computed twice
// (gmx-cypher's pmfNumbers and a script of its own) on the fixture pair: one water box and one distance, by AWH and by
// nine umbrella windows, at 300 K.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ENTROPY, parseTable, transformXY } from '../../matrix/src/lib/seq';
import { cleanRange, corrected, numbersOf, PMF_RANGE, rangeText, umbrellaRange, within } from '../src/lib/correct';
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
