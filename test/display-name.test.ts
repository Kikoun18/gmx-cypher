// Display names (R3c, T162): computed from a job's folder and the connected project's path pattern, through the
// Matrix's own parsePath; today's title when nothing matches; names that collide told apart by a folder, else the time.
import { describe, expect, it } from 'vitest';
import { chartTitle, displayName, displayNames, nameFields, placeOf, TITLE, type Naming } from '../src/lib/displayName';

const pg: Naming = { project: 'p1', pathPattern: '{method}/{column}/{name}/{*}/{run}', columns: [{ k: 'SO4', label: 'sulfate' }, { k: 'pg', label: 'PG' }] };
const job = (over: Partial<{ id: string; title: string; kind: string; cwd: string; created: string; meta: Record<string, unknown> }>) => ({ id: 'j1', title: 'rdf_nvt · sulfur → water_O', kind: 'rdf', cwd: '/home/me/sims/hmr+fast+6/so4/NA2SO4/9.multiwalker/1', created: '2026-10-19T18:02:00.000Z', ...over });
const utc = (iso: string, seconds: boolean) => iso.slice(11, seconds ? 19 : 16);

describe('a job named from its folder by the project pattern', () => {
  it.each([
    ['row · column (its label) · run · command', job({}), pg, 'NA2SO4 · sulfate · run a · rdf'],
    ['a column the project does not have keeps its folder name', job({ cwd: '/s/hmr+fast+6/cl/NACL/9.multiwalker/2' }), pg, 'NACL · cl · run b · rdf'],
    ['a sequence when the pattern names one', job({ kind: 'awh', cwd: '/data/WRWYCR/ha/walker/3' }), { project: 'p2', pathPattern: '{seq}/{column}/{*}/{run}', columns: [{ k: 'ha', label: 'HA' }] }, 'WRWYCR · HA · run c · awh'],
    ['no run in the pattern: none in the name', job({ cwd: '/x/pg/Methionine' }), { project: 'p3', pathPattern: '{column}/{name}', columns: pg.columns }, 'Methionine · PG · rdf'],
    ['a folder the pattern does not match: today\'s title', job({ cwd: '/home/me/scratch' }), pg, 'rdf_nvt · sulfur → water_O'],
    ['no connected project: today\'s title', job({}), null, 'rdf_nvt · sulfur → water_O'],
    ['a project without a path pattern: today\'s title', job({}), { ...pg, pathPattern: '' }, 'rdf_nvt · sulfur → water_O'],
    ['a match that names no row: today\'s title', job({ cwd: '/s/a/b/c/1' }), { project: 'p4', pathPattern: '{column}/{*}/{run}', columns: [] }, 'rdf_nvt · sulfur → water_O'],
  ])('%s', (_, j, n, name) => expect(displayName(j, n)).toBe(name));
  it("a WHAM in 9.us, an AWH in 7.awh, a job in the system's own folder: the system, no run made up; for file names too (T314)", () => {
    const n: Naming = { project: 'p2', name: 'Peptides', pathPattern: '{method}/{column}/{seq}/{*}/{run}', columns: [{ k: 'o111', label: 'O111 core' }] }, at = (end: string, kind: string) => job({ kind, cwd: '/s/solutions/hmr+fast+6/o111/MMMMMMMM' + end });
    expect([at('/9.us', 'wham'), at('/7.awh', 'awh'), at('', 'rdf'), at('/9.us/3', 'rdf')].map(j => displayName(j, n))).toEqual(['MMMMMMMM · O111 core · wham', 'MMMMMMMM · O111 core · awh', 'MMMMMMMM · O111 core · rdf', 'MMMMMMMM · O111 core · run c · rdf']);
    expect(nameFields(at('/9.us', 'wham'), n)).toEqual({ project: 'Peptides', sequence: 'MMMMMMMM', column: 'O111 core', run: '' });
  });
});

describe('names that collide are told apart', () => {
  it('by the shortest folder that differs', () => {
    const a = job({ id: 'a', cwd: '/s/hmr+fast+6/so4/NA2SO4/9.multiwalker/1' }), b = job({ id: 'b', cwd: '/s/hmr+fast+6/so4/NA2SO4/10.multiwalker/1' });
    expect([...displayNames([a, b], pg, utc).values()]).toEqual(['NA2SO4 · sulfate · run a · rdf · 9.multiwalker', 'NA2SO4 · sulfate · run a · rdf · 10.multiwalker']);
  });
  it('by the time they were started when their folders are the same (five rdf_07_md jobs)', () => {
    const jobs = ['18:02', '18:05', '18:07'].map((t, i) => job({ id: 'j' + i, cwd: '/home/me/scratch/07_md', title: 'rdf_07_md · sulfur → water_O', created: '2026-10-19T' + t + ':00.000Z' }));
    expect([...displayNames(jobs, pg, utc).values()]).toEqual(['rdf_07_md · sulfur → water_O · 18:02', 'rdf_07_md · sulfur → water_O · 18:05', 'rdf_07_md · sulfur → water_O · 18:07']);
  });
  it('with seconds when the minute is the same too; names that differ are left alone', () => {
    const jobs = [job({ id: 'x', created: '2026-10-19T18:02:10.000Z' }), job({ id: 'y', created: '2026-10-19T18:02:40.000Z' }), job({ id: 'z', kind: 'rmsf' })];
    expect([...displayNames(jobs, pg, utc).values()]).toEqual(['NA2SO4 · sulfate · run a · rdf · 18:02:10', 'NA2SO4 · sulfate · run a · rdf · 18:02:40', 'NA2SO4 · sulfate · run a · rmsf']);
  });
  it('by their file stems when they started in the same second (a batch, or two clicks)', () => {
    const jobs = ['rdf_nvt', 'rdf_nvt (2)'].map((stem, i) => job({ id: 'j' + i, meta: { stem } }));
    expect([...displayNames(jobs, pg, utc).values()]).toEqual(['NA2SO4 · sulfate · run a · rdf · rdf_nvt', 'NA2SO4 · sulfate · run a · rdf · rdf_nvt (2)']);
  });
});

describe('a chart named from the title template (R3b, T273, T302)', () => {
  const by: Naming = { project: 'p2', name: 'Peptides', pathPattern: '{method}/{column}/{seq}/{*}/{run}', columns: [{ k: 'o111', label: 'O111 core' }, { k: 'HA', label: 'hyaluronan' }, { k: 'pg', label: 'PG' }] };
  const at = (cwd: string, kind = 'rdf') => placeOf(job({ kind, cwd }), by), today = 'rdf_nvt · sulfur → water_O';
  it.each([
    ['fields → the quantity, the saccharide and the sequence, as the folders write them', at('/s/hmr+fast+6/HA/WRWYCR/9.us/1'), 'RDF – HA/WRWYCR'],
    ["not the column's label", at('/s/hmr+fast+6/o111/MMMMMMMM/9.us/1'), 'RDF – o111/MMMMMMMM'],
    ['umbrella sampling named after the quantity', at('/s/hmr+fast+6/o111/MMMMMMMM/9.us/1', 'wham'), 'PMF – umbrella – o111/MMMMMMMM'],
    ['AWH too', at('/s/hmr+fast+6/o111/MMMMMMMM/9.us/1', 'awh'), 'PMF – AWH – o111/MMMMMMMM'],
    ['a folder the project does not match: the title it has today', at('/home/me/scratch'), today],
    ["folders the pattern reads as a system, but no saccharide of the project's among them: no system is made up", at('/home/me/projects/other/analysis'), today],
    ['… below a system, where the pattern would read a window as one', at('/s/solutions/hmr+fast+6/o111/MMMMMMMM/9.us/3/ana/rdf/x'), today],
    ['… above the sequence', at('/home/me/sims/solutions/hmr+fast+6/o111'), today],
    ['no connected project: the title it has today', placeOf(job({}), null), today],
    ['a file dropped on the page: the title it has today', undefined, today],
  ])('%s', (_, place, title) => expect(chartTitle(TITLE, [place], today)).toBe(title));

  it.each(['{method}/{column}/{seq}/{*}/{run}', '{method}/{column}/{seq}/{*}', '{method}/{column}/{seq}'])("the project's own columns find the saccharide from any folder of the system (T312): %s", pathPattern => {
    const n = { ...by, pathPattern }, title = (cwd: string) => chartTitle(TITLE, [placeOf(job({ kind: 'wham', cwd }), n)], today);
    for (const end of ['', '/9.us', '/7.awh', '/9.multiwalker/1']) expect(title('/s/solutions/hmr+fast+6/o111/MMMMMMMM' + end)).toBe('PMF – umbrella – o111/MMMMMMMM');
    // No run is made up for a folder above the runs; above the sequence there is no name to give.
    expect(placeOf(job({ cwd: '/s/hmr/o111/MMMMMMMM/9.us' }), n)).toMatchObject({ run: '', method: 'hmr' });
    expect(JSON.stringify(placeOf(job({ cwd: '/s/solutions/hmr/o111' }), n))).not.toContain('?');
  });

  it('several systems: only what they share, the legend names the rest (T303)', () => {
    const m = at('/s/hmr/o111/MMMMMMMM/9.us/1'), p = at('/s/hmr/o111/PPPPPPPP/9.us/1'), pg = at('/s/hmr/pg/MMMMMMMM/9.us/1'), w = at('/s/hmr/o111/MMMMMMMM/9.us/1', 'wham'), a = at('/s/hmr/o111/MMMMMMMM/9.us/1', 'awh');
    expect([[m, p], [m, pg], [p, pg], [w, a], [m, undefined]].map(l => chartTitle(TITLE, l, today))).toEqual(['RDF – o111', 'RDF – MMMMMMMM', 'RDF', 'PMF – o111/MMMMMMMM', today]);
  });

  it('a template of your own, by the Matrix\'s rule (T501): an empty field takes the separators before it with it, a word stays', () => {
    const f = at('/s/hmr/o111/MMMMMMMM/9.us/3'), none = { ...f, run: '' };
    expect(chartTitle('{sequence} on {column}, run {run} ({analysis}, {method})', [f], today)).toBe('MMMMMMMM on o111, run c (RDF, hmr)');
    expect(chartTitle('{analysis} – run {run} – {project}/{sequence}', [none], today)).toBe('RDF – run – Peptides/MMMMMMMM');
    expect(chartTitle('{column} – {analysis}', [{ ...f, column: '' }], today)).toBe('RDF');
    expect(chartTitle('{nothing} {analysis}', [f], today)).toBe('{nothing} RDF');
  });
});
