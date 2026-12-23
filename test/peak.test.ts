import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseTable } from '../../matrix/src/lib/seq';
import { cleanShell, firstPeak, peaks, resultSeries, shellIn } from '../src/lib/rdf';
import { FAKE_GMX, tmp } from './helpers';

const fixture = readFileSync(new URL('./fixtures/gmx-2025.4/rdf_nvt.xvg', import.meta.url), 'utf8');

describe('the first peak (T27): the highest point of the first shell where g(r) > 1', () => {
  const [water, sodium] = resultSeries(fixture);

  it('your test system: water oxygens and sodium around sulfur', () => {
    expect(firstPeak(water.points)).toEqual({ r: 0.374, g: 6.412606, rule: 'first shell' });
    // Sodium's shell has single-bin zeros (12 ions, 21 frames): dips narrower than 0.01 nm are bridged.
    expect(firstPeak(sodium.points)).toEqual({ r: 0.304, g: 36.625538, rule: 'first shell' });
  });

  it('a second, higher shell after a real minimum is not the first peak', () => {
    expect(firstPeak([[0.1, 0], [0.2, 3], [0.22, 2], [0.24, 0.5], [0.26, 0.4], [0.28, 0.3], [0.3, 0.6], [0.32, 5]])).toEqual({ r: 0.2, g: 3, rule: 'first shell' });
  });

  it('bins wider than the bridge: neighbouring points above 1 are one stretch, a point at 1 or below ends it (T343)', () => {
    const wide = (g: number[]) => g.map((v, i): [number, number] => [+(0.21 + 0.03 * i).toFixed(2), v])
    expect(firstPeak(wide([0, 2.5, 6, 18, 9, 0.8, 30]))).toEqual({ r: 0.3, g: 18, rule: 'first shell' });
    expect(firstPeak(wide([0, 2.5, 1, 18]))).toEqual({ r: 0.24, g: 2.5, rule: 'first shell' });
  });

  it('never above 1: the maximum; a flat zero curve: none', () => {
    expect(firstPeak([[0, 0], [0.1, 0.5], [0.2, 0.8], [0.3, 0.6]])).toEqual({ r: 0.2, g: 0.8, rule: 'maximum' });
    expect(firstPeak([[0, 0], [0.1, 0], [0.2, 0]])).toBeNull();
    expect(firstPeak([])).toBeNull();
  });
});

describe('the result as curves, read with the Matrix\'s parseTable', () => {
  it('the real 2025.4 file: one curve per selection, named after its group', () => {
    const s = resultSeries(fixture);
    expect(s.map(c => [c.label, c.points.length])).toEqual([['water_O', 866], ['sodium', 866]]);
    expect(s[0].points[0]).toEqual([0, 0]);
    expect(parseTable(fixture).head).toMatchObject({ xLabel: 'r (nm)', yLabel: 'g(r)' });
  });

  it("the fake gmx's output for other groups carries their names", () => {
    const dir = tmp('fake');
    writeFileSync(join(dir, 'g.ndx'), '[ S ]\n   5\n[ OW ]\n  43\n[ Na ]\n  31\n');
    const r = spawnSync(process.execPath, [FAKE_GMX, 'rdf', '-f', 'nvt.xtc', '-s', 'nvt.tpr', '-n', 'g.ndx', '-o', 'out.xvg', '-ref', 'group 0', '-sel', 'group 1', 'group 2'], { cwd: dir });
    expect(r.status).toBe(0);
    expect(resultSeries(readFileSync(join(dir, 'out.xvg'), 'utf8')).map(c => c.label)).toEqual(['OW', 'Na']);
  });
});

describe('both peak rules, named (R3d, T163): the first shell and the maximum', () => {
  const [water, sodium] = resultSeries(fixture);
  const H = resultSeries(readFileSync(new URL('./fixtures/decypher/rdf_o111_Methionine_H.xvg', import.meta.url), 'utf8'));

  it('the test system: here each curve\'s first shell is also its maximum', () => {
    expect(peaks(water.points)).toEqual({ firstShell: { r: 0.374, g: 6.412606, rule: 'first shell' }, maximum: { r: 0.374, g: 6.412606, rule: 'maximum' } });
    expect(peaks(sodium.points).maximum).toEqual({ r: 0.304, g: 36.625538, rule: 'maximum' });
  });

  it('your Methionine run, bins of 0.03 nm: the first shell is not its first point above 1 (T343), and never after the maximum', () => {
    const p = peaks(H[0].points), o5 = peaks(H[2].points);
    expect([H[0].label, H[2].label]).toEqual(['NH_N...S', 'O5...S']);
    expect([p.firstShell!.r, +p.firstShell!.g.toFixed(2), p.maximum!.r, +p.maximum!.g.toFixed(2)]).toEqual([0.6, 40.33, 0.6, 40.33]);
    expect([o5.firstShell!.r, +o5.firstShell!.g.toFixed(2)]).toEqual([0.54, 18.42]);
    for (const c of H) { const q = peaks(c.points); if (q.firstShell) expect(q.firstShell.r).toBeLessThanOrEqual(q.maximum!.r); }
  });

  it('never above 1: no first shell, only the maximum; a flat zero curve: neither', () => {
    expect(peaks([[0, 0], [0.1, 0.5], [0.2, 0.8], [0.3, 0.6]])).toEqual({ firstShell: null, maximum: { r: 0.2, g: 0.8, rule: 'maximum' } });
    expect(peaks([[0, 0], [0.1, 0]])).toEqual({ firstShell: null, maximum: null });
  });
});

describe('the distance the first shell is sought in (T343)', () => {
  const o5 = resultSeries(readFileSync(new URL('./fixtures/decypher/rdf_o111_Methionine_H.xvg', import.meta.url), 'utf8'))[2].points;
  const shell = (from: number, to: number | null) => { const s = peaks(o5, { from, to }).firstShell; return s && [s.r, +s.g.toFixed(2)] };

  it('only points inside it count, both ends included; the maximum stays the whole curve\'s', () => {
    expect(shell(0, null)).toEqual([0.54, 18.42]);
    expect(shell(0, 0.24)).toEqual([0.24, 2.52]);
    const inside = o5.filter(([r]) => r >= 0.6 && r <= 0.9), top = inside.reduce((a, p) => (p[1] > a[1] ? p : a));
    expect(shell(0.6, 0.9)).toEqual([top[0], +top[1].toFixed(2)]);
    expect(peaks(o5, { from: 0, to: 0.24 }).maximum).toEqual(peaks(o5).maximum);
    expect(shell(0, 0.1)).toBeNull();
  });

  it('kept as typed when it is a range, else the whole curve; said in the same words everywhere', () => {
    expect(cleanShell({ from: 0.2, to: 0.5 })).toEqual({ from: 0.2, to: 0.5 });
    for (const bad of [null, { from: -1, to: 'x' }, { from: 'a', to: 0 }]) expect(cleanShell(bad)).toEqual({ from: 0, to: null });
    expect(cleanShell({ from: 0.5, to: 0.2 })).toEqual({ from: 0.5, to: null });
    expect([{ from: 0, to: null }, { from: 0, to: 0.5 }, { from: 0.2, to: null }].map(shellIn)).toEqual(['', '0–0.5 nm', 'from 0.2 nm']);
  });
});
