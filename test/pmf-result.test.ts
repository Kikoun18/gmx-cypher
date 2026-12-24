// The correction on AWH's and WHAM's result pages (R5b, T279): the files' own points until you ask, then what compare
// draws of the same PMF, with its words and, in the CSV, the points drawn.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PMF_VIEW, type PmfView } from '../src/decypher/pmfGraph';
import { resultPmfs } from '../src/decypher/pmfResult';
import { PMF_RANGE } from '../../matrix/src/lib/correct';
import type { RunRecord } from '../src/lib/record';

const F = (n: string) => readFileSync(new URL('./fixtures/' + n, import.meta.url), 'utf8');
const LIMITS = { overlap: 0.05, share: 0.005 };
const T20 = F('awh/out/awh_t20.xvg'), PROFILE = F('wham/out/profile.xvg');
const low = (pts: [number, number][]) => { const i = pts.reduce((k, p, j) => (p[1] < pts[k][1] ? j : k), 0); return [Number(pts[i][1].toFixed(4)), Number(pts[i][0].toFixed(4)), pts.length]; };
const unit = { bias: 1, unit: 'nm', what: 'pull coordinate 1, distance', dim: [1, 1, 1] };
const AWH = { format: 'gmx-cypher run', analysis: 'awh', status: 'done', record: 'awh.run.json', refT: [300], awhUnits: [unit], options: [], log: '', outputs: ['awh_t10.xvg', 'awh_t20.xvg'].map(path => ({ path, kind: 'xvg', size: 1, sha256: '0' })) } as unknown as RunRecord;
const WHAM = { format: 'gmx-cypher run', analysis: 'wham', status: 'done', record: 'wham.run.json', options: [{ flag: 'temp', value: 300 }, { flag: 'nBootstrap', value: 10 }], log: '', outputs: [],
  windows: [0.3, 0.4, 0.5, 0.6, 0.7].map(init => ({ coord: { init, geometry: 'distance', dim: [1, 1, 1] } })) } as unknown as RunRecord;
const frames = [{ name: 'awh_t10.xvg', text: T20 }, { name: 'awh_t20.xvg', text: T20 }];
const awh = (v: Partial<PmfView>, record = AWH, more = {}) => resultPmfs(record, frames, { histo: null, ...more }, { ...PMF_VIEW, ...v }, null, PMF_RANGE, LIMITS);
const wham = (v: Partial<PmfView>, typed: number | null = null) => resultPmfs(WHAM, [{ name: 'profile.xvg', text: PROFILE }], { histo: null }, { ...PMF_VIEW, ...v }, typed, PMF_RANGE, LIMITS);

describe('a result page\'s correction', () => {
  it('none: the files\' own points, with what the pull suggests', () => {
    expect(awh({})).toEqual({ drawn: null, why: null, left: [], needsTemp: false, suggested: ['suggested: +2kT ln r, a distance in space (dim 1 1 1)'] });
  });

  it('+2kT ln r on every frame, as compare draws the same PMF: named, with the last frame\'s numbers', () => {
    const { drawn } = awh({ how: '2kT' });
    expect(drawn!.curves.map(low)).toEqual([[-5.6527, 0.3, 115], [-5.6527, 0.3, 115]]);
    expect([drawn!.ylabel, drawn!.brief]).toEqual(['PMF + 2kT ln r (kJ/mol)', '+2kT ln r at 300 K · tail at 0 over 0.300–0.800 nm · the whole curve, its numbers over its own range']);
    expect(drawn!.said).toEqual([expect.stringMatching(/^AWH, t = 20 ps: 300 K \(the run input\) · 0\.300–0\.800 nm, 115 points, the whole PMF · minimum -5\.65 kJ\/mol at 0\.300 nm, area -0\.\d+/)]);
  });

  it('WHAM: drawn whole, its zero and its numbers from the points that count; a formula starts with the zero it gives', () => {
    const c = wham({ how: 'kT' }).drawn!, raw = PROFILE.split('\n').filter(l => /^\s*[\d-]/.test(l)).length;
    expect([c.curves[0].length, c.said[0]]).toEqual([raw, expect.stringContaining('minimum -2.09 kJ/mol at 0.276 nm, area -0.036')]);
    const f = wham({ how: 'formula', formula: 'y - 2.5' }).drawn!;
    expect([f.brief, f.said[0]]).toEqual(['your formula: y - 2.5, at 300 K · the zero it gives · the whole curve, its numbers over its own range', expect.stringContaining('minimum -9.79 kJ/mol at 0.689 nm, area -2.836')]);
  });

  it('what can\'t be corrected stays as written, in words; a typed temperature is enough', () => {
    const old = { ...AWH, refT: undefined } as unknown as RunRecord;
    expect(awh({ how: '2kT' }, old, { read: { why: 'topol.tpr is gone from /w' } })).toMatchObject({ drawn: null, needsTemp: true, why: 'AWH, t = 10 ps: needs its temperature: topol.tpr is gone from /w' });
    expect(resultPmfs(old, frames, { histo: null }, { ...PMF_VIEW, how: '2kT' }, 300, PMF_RANGE, LIMITS).drawn!.said[0]).toContain('300 K (typed)');
    expect(awh({ how: 'formula', formula: 'y' })).toMatchObject({ needsTemp: false, why: null });
    expect(awh({ how: 'formula' })).toMatchObject({ drawn: null, why: null });
    expect(awh({ how: 'formula', formula: 'y[0]' })).toMatchObject({ drawn: null, why: 'AWH, t = 10 ps: your formula is not read: "[" is not allowed' });
  });

  it('several biases: each frame by its own coordinate', () => {
    const two = { ...AWH, awhUnits: [unit, { ...unit, bias: 2, dim: [1, 1, 0] }], outputs: ['awh1_t20.xvg', 'awh2_t20.xvg'].map(path => ({ path, kind: 'xvg', size: 1, sha256: '0' })) } as unknown as RunRecord;
    expect(resultPmfs(two, [{ name: 'awh1_t20.xvg', text: T20 }, { name: 'awh2_t20.xvg', text: T20 }], { histo: null }, PMF_VIEW, null, PMF_RANGE, LIMITS).suggested).toEqual([
      'suggested for bias 1: +2kT ln r, a distance in space (dim 1 1 1)', 'suggested for bias 2: +kT ln r, a distance in a plane (dim 1 1 0)']);
  });

  it('a file that is gone or empty is named, and the others are drawn (the review: the page went blank)', () => {
    const half = [{ name: 'awh_t10.xvg', text: '' }, frames[1]], of = (v: Partial<PmfView>, l = half) => resultPmfs(AWH, l, { histo: null }, { ...PMF_VIEW, ...v }, null, PMF_RANGE, LIMITS);
    expect(of({})).toMatchObject({ drawn: null, why: null, left: ['awh_t10.xvg holds no points: it is empty, or could not be read'] });
    const c = of({ how: '2kT' });
    expect([c.drawn!.curves.map(p => p.length), c.why, c.left]).toEqual([[0, 115], null, ['AWH, t = 10 ps: awh_t10.xvg holds no points: it is empty, or could not be read']]);
    expect(of({ how: '2kT' }, half.map(f => ({ ...f, text: '@ title "x"\n' })))).toMatchObject({ drawn: null, why: expect.stringContaining('awh_t10.xvg holds no points') });
    expect(resultPmfs(WHAM, [{ name: 'profile.xvg', text: '' }], { histo: null }, PMF_VIEW, null, PMF_RANGE, LIMITS)).toMatchObject({ drawn: null, left: [expect.stringContaining('profile.xvg holds no points')] });
  });

  it('a frame the formula has no numbers for is left out by name, the others drawn', () => {
    const flat = T20.split('\n').map(l => (/^\s*[\d-]/.test(l) ? l.trim().split(/\s+/)[0] + ' 0' : l)).join('\n');
    const c = resultPmfs(AWH, [{ name: 'awh_t10.xvg', text: flat }, frames[1]], { histo: null }, { ...PMF_VIEW, how: 'formula', formula: 'sqrt(y - 0.3)' }, null, PMF_RANGE, LIMITS);
    expect([c.drawn!.curves[0].length, c.drawn!.curves[1].length > 4, c.left]).toEqual([0, true, [expect.stringMatching(/^AWH, t = 10 ps: fewer than four points.* · 115 points left out: the formula gives no number there$/)]]);
  });

  it('several biases: the numbers and the zero of each one\'s last frame, by name', () => {
    const names = ['awh1_t10.xvg', 'awh2_t10.xvg', 'awh1_t20.xvg', 'awh2_t20.xvg'], short = T20.split('\n').filter(l => !/^\s*0\.[67]/.test(l)).join('\n');
    const two = { ...AWH, awhUnits: [unit, { ...unit, bias: 2, unit: 'deg' }], outputs: names.map(path => ({ path, kind: 'xvg', size: 1, sha256: '0' })) } as unknown as RunRecord;
    const { drawn } = resultPmfs(two, names.map(name => ({ name, text: name.includes('awh2') ? short : T20 })), { histo: null }, { ...PMF_VIEW, how: 'formula', formula: 'y', zero: 'tail' }, null, PMF_RANGE, LIMITS);
    expect(drawn!.said.map(s => s.slice(0, s.indexOf(' K')))).toEqual(['AWH, bias 1, t = 20 ps: 300', 'AWH, bias 2, t = 20 ps: 300']);
    expect(drawn!.brief).toMatch(/^bias 1: your formula: y, at 300 K · tail at 0 over 0\.300–0\.800 nm .*; bias 2: .* deg /);
  });
});
