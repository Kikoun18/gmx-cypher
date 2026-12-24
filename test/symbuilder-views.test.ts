// SymBuilder's build and systems views (R3c), server-rendered (T179): the palette, the stack by stage, the selected
// tile's command for the first system, and the preview of every system before anything runs.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { EMPTY_BUILD, type BuildDraft } from '../src/buildDraft';
import { BuildView } from '../src/views/Build';
import { KINDS, stepLine } from '../src/lib/build/tiles';
import { InProject, SystemsView } from '../src/views/Systems';
import type { PmfLanding } from '../src/lib/build/landing';
import type { AnswersCheck } from '../src/lib/build/pdb2gmx';
import { BuildFilesView, Pdb2gmxAnswers } from '../src/views/BuildFiles';
import { ProgressView } from '../src/views/Progress';
import { ClusterScriptsView } from '../src/views/ClusterScripts';
import type { OnGraph } from '../src/views/FreeEnergy';
import { PmfReport, SummaryReport, SummaryView, type OnPmf, type PmfRow } from '../src/views/Summary';
import type { UmbrellaRow } from '../src/views/UmbrellaWindows';
import { AddFacts, AddPanel, RerunFacts, WindowCard } from '../src/views/WindowCard';
import type { AddPreview, RerunPreview } from '../src/lib/build/windows';
import type { Step } from '../src/lib/build/steps';
import { PRESETS } from '../src/lib/build/windows';
import { WindowsTable } from '../src/views/Windows';
import { Wham } from '../src/views/Wham';
import { whamFrom, type Draft } from '../src/draft';
import { OverviewBody, type OverviewAnswer } from '../src/views/Overview';
import { stateOf } from '../src/lib/cluster';

const draft: BuildDraft = { ...EMPTY_BUILD, systems: { methods: ['hmr+fast+6'], saccharides: ['o111', 'pg'], sequences: ['aaaaaaaa', 'pppppppp'], repeats: 1 } };
const noop = () => {};
/** A Radix checkbox's state in server markup, by its label: true, false or mixed. */
const boxState = (html: string, label: string) => new RegExp('<button[^>]*aria-checked="(true|false|mixed)"[^>]*aria-label="' + label.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&') + '"').exec(html)?.[1];

describe('symbuilder · build', () => {
  const html = renderToStaticMarkup(createElement(BuildView, { draft, setDraft: noop, gmx: 'gmx_mpi' }));
  it('offers every kind of tile in the palette, by category', () => {
    const esc = (t: string) => t.replace(/'/g, '&#x27;');
    for (const k of Object.values(KINDS)) expect(html.includes('<span class="sr-only">add </span>' + esc(k.label) + '</span>')).toBe(true);
  });
  it('shows the stack stage by stage, the walkers and the umbrella windows left out by default', () => {
    for (const name of ['solution builder', 'minimisation', 'nvt', 'npt', 'awh', 'pull', 'multiwalker', 'umbrella']) expect(html).toContain('aria-label="' + name + '"');
    expect(html.match(/>in this build</g)).toHaveLength(6);
    expect(html.match(/>left out</g)).toHaveLength(2);
  });
  it('the four variants: the ones that are methods ticked, what each has, and whether its files are ready (8d R2b)', () => {
    const row = (path: string, dt: number | null, found = true) => ({ path: 'inputs/' + path, stages: [], found, summary: found ? { hashed: [], dt, nsteps: null, ns: null, pull: false, pullNstxout: null } : null });
    const rows = [row('minim.mdp', null), row('eq_nvt.mdp', 0.001), row('eq_npt.mdp', 0.001), row('awh.mdp', 0.002), row('awh_hmr.mdp', 0.004), row('pull.mdp', 0.004)];
    const cards = (mdps: typeof rows, plan = draft.plan) => {
      const text = renderToStaticMarkup(createElement(BuildView, { draft: { ...draft, plan }, setDraft: noop, gmx: 'gmx', check: { mdps, umbrella: null } as never })).split('aria-label="variants of this build plan"')[1].split('the same in all of them')[0];
      return text.split('<label').slice(2).map(c => [/aria-checked="(\w+)"/.exec(c)![1], c.replace(/<svg.*?<\/svg>/g, '').replace(/^[^>]*>/, '').replace(/<[^>]+>/g, ' ').replace(/ +/g, ' ').trim()]);
    };
    expect(cards(rows)).toEqual([
      ['false', 'original folder original+6 masses as the force field has them water TIP3P step up to 2 fs 500 ns 250,000,000 steps, twice those at 4 fs ready 1 file made for 2 fs, yours unchanged'],
      ['false', 'fast water folder fast+6 masses as the force field has them water TIP3PF step up to 2 fs 500 ns 250,000,000 steps, twice those at 4 fs ready 1 file made for 2 fs, yours unchanged'],
      ['false', 'hmr folder hmr+6 masses hydrogen masses repartitioned (gromologist) water TIP3P step up to 4 fs 500 ns 125,000,000 steps ready your files, as they are'],
      ['true', 'hmr + fast water folder hmr+fast+6 masses hydrogen masses repartitioned (gromologist) water TIP3PF step up to 4 fs 500 ns 125,000,000 steps ready your files, as they are'],
    ]);
    const says = (c: string[][]) => c.map(([, t]) => /(ready|stops|missing) .*$/.exec(t)![0]);
    expect(says(cards([row('awh.mdp', 0.004), row('awh_hmr.mdp', 0.004, false), row('eq_npt.mdp', 0.004), row('pull.mdp', 0.002)]))).toEqual(['stops over 2 fs: npt, awh · see files', 'stops over 2 fs: npt, awh · see files', 'missing inputs/awh_hmr.mdp', 'missing inputs/awh_hmr.mdp']);
    const noTile = { ...draft.plan, stages: draft.plan.stages.map(s => ({ ...s, tiles: s.tiles.map(t => (t.type === 'hmr' ? { ...t, on: false } : t)) })) };
    expect(says(cards(rows, noTile)).map(t => t.split(' ')[0])).toEqual(['ready', 'ready', 'stops', 'stops']);
    // What all four share: only what this plan builds, so no walkers and no windows here.
    const shared = html.split('the same in all of them')[1].split('one plan holds all four')[0].replace(/<[^>]+>/g, ' ').replace(/ +/g, ' ').trim();
    expect(shared).toBe('box 7 nm salt 0.15 M ions ±0.75 e charmm36s-jul2022-prosECCo75');
  });
  it('the selected tile (pdb2gmx) with its command for the first system, its answers and its files', () => {
    expect(html).toContain('the selected tile: pdb2gmx');
    expect(html).toContain('gmx_mpi pdb2gmx -f ../solutions/hmr+fast+6/o111/aaaaaaaa/aaaaaaaa.gro -v -ignh');
    expect(html).toContain('# stdin  1 · 8 · 0 · 0');
    expect(html).toContain('aaaaaaaa_restraints.itp');
    expect(html).toContain('options · the whole build plan');
  });
  it('says the systems a plan is for: 1 × 2 × 2, with a repeat, is 8', () => {
    expect(html).toContain('= 8 systems');
  });
});

describe('symbuilder · systems', () => {
  const html = renderToStaticMarkup(createElement(SystemsView, { draft, setDraft: noop }));
  it('every system in the preview, ready, and nothing builds from here yet', () => {
    expect(html.match(/>ready</g)).toHaveLength(8);
    expect(html).toContain('hmr+fast+6r / ');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>build 8 systems<\/button>/);
  });
  it('the stages, checkable, the walkers and the umbrella windows left out', () => {
    expect(html).toContain('aria-pressed="true" class="rounded-full border px-3 py-0.5 text-caption');
    expect(html.match(/aria-pressed="false"/g)).toHaveLength(2);
  });
  it('invites a first system when none is set', () => {
    expect(renderToStaticMarkup(createElement(SystemsView, { draft: EMPTY_BUILD, setDraft: noop }))).toContain('every combination is a system');
    // Continue writes its files again and stops where a run already is (G1): the caption no longer says that nothing is overwritten.
    expect(html).not.toContain('nothing is overwritten');
    expect(html).toContain('it stops first, with nothing written, where one of them prepares a folder in which a cluster job already ran, runs or waits');
  });
});

describe('symbuilder · the umbrella windows (R2b): the predicted overlap, and how it is calculated, in the tool and in systems', () => {
  const US: BuildDraft = { ...draft, plan: { ...draft.plan, stages: draft.plan.stages.map(s => (s.id === 'us' ? { ...s, on: true } : s)) } };
  const unq = (h: string) => h.replace(/&#x27;/g, "'");
  it('the inspector\'s table: each centre and k an input, σ and the overlap with the next, low pairs marked, a preset, how it is calculated', () => {
    const h = unq(renderToStaticMarkup(createElement(WindowsTable, { compact: true, umbrella: { last: 8, windows: PRESETS[1].windows.slice(0, 7).concat({ n: 8, at: 1.3, k: 1000 }) }, temp: 310.15, tempFrom: 'ref_t of inputs/10.us.1.mdp', onChange: noop })));
    expect(h.match(/aria-label="window \d: centre, nm"/g)).toHaveLength(8);
    expect(h).toContain('aria-label="window 8: force constant, kJ mol⁻¹ nm⁻²"');
    expect(h).toContain('σ = √(kT/k) at 310.15 K, on a flat profile: 0.051 nm at k 1000 · the overlap');
    expect(h.match(/>0\.325</g)).toHaveLength(6);
    expect(h).toMatch(/<b class="font-bold">low<\/b><span class="min-w-0">0\.003<\/span>/);
    expect(h).toContain('>+ window</button>');
    expect(h).toContain("<option value=\"1\">0.40 to 1.10 nm, 0.10 apart, k 1000</option>");
    expect(h).toContain('1 pair is below 0.05');
    // The same as a picture (R4b): small, for a flat PMF, opened larger by a press; the low pair red, with its word.
    expect(h).toMatch(/<button[^>]*aria-haspopup="dialog"[^>]*><span[^>]*><span>predicted overlap · for a flat PMF<\/span><span[^>]*>open<span class="sr-only"> larger: 8 windows, 1 low pair</);
    expect(h).toMatch(/data-level="error"[^>]*><span[^>]*><\/span><b class="font-bold">low<\/b><span class="min-w-0">0\.003</);
    expect(h).toContain('<summary class="cursor-pointer select-none text-muted-foreground hover:text-foreground">how the predicted overlap is calculated</summary>');
    expect(h).toContain('kT = 0.008314463 kJ mol⁻¹ K⁻¹ × 310.15 K = 2.579 kJ/mol (ref_t of inputs/10.us.1.mdp)');
    expect(h).toContain('windows 1 and 2, one k: erfc(d / (2√2 σ)) = erfc(0.100 / (2√2 × 0.0508)) = erfc(0.696) = 0.325');
  });
  it('systems, with the stage on: the windows read, with the spacing in nm and σ; the checks, errors first; the build waits for an error', () => {
    const umbrella = { temp: 310.15, tempFrom: 'ref_t of inputs/10.us.1.mdp', checks: [
      { level: 'error' as const, text: 'hmr+fast+6 / o111 / aaaaaaaa: window 8 at 3 nm is past 0.49 × the smallest box edge of 6.eqnpt.gro (2.450 nm): grompp refuses a longer distance' },
      { level: 'info' as const, text: '500 ns per window' }, { level: 'ok' as const, text: 'pull-coord1-k and pull-coord1-init set once each' }] };
    const h = unq(renderToStaticMarkup(createElement(SystemsView, { draft: US, setDraft: noop, umbrella, build: { blocked: null, start: async () => {} } })));
    expect(h).toContain('aria-label="umbrella windows"');
    expect(h).toContain('>0.20 nm · 3.9 σ<');
    expect(h).toContain('7 pairs are below 0.05');
    expect(h).not.toContain('centre, nm"');
    const at = (s: string) => h.indexOf(s);
    expect(h).toContain(' larger: 8 windows, 7 low pairs<');
    expect(h.match(/>0\.051</g)).toHaveLength(8);
    expect(at('window 8 at 3 nm is past')).toBeLessThan(at('7 of 7 pairs predicted below 0.05, marked in the table'));
    expect(at('marked in the table')).toBeLessThan(at('500 ns per window'));
    expect(at('500 ns per window')).toBeLessThan(at('set once each'));
    expect(h).toMatch(/<button[^>]*disabled=""[^>]*>build 8 systems<\/button><span id="build-why"[^>]*>an umbrella window's check would stop grompp: see umbrella windows</);
    // R4a: the windows are prepared here, then each runs as its own qq job.
    expect(h).toMatch(/<b>umbrella windows<\/b><span class="[^"]*">cluster<\/span>/);
    expect(h).toContain('>13 per system<');
  });
  it('before the build check answers: 310.15 K, said; with the stage off, no table', () => {
    expect(unq(renderToStaticMarkup(createElement(SystemsView, { draft: US, setDraft: noop })))).toContain('(310.15 K until the build check reads the template)');
    expect(renderToStaticMarkup(createElement(SystemsView, { draft, setDraft: noop }))).not.toContain('aria-label="umbrella windows"');
  });
});

describe('symbuilder · systems from the project (R8a)', () => {
  const project = {
    name: 'innit', columns: [{ k: 'c1', label: 'O111' }, { k: 'c2', label: 'PG' }],
    rows: [{ name: 'AAAAAAAA', seq: 'AAAAAAAA', group: 'hmr+fast+6', runs: { c1: ['a'] } }], settings: { pattern: '', pathPattern: '' },
  };
  it('with no project, says where to connect one', () => {
    expect(renderToStaticMarkup(createElement(SystemsView, { draft, setDraft: noop }))).toContain('connect a project in settings → vault');
  });
  it('names the project and what it lacks, and offers both', () => {
    const html = renderToStaticMarkup(createElement(SystemsView, { draft, setDraft: noop, project }));
    expect(html).toContain('<b>innit</b> · 1 group × 2 columns × 1 sequence · 1 of 2 cells with no runs');
    expect(html).toContain('take all from the project');
    expect(html).toContain('build what the project lacks · 1');
  });
  it('a build of the cells the project lacks says so, and counts only those', () => {
    const only: BuildDraft = { ...draft, systems: { methods: ['hmr+fast+6'], saccharides: ['o111', 'pg'], sequences: ['aaaaaaaa'], repeats: 0, only: ['hmr+fast+6/pg/aaaaaaaa'] } };
    const html = renderToStaticMarkup(createElement(SystemsView, { draft: only, setDraft: noop, project }));
    expect(boxState(html, 'build hmr+fast+6/pg/aaaaaaaa')).toBe('true');
    expect(boxState(html, 'build hmr+fast+6/o111/aaaaaaaa')).toBe('false');
    expect(html).toContain('1 of 2 cells');
    expect(html).toMatch(/>build 1 system<\/button>/);
  });
});

describe('symbuilder · systems: the grid (R1, T270)', () => {
  const grid: BuildDraft = { ...draft, systems: { methods: ['m1', 'm2'], saccharides: ['ha'], sequences: ['s1', 's2'], repeats: 1, only: ['m1/ha/s1', 'm2/ha/s2'] } };
  it('a box per cell, per row and per column, ticked as only says; the count with the repeats', () => {
    const html = renderToStaticMarkup(createElement(SystemsView, { draft: grid, setDraft: noop }));
    expect(['m1/ha/s1', 'm1/ha/s2', 'm2/ha/s1', 'm2/ha/s2'].map(c => boxState(html, 'build ' + c))).toEqual(['true', 'false', 'false', 'true']);
    expect(boxState(html, 'every sequence of m1 in ha')).toBe('mixed');
    expect(boxState(html, 'every method of s2 in ha')).toBe('mixed');
    expect(html).toContain('2 of 4 cells · 4 systems with 1 repeat');
    expect(html).toMatch(/>build 4 systems<\/button>/);
    expect(html).not.toContain('builds every combination again');
  });
  it('every cell ticked when there is no only', () => {
    const html = renderToStaticMarkup(createElement(SystemsView, { draft: { ...grid, systems: { ...grid.systems, only: undefined } }, setDraft: noop }));
    expect(boxState(html, 'every method of s1 in ha')).toBe('true');
    expect(html).toContain('4 of 4 cells · 8 systems with 1 repeat');
  });
  it('a ticked cell no longer in the lists is dropped, with a word', () => {
    const html = renderToStaticMarkup(createElement(SystemsView, { draft: { ...grid, systems: { ...grid.systems, only: ['m1/ha/s1', 'm9/ha/s1'] } }, setDraft: noop }));
    expect(html).toContain('dropped m9/ha/s1: no longer in the lists');
  });
});

describe('a step as a line', () => {
  const s = (program: Step['program'], argv: string[]): Step => ({ stage: 'sb', tile: 'merge', label: '', program, argv, cwd: '', reads: [], writes: [], replaces: [], where: 'here' });
  it.each([
    ['gmx', ['solvate', '-cs'], 'gmx_mpi solvate -cs'], ['python', ['hmr.py', 'a.top'], 'python hmr.py a.top'], ['copy', ['a', 'b'], 'copies a to b'],
    ['rename', ['a', 'b'], 'renames a to b'], ['write', ['a.top'], 'writes a.top'], ['read', ['a.itp'], 'reads a.itp'], ['wait', ['4.minim.gro'], 'waits for 4.minim.gro: every 10 s, up to 10 min'],
  ] as const)('%s', (program, argv, line) => {
    expect(stepLine(s(program, [...argv]), 'gmx_mpi')).toBe(line);
  });
});

describe('symbuilder · files (R4)', () => {
  const check = { base: '/data/innit_tests', missing: { 'solutions/hmr+fast+6/pg/aaaaaaaa': ['ff/pg-ADD.itp'] }, files: [
    { path: 'molecules/saccharides/o111.gro', kind: 'saccharide' as const, what: '', found: true }, { path: 'ff/o111-ADD.itp', kind: 'saccharide' as const, what: '', found: true },
    { path: 'molecules/saccharides/pg.gro', kind: 'saccharide' as const, what: '', found: true }, { path: 'ff/pg-ADD.itp', kind: 'saccharide' as const, what: '', found: false },
    { path: 'ff/ADDff.itp', kind: 'force field' as const, what: '', found: true }, { path: 'inputs/minim.mdp', kind: 'mdp' as const, what: '', found: true }], pdb2gmx: null, timestep: [], umbrella: null,
    // R6: what each mdp sets, as the build check reads it.
    mdps: [
      { path: 'inputs/pull.mdp', stages: ['the pull'], found: true, summary: { hashed: [2], dt: 0.004, nsteps: 750000, ns: 3, pull: true, pullNstxout: '50' } },
      { path: 'inputs/10.us.1.mdp', stages: ['the umbrella windows'], found: true, summary: { hashed: [54, 56], dt: 0.004, nsteps: 125000000, ns: 500, pull: true, pullNstxout: null } },
      { path: 'inputs/eq_nvt.mdp', stages: ['nvt'], found: true, summary: { hashed: [], dt: 0.001, nsteps: 500000, ns: 0.5, pull: false, pullNstxout: null } },
      { path: 'inputs/awh.mdp', stages: ['awh'], found: false, summary: null }] };
  it('each saccharide ready or missing, the force field\'s files, the mdp per stage and method, and the systems missing a file', () => {
    const html = renderToStaticMarkup(createElement(BuildFilesView, { draft, check, error: '', base: '/data/innit_tests' }));
    expect(html).toContain('>o111</b>');
    expect(html.match(/>ready</g)).toHaveLength(1);
    expect(html).toContain('one system is missing a file: hmr+fast+6/pg/aaaaaaaa needs ff/pg-ADD.itp');
    expect(html).toContain('inputs/awh_hmr.mdp');
    expect(html).toContain('ff/ADDff.itp');
  });
  it('what each mdp sets (R6): dt, the run\'s length, pull-nstxout, and the # lines grompp would refuse; the umbrella template\'s are rewritten', () => {
    const html = renderToStaticMarkup(createElement(BuildFilesView, { draft: { ...draft, plan: { ...draft.plan, stages: draft.plan.stages.map(st => (st.id === 'us' ? { ...st, on: true } : st)) } }, check, error: '', base: '/data/innit_tests' }));
    expect(html).toContain('aria-label="what each mdp sets"');
    expect(html).toMatch(/<tr[^>]*><td[^>]*>inputs\/pull\.mdp<\/td><td[^>]*>the pull<\/td><td[^>]*>0\.004<\/td><td[^>]*>750,000 · 3 ns<\/td><td[^>]*>50<\/td>/);
    expect(html).toContain('500 ns');
    expect(html).toContain('50 (not set)');
    expect(html).toContain('inputs/pull.mdp, line 2: a # comment, which grompp would read as part of the value: write it after a ;');
    expect(html).toContain('inputs/10.us.1.mdp, lines 54 and 56: a # comment · each window&#x27;s mdp writes it with ; instead');
    expect(html).toContain('inputs/awh.mdp is not in the base folder');
    // The umbrella stage has its row in the grid: its template, not "undefined".
    expect(html).toContain('inputs/10.us.1.mdp');
    expect(html).not.toContain('undefined');
  });
  it('says where to set the base folder when there is none', () => {
    expect(renderToStaticMarkup(createElement(BuildFilesView, { draft, check: null, error: '', base: null }))).toContain('no base folder yet: set it in settings → SymBuilder');
  });
  it('the systems preview names a system\'s missing file', () => {
    const html = renderToStaticMarkup(createElement(SystemsView, { draft, setDraft: noop, missing: check.missing }));
    expect(html).toContain('ff/pg-ADD.itp');
    expect(html.match(/>missing</g)).toHaveLength(1);
  });
});

describe('symbuilder · files and systems: pdb2gmx\'s answers (T230)', () => {
  const end = (resname: string, menu: string[], picks: string, standsFor: string) => ({ resname, menu, picks, standsFor });
  const MET_N = ['MET1', 'NH3+', 'NH2'], MET_C = ['MET2', 'COO-', 'COOH'];
  const answers: AnswersCheck = { general: [], water: 'None', sequences: [
    { sequence: 'hhhhhhhh', answers: '1 8 0 0', want: '1 8 0 0', own: false, first: end('HIS', ['NH3+'], 'NH3+', 'NH3+'), last: end('HIS', ['COO-'], 'COO-', 'COO-'), problems: [] },
    { sequence: 'mmmmmmmm', answers: '1 8 0 0', want: '1 8 1 1', own: false, first: end('MET', MET_N, 'MET1', 'NH3+'), last: end('MET', MET_C, 'MET2', 'COO-'), problems: ['the N-terminus answer, 0, picks MET1 for MET, not NH3+ (MET1, NH3+, NH2)', 'the C-terminus answer, 0, picks MET2 for MET, not COO- (MET2, COO-, COOH)'] },
    { sequence: 'gggggggg', answers: '1 8 1 1', want: '1 8 0 0', own: true, first: end('GLY', ['GLY-NH3+', 'GLY-NH2'], 'GLY-NH2', 'GLY-NH3+'), last: end('GLY', ['COO-', 'COOH'], 'COOH', 'COO-'), problems: [] },
  ] };
  it('what each sequence\'s answers pick, MET\'s problem with the answers that fix it, a sequence\'s own answers said', () => {
    const used: [string, string | null][] = [];
    const html = renderToStaticMarkup(createElement(Pdb2gmxAnswers, { check: answers, forcefield: 'charmm36s-jul2022-prosECCo75', answers: '1 8 0 0', onUse: (q, a) => used.push([q, a]) }));
    expect(html).toContain('menus from charmm36s-jul2022-prosECCo75.ff');
    expect(html).toContain('NH3+ · COO-');
    expect(html).toContain('the N-terminus answer, 0, picks MET1 for MET, not NH3+ (MET1, NH3+, NH2) · and 1 more');
    expect(html).toContain('>use 1 8 1 1</button>');
    expect(html).toContain('GLY … GLY · 1 8 1 1 (its own)');
    expect(html).toContain('GLY-NH2 · COOH');
    expect(html.match(/<button/g)).toHaveLength(1);
  });
  it('the systems view stops the build on a sequence whose answers pick another terminus, and says it in its row', () => {
    const d = { ...draft, systems: { ...draft.systems, sequences: ['hhhhhhhh', 'mmmmmmmm'] } };
    const html = renderToStaticMarkup(createElement(SystemsView, { draft: d, setDraft: noop, answers, build: { blocked: null, start: async () => {} } }));
    expect(html).toContain('mmmmmmmm&#x27;s pdb2gmx answers pick another terminus: see files');
    expect(html).toContain('>pdb2gmx<');
    const general = renderToStaticMarkup(createElement(SystemsView, { draft: d, setDraft: noop, answers: { ...answers, general: ['the first answer, 3, picks one of GROMACS\'s own force fields, not x (1)'] }, build: { blocked: null, start: async () => {} } }));
    expect(general).toContain('pdb2gmx&#x27;s answers: the first answer, 3, picks one of GROMACS&#x27;s own force fields, not x (1): see files');
  });
});

describe('symbuilder · systems: where each PMF lands in the project (R8b)', () => {
  const f = (o: Partial<PmfLanding>): PmfLanding => ({ folder: '', name: '', row: 'AAAAAAAA', rowNew: false, group: 'hmr+fast+6', col: 'O111', colNew: false, run: 1, replaces: false, problems: [], ...o });
  const html = (pmf: PmfLanding | null | undefined) => renderToStaticMarkup(createElement(InProject, { pmf }));
  it('the row, column and run', () => {
    expect(html(f({ run: 9 }))).toContain('AAAAAAAA · O111 · run 9');
    expect(html(f({ run: 1, rowNew: true, colNew: true, row: 'GG', col: 'XYL' }))).toContain('GG (new row) · XYL (new column) · run 1');
  });
  it('a run the project has already: replaced, said as a check', () => {
    const h = html(f({ run: 1, replaces: true }));
    expect(h).toContain('>replaces<');
    expect(h).toContain('replaces the project&#x27;s run 1');
  });
  it('the first problem, and how many more', () => {
    const h = html(f({ problems: ['group solutions, not hmr+fast+6', 'column hmr+fast+6, not O111'] }));
    expect(h).toContain('>elsewhere<');
    expect(h).toContain('group solutions, not hmr+fast+6 · and 1 more');
  });
  it('no pull or walkers: no PMF; not checked: nothing', () => {
    expect(html(null)).toContain('no pull or walkers in this build: no PMF');
    expect(html(undefined)).toBe('<span></span>');
  });
  it('the preview has the column only with a project', () => {
    expect(renderToStaticMarkup(createElement(SystemsView, { draft, setDraft: noop }))).not.toContain('system · in the project');
    const landing = { project: { name: 'innit', pattern: '{method}_{column}_{seq}_t{time}.xvg', pathPattern: '' }, systems: { 'solutions/hmr+fast+6/o111/aaaaaaaa': f({}) }, more: 0 };
    const h = renderToStaticMarkup(createElement(SystemsView, { draft, setDraft: noop, landing }));
    expect(h).toContain('<span>system · in the project</span>');
    expect(h).toContain('where each system&#x27;s multiwalker PMF (gmx awh in 9.multiwalker/1) would land in innit, by the Matrix&#x27;s own planBatch · name pattern {method}_{column}_{seq}_t{time}.xvg · folder pattern none');
    expect(h.match(/>lands</g)).toHaveLength(1);
  });
});

describe('symbuilder · progress (R5c)', () => {
  const run = (systems: object[], status = 'running') => ({ id: 'b1', created: '2026-11-06T10:00:00Z', status, plan: 'peptide × saccharide', base: '/storage/brno/you/02_evomd/innit_tests', ifExists: 'continue', onFailure: 'next', systems }) as never;
  const sys = (o: object) => ({ dir: 'solutions/hmr+fast+6/o111/hhhhhhhh', method: 'hmr+fast+6', saccharide: 'o111', sequence: 'hhhhhhhh', status: 'waiting', step: 0, steps: 54, notes: [], submit: [], ...o });
  const view = (runs: never[], logs = {}) => renderToStaticMarkup(createElement(ProgressView, { runs, logs, loadLog: noop, onCancel: noop }));
  it('a system stopped before its first step, where a run already is (G1): its words, line by line, and nothing to resume or rebuild', () => {
    const error = 'stopped before its first step, and nothing was changed: the plan writes a new run input where a cluster job already ran, runs or waits\n9.us/4 holds 9.us.gro';
    const html = (steps: number) => renderToStaticMarkup(createElement(ProgressView, { runs: [run([sys({ status: 'failed', steps, error })], 'failed')], logs: {}, loadLog: noop, onCancel: noop, onRetry: async () => {} }));
    expect(html(0)).toContain(error);
    expect(html(0)).not.toContain('rebuild it anew');
    expect(html(0)).not.toContain('GROMACS&#x27;s own text');
    expect(html(54)).toContain('rebuild it anew');
  });
  it('says when nothing is building, and where to start one', () => {
    expect(view([])).toContain('nothing is building · plan a build in <a');
  });
  it('the system building, its step of all, the log of its step, and cancel', () => {
    const html = view([run([sys({ status: 'building', step: 21, label: 'mdrun 4.minim', stage: 'min', job: 'j1' }), sys({ dir: 'x', sequence: 'cccccccc' })])], { j1: { text: 'Steepest Descents converged to Fmax < 1000 in 635 steps\n', end: 56 } });
    expect(html).toContain('hmr+fast+6 / o111 / hhhhhhhh</b> · MIN');
    expect(html).toContain('mdrun 4.minim · step 22 of 54');
    expect(html).toContain('aria-valuenow="21"');
    expect(html).toContain('Steepest Descents converged to Fmax &lt; 1000 in 635 steps');
    expect(html).toContain('>cancel the build</button>');
  });
  it('a system waiting for the cluster shows its submit lines; a failed one its stage and GROMACS\'s text', () => {
    const cluster = sys({ status: 'cluster', step: 54, submit: ['qq submit -q gpu solutions/hmr+fast+6/o111/hhhhhhhh/7.awh/hmr+fast+6_awh_hhhhhhhh.sh'] });
    const waits = view([run([cluster], 'done')]);
    expect(waits).toContain('>cluster<');
    expect(waits).toContain('qq submit -q gpu solutions/hmr+fast+6/o111/hhhhhhhh/7.awh/hmr+fast+6_awh_hhhhhhhh.sh');
    // The failed system is the one shown first.
    const html = view([run([cluster, sys({ dir: 'y', sequence: 'rrrrrrrr', status: 'failed', step: 40, error: 'AWH · grompp 7.awh: Fatal error:\nDistance between pull groups 1 and 2' })], 'failed')]);
    expect(html).toContain('<b class="text-heading">rrrrrrrr</b>');
    expect(html).toContain('AWH · grompp 7.awh: Fatal error:');
    expect(html).toContain('one system stopped at a step');
    expect(html).not.toContain('cancel the build');
  });
  it('a system waiting for the cluster says which of its stages wait, by the last stage it built (R4b)', () => {
    const waits = (stage: string) => view([run([sys({ status: 'cluster', step: 54, stage })], 'done')]);
    expect(waits('pull')).toContain('awh and the pull wait for the cluster');
    expect(waits('walkers')).toContain('its walkers wait for the cluster');
    expect(waits('us')).toContain('its umbrella windows wait for the cluster');
  });
  it('a system\'s windows (R4b, 8b R2): a line each, its centre, k, state, job, predicted overlap and changes, and its menu; a failed one says what to do; where the states come from', () => {
    const html = renderToStaticMarkup(createElement(WindowCard, { run: 'b1', row: UMBRELLA_ROW, read: null, onChanged: noop }));
    expect(html).toContain('aria-label="umbrella windows of solutions/hmr+fast+6/o111/hhhhhhhh"');
    expect(html).toMatch(/<td[^>]*>0\.60<\/td><td[^>]*>1000<\/td><td[^>]*><span[^>]*><span[^>]*>running<\/span><span[^>]*>job 1523408<\/span>/);
    expect(html).toMatch(/<td[^>]*>1\.00<\/td><td[^>]*>1000<\/td><td[^>]*><span[^>]*><span[^>]*>queued \(held\)<\/span>/);
    expect(html).toContain('failed</b><span class="min-w-0">window 3, qq job 1523410 · ');
    expect(html).toContain('run qq clear in solutions/hmr+fast+6/o111/hhhhhhhh/9.us/3, then submit its script there again · gmx-cypher runs neither');
    expect(html).toContain('qq jobs not read since gmx-cypher started');
    // Each window's menu, but for one with no folder; what was changed; what was replaced and how large it is (T364).
    for (const n of [1, 2, 3, 4, 5, 6, 7]) expect(html).toContain('aria-label="change window ' + n + '"');
    expect(html).not.toContain('aria-label="change window 8"');
    expect(html).toContain('rerun 2026-12-22 14:20, k 1000 → 1500');
    expect(html).toContain('replaced or taken out: 1 folder in 9.us/, 2.1 GB, yours to delete');
    expect(html).toContain('predicted at 300 K');
    // One taken out can be put back, and one can be added (8b R4); an overlap WHAM sampled is said to be.
    expect(html).toContain('window 9, 1.75 nm, k 1000: taken out 2026-12-22 15:00');
    expect(html).toContain('aria-label="put back window 9"');
    expect(html).toContain('add a window…');
    expect(html).not.toContain('sampled');
    const sampled = renderToStaticMarkup(createElement(WindowCard, { run: 'b1', row: { ...UMBRELLA_ROW, windows: UMBRELLA_ROW.windows.map(w => (w.n === 4 ? { ...w, leftOut: true } : w)), sampled: { job: 'j', x: [0.4, 0.5, 0.6], of: { 1: [0.5, 0.5, 0], 2: [0, 0.3, 0.7] } } }, read: null, onChanged: noop }));
    expect(sampled).toContain('0.300<span class="text-muted-foreground"> sampled</span>');
    expect(sampled).toContain('left out of WHAM');
  });
  it('a window added (8b R4): offered where two neighbours\' overlap is low, and why; the overlaps of the one typed; what differs from its neighbours before the press', () => {
    const html = renderToStaticMarkup(createElement(AddPanel, { run: 'b1', row: UMBRELLA_ROW, onDone: noop, onClose: noop }));
    expect(html).toContain('offered where two neighbours overlap below 0.05: the centre whose overlaps with both are equal, with the smaller k of the two');
    expect(html).toMatch(/0\.50 nm, k 1000<\/b>between 1 and 2: 0\.0\d\d predicted/);
    expect(html).toContain('value="0.5"');
    expect(html).toMatch(/with window 1, 0\.40 nm, predicted[\s\S]*with window 2, 0\.60 nm, predicted/);
    const p: AddPreview = { window: { n: 10, at: 0.5, k: 1000 }, start: 'the pull\'s frame nearest 0.5 nm: 1040 ps, 0.500 nm in 8.pull/pullx.xvg', prepared: ['start.gro', '9.us.tpr'], submit: 'qq submit -q gpu x/9.us/10/w.sh', submits: false, temp: 300,
      mdp: { from: 'inputs/10.us.1.mdp as it is now', differs: [{ n: 1, changes: [{ key: 'nsteps', now: '125000000', then: '1000' }] }] } };
    const facts = renderToStaticMarkup(createElement(AddFacts, { p, onTake: noop }));
    expect(facts).toContain('window 1 has other settings than this one would');
    expect(facts).toMatch(/<td[^>]*>nsteps<\/td><td[^>]*>125000000<\/td><td[^>]*>1000<\/td>/);
    expect(facts).toContain('take window 1&#x27;s settings instead');
    expect(facts).not.toContain('take the template');
    expect(facts).toContain('9.us/10/: start.gro, 9.us.tpr');
    expect(facts).toContain('qq submit -q gpu x/9.us/10/w.sh');
    expect(renderToStaticMarkup(createElement(AddFacts, { p: { ...p, mdp: { from: 'window 1\'s, with this centre and k', differs: [] } }, onTake: noop }))).toContain('take the template&#x27;s settings instead');
  });
  it('a window\'s rerun before the press (8b R2): what is moved and prepared, its mdp\'s differences, the overlaps now and then, the submit line', () => {
    const p: RerunPreview = { was: { n: 3, at: 0.8, k: 1000 }, window: { n: 3, at: 0.8, k: 2000 }, moved: { from: '9.us/3', to: '9.us/replaced/3_<date>_<time>', files: 14, size: 2048 }, prepared: ['start.gro', '9.us.tpr'],
      start: 'the start frame it had', mdp: { from: 'its own, with these values', changes: [{ key: 'pull-coord1-k', now: '1000', then: '2000' }, { key: 'nstcalcenergy', now: null, then: '50' }], same: 41 },
      overlaps: [{ n: 2, at: 0.6, now: 0.07, then: 0.021 }, { n: 4, at: 1, now: 0.06, then: 0.051 }], temp: 300, submit: 'qq submit -q gpu x/9.us/3/w.sh', submits: false, job: 'qq job 1500135 was running at 2026-12-22 14:20, in x/9.us/3' };
    const html = renderToStaticMarkup(createElement(RerunFacts, { p })).replaceAll('&lt;', '<').replaceAll('&gt;', '>');
    expect(html).toContain('9.us/3/ → 9.us/replaced/3_<date>_<time>/ · 14 files, 2.0 kB');
    expect(html).toContain('start.gro, 9.us.tpr');
    expect(html).toMatch(/<td[^>]*>pull-coord1-k<\/td><td[^>]*>1000<\/td><td[^>]*>2000<\/td>/);
    expect(html).toMatch(/<td[^>]*>nstcalcenergy<\/td><td[^>]*>not set<\/td><td[^>]*>50<\/td>/);
    expect(html).toContain('41 settings stay the same');
    expect(html).toMatch(/window 2 · 0\.60 nm<\/td><td[^>]*>0\.070<\/td><td[^>]*>.*low.*0\.021/);
    expect(html).toContain('qq submit -q gpu x/9.us/3/w.sh');
    expect(html).toContain('nothing is submitted for you');
    expect(html).toContain('qq job 1500135 was running');
    expect(renderToStaticMarkup(createElement(RerunFacts, { p: { ...p, submits: true, job: null } }))).toContain('submitted for you');
  });
});

describe('cluster · scripts (R7b)', () => {
  it('the profiles, each stage\'s, and the awh script a build writes for the first system planned', () => {
    const html = renderToStaticMarkup(createElement(ClusterScriptsView, { config: undefined }));
    expect(html).toContain('<h2 class="m-0 text-title">cluster scripts</h2>');
    for (const p of ['MetaCentrum · GROMACS 2025.4 cuda', 'MetaCentrum · GROMACS 2022.3 plumed', 'LUMI · multidir']) expect(html).toContain(p);
    expect(html).toContain('>6 stages<');
    expect(html).toContain('>unused<');
    expect(html).toContain('every walker has 9.multiwalker.gro');
    // R4a: the umbrella windows, one job each, MetaCentrum 2025 by default.
    expect(html).toMatch(/<b>umbrella<\/b><span class="text-muted-foreground">its window has 9\.us\.gro, one job per window<\/span><span class="truncate">MetaCentrum · GROMACS 2025\.4 cuda<\/span>/);
    expect(html).toContain('# qq job-type continuous');
    expect(html).toContain('a build prints this line; you submit it');
    const on = renderToStaticMarkup(createElement(ClusterScriptsView, { config: { qqBuild: { profiles: {}, submit: true, queue: 'gpu' } } as never }));
    expect(on).toContain('a build submits it for you (settings: submit them for me, queue gpu)');
  });
});

/** A system's eight windows in every state (R4b), as GET /api/build/runs/:id/windows and the report give them. */
const UMBRELLA_ROW: UmbrellaRow = { name: 'hmr+fast+6/o111/hhhhhhhh', dir: 'solutions/hmr+fast+6/o111/hhhhhhhh', windows: ([
  { n: 1, at: 0.4, state: 'done', job: null }, { n: 2, at: 0.6, state: 'running', job: { key: '1523408', word: 'running' } },
  { n: 3, at: 0.8, state: 'failed', job: { key: '1523410', word: 'failed' } }, { n: 4, at: 1, state: 'queued', job: { key: '1523411', word: 'held' } },
  { n: 5, at: 1.15, state: 'queued', job: { key: '1523414', word: 'queued' } }, { n: 6, at: 1.3, state: 'prepared', job: null },
  { n: 7, at: 1.45, state: 'prepared', job: null }, { n: 8, at: 1.6, state: 'missing', job: null }] as const).map(w => ({ ...w, k: 1000, said: w.n === 5 ? ['rerun 2026-12-22 14:20, k 1000 → 1500'] : [], tpr: w.state !== 'missing', pullf: false,
  // As the build recorded each (R5b): window 3 rebuilt from window 2's start; window 8 never prepared.
  built: w.n === 8 ? null : { k: 1000, time: Math.round(w.at * 10000), pullx: w.n === 3 ? 0.6 : w.at + 0.001, start: w.n === 3 ? 0.6 : w.at + 0.001, donor: w.n === 3 ? 2 : null } })),
  wham: { root: '/base/solutions/hmr+fast+6/o111/hhhhhhhh/9.us', glob: '*/9.us.tpr', pull: 'pullf' }, refused: null, pmf: null, temp: 300, aside: { folders: 1, size: 2.1 * 1024 ** 3 }, removed: [{ n: 9, at: 1.75, k: 1000, said: 'taken out 2026-12-22 15:00' }], sampled: null };

describe('symbuilder · summary (R9)', () => {
  const report = {
    summary: ' AWH BUILD SUMMARY\n', log: 'logs/build_summary_20261106_1000.log',
    rows: [{ name: 'hmr+fast+6/o111/hhhhhhhh', charge: 0, ions: [30, 30] as [number, number], min: null, elapsed: 117, status: 'OK' as const, warn: [['SB', 7], ['MIN', 4]] as [string, number][], note: '' },
      { name: 'hmr+fast+6/o111/rrrrrrrr', charge: 6, ions: [30, 38] as [number, number], min: 0.43, elapsed: 120, status: 'FAILED' as const, warn: [], note: 'AWH · grompp 7.awh: Fatal error:' }],
    pull: '', pullRows: [{ name: 'hmr+fast+6/o111/rrrrrrrr', charge: 6, min: 0.43, max: 3.27 }],
    walkers: '', walkerRows: [{ name: 'hmr+fast+6/o111/rrrrrrrr', marks: ['x', 'o', '-'] as ('x' | 'o' | '-')[] }],
    termini: 'SYSTEM …\n', terminiRows: [{ name: 'hmr+fast+6/pg/pppppppp', line: '…', odd: true }], pmfRows: [], umbrellaRows: [], clusterRead: null,
  };
  it('the summary\'s rows, their warnings by stage, a failed one\'s note; the pull and walker reports; the termini check', () => {
    const html = renderToStaticMarkup(createElement(SummaryReport, { report }));
    expect(html).toContain('<b>hmr+fast+6/o111/hhhhhhhh</b>');
    expect(html).toContain('SB 7 · MIN 4');
    expect(html).toContain('0:01:57');
    expect(html).toContain('>failed<');
    expect(html).toContain('AWH · grompp 7.awh: Fatal error:');
    expect(html).toContain('written to logs/build_summary_20261106_1000.log in the base folder');
    expect(html).toContain('aria-label="walker 2: tpr ready"');
    expect(html).toContain('1 not NH3+/COO-');
  });
  it('no build yet', () => {
    expect(renderToStaticMarkup(createElement(SummaryView, { runs: [] }))).toContain('no build yet');
  });
  it('each system\'s umbrella windows (R4b): a mark per window with its state in words, the count, a failed one\'s line; none without windows', () => {
    expect(renderToStaticMarkup(createElement(SummaryReport, { report }))).not.toContain('PMF · umbrella');
    const html = renderToStaticMarkup(createElement(SummaryReport, { report: { ...report, umbrellaRows: [UMBRELLA_ROW], clusterRead: '2026-12-09T21:40:00Z' } }));
    expect(html).toContain('aria-label="PMF · umbrella"');
    expect(html).toContain('aria-label="window 1: done"');
    expect(html).toContain('aria-label="window 4: queued (held)"');
    expect(html).toContain('aria-label="window 8: missing"');
    // Each state's windows in words beside the marks, not in their hue alone (the review; contract §4).
    expect(html).toContain('done 1 · running 2 · queued 4, 5 · failed 3 · prepared 6, 7 · missing 8');
    expect(renderToStaticMarkup(createElement(SummaryReport, { report: { ...report, umbrellaRows: [{ ...UMBRELLA_ROW, windows: UMBRELLA_ROW.windows.map(w => ({ ...w, state: 'done' as const })) }], clusterRead: null } }))).toContain('all 8 done');
    expect(html).toContain('failed</b><span class="min-w-0">window 3, qq job 1523410 · qq refuses a folder that holds another job&#x27;s runtime files: run qq clear in solutions/hmr+fast+6/o111/hhhhhhhh/9.us/3, then submit its script there again · gmx-cypher runs neither</span>');
    expect(html).toMatch(/queued, running and failed as qq jobs said at [^,]*\d\d:\d\d[^,]*, when the cluster tab last read them; done once 9\.us\.gro exists/);
    // WHAM in set-up (R5a): only once two windows have their run input and pull forces, and only where set-up is reachable.
    expect(html).not.toContain('WHAM of');
    const pulled = { ...UMBRELLA_ROW, windows: UMBRELLA_ROW.windows.map(w => ({ ...w, pullf: w.n <= 2 })) };
    const wham = renderToStaticMarkup(createElement(SummaryReport, { report: { ...report, umbrellaRows: [pulled], clusterRead: null }, onWham: noop }));
    expect(wham).toContain('aria-label="WHAM of hmr+fast+6/o111/hhhhhhhh in set-up"');
    expect(wham).toContain('>WHAM in set-up</button>');
    // What set-up ticks, and why each other window isn't (T368).
    expect(wham).toContain('1 of 8 windows ticked · not ticked: 2 (running) · 3 (failed) · 4, 5 (queued) · 6, 7 (prepared) · 8 (missing) · set-up finds them in 9.us/&lt;n&gt;/ and writes to 9.us/wham/');
    // Outside the allowed folders: why, in place of the button.
    expect(renderToStaticMarkup(createElement(SummaryReport, { report: { ...report, umbrellaRows: [{ ...pulled, refused: 'not offered: /base is outside the allowed folders · add the base folder\'s folder in settings' }], clusterRead: null }, onWham: noop }))).toMatch(/not offered: \/base is outside the allowed folders(?![\s\S]*WHAM in set-up)/);
    expect(renderToStaticMarkup(createElement(SummaryReport, { report: { ...report, umbrellaRows: [{ ...pulled, windows: pulled.windows.map(w => ({ ...w, pullf: w.n === 1 })) }], clusterRead: null }, onWham: noop }))).toContain('WHAM once two windows have 9.us_pullf.xvg');
    expect(renderToStaticMarkup(createElement(SummaryReport, { report: { ...report, umbrellaRows: [pulled], clusterRead: null } }))).not.toContain('WHAM in set-up');
    const unread = renderToStaticMarkup(createElement(SummaryReport, { report: { ...report, umbrellaRows: [UMBRELLA_ROW], clusterRead: null } }));
    expect(unread).toContain('qq jobs not read since gmx-cypher started: open the cluster tab to read them; until then a window shows done, prepared or missing');
  });
  it('each system\'s umbrella PMF (R5b): the newest WHAM job\'s numbers by the Matrix\'s code, linked to its result, or why not; each window as the build prepared it', () => {
    const pmf = { file: 'solutions/hmr+fast+6/o111/hhhhhhhh/9.us/wham/wham_9.us_profile.xvg', job: 'j42', temp: 300, tempFrom: 'the WHAM job\'s -temp', correction: '+2kT ln r: a distance in space (dim 1 1 1)', range: "from 0.25 nm to the last window's centre, 0.7 nm", below: 0.3, unit: 'nm', numbers: { min: -4.3247, at: 0.2763, area: -0.1798, points: 164, from: 0.2574, to: 0.6974, edge: false }, problem: null, how: '2kT' as const, when: '2026-12-18 14:20', since: [], record: '/b/wham_9.us_2.run.json', before: null };
    const at = (row: UmbrellaRow, onResult?: (job: string) => void) => renderToStaticMarkup(createElement(SummaryReport, { report: { ...report, umbrellaRows: [row], clusterRead: null }, onResult }));
    const html = at({ ...UMBRELLA_ROW, pmf }, noop);
    expect(html).toContain('<b>-4.32</b> kJ/mol at <b>0.28</b> nm · area <b>-0.18</b> · over 0.257–0.697 nm');
    // Which points count and why, and what a minimum below the first window rests on (T320).
    expect(html).toContain('from 0.25 nm to the last window&#x27;s centre, 0.7 nm');
    expect(html).toContain('its minimum lies below the first window&#x27;s centre, 0.3 nm, where few or no samples may be');
    expect(at({ ...UMBRELLA_ROW, pmf: { ...pmf, below: null } }, noop)).not.toContain('below the first window');
    expect(at({ ...UMBRELLA_ROW, pmf: { ...pmf, below: null, numbers: { ...pmf.numbers, edge: true } } }, noop)).toContain('its minimum is at the edge of the range');
    // Another coordinate has its own unit, and points of the file without a number are counted (the review).
    const deg = at({ ...UMBRELLA_ROW, pmf: { ...pmf, unit: 'deg', below: 10, numbers: { ...pmf.numbers, at: 12, from: 10, to: 90, lost: 3 } } }, noop);
    expect(deg).toContain('at <b>12.00</b> deg · area <b>-0.18</b> · over 10.000–90.000 deg');
    expect(deg).toContain('first window&#x27;s centre, 10 deg');
    expect(deg).toContain('3 points left out: its file has no number there');
    expect(html).toContain('wham_9.us_profile.xvg · 300 K, the WHAM job&#x27;s -temp');
    expect(html).toContain('aria-label="the WHAM result of hmr+fast+6/o111/hhhhhhhh"');
    expect(at({ ...UMBRELLA_ROW, pmf })).not.toContain('the WHAM result of');
    expect(at({ ...UMBRELLA_ROW, pmf: { ...pmf, numbers: null, problem: 'wham_9.us_profile.xvg changed since its job wrote it' } }, noop)).toContain('wham_9.us_profile.xvg changed since its job wrote it');
    expect(at(UMBRELLA_ROW, noop)).toContain('no WHAM job in 9.us/wham/ yet');
    // A PMF older than its windows (8b R5): which changed and when, WHAM over them as they are now, and the last two profiles on one graph.
    const again = (o: object, onGraph?: OnGraph) => renderToStaticMarkup(createElement(SummaryReport, { report: { ...report, umbrellaRows: [{ ...UMBRELLA_ROW, windows: UMBRELLA_ROW.windows.map(w => ({ ...w, pullf: true })), pmf: { ...pmf, ...o } }], clusterRead: null }, onWham: noop, onGraph }));
    const older = again({ since: ['window 3 rerun 2026-12-21 14:20, k 1000 → 1500', 'window 10 added 2026-12-22 09:00'], before: '/b/wham_9.us.run.json' }, noop);
    expect(older).toContain('this PMF, of 2026-12-18 14:20, is older than its windows: window 3 rerun 2026-12-21 14:20, k 1000 → 1500 · window 10 added 2026-12-22 09:00');
    expect(older).toContain('this result stays');
    expect(older).toContain('>compare the last two profiles</button>');
    expect(again({}, noop)).not.toMatch(/older than|compare the last/);
    expect(again({ before: '/b/wham_9.us.run.json' })).not.toContain('compare the last');
    expect(html).toContain('min, at and area with the correction named beside them and the tail at zero, by the Matrix&#x27;s own code, at the WHAM job&#x27;s temperature');
    expect(html).toContain('+2kT ln r: a distance in space (dim 1 1 1) · from 0.25 nm');
    // Each window as the build prepared it: centre, k, the pull's frame it starts from, and where grompp put it.
    expect(html).toContain('its 8 windows as the build prepared them');
    expect(html).toMatch(/<tr[^>]*><td[^>]*>3<\/td><td[^>]*>0\.800<\/td><td[^>]*>1000<\/td><td[^>]*>8000<\/td><td[^>]*>0\.600<\/td><td[^>]*>0\.600<\/td><td[^>]*>[^<]*window 2&#x27;s start/);
    expect(html).toMatch(/<tr[^>]*><td[^>]*>8<\/td><td[^>]*>1\.600<\/td><td[^>]*>–<\/td>/);
  });
  it('each system\'s PMF (R8c, R8d): its numbers, set-up on walker 1, or why not', () => {
    const w1 = '/b/solutions/hmr+fast+6/o111/hhhhhhhh/9.multiwalker/1';
    const row = (o: Partial<PmfRow>): PmfRow => ({ name: 'hmr+fast+6/o111/hhhhhhhh', dir: 'solutions/hmr+fast+6/o111/hhhhhhhh', edr: null, tpr: null, refused: null, pmf: null, ...o });
    const html = (rows: PmfRow[], onPmf?: OnPmf) => renderToStaticMarkup(createElement(PmfReport, { rows, onPmf }));
    expect(html([row({})], noop)).toContain('the walkers have not made 9.multiwalker/1/9.multiwalker.edr');
    expect(html([row({})], noop)).not.toContain('PMF in set-up');
    const ran = row({ edr: w1 + '/9.multiwalker.edr', tpr: w1 + '/9.multiwalker.tpr' });
    expect(html([ran], noop)).toContain('aria-label="PMF of hmr+fast+6/o111/hhhhhhhh in set-up"');
    expect(html([ran], noop)).toContain('no PMF from set-up yet');
    expect(html([ran])).not.toContain('PMF in set-up');
    expect(html([{ ...ran, refused: 'not offered: x is outside the allowed folders' }], noop)).toContain('not offered: x is outside the allowed folders');
    const pmf = { file: 'solutions/hmr+fast+6/o111/hhhhhhhh/9.multiwalker/1/awh/awh_9.multiwalker_t20.xvg', time: 20, job: 'j1', temp: 310.15, tempFrom: 'ref_t of 9.multiwalker_mdout.mdp', correction: '+2kT ln r: a distance in space (dim 1 1 1)', unit: 'nm', problem: null, since: null };
    const h = html([{ ...ran, pmf: { ...pmf, numbers: { min: -5.6527, at: 0.3, area: -0.9671, points: 115, from: 0.3, to: 0.8, edge: true } } }], noop);
    expect(h).toContain('-5.65');
    expect(h).toContain('0.30 nm');
    expect(h).toContain('its minimum is at the edge of the range');
    expect(html([{ ...ran, pmf: { ...pmf, unit: 'deg', numbers: { min: -1, at: 20, area: -2, points: 9, from: 10, to: 90, edge: false } } }], noop)).toMatch(/20\.00 deg[\s\S]*10\.000–90\.000 deg/);
    expect(h).toContain('-0.97');
    expect(h).toContain('awh_9.multiwalker_t20.xvg · 310.15 K, ref_t of 9.multiwalker_mdout.mdp · +2kT ln r: a distance in space (dim 1 1 1)');
    expect(html([{ ...ran, pmf: { ...pmf, numbers: null, problem: 'awh_9.multiwalker_t20.xvg changed since its job wrote it' } }], noop)).toContain('changed since its job wrote it');
    // Walker 1 ran longer since (8c R5).
    expect(h).not.toContain('older');
    expect(html([{ ...ran, pmf: { ...pmf, numbers: null, since: 'walker 1\'s energy file is newer, of 2026-12-24 10:00' } }], noop)).toMatch(/older[\s\S]*energy file is newer, of 2026-12-24 10:00/);
  });
});

describe('WHAM in set-up from a built system (R5a, the review)', () => {
  const offer = { root: '/data/innit_tests/solutions/hmr+fast+6/o111/hhhhhhhh/9.us', glob: '*/9.us.tpr', pull: 'pullf' as const };
  it('keeps the last WHAM job\'s options but not its range: -min, -max and -e belong to another set of windows', () => {
    const last: Draft = { inputs: {}, groups: [], analysis: 'wham', options: { min: '0.3', max: '0.7', e: '5000', b: '1000', nBootstrap: '200', cycl: true } };
    const d = whamFrom(last, offer);
    expect(d.options).toEqual({ b: '1000', nBootstrap: '200', cycl: true });
    expect(d.wham).toEqual({ ...offer, windows: [], find: true });
    // From another command, the options WHAM had before, the same way.
    expect(whamFrom({ ...last, analysis: 'rdf', options: { bin: '0.002' }, optionsBy: { wham: { max: '0.7', temp: '310' } } }, offer).options).toEqual({ temp: '310' });
  });
  it('more options starts open when one of its options is set, so none is hidden', () => {
    const view = (options: Draft['options']) => renderToStaticMarkup(createElement(Wham, { gmx: { ok: true, name: 'gmx' }, draft: { inputs: {}, groups: [], analysis: 'wham', options, wham: { ...offer, windows: [] } }, setDraft: noop, onStarted: noop }));
    expect(view({ min: '0.3' })).toContain('profile from');
    expect(view({ min: '0.3' })).toContain('fewer options');
    expect(view({ b: '1000' })).not.toContain('profile from');
    expect(view({ b: '1000' })).toContain('more options');
  });
});

describe('symbuilder · overview (R2a, T271)', () => {
  const sys = (rel: string, o: Partial<import('../src/lib/build/overview').ListedFolder> = {}) => {
    const [method, saccharide, sequence] = rel.split('/');
    return { rel, method, saccharide, sequence, plan: null, windows: null, files: ['3.salted.gro'], stages: {}, parts: {}, pmfs: [], ...o };
  };
  const answer: OverviewAnswer = {
    root: '/data/base/solutions', template: '{method}/{column}/{seq}', at: 'solutions', unread: ['out: a link out of the allowed folders'], more: false, read: '2026-12-11T09:30:00Z',
    jobs: [{ id: '1374603', state: stateOf('R'), inputDir: '/storage/x/solutions/m/ha/aa/9.multiwalker' }, { id: '1374604', state: stateOf('X'), inputDir: '/storage/x/solutions/mr/ha/aa/8.pull' }],
    folders: [
      sys('m/ha/aa', { plan: ['sb', 'min', 'walkers'], files: ['3.salted.gro', 'build.json'], stages: { '4.minim': ['4.minim.gro'], '9.multiwalker': [] }, parts: { '9.multiwalker': { 1: ['9.multiwalker.gro'], 2: [] } }, pmfs: [{ kind: 'multiwalker awh', path: '9.multiwalker/1/awh/awh_t5000.xvg', record: '9.multiwalker/1/awh/awh.run.json', job: 'j1', ended: null }, { kind: 'multiwalker awh', path: '9.multiwalker/1/awh/awh_2_t5000.xvg', record: '9.multiwalker/1/awh/awh_2.run.json', job: 'j2', ended: null }] }),
      sys('mr/ha/aa', { stages: { '4.minim': ['4.minim.tpr'], '8.pull': [] } }),
      sys('m/pg/aa'),
      sys('x/ha/old', { files: ['notes.txt'] }),
    ],
  };
  const html = renderToStaticMarkup(createElement(OverviewBody, { answer, hidden: new Set(['m/pg/aa']), onTick: noop }));
  const rows = [...html.matchAll(/<tr class="border-b border-border\/60[^"]*">(.*?)<\/tr>/g)].map(m => m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
  it('a row per system shown: built here or found, its repeat, stages in words, cluster jobs, PMFs and what is missing', () => {
    expect(rows).toEqual([
      'm variant not known – built here 2 of 3 stages done running 1374603 walkers multiwalker AWH 2 free energy missing 9.multiwalker: 1 of 2 walkers done',
      'm variant not known r found 1 stage done failed 1374604 · pull – missing 4.minim: no .gro missing 8.pull: no .gro',
    ]);
    expect(html).toContain('aria-label="9.multiwalker: started, no .gro yet (1 of 2)"');
    expect(html).toContain('aria-label="7.awh: not in its plan"');
    // Its free-energy card (R5a), closed until pressed: nothing is read before.
    expect(html).toMatch(/aria-expanded="false"[^>]*aria-label="free energy of m\/ha\/aa"|aria-label="free energy of m\/ha\/aa"[^>]*aria-expanded="false"/);
  });
  it('one system in several variants (8d R4): together under one heading, with what else differs, and one press for all of them', () => {
    const pmfs = [{ kind: 'awh' as const, path: '7.awh/awh/a.xvg', record: '7.awh/awh/a.run.json', job: 'j', ended: null }], of = (m: string, o: object) => sys(m + '/ha/aa', { plan: ['sb'], pmfs, ...o });
    const folders = [of('hmr+6', { variant: 'hmr' }), of('orig+6', { variant: 'original' }), of('fast+6', { variant: 'fast' }), sys('hmr+fast+6/ha/aa')];
    const text = (b?: object) => renderToStaticMarkup(createElement(OverviewBody, { answer: { ...answer, folders }, hidden: new Set<string>(), onTick: noop, onOpen: noop, against: { plan: EMPTY_BUILD.plan, words: {}, error: '', besides: b as never } })).split('aria-label="systems"')[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const none = { from: 'orig+6', differs: [], unknown: [], todo: false };
    expect(text()).toMatch(/ha \/ aa 4 variants analyse these 4 free energy of these 4 orig\+6 original – built here .* fast\+6 fast water .* hmr\+6 hmr .* hmr\+fast\+6 hmr \+ fast water, by its name – found/);
    expect(text()).not.toContain('also different');
    const said = (hmr: object, fast: object = none) => text({ 'fast+6/ha/aa': fast, 'hmr+6/ha/aa': hmr });
    expect(said(none)).toContain('4 variants · nothing else differs between those built here analyse');
    expect(said({ ...none, todo: true })).toContain('· nothing else differs so far between those built here');
    expect(said({ ...none, differs: ['salt 0.15 M → 0.3 M'], unknown: ['the box beyond 0.1 nm'] })).toMatch(/4 variants · compared with orig\+6 .* hmr – built here salt 0\.15 M → 0\.3 M not known: the box beyond 0\.1 nm .* found not known/);
  });
  it('a window\'s folder its build plan doesn\'t have: named, not called missing (8b R1)', () => {
    const folders = [sys('m/ha/aa', { plan: ['sb', 'us'], windows: [1, 9], stages: { '9.us': [] }, parts: { '9.us': { 1: ['9.us.gro'], 4: ['9.us.gro'], 9: ['9.us.gro'], 12: [] } } })];
    const cell = renderToStaticMarkup(createElement(OverviewBody, { answer: { ...answer, folders }, hidden: new Set<string>(), onTick: noop })).split('<td').at(-1)!;
    expect(cell.split('</tbody>')[0].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')).toMatch(/> not in the plan 9\.us\/4, 9\.us\/12 $/);
  });
  it('the grid: a cell per system found, unticked ones left out of the table; no box where nothing was found', () => {
    expect(boxState(html, 'show m/ha/aa')).toBe('true');
    expect(boxState(html, 'show m/pg/aa')).toBe('false');
    expect(boxState(html, 'every method of aa in pg')).toBe('false');
    expect(html).toContain('2 of 3 systems · 1 built here, 2 found');
    expect(html).toContain('x/ha/old: not a system: no build.json, no 3.salted.gro, no stage folder');
    expect(html).toContain('out: a link out of the allowed folders');
    expect(html).toMatch(/qq jobs -e as the cluster tab last read it, at \d\d:\d\d/);
  });
  it('the check (R2b): its findings in place of the overview\'s, the check\'s own marked so; a system with none says so; where its report is', () => {
    const check = { busy: false, error: '', run: noop, answer: { log: 'logs/check_20261211_0941.log', systems: [
      { rel: 'm/ha/aa', findings: ['9.multiwalker: 1 of 2 walkers done', '9.multiwalker/1: its run input has no pull coordinate'] },
      { rel: 'mr/ha/aa', findings: [] },
    ] } };
    const out = renderToStaticMarkup(createElement(OverviewBody, { answer, hidden: new Set(['m/pg/aa']), onTick: noop, check }));
    const cells = [...out.matchAll(/<tr class="border-b border-border\/60[^"]*">(.*?)<\/tr>/g)].map(m => m[1].split('<td').at(-1)!.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/^[^>]*> ?/, '').trim());
    expect(cells).toEqual(['missing 9.multiwalker: 1 of 2 walkers done check 9.multiwalker/1: its run input has no pull coordinate', 'checked nothing found']);
    expect(out).toContain('>check 2 systems</button>');
    expect(out).toContain('2 systems · the report: logs/check_20261211_0941.log in the base folder');
    expect(out).toContain('how far each trajectory got: from the end of mdrun&#x27;s .log');
  });
  it('to batch (R2c): the trajectories to analyse, the systems shown, the template batch opens with', () => {
    const out = renderToStaticMarkup(createElement(OverviewBody, { answer, hidden: new Set(['m/pg/aa']), onTick: noop, onOpen: noop }));
    expect(out).toContain('>open 2 systems in batch</button>');
    expect(out).toContain('batch opens with the root /data/base/solutions and the template {method}/{column}/{seq}/9.multiwalker/{run}/9.multiwalker.xtc, only these systems&#x27; matches ticked');
    expect(renderToStaticMarkup(createElement(OverviewBody, { answer, hidden: new Set<string>(), onTick: noop }))).not.toContain('in batch</button>');
  });
  it('the review of 7a: the solution builder named as the contract names it, its empty mark in words; the limit said plainly', () => {
    const none = renderToStaticMarkup(createElement(OverviewBody, { answer: { ...answer, more: true, folders: [sys('m/ha/aa', { files: ['notes.txt'], stages: { '4.minim': [] } })] }, hidden: new Set<string>(), onTick: noop }));
    expect(none).toContain('aria-label="solution builder: none of its files"');
    expect(none).toContain('stages, in order: solution builder, 4.minim,');
    expect(none).toContain('no folder, or none of its files');
    expect(none).toContain('more folders than the overview reads: choose a root further down, or a template with more fixed folder names');
  });
  it('a grid cell with no system has no box', () => {
    const one = renderToStaticMarkup(createElement(OverviewBody, { answer: { ...answer, folders: [sys('m/ha/aa'), sys('q/pg/bb')] }, hidden: new Set<string>(), onTick: noop }));
    expect(boxState(one, 'show m/ha/aa')).toBe('true');
    expect(one).not.toContain('aria-label="show m/pg/bb"');
    expect(one).toContain('no system here');
  });
});
