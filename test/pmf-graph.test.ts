// Compare's one graph of free energies (R5a, T321, T323): AWH and umbrella from their records on one graph, the zero,
// the correction, the range and the differences, all in words, the same on the page and in every export.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { toPDF, toSVG } from '../../matrix/src/lib/export';
import type { SceneOpts } from '../../matrix/src/lib/exportPrefs';
import { figureScene, graphData, type Figure } from '../src/core/export';
import { kit } from '../src/core/index';
import type { Analysis, Pins, Place } from '../src/core/kit';
import { themeTokens, type ThemeTokens } from '../src/core/tokens';
import { exportData, exportHtml } from '../src/decypher/export';
import { fromFiles, fromRecord, type RecordLike } from '../src/decypher/parse';
import { asPmf, calledPmf, cleanPmfView, oneGraph, pinsBack, pinsOn, PMF_VIEW, WRITTEN, type PmfView } from '../src/decypher/pmfGraph';
import { checkView, DEFAULT_VIEW, viewOf } from '../src/decypher/state';
import { pmfNumbers } from '../src/lib/build/pmf';
import { PMF_RANGE, umbrellaRange } from '../../matrix/src/lib/correct';
import type { PmfFiles } from '../src/lib/freeEnergy';
import { LIMITS } from '../../matrix/src/lib/overlap';
import { RUNNER } from './helpers';

const text = (f: string) => readFileSync(RUNNER + 'test/fixtures/' + f, 'utf8'), W = [0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7];
const record = (o: object) => ({ format: 'gmx-cypher run', version: 3, status: 'done', complete: true, groups: [], options: [], outputs: [], inputs: {}, log: '', ended: '2026-12-09T11:00:00Z', ...o }) as unknown as PmfFiles['record'];
const FILES: Record<'awh' | 'wham', PmfFiles> = {
  awh: { record: record({ analysis: 'awh', job: 'a1', record: 'awh_x.run.json', refT: [300], awhUnits: [{ bias: 1, unit: 'nm', what: 'pull coordinate 1, distance', dim: [1, 1, 1] }], outputs: [{ kind: 'xvg', path: '/b/7.awh/awh_x_t20.xvg' }] }), folder: '/b/7.awh', name: 'awh_x_t20.xvg', xvg: text('awh/out/awh_t20.xvg'), histo: null, problem: null },
  wham: { record: record({ analysis: 'wham', options: [{ flag: 'temp', value: '300', isDefault: false }], windows: W.map(init => ({ coord: { type: 'umbrella', geometry: 'distance', start: false, init, rate: 0, k: 2000, dim: [1, 1, 1] } })) }), folder: '/b/9.us', name: 'wham_x_profile.xvg', xvg: text('wham/out/profile.xvg'), histo: text('wham/out/histo.xvg'), problem: null },
};
const place = (by: string): Place => ({ analysis: 'PMF', by, project: 'p', method: 'hmr', column: 'o111', sequence: 'MM', run: '' });
const load = (kind: 'awh' | 'wham', o: Partial<PmfFiles> = {}, id = 'record:/home/me/b/' + kind + '.run.json') => { const f = { ...FILES[kind], ...o };
  return asPmf({ ...fromRecord({ id, kind: 'record', title: kind + '_x', label: kind + '_x', source: 'run on disk', record: f.record as unknown as RecordLike, xvg: FILES[kind].xvg!, struct: null, structNote: '' }), place: place(kind === 'awh' ? 'AWH' : 'umbrella') }, f, LIMITS) };
const A = load('awh'), U = load('wham'), first = (a: Analysis) => [a.sels[0].name];
const graph = (o: Partial<PmfView> = {}, lines: number | number[] | null = null, l = [A, U], limits = PMF_RANGE) => oneGraph(l[0], l, first(l[0]), { ...PMF_VIEW, ...o }, limits, lines == null ? [] : [lines].flat());
const four = (v: number) => Number(v.toFixed(4)), low = (a: Analysis) => { const y = a.sels[0].y, m = Math.min(...y); return [four(m), four(a.x[y.indexOf(m)]), a.x.length] };

describe('AWH and umbrella on one graph (R5a)', () => {
  it('axes named from the records, each curve over the points that count, named by its method; it starts with each minimum at 0', () => {
    expect([A, U].map(a => [a.xlabel, a.ylabel])).toEqual(Array(2).fill(['ξ (nm)', 'PMF (kJ/mol)']));
    const g = graph();
    expect(g.plotted.map(a => a.sels.map(s => s.label))).toEqual([['AWH'], ['umbrella']]);
    expect(g.plotted.map(low)).toEqual([[0, 0.3, 115], [0, 0.6893, 164]]);
    expect(g.pmf!.brief).toBe("no correction, at 300 K · each one's minimum at 0 · each over its own range");
    expect(g.pmf!.said).toEqual([
      'AWH: 300 K (the run input) · 0.300–0.800 nm, 115 points, the whole PMF · minimum 0.00 kJ/mol at 0.300 nm, area 0.000 · its minimum is at the edge of the range',
      "umbrella: 300 K (the WHAM job's -temp) · 0.257–0.697 nm, 164 points, from 0.25 nm to the last window's centre, 0.7 nm · minimum 0.00 kJ/mol at 0.689 nm, area 0.000",
    ]);
    // The curves are the kit's, keyed as before: a style or a mark set earlier stays on its curve.
    const curves = kit.withLegend(kit.buildCurves({ focus: g.focus, plotted: g.plotted, selected: g.selected, colorBy: 'job', pal: kit.palette(false, TOKENS.light), tones: {} }));
    expect(curves.map(c => [c.legend, c.key])).toEqual([['AWH', A.id + '|PMF|PMF'], ['umbrella', U.id + '|series 1|PMF']]);
  });

  it('an error band goes with the points drawn; a difference and a formula have none (8a)', () => {
    const banded = { ...U, sels: [{ ...U.sels[0], err: U.x.map((_, i) => i / 1000) }] }, first = U.x.findIndex(x => x >= 0.25), of = (o: Partial<PmfView>, l = [A, banded]) => graph(o, null, l).plotted.map(a => a.sels[0].err);
    expect(of({ how: '2kT' })).toEqual([undefined, Array.from({ length: 164 }, (_, i) => (first + i) / 1000)]);
    expect(of({ points: 'whole' })[1]).toEqual(banded.sels[0].err);
    expect([of({ minus: A.id }), of({ how: 'formula', formula: 'y*2' })]).toEqual([[undefined], [undefined, undefined]]);
    expect(graph({}, null, [A, { ...banded, pmf: { ...banded.pmf!, band: '± σ, 10 bootstraps' } }]).pmf!.said[1]).toContain(' · band: ± σ, 10 bootstraps');
    // Where none is drawn, none is named; and the HTML page draws the band the graph draws, on its own points.
    const said = { ...banded, pmf: { ...banded.pmf!, band: '± σ, 10 bootstraps' } };
    for (const o of [{ how: 'formula', formula: 'y' }, { minus: A.id }] as Partial<PmfView>[]) expect(graph(o, null, [A, said]).pmf!.said.join()).not.toContain('band:');
    const html = (o: Partial<PmfView>) => data(o, [A, banded]).compare!.drawn!.map(d => d.sel.err);
    expect(html({})).toEqual([null, of({})[1]!.map(e => +e.toFixed(4))]);
    expect(html({ how: 'formula', formula: 'y' })).toEqual([null, null]);
  });

  it('with the correction the tail is at 0, over the range they share, unless another zero is chosen: the values of the reference script', () => {
    const g = graph({ how: '2kT' });
    expect(g.plotted.map(low)).toEqual([[-4.9736, 0.3, 115], [-4.3296, 0.2763, 164]]);
    expect(g.pmf!.brief).toBe('+2kT ln r at 300 K · tail at 0 over 0.300–0.697 nm · each over its own range');
    expect(g.focus.ylabel).toBe('PMF + 2kT ln r (kJ/mol)');
    expect(graph({ how: '2kT', points: 'shared' }).plotted.map(low)).toEqual([[-4.9736, 0.3, 91], [-2.142, 0.3006, 148]]);
    expect(graph({ how: '2kT', points: 'shared' }).pmf!.brief).toBe('+2kT ln r at 300 K · tail at 0 over 0.300–0.697 nm · over the range they share');
    // One alone shares its range with none.
    const alone = graph({ points: 'shared' }, null, [U]);
    expect([alone.pmf!.brief, alone.pmf!.rows[0].range]).toEqual(['no correction, at 300 K · its minimum at 0 · over its own range', "from 0.25 nm to the last window's centre, 0.7 nm"]);
    expect(graph({ how: '2kT', zero: 'written' }).plotted.map(low)).toEqual([[-6.0062, 0.3, 115], [-12.0363, 0.2763, 164]]);
    expect(graph({ how: '2kT', zero: 'line' }, 0.5).plotted.map(low)).toEqual([[-3.4897, 0.3, 115], [-3.1426, 0.2763, 164]]);
    expect(graph({ how: '2kT', zero: 'line' }, 0.5).pmf!.brief).toContain('equal at 0.5 nm');
    // No line yet: the zero it starts with, still named. A line one curve doesn't reach: that one is left out, in words.
    expect(graph({ zero: 'line' }).pmf!.brief).toContain("each one's minimum at 0");
    const far = graph({ zero: 'line' }, 0.75);
    expect([far.plotted.map(a => a.sels[0].label), far.refused.map(r => r.why)]).toEqual([['AWH'], ['umbrella: the line at 0.75 is outside its points']]);
  });

  it('differences: the others minus one, on its points in the range they share, with the RMS and the largest', () => {
    const g = graph({ minus: A.id });
    expect(g.plotted.map(a => [a.id, a.sels[0].label, a.x.length, a.x[0], a.ylabel])).toEqual([[U.id, 'umbrella − AWH', 91, 0.3, 'difference in PMF (kJ/mol)']]);
    expect(g.pmf!.brief).toBe("no correction, at 300 K · each one's minimum at 0 · minus AWH, on its points in 0.300–0.697 nm");
    expect(g.pmf!.said.at(-1)).toBe("umbrella − AWH: on AWH's 91 points, 0.300–0.695 nm · RMS 1.564 kJ/mol, largest 3.703 at 0.361 nm, once their mean difference, 2.400, is taken out");
    expect(graph({ minus: U.id }).pmf!.said.at(-1)).toContain("AWH − umbrella: on umbrella's 148 points, 0.301–0.697 nm · RMS 1.693 kJ/mol, largest 5.216 at 0.376 nm");
    expect(graph({ minus: 'gone' }).plotted).toHaveLength(2);
  });

  it('low overlap and poor sampling stay marked, where the umbrella curve is drawn; an RDF is refused; other temperatures are said', () => {
    const tight = asPmf(U, FILES.wham, { ...LIMITS, overlap: 0.37 }), bands = graph({}, null, [A, tight]).focus.plot!.bands!;
    expect(bands.map(b => b.word)).toContain('low overlap 0.360');
    for (const b of bands) expect(b.from >= 0.257 && b.to <= 0.698 && b.from < b.to).toBe(true);
    expect(graph({}, null, [A]).focus.plot!.bands).toBeUndefined();
    const rdf = { ...U, id: 'r', label: 'rdf_a', pmf: undefined, xlabel: 'r (nm)', ylabel: 'g(r)' };
    expect(graph({}, null, [A, U, rdf]).refused.map(r => r.why)).toEqual(["rdf_a's x is r (nm), awh_x's ξ (nm): one graph draws only like quantities"]);
    expect(oneGraph(rdf, [rdf, A], first(rdf), PMF_VIEW, PMF_RANGE, [])).toMatchObject({ focus: rdf, plotted: [rdf], count: 1 });
    const warm = load('wham', { record: { ...FILES.wham.record, options: [{ flag: 'temp', value: '310', isDefault: false }] } as PmfFiles['record'] });
    expect(graph({}, null, [A, warm]).pmf!.brief).toBe("no correction, at 300 K and 310 K · each one's minimum at 0 · each over its own range");
    expect(graph({}, null, [A, warm]).pmf!.said[0]).toBe('these PMFs are at different temperatures: AWH 300 K, umbrella 310 K');
  });

  it('a file that is no PMF any more, or whose temperature is not known: left out in words, and drawn once it is typed', () => {
    const old = load('awh', { record: { ...FILES.awh.record, refT: undefined } as PmfFiles['record'], read: { why: 'x.tpr is gone' } });
    const g = graph({ how: '2kT' }, null, [old, U]);
    expect([g.plotted.map(a => a.id), g.refused.map(r => r.why)]).toEqual([[U.id], ['AWH: needs its temperature: x.tpr is gone']]);
    expect(graph({ how: '2kT', temps: { [old.id]: 300 } }, null, [old, U]).plotted).toHaveLength(2);
    expect(asPmf(U, { error: 'no such file' }, LIMITS)).toMatchObject({ pmf: U.pmf, sub: expect.stringContaining('not read as a PMF: no such file') });
  });
});

describe('marks, saved views and dropped files (R5a, T321, T323)', () => {
  it('a mark stays on its point of the file whatever range is drawn', () => {
    const at: Pins = { points: [{ key: U.id + '|series 1|PMF', i: 20 }, { key: U.id + '|series 1|PMF', i: 3 }], lines: [] }, g = graph({ points: 'shared' }), cut = g.pmf!.cuts[U.id][0], on = pinsOn(at, g.pmf!.cuts);
    expect(cut).toBe(16);
    expect(g.plotted[1].x[on.points[0].i]).toBe(U.x[20]);
    // One outside what is drawn is not drawn, nor lost.
    expect(on.points[1].i).toBeGreaterThan(g.plotted[1].x.length);
    expect(pinsBack(on, g.pmf!.cuts)).toEqual(at);
  });

  it('a view saved before this batch reads as it did: whole curves, as their files have them, no correction', () => {
    const { pmf: _, ...before } = DEFAULT_VIEW;
    expect(checkView(before)!.pmf).toEqual(WRITTEN);
    const g = oneGraph(U, [U], first(U), checkView(before)!.pmf, PMF_RANGE, []);
    expect([g.plotted[0].x, g.plotted[0].sels[0].y]).toEqual([U.x, U.sels[0].y]);
    expect(g.pmf!.brief).toBe('no correction, at 300 K · the zero its file has · the whole curve, its numbers over its own range');
    expect(checkView(DEFAULT_VIEW)!.pmf).toEqual(PMF_VIEW);
    // One saved in this batch before formulas.
    const { formula: __, ...first1 } = { ...PMF_VIEW, how: '2kT' as const };
    expect(checkView({ ...DEFAULT_VIEW, pmf: first1 })!.pmf).toEqual({ ...PMF_VIEW, how: '2kT' });
    expect(cleanPmfView({ how: 'alert(1)', formula: 7, zero: 'x', points: 3, minus: 4, temps: { a: 300, b: '3', c: -1 }, called: { f: 'metadynamics', g: 1 } })).toEqual({ ...PMF_VIEW, temps: { a: 300 }, called: { f: 'metadynamics' } });
    // Only its own sources' state is saved.
    expect(viewOf({ ...DEFAULT_VIEW, pmf: { ...PMF_VIEW, minus: 'x', temps: { x: 300, y: 310 }, called: { x: 'm' } } }, new Set(['y'])).pmf).toEqual({ ...PMF_VIEW, temps: { y: 310 } });
  });

  it('a .dat or .txt table read, and called a PMF: its name, in nm and kJ/mol, no temperature made up', () => {
    const { analyses, files } = fromFiles([{ path: 'fes.dat', text: '#! FIELDS d1 file.free\n0.30 0.0\n0.45 1.0\n0.60 3.0\n0.70 3.5\n0.75 3.5\n' }, { path: 'notes.txt', text: 'nothing here\n' }]);
    expect(analyses.map(a => [a.title, a.label, a.x.length, a.xlabel, a.plot])).toEqual([['fes.dat', 'fes', 5, 'x', { y: 'data', rule: null }]]);
    expect(files.find(f => f.path === 'notes.txt')!.status).toContain('no data rows');
    // No peak and no first shell: it is no RDF.
    expect(analyses[0].sels[0]).toMatchObject({ peak: null, shell: null });
    expect(calledPmf({ ...analyses[0], sels: [{ ...analyses[0].sels[0], peak: { r: 0.75, g: 3.5 } }, analyses[0].sels[0]] }, 'm').sels).toEqual([analyses[0].sels[0]]);
    const m = calledPmf(analyses[0], 'metadynamics'), g = graph({}, null, [A, U, m]);
    expect(g.plotted.map(a => a.sels[0].label)).toEqual(['AWH', 'umbrella', 'metadynamics']);
    expect(g.pmf!.said[2]).toBe('metadynamics: temperature not known · 0.300–0.750 nm, 5 points, the whole PMF · minimum 0.00 kJ/mol at 0.300 nm, area 0.000 · its minimum is at the edge of the range');
    expect(graph({ how: '2kT' }, null, [A, m]).refused[0].why).toBe('metadynamics: needs its temperature: a file has none');
  });
});

/** Every word a figure has, as drawn. */
const words = (f: Figure, layout: SceneOpts = {}) => (toSVG(figureScene(f, 'light', layout)).match(/>[^<]*<\/text>/g) ?? []).map(t => t.slice(1, -7)).join(' ');
const TOKENS = themeTokens(readFileSync(RUNNER + 'src/tokens.json', 'utf8'), readFileSync(RUNNER + 'src/roles.json', 'utf8')) as ThemeTokens;
const data = (view: Partial<PmfView>, analyses = [A, U]) => exportData({ analyses, structs: {}, selected: first, tones: {}, compare: { ids: [A.id, U.id], focus: A.id, selected: first(A), colorBy: 'job', pmf: { ...PMF_VIEW, ...view }, set: PMF_RANGE }, theme: 'light', tokens: TOKENS, structures: false, by: 'x',
  view: { rep: 'sticks', rest: 'grey', labels: true, hydrogens: true, arrange: 'side by side', pins: { one: { points: [{ key: U.id + '|series 1|PMF', i: 20 }], lines: [] } } } });
describe('every export says the correction, the zero and the range (R5a)', () => {
  it('the HTML page: the same curves as the page\'s, with the sentences; no path of this machine', () => {
    const d = data({ how: '2kT', points: 'shared' }), c = d.compare!, g = graph({ how: '2kT', points: 'shared' });
    expect(c.said).toEqual([g.pmf!.brief, ...g.pmf!.said]);
    expect(c.ids).toEqual(['a1', 'a2']);
    expect(c.drawn!.map(x => [x.sel.label, x.x.length, x.sel.y[0]])).toEqual([['AWH', 91, four(g.plotted[0].sels[0].y[0])], ['umbrella', 148, four(g.plotted[1].sels[0].y[0])]]);
    expect(d.view.pins!.one.points[0].i).toBe(4);
    expect(JSON.stringify(d)).not.toContain('/home/me');
    // Its cards keep the curves as gmx wrote them, and say so.
    expect(d.analyses.map(a => [a.x.length, /300 K · the whole curve as written, no correction/.test(a.sub)])).toEqual([[115, true], [200, true]]);
    expect(exportHtml(d)).toContain('tail at 0 over 0.300–0.697 nm');
    const one = data({ minus: A.id }).compare!;
    expect([one.ids, one.focus, one.selected, one.drawn!.map(x => x.sel.label)]).toEqual([['a2'], 'a2', ['− AWH'], ['umbrella − AWH']]);
  });

  it('SVG, PDF and PNG: under the title; where it has none, or is too narrow, in rows under the figure, never cut', () => {
    const g = graph({ how: '2kT' }), curves = kit.withLegend(kit.buildCurves({ focus: g.focus, plotted: g.plotted, selected: g.selected, colorBy: 'job', pal: kit.palette(false, TOKENS.light), tones: {} }));
    const f = { title: 't', said: g.pmf!.brief, file: 'f', xlabel: g.focus.xlabel, ylabel: g.focus.ylabel, curves, y: 'data' as const, rule: 0, bands: g.focus.plot!.bands };
    expect(graphData(f, 'light')).toMatchObject({ sub: g.pmf!.brief, intervals: f.bands });
    // 85 mm at the default text size is 241 wide. Read back from the drawing: every word of it, and the stretch marked on the page.
    const drawn = (layout: SceneOpts) => words(f, layout);
    for (const layout of [{}, { title: false }, { w: 241 }, { w: 241, title: false }]) { expect(drawn(layout)).toContain(g.pmf!.brief); expect(drawn(layout)).toContain('beyond the windows') }
  });
});

describe('corrections and your formula on the graph (R5b, T279, T280)', () => {
  it('+kT ln r, named with its temperature, and what the pull suggests', () => {
    const g = graph({ how: 'kT' });
    expect(g.plotted.map(low)).toEqual([[-2.9431, 0.3, 115], [-2.0889, 0.2763, 164]]);
    expect([g.pmf!.brief, g.focus.ylabel]).toEqual(['+kT ln r at 300 K · tail at 0 over 0.300–0.697 nm · each over its own range', 'PMF + kT ln r (kJ/mol)']);
    expect(g.pmf!.suggested).toEqual(['suggested: +2kT ln r, a distance in space (dim 1 1 1)']);
    const plane = load('wham', { record: { ...FILES.wham.record, windows: FILES.wham.record.windows!.map(w => ({ ...w, coord: { ...w.coord!, dim: [1, 1, 0] } })) } as PmfFiles['record'] });
    expect(graph({}, null, [A, plane]).pmf!.suggested).toEqual(['suggested for AWH: +2kT ln r, a distance in space (dim 1 1 1)', 'suggested for umbrella: +kT ln r, a distance in a plane (dim 1 1 0)']);
  });

  it('your formula: the zero it gives itself unless another is chosen; named; points without a number left out, counted', () => {
    const g = graph({ how: 'formula', formula: 'y - 2.5' });
    expect(g.plotted.map(low)).toEqual([[-2.5, 0.3, 115], [-9.7899, 0.6893, 164]]);
    expect([g.pmf!.brief, g.focus.ylabel]).toEqual(['your formula: y - 2.5, at 300 K · the zero it gives · each over its own range', 'PMF by your formula (kJ/mol)']);
    expect(graph({ how: 'formula', formula: 'y + 2*kT*ln(x)', zero: 'tail' }).plotted.map(low)).toEqual(graph({ how: '2kT' }).plotted.map(low));
    expect(graph({ how: 'formula', formula: 'y + kT' }).pmf!.brief).toBe('your formula: y + kT at 300 K · the zero it gives · each over its own range');
    const half = graph({ how: 'formula', formula: 'sqrt(y + 2)' });
    expect(half.pmf!.rows[1].notes).toContain('140 points left out: the formula gives no number there');
    expect(half.pmf!.said.join()).toContain('140 points left out: the formula gives no number there');
    // One that reads no temperature needs none; one that does asks for it.
    const none = load('awh', { record: { ...FILES.awh.record, refT: undefined } as PmfFiles['record'], read: { why: 'gone' } });
    expect([graph({ how: 'formula', formula: 'y - 1' }, null, [none]).plotted.length, graph({ how: 'formula', formula: 'y - T' }, null, [none]).refused[0].why]).toEqual([1, 'AWH: needs its temperature: gone']);
    // None typed yet: as without a correction.
    expect(graph({ how: 'formula' }).pmf!.brief).toBe(graph().pmf!.brief);
  });

  it('a mark stays on its point where the formula leaves others out', () => {
    const g = graph({ how: 'formula', formula: 'sqrt(y + 2)' }), i = U.x.indexOf(g.plotted[1].x[5]), at: Pins = { points: [{ key: U.id + '|series 1|PMF', i }, { key: U.id + '|series 1|PMF', i: 5 }], lines: [] }, on = pinsOn(at, g.pmf!.cuts);
    expect(U.sels[0].y[5]).toBeLessThan(-2);
    expect([on.points[0].i, on.points[1].i > 1e6, pinsBack(on, g.pmf!.cuts)]).toEqual([5, true, at]);
  });

  it('a formula from a saved view goes through the same parser: what it refuses draws nothing, in words', () => {
    const view = checkView({ ...DEFAULT_VIEW, pmf: { ...PMF_VIEW, how: 'formula', formula: 'constructor.constructor("alert(1)")()' } })!, g = oneGraph(A, [A, U], first(A), view.pmf, PMF_RANGE, []);
    expect([g.plotted, g.refused.map(r => r.why)[0]]).toEqual([[], 'AWH: your formula is not read: "constructor" is not known: x, y, kT, T, ln, log10, exp, sqrt, abs, min, max']);
    expect(checkView({ ...DEFAULT_VIEW, pmf: { ...PMF_VIEW, how: 'formula', formula: 'y'.repeat(5000) } })!.pmf.formula).toHaveLength(201);
  });

  it('the HTML page holds the points drawn and the formula as text, nothing to run; a long one is whole in every figure', () => {
    const long = 'y - ' + Array.from({ length: 24 }, (_, i) => '0.' + (i + 10) + '1').join(' - '), d = data({ how: 'formula', formula: long });
    expect(long.length).toBeLessThanOrEqual(200);
    expect(d.compare!.said![0]).toBe('your formula: ' + long + ', at 300 K · the zero it gives · each over its own range');
    expect(Object.keys(d.compare!)).not.toContain('formula');
    const g = graph({ how: 'formula', formula: long }), curves = kit.withLegend(kit.buildCurves({ focus: g.focus, plotted: g.plotted, selected: g.selected, colorBy: 'job', pal: kit.palette(false, TOKENS.light), tones: {} }));
    const f = { title: 't', said: g.pmf!.brief, file: 'f', xlabel: g.focus.xlabel, ylabel: g.focus.ylabel, curves, y: 'data' as const, rule: null };
    // Typed without a space, it has none to wrap at: broken after its operators.
    for (const said of [g.pmf!.brief, g.pmf!.brief.replace(long, long.replaceAll(' ', ''))]) for (const layout of [{}, { w: 241 }])
      expect(words({ ...f, said }, layout).replaceAll(' ', '')).toContain(long.replaceAll(' ', ''));
  });
});

describe('two vertical lines: the integral between them (R5c, T282)', () => {
  const INTEGRAL = '∫ from 0.5 to 0.6 nm, in kJ/mol·nm: AWH -0.107, umbrella -0.003';
  it('of each PMF as drawn, whichever line was placed first; one line gives none', () => {
    expect([graph({ how: '2kT' }, [0.5, 0.6]).pmf!.integral, graph({ how: '2kT' }, [0.6, 0.5]).pmf!.integral, graph({ how: '2kT' }, 0.5).pmf!.integral]).toEqual([INTEGRAL, INTEGRAL, null]);
    expect(graph({ how: '2kT' }, [0.35, 0.65]).pmf!.integral).toContain('AWH -0.478, umbrella 0.015');
    expect(graph({ zero: 'written' }, [0.5, 0.6]).pmf!.integral).toContain('AWH 0.089, umbrella -0.474');
  });

  it('over the points that count, also where the curves are drawn whole; one that a line misses is said', () => {
    expect(graph({ how: '2kT', points: 'whole' }, [0.6, 0.75]).pmf!.integral).toMatch(/^∫ from 0\.6 to 0\.75 nm, in kJ\/mol·nm: AWH -?0\.\d{3}, umbrella has none: 0\.75 nm is outside its points, 0\.257–0\.697 nm$/);
  });

  it('with the zero equal at a line, the first line is the zero\'s; a difference has its own', () => {
    expect(graph({ how: '2kT', zero: 'line' }, [0.45, 0.6]).pmf!.integral).toBeNull();
    expect(graph({ how: '2kT', zero: 'line' }, [0.45, 0.6, 0.5]).pmf!.integral).toMatch(/^∫ from 0\.5 to 0\.6 nm/);
    expect(graph({ how: '2kT', minus: A.id }, [0.5, 0.6]).pmf!.integral).toMatch(/^∫ from 0\.5 to 0\.6 nm, in kJ\/mol·nm: umbrella − AWH 0\.10\d$/);
  });

  it('in the CSV, the HTML page and every figure, beside the correction, the zero and the range', async () => {
    // The Matrix's PDF writer has no ∫, so figures say it in a word.
    const WORDS = INTEGRAL.replace('∫', 'integral');
    const g = graph({ how: '2kT' }, [0.5, 0.6]), curves = kit.withLegend(kit.buildCurves({ focus: g.focus, plotted: g.plotted, selected: g.selected, colorBy: 'job', pal: kit.palette(false, TOKENS.light), tones: {} }));
    expect(g.pmf!.said).toContain(INTEGRAL);
    const f = { title: 't', said: g.pmf!.brief, also: [g.pmf!.integral!], file: 'f', xlabel: g.focus.xlabel, ylabel: g.focus.ylabel, curves, y: 'data' as const, rule: null };
    for (const layout of [{}, { title: false }, { w: 241 }]) { const d = words(f, layout); expect(d).toContain(g.pmf!.brief); expect(d).toContain(WORDS) }
    const pdf = await toPDF(figureScene(f, 'light')).text();
    expect(pdf).toContain('integral from 0.5 to 0.6 nm, in kJ/mol');
    expect(pdf).not.toMatch(/\(\? from/);
    // Also of one curve alone, which has no legend of its own.
    const one = figureScene({ ...f, curves: curves.slice(0, 1) }, 'light', { title: false });
    expect(toSVG(one)).toContain('integral from 0.5 to 0.6 nm');
    expect(toSVG(one)).toContain('tail at 0 over');
  });
});

describe('what the review of 7c\'s first half found', () => {
  const figure = (g: ReturnType<typeof graph>, o: Partial<Figure> = {}): Figure => ({ title: 't', said: g.pmf!.brief, also: [g.pmf!.over, ...(g.pmf!.integral ? [g.pmf!.integral] : [])], file: 'f', xlabel: g.focus.xlabel, ylabel: g.focus.ylabel, y: 'data', rule: null,
    curves: kit.withLegend(kit.buildCurves({ focus: g.focus, plotted: g.plotted, selected: g.selected, colorBy: 'job', pal: kit.palette(false, TOKENS.light), tones: {} })), ...o });
  const fes = (text: string, name = 'metadynamics', path = 'fes.dat') => calledPmf(fromFiles([{ path, text }]).analyses[0], name);

  it('a figure\'s words take no room from its plot, wherever the legend is and however narrow it is; nor from a height asked for', () => {
    const g = graph({ how: '2kT' }, [0.5, 0.6]), said = figure(g), bare = figure(g, { said: undefined, also: undefined });
    const plot = (f: Figure, layout: SceneOpts) => { const axis = figureScene(f, 'light', layout).items.filter(i => i.t === 'line' && i.sw === 2); return axis.map(i => (i.t === 'line' ? [i.x1, i.x2] : [])) };
    for (const at of ['below', 'right', 'inside'] as const) for (const w of [241, 323, 493, undefined]) {
      const layout: SceneOpts = { w, legend: { at, marks: false } };
      expect(plot(said, layout), at + ' ' + w).toEqual(plot(bare, layout));
      for (const s of [g.pmf!.brief, g.pmf!.over, g.pmf!.integral!.replace('∫', 'integral')]) expect(words(said, layout), at + ' ' + w).toContain(s);
    }
    expect(figureScene(said, 'light', { w: 493, h: 600 }).h).toBe(600);
  });

  it('no word of the sentence is cut: a formula without a space, a number longer than a row', () => {
    for (const formula of ['y+2*kT*ln(x)-min(y,0.5)', 'y-0.' + '3'.repeat(60), 'y*1.5e-3-2.25e-5*ln(x)*x*x*x*x*x*x']) for (const at of ['below', 'right', 'inside'] as const) for (const w of [150, 241, 323]) {
      const g = graph({ how: 'formula', formula }), d = words(figure(g), { w, title: false, legend: { at, marks: false } });
      expect(d.replaceAll(' ', '')).toContain((g.pmf!.brief + g.pmf!.over).replaceAll(' ', ''));
      // A number that fits a row is never broken at its own sign.
      expect(d).not.toMatch(/\de- /);
    }
  });

  it('a figure says the temperature and each one\'s range also without a correction; one whose temperature is not known is named', () => {
    const g = graph({}, [0.5, 0.6]);
    expect([g.pmf!.brief, g.pmf!.over]).toEqual(["no correction, at 300 K · each one's minimum at 0 · each over its own range", 'range: AWH 0.300–0.800 nm, umbrella 0.257–0.697 nm']);
    const m = fes('0.30 0.0\n0.45 1.0\n0.60 3.0\n0.70 3.5\n');
    expect(graph({}, null, [A, m]).pmf!.brief).toContain('no correction, at 300 K and a temperature not known for metadynamics ·');
    expect(graph({}, null, [m]).pmf!.brief).toContain('no correction, at a temperature not known ·');
    expect(graph({ how: 'formula', formula: 'y - 1' }, null, [m]).pmf!.brief).toContain('your formula: y - 1, at a temperature not known ·');
  });

  it('points without a number are left out and counted, not drawn at 0: one PMF, one number', () => {
    let k = 0;
    const holes = text('wham/out/profile.xvg').split('\n').map(l => { const [x] = l.trim().split(/\s+/).map(Number); return !'#@'.includes(l[0]) && x >= 0.67 && x <= 0.7 ? x + '\t' + (k++ % 2 ? 'inf' : 'nan') : l }).join('\n');
    const h = asPmf({ ...fromRecord({ id: 'h', kind: 'record', title: 'h', label: 'h', source: '', record: FILES.wham.record as unknown as RecordLike, xvg: holes, struct: null, structNote: '' }), place: place('umbrella') }, { ...FILES.wham, xvg: holes }, LIMITS), g = graph({ how: '2kT' }, null, [h]);
    const n = pmfNumbers(holes, 300, umbrellaRange(W, 'nm'));
    expect('error' in n || [four(n.min), n.points, n.lost]).toEqual([low(g.focus)[0], 164 - k, k]);
    expect(low(g.focus)[2]).toBe(164 - k);
    expect([g.pmf!.said[0], h.x.length]).toEqual([expect.stringContaining(k + ' points left out: its file has no number there'), 200 - k]);
    const m = graph({ zero: 'tail' }, null, [fes('0.30 -4\n0.45 1.0\n0.60 3.0\n0.70 3.5\n0.80 inf\n0.90 inf\n')]);
    expect([low(m.focus), m.pmf!.said[0]]).toEqual([[-7.5, 0.3, 4], expect.stringContaining('2 points left out')]);
  });

  it('an AWH file with more columns: its PMF is drawn as asked, and the others are named; without its PMF, no curve is called one', () => {
    const more = { ...A, sels: [A.sels[0], { ...A.sels[0], name: 'Coord bias', y: A.x.map(() => 7) }] };
    const g = oneGraph(more, [more, U], ['PMF', 'Coord bias'], { ...PMF_VIEW, how: '2kT' }, PMF_RANGE, []);
    expect([g.plotted.map(low), g.selected]).toEqual([[[-4.9736, 0.3, 115], [-4.3296, 0.2763, 164]], ['PMF']]);
    expect(g.pmf!.notes).toEqual(['only the PMFs are drawn here, not Coord bias']);
    const other = oneGraph(more, [more, U], ['Coord bias'], { ...PMF_VIEW, how: '2kT' }, PMF_RANGE, []);
    expect([other.pmf, other.focus.ylabel]).toEqual([undefined, 'Coord bias']);
  });

  it('no folder of this machine in an HTML page, also in a refusal, in a folder with a space, and a formula left as it is', () => {
    const why = '7.awh.tpr is gone from /home/me/my secret/7.awh', old = load('awh', { record: { ...FILES.awh.record, refT: undefined } as PmfFiles['record'], read: { why } });
    const page = (pmf: Partial<PmfView>) => JSON.stringify(exportData({ analyses: [old, U, { ...U, id: 'w' }], structs: {}, selected: first, tones: {}, compare: { ids: [old.id, U.id, 'w'], focus: old.id, selected: first(old), colorBy: 'job', pmf: { ...PMF_VIEW, ...pmf }, set: PMF_RANGE }, theme: 'light', tokens: TOKENS, structures: false, by: 'x', view: { rep: 'sticks', rest: 'grey', labels: true, hydrogens: true, arrange: 'side by side' } }));
    for (const d of [page({}), page({ how: '2kT' })]) { expect(d).not.toMatch(/\/home|secret/); expect(d).toContain('7.awh.tpr is gone from 7.awh') }
    expect(page({ how: 'formula', formula: 'y /2 /3' })).toContain('your formula: y /2 /3');
  });

  it('the sentence says the range the numbers are of, also when one is left out of it', () => {
    const m = fes('0.75 0\n0.79 1\n0.80 1\n0.90 2\n0.95 2\n1.00 3\n'), g = graph({ points: 'shared' }, null, [A, m]);
    expect([g.count, g.pmf!.brief]).toEqual([1, 'no correction, at 300 K · its minimum at 0 · over the range they share, 0.750–0.800 nm']);
    expect(graph({ how: 'formula', formula: 'y[0]', points: 'shared' }).pmf!.brief).not.toContain('share, ');
  });

  it('a formula that leaves points out: the tail and its range are those of the points left', () => {
    const g = graph({ how: 'formula', formula: 'sqrt(0.55 - x) + 0*y', zero: 'tail' }, null, [A]), n = g.pmf!.rows[0].numbers;
    expect('error' in n ? n : g.pmf!.brief).toContain('tail at 0 over 0.300–' + (n as { to: number }).to.toFixed(3) + ' nm');
  });

  it('a range that holds no points is named', () => {
    expect(graph({}, null, [U], { from: 0.9, to: null }).refused[0].why).toBe("umbrella: fewer than four points from 0.9 nm to the last window's centre, 0.7 nm");
  });

  it('a file from the largest x to the smallest reads as the same curve', () => {
    const rows = ['0.30 -4', '0.45 -1', '0.60 -0.5', '0.70 -0.1', '0.80 0'], up = graph({ zero: 'tail' }, [0.4, 0.5], [fes(rows.join('\n'))]), down = graph({ zero: 'tail' }, [0.4, 0.5], [fes([...rows].reverse().join('\n'))]);
    expect(down.pmf!.said).toEqual(up.pmf!.said);
    expect(down.pmf!.rows[0].numbers).toMatchObject({ from: 0.3, to: 0.8, min: -4 });
  });

  it('two files given one name are told apart, and a mark does not move between their differences', () => {
    const at = (path: string) => fes('0.30 0\n0.45 1\n0.60 3\n0.70 3.5\n0.80 3.5\n', 'metadynamics', path), a = at('run1.dat'), b = at('run2.dat'), g = graph({}, null, [A, a, b]);
    expect(g.plotted.map(x => x.sels[0].label)).toEqual(['AWH', 'metadynamics (run1.dat)', 'metadynamics (run2.dat)']);
    expect(graph({ minus: a.id }, null, [A, a, b]).plotted[0].sels[0].name).not.toBe(graph({ minus: b.id }, null, [A, a, b]).plotted[0].sels[0].name);
    const same = graph({}, null, [at('x/fes.dat'), at('y/fes.dat')]).plotted.map(x => x.sels[0].label);
    expect(new Set(same).size).toBe(2);
  });

  it('a large dropped file is read, with its minimum', () => {
    const n = 200_000, g = graph({}, null, [fes(Array.from({ length: n }, (_, i) => i / n + ' ' + Math.abs(i - 5)).join('\n'))]);
    expect([g.focus.x.length, g.pmf!.rows[0].numbers]).toEqual([n, expect.objectContaining({ min: 0, at: 5 / n })]);
  });
});
