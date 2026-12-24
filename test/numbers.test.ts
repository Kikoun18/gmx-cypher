// Every number a result page, compare and the summary give for the fixtures, as batch 8d's code gave them (batch 8a,
// R1: rules moved to the Matrix's copy, "no number changes"). numbers-8d.json was written by that code; it is only read.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { curvesOf, kit, TONES, type Series } from '../src/core/index';
import type { Place, VNode } from '../src/core/kit';
import { TOKENS_BY_THEME } from '../src/core/theme';
import { fromRecord, type RecordLike } from '../src/decypher/parse';
import { asPmf, oneGraph, PMF_VIEW, type PmfView } from '../src/decypher/pmfGraph';
import { resultPmfs } from '../src/decypher/pmfResult';
import { forTwoFs, mdpSettings, mdpSummary, mdpValue } from '../src/lib/build/mdp';
import { lowPairs, offers, overlapHow, predictedLow, PRESETS, windowRows as planned } from '../src/lib/build/windows';
import { chartTitle, TITLE } from '../src/lib/displayName';
import type { PmfFiles } from '../src/lib/freeEnergy';
import { peaks, resultSeries } from '../src/lib/rdf';
import { LIMITS, neighbourOverlaps } from '../../matrix/src/lib/overlap';
import { binNotes, centresUsed, overlapNotes, parseHistograms, poorStretches, whamWarnings, windowRows, windowsInOrder } from '../src/lib/wham';
import { RUNNER } from './helpers';

const FIX = RUNNER + 'test/fixtures/', GMX = RUNNER + '../matrix/test/fixtures/gmx/', text = (f: string) => readFileSync(FIX + f, 'utf8');
const under = (dir: string, end: string): string[] => readdirSync(dir).sort().flatMap(n => { const p = join(dir, n); return statSync(p).isDirectory() ? under(p, end) : n.endsWith(end) ? [p] : []; });
/** To eight digits: what a change in the arithmetic would move, and the last bits of a sum would not. */
const short = (v: unknown): unknown => (typeof v === 'number' ? (Number.isFinite(v) ? +v.toPrecision(8) : String(v)) : Array.isArray(v) ? v.map(short) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, short(x)])) : v);
/** A long curve by its length, ends, extremes and sums. */
const curve = (x: number[], y: number[]) => short([x.length, x[0], x[x.length - 1], Math.min(...y), Math.max(...y), y.reduce((s, v) => s + v, 0), y.reduce((s, v, i) => s + v * x[i], 0)]);
const words = (n: VNode | string): string[] => (typeof n === 'string' ? [n] : (n.slice(2) as (VNode | string)[]).flatMap(words));

const pal = kit.palette(false, TOKENS_BY_THEME.light);
const chart = (series: Series[], xlabel: string, ylabel: string, o: object = {}) => {
  const { tree, geom } = kit.chart({ W: 640, H: 360, curves: curvesOf(series, pal), grid: [], xlabel, ylabel, hover: null, marks: 'both', pal, ...o });
  return { text: words(tree).join(' | '), at: short([geom.x0, geom.x1, geom.y0, geom.y1, geom.steps.x, geom.steps.y]), refused: geom.refused };
};

const W = [0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7];
const record = (o: object) => ({ format: 'gmx-cypher run', version: 3, status: 'done', complete: true, groups: [], options: [], outputs: [], inputs: {}, log: '', ended: '2026-12-09T11:00:00Z', ...o }) as unknown as PmfFiles['record'];
const coord = (init: number) => ({ type: 'umbrella', geometry: 'distance', start: false, init, rate: 0, k: 2000, dim: [1, 1, 1] }) as never;
const FILES: Record<'awh' | 'wham', PmfFiles> = {
  awh: { record: record({ analysis: 'awh', job: 'a1', record: 'awh_x.run.json', refT: [300], awhUnits: [{ bias: 1, unit: 'nm', what: 'pull coordinate 1, distance', dim: [1, 1, 1] }], outputs: [{ kind: 'xvg', path: '/b/7.awh/awh_x_t20.xvg' }] }), folder: '/b/7.awh', name: 'awh_x_t20.xvg', xvg: text('awh/out/awh_t20.xvg'), histo: null, problem: null },
  wham: { record: record({ analysis: 'wham', options: [{ flag: 'temp', value: '300', isDefault: false }, { flag: 'nBootstrap', value: '50', isDefault: false }], windows: W.map((c, i) => ({ n: 9 - i, coord: coord(c) })) }), folder: '/b/9.us', name: 'wham_x_profile.xvg', xvg: text('wham/out/profile.xvg'), histo: text('wham/out/histo.xvg'), problem: null },
};
const place = (by: string, o: Partial<Place> = {}): Place => ({ analysis: 'PMF', by, project: 'p', method: 'hmr', column: 'o111', sequence: 'MM', run: '', ...o });

/** Everything, by name. */
function numbers() {
  const out: Record<string, unknown> = {};
  for (const [root, dir] of [['', FIX], ['matrix/', GMX]]) for (const f of under(dir, '.xvg')) {
    const t = readFileSync(f, 'utf8'), l = resultSeries(t).filter(s => s.points.length).slice(0, 6), head = (axis: string) => new RegExp('@\\s+' + axis + 'axis\\s+label "([^"]*)"').exec(t)?.[1] ?? '';
    if (!l.length) continue;
    const s = l.map((x, i): Series => { const p = peaks(x.points); return { ...x, tone: TONES[i], peak: p.maximum, shell: p.firstShell }; });
    out['chart ' + root + relative(dir, f)] = [chart(s, head('x'), head('y')), chart(s, head('x'), head('y'), { y: 'data', rule: null, steps: { nm: 0.1, ps: 4, 'kJ/mol': 3 } }), s.map(x => curve(x.points.map(q => q[0]), x.points.map(q => q[1])))];
  }
  // The WHAM result: overlaps, marks, notes, the table, both charts.
  for (const [name, h, wins] of [['wham', parseHistograms(text('wham/out/histo.xvg')), W], ['yours', parseHistograms(readFileSync(GMX + 'hist_500000.xvg', 'utf8')), null]] as const) {
    const coords = wins ? wins.map(coord) : h.windows.map(() => null), rows = windowRows(h, coords), own = (p: number) => 20 - p, at = centresUsed(rows, coords, own), ov = neighbourOverlaps(h);
    out['wham result ' + name] = short([ov, rows, at, ...[LIMITS, { overlap: 0.37, share: 0.2 }, { overlap: 1, share: 0 }, { overlap: 0, share: 1 }].flatMap(l => [overlapNotes(ov.pairs, l.overlap, own), [[], [{ bin: 74, z: h.x[74] }]].map(e => { const p = poorStretches(h, at.at, e, l, 'nm', own); return [p, binNotes({ ...whamWarnings(''), empty: p.empty, poor: p.poor }, [at.at[0], at.at.at(-1)!], at.by)]; })])]);
    out['wham charts ' + name] = [LIMITS, { overlap: 0.37, share: 0.2 }].map(l => chart(windowsInOrder(h).map((w, i) => ({ label: 'window ' + w.window, points: w.x.map((x, k): [number, number] => [x, w.y[k]]), tone: TONES[i % 8] })), 'ξ (nm)', 'count', { marks: 'none', rule: null, xDigits: 3, bands: poorStretches(h, at.at, [], l).intervals }));
  }
  // Compare's one graph and the overview's card, in every correction, zero and range, and AWH's or WHAM's own page.
  const load = (kind: 'awh' | 'wham', limits = LIMITS) => ({ ...asPmf(fromRecord({ id: kind, kind: 'record', title: kind + '_x', label: kind + '_x', source: 'run on disk', record: FILES[kind].record as unknown as RecordLike, xvg: FILES[kind].xvg!, struct: null, structNote: '' }), FILES[kind], limits), place: place(kind === 'awh' ? 'AWH' : 'umbrella') });
  const both = [load('awh'), load('wham', { ...LIMITS, overlap: 0.37 })], first = [both[0].sels[0].name];
  for (const how of ['none', '2kT', 'kT', 'formula'] as const) for (const zero of [null, 'written', 'minimum', 'tail', 'line'] as const) for (const [points, minus] of [['own', null], ['shared', null], ['whole', null], ['own', 'awh']] as const) {
    const v: PmfView = { ...PMF_VIEW, how, zero, points, minus, formula: 'y + 2*kT*ln(x) - 1.5' }, g = oneGraph(both[0], both, first, v, { from: 0.25, to: null }, [0.4, 0.45, 0.6]);
    out['one graph ' + [how, zero ?? 'starts', points, ...(minus ? ['minus', minus] : [])].join(' ')] = [g.pmf!.brief, g.pmf!.over, ...g.pmf!.said, ...g.plotted.map(a => curve(a.x, a.sels[0].y)), short(g.pmf!.rows.map(r => [r.numbers, r.range, r.span])), g.focus.plot?.bands?.map(b => b.word + ' ' + b.from.toFixed(6) + ' ' + b.to.toFixed(6))];
    if (points === 'own' && !minus) for (const kind of ['awh', 'wham'] as const) { const r = resultPmfs(FILES[kind].record, [{ name: FILES[kind].name, text: FILES[kind].xvg! }], { histo: FILES[kind].histo }, v, null, { from: 0.25, to: 0.68 }, LIMITS); out[kind + ' page ' + how + ' ' + (zero ?? 'starts')] = [r.why, r.left, r.suggested, r.drawn && [r.drawn.brief, r.drawn.said, r.drawn.curves.map(c => curve(c.map(p => p[0]), c.map(p => p[1])))]]; }
  }
  // A plan's windows: predicted overlaps, and what they say.
  for (const p of PRESETS) out['plan ' + p.name] = short([300, 310.15].flatMap(t => [0.05, 0.4].map(l => [planned(p.windows, t, l), predictedLow(p.windows, t, l), lowPairs(p.windows, t, l), overlapHow(p.windows, t, 'x', l), offers(p.windows, t, l)])));
  for (const f of under(FIX, '.mdp')) { const t = readFileSync(f, 'utf8'); out['mdp ' + relative(FIX, f)] = [mdpSummary(t), mdpSettings(t).map(s => s.line + ' ' + s.key + '=' + s.value + (s.hash ? ' #' : '')), ['ref_t', 'ref-t', 'DT', 'pull-coord1-k', 'define', 'none'].map(k => mdpValue(t, k)), forTwoFs(t)]; }
  // Legends: every mix of what may be the same and what differs, and the title they leave the rest to.
  const pick = <T,>(l: T[], n: number) => l[n % l.length];
  for (let n = 0; n < 432; n++) {
    const c = [0, 1, 2].slice(0, 2 + (n % 2)).map(i => ({ name: i && n % 5 ? 'NA' : 'SOL', ...(n % 7 === 3 ? { label: 'polar' } : {}), source: 'r' + (n % 11 === 5 ? 0 : i), ...(n % 13 === 6 && i ? {} : { place: place(n & 2 && i ? 'umbrella' : 'AWH', { sequence: n & 4 && i ? 'WW' : 'MM', column: n & 8 && i ? 'pg' : 'o111', method: n & 16 && i ? 'orig' : 'hmr', run: pick([['', '', ''], ['a', 'b', 'c'], ['a', 'a', 'a']], n)[i] }) }) }));
    out['legend ' + n] = [kit.legendNames(c).join(' / '), ...[TITLE, '{analysis} – {project}/{method}/{column}/{sequence}', '{analysis} ({column}/{sequence})', 'mine'].map(t => chartTitle(t, c.map(x => x.place), 'today'))];
  }
  return out;
}

describe('no number changes (batch 8a, R1)', () => {
  it('every fixture’s charts, WHAM results, corrected PMFs, plans, mdp files and legends: as batch 8d gave them', async () => {
    await expect('{\n' + Object.entries(numbers()).map(([k, v]) => JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + '\n}\n').toMatchFileSnapshot('fixtures/numbers-8d.json');
  });
});
