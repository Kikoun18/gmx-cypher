// A system's free-energy card (R5a): one name per method, what a record says of its PMF, the numbers over each
// method's own range or the shared one, and what stands beside them in words.
import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { PMF_RANGE, sharedRange, type PmfRange } from '../../matrix/src/lib/correct';
import { pmfOf, pmfRows, suggested, temperatures, type PmfFiles } from '../src/lib/freeEnergy';
import { METHODS, methodKind, placeOf } from '../src/lib/displayName';
import { LIMITS } from '../../matrix/src/lib/overlap';
import { FreeEnergyTable } from '../src/views/FreeEnergy';
import { startRun } from '../server/runs';
import { findWindows } from '../server/wham';
import { apiServer, cleanTmp, RUNNER, tmp } from './helpers';

afterEach(cleanTmp);
const FIX = RUNNER + 'test/fixtures/', text = (f: string) => readFileSync(FIX + f, 'utf8');
const W = [0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7];
const record = (o: object) => ({ format: 'gmx-cypher run', version: 3, status: 'done', complete: true, groups: [], options: [], outputs: [], inputs: {}, log: '', job: 'j', ended: '2026-12-09T11:00:00Z', ...o }) as unknown as PmfFiles['record'];
const awh = (o: object = {}, folder = '/b/7.awh/awh'): PmfFiles => ({
  record: record({ analysis: 'awh', job: 'a1', record: 'awh_x.run.json', refT: [300], awhUnits: [{ bias: 1, unit: 'nm', what: 'pull coordinate 1, distance', dim: [1, 1, 1] }], outputs: [{ kind: 'xvg', path: folder + '/awh_x_t20.xvg', size: 1, sha256: 'x' }], ...o }),
  folder, name: 'awh_x_t20.xvg', xvg: text('awh/out/awh_t20.xvg'), histo: null, problem: null,
});
const coord = (init: number, o: object = {}) => ({ type: 'umbrella', geometry: 'distance', start: false, init, rate: 0, k: 2000, dim: [1, 1, 1], ...o });
const wham = (o: object = {}): PmfFiles => ({
  record: record({ analysis: 'wham', job: 'w1', record: 'wham_x.run.json', options: [{ flag: 'temp', value: '300', isDefault: false }], windows: W.map(c => ({ coord: coord(c) })), outputs: [], ...o }),
  folder: '/b/9.us/wham', name: 'wham_x_profile.xvg', xvg: text('wham/out/profile.xvg'), histo: text('wham/out/histo.xvg'), problem: null,
});
const four = (v: number) => Number(v.toFixed(4));
const numbers = (r: ReturnType<typeof pmfRows>[number]) => ('error' in r.numbers ? r.numbers.error : [r.numbers.min, r.numbers.at, r.numbers.area, r.numbers.from, r.numbers.to].map(four));
const O = { shared: false, set: PMF_RANGE as PmfRange, how: '2kT' as const, temps: {} };

describe('one name per method (R5a)', () => {
  it('AWH, multiwalker AWH, umbrella: by the command and the folder, in titles as in the overview', () => {
    expect(Object.values(METHODS)).toEqual(['AWH', 'multiwalker AWH', 'umbrella']);
    expect([methodKind('awh', '/b/7.awh/awh'), methodKind('awh', '/b/9.multiwalker/1/awh'), methodKind('awh', '9.multiwalker/1'), methodKind('awh', '/b/not9.multiwalker/1'), methodKind('wham', '/b/9.us/wham')]).toEqual(['awh', 'multiwalker awh', 'multiwalker awh', 'awh', 'wham']);
    expect([placeOf({ kind: 'awh', cwd: '/b/m/ha/aa/7.awh' }, null).by, placeOf({ kind: 'awh', cwd: '/b/m/ha/aa/9.multiwalker/1' }, null).by, placeOf({ kind: 'wham', cwd: '/b/m/ha/aa/9.us' }, null).by, placeOf({ kind: 'rdf', cwd: '/b/m/ha/aa/9.multiwalker/1' }, null).by]).toEqual(['AWH', 'multiwalker AWH', 'umbrella', '']);
  });
});

describe('a PMF as its record says it (R5a)', () => {
  it('its method, temperature, unit, centres, marks and band', () => {
    const a = pmfOf(awh(), LIMITS), m = pmfOf(awh({}, '/b/9.multiwalker/1/awh'), LIMITS), w = pmfOf(wham({ options: [{ flag: 'temp', value: '300' }, { flag: 'nBootstrap', value: '10' }] }), LIMITS);
    expect(a).toMatchObject({ id: '/b/7.awh/awh/awh_x_t20.xvg', kind: 'awh', made: '2026-12-09T11:00:00Z', time: 20, temp: 300, tempFrom: 'the run input', unit: 'nm', centres: [], marks: [], band: 'none: one run', problem: null });
    expect(m.kind).toBe('multiwalker awh');
    expect(w).toMatchObject({ kind: 'wham', time: null, temp: 300, tempFrom: "the WHAM job's -temp", unit: 'nm', centres: W, band: '± one standard deviation over 10 bootstraps' });
    expect(pmfOf(wham(), LIMITS).band).toBe('none: no bootstraps');
    // Session 1's marks, by its own function: what lies beyond the windows, and a low pair at a threshold it is under.
    expect(new Set(w.marks.map(i => i.word))).toEqual(new Set(['beyond the windows']));
    expect(pmfOf(wham(), { ...LIMITS, overlap: 0.37 }).marks.map(i => i.word)).toContain('low overlap 0.360');
  });

  it('an older record: from the run input as the server read it, or why not', () => {
    const old = awh({ refT: undefined, awhUnits: [{ bias: 1, unit: 'nm', what: 'pull coordinate 1, distance' }] });
    expect(pmfOf({ ...old, read: { refT: [310], units: [{ bias: 1, unit: 'nm', what: 'pull coordinate 1, distance', dim: [1, 1, 0] }] } }, LIMITS)).toMatchObject({ temp: 310, tempFrom: 'the run input', correction: { how: 'kT' } });
    const gone = pmfOf({ ...old, read: { why: 'x.tpr is gone' } }, LIMITS);
    expect(gone).toMatchObject({ temp: null, tempFrom: 'x.tpr is gone', correction: { how: '2kT', why: "a distance; whether in space or in a plane isn't known: x.tpr is gone" } });
    // Without its temperature there is no correction, and no number is made up; typed, there is.
    expect(numbers(pmfRows([gone], O)[0])).toBe('needs its temperature: x.tpr is gone');
    expect(numbers(pmfRows([gone], { ...O, temps: { [gone.id]: 300 } })[0])).toEqual([-5.6527, 0.3, -0.9671, 0.3, 0.8]);
    expect(pmfRows([gone], { ...O, temps: { [gone.id]: 300 } })[0]).toMatchObject({ temp: 300, tempFrom: 'typed' });
  });

  it('a file that is no PMF in kJ/mol, or could not be read, is said', () => {
    expect(pmfOf({ ...awh(), xvg: null, problem: 'awh_x_t20.xvg changed since its job wrote it' }, LIMITS).problem).toBe('awh_x_t20.xvg changed since its job wrote it');
    expect(pmfOf({ ...wham(), xvg: text('wham/out/profile.xvg').replace('E (kJ mol\\S-1\\N)', 'E (kcal mol\\S-1\\N)') }, LIMITS).problem).toBe('its energies are in kcal/mol, not kJ/mol');
    expect(numbers(pmfRows([pmfOf({ ...awh(), xvg: null, problem: 'gone' }, LIMITS)], O)[0])).toBe('gone');
  });

  it('an umbrella PMF\'s unit is its windows\' geometry\'s, whatever gmx wham writes on the axis (review)', () => {
    const w = pmfOf(wham({ windows: W.map(c => ({ coord: coord(c, { geometry: 'angle' }) })) }), LIMITS);
    expect(w.unit).toBe('deg');
    expect(w.marks.filter(m => m.quiet).map(m => m.more)).toEqual(['below 0.300 deg', 'above 0.700 deg']);
  });

  it('a lambda state needs no correction, said in a sentence of its own (review)', () => {
    const p = pmfOf(awh({ awhUnits: [{ bias: 1, unit: 'lambda state', what: 'the free-energy lambda state' }] }), LIMITS);
    expect(p.correction).toEqual({ how: 'none', why: 'its coordinate is the free-energy lambda state, not a distance in space' });
  });

  it('the correction it starts with (T325): +2kT ln r for a distance in space, else none, with why', () => {
    expect([suggested('distance', [1, 1, 1]), suggested('distance', [1, 1, 0]), suggested('distance', [0, 0, 1]), suggested('angle', [1, 1, 1]), suggested('cylinder', [0, 0, 1])]).toEqual([
      { how: '2kT', why: 'a distance in space (dim 1 1 1)' }, { how: 'kT', why: 'a distance in a plane (dim 1 1 0)' },
      { how: 'none', why: 'a distance along one axis (dim 0 0 1), which needs no correction' }, { how: 'none', why: 'its pull coordinate is an angle, not a distance in space' }, { how: 'none', why: 'its pull coordinate is a cylinder, not a distance in space' },
    ]);
  });
});

describe('the card\'s numbers (R5a, T320, T322, T325)', () => {
  const both = [pmfOf(awh(), LIMITS), pmfOf(wham(), LIMITS)];
  it('each on its own range at 300 K, +2kT ln r, the tail at zero: the summary\'s numbers', () => {
    const [a, w] = pmfRows(both, O);
    expect([numbers(a), numbers(w)]).toEqual([[-5.6527, 0.3, -0.9671, 0.3, 0.8], [-4.3247, 0.2763, -0.1798, 0.2574, 0.6974]]);
    expect([a.range, w.range]).toEqual(['the whole PMF', "from 0.25 nm to the last window's centre, 0.7 nm"]);
    expect([a.notes, w.notes]).toEqual([['its minimum is at the edge of the range'], ["its minimum lies below the first window's centre, 0.3 nm, where few or no samples may be"]]);
    // The range is the one set for every place.
    expect(numbers(pmfRows(both, { ...O, set: { from: 0.3, to: null } })[1])).toEqual([-2.142, 0.3006, -0.0941, 0.3006, 0.6974]);
  });

  it('all on the shared range, where every one of them has points; none where they share none', () => {
    const [a, w] = pmfRows(both, { ...O, shared: true });
    expect(sharedRange([{ from: 0.3, to: 0.8 }, { from: 0.2574, to: 0.6974 }])).toEqual({ from: 0.3, to: 0.6974 });
    expect([a.range, w.range]).toEqual(['the range they share, 0.300–0.697 nm', 'the range they share, 0.300–0.697 nm']);
    expect(numbers(w)).toEqual([-2.142, 0.3006, -0.0941, 0.3006, 0.6974]);
    expect(numbers(a)).toEqual([-4.9736, 0.3, -0.6789, 0.3, 0.6947]);
    expect(sharedRange([{ from: 0, to: 1 }, { from: 2, to: 3 }])).toBeNull();
    const far = { ...both[0], id: 'far', curve: { x: both[0].curve.x.map(x => x + 2), y: both[0].curve.y } };
    expect(pmfRows([both[1], far], { ...O, shared: true }).map(numbers)).toEqual(['they share no range', 'they share no range']);
  });

  it('a coordinate in nm and one in degrees have no range to share: each unit its own (review)', () => {
    const deg = { ...both[1], id: 'deg', unit: 'deg', centres: [] }, [a, w, d] = pmfRows([...both, deg], { ...O, shared: true });
    expect([a.range, w.range, d.range]).toEqual(['the range they share, 0.300–0.697 nm', 'the range they share, 0.300–0.697 nm', "the whole profile: its record has no window's centre; no other in deg to share a range with"]);
    expect(numbers(d)).toEqual(numbers(pmfRows([deg], O)[0]));
    // On its own nothing is said of others.
    expect(pmfRows([deg], { ...O, shared: true })[0].range).not.toContain('no other');
  });

  it('a temperature typed for a job never takes the place of its record\'s (review)', () => {
    const [r] = pmfRows([both[0]], { ...O, temps: { [both[0].id]: 400 } });
    expect([r.temp, r.tempFrom, numbers(r)]).toEqual([300, 'the run input', numbers(pmfRows([both[0]], O)[0])]);
  });

  it('the correction off: as gmx wrote it, but with the tail at zero still, or AWH\'s minimum and area are 0', () => {
    expect(pmfRows(both, { ...O, how: 'none' }).map(r => (numbers(r) as number[])[0])).toEqual([-0.9133, -1.5238]);
  });

  it('a minimum in a stretch with low overlap says so; different temperatures are said', () => {
    const low = { ...both[1], marks: [{ from: 0.27, to: 0.28, word: 'low overlap 0.020', more: 'windows 1 and 2' }], centres: [] };
    expect(pmfRows([low], { ...O, set: { from: 0.25, to: 0.7 } })[0].notes).toEqual(['its minimum lies where the chart is marked: low overlap 0.020']);
    expect(temperatures(pmfRows(both, O))).toBeNull();
    expect(temperatures(pmfRows([both[0], { ...both[1], temp: 310 }], O))).toBe('these PMFs are at different temperatures: AWH 300 K, umbrella 310 K');
  });

  it('as a table: each method, when it was made, its temperature, range, minimum, where, area and band; the correction and zero named', () => {
    const html = renderToStaticMarkup(createElement(FreeEnergyTable, { rows: pmfRows(both, O), chosen: both.map(p => p.id), onChoose: () => {}, onTemp: () => {}, said: 'what they rest on' }));
    for (const s of ['AWH', 'umbrella', '300 K', 'the run input', '0.300–0.800 nm', '0.257–0.697 nm', '-5.65', '-4.32', '0.276', '-0.967', '-0.180', 'none: one run', 'none: no bootstraps', 'what they rest on']) expect(html).toContain(s);
    expect(html).not.toContain('wham<');
  });
});

describe('POST /api/pmf: a record\'s PMF, its files checked against it (R5a, T324)', () => {
  const ask = async () => {
    const dir = tmp('pmf'), sim = join(dir, 'sim'), s = await apiServer();
    mkdirSync(sim);
    for (const f of ['awh.edr', 'topol.tpr']) copyFileSync(FIX + 'awh/' + f, join(sim, f));
    await s.call('/api/config', { allow: [dir] });
    const { record } = await startRun(s.ctx, { tool: 'awh', inputs: { edr: join(sim, 'awh.edr'), runInput: join(sim, 'topol.tpr') }, groups: [], options: { b: '20' } }, [dir]);
    const r = await record, at = join(sim, 'awh', r.record!);
    return { dir, sim, s, at, r, pmf: async (path = at) => s.call('/api/pmf', { record: path }), edit: (o: object) => writeFileSync(at, JSON.stringify({ ...r, ...o })) };
  };
  it('an AWH job: its last frame, and nothing read again that its record keeps', async () => {
    const { s, sim, pmf } = await ask(), { status, json } = await pmf();
    expect([status, json.name, json.folder, json.problem, json.read, json.xvg]).toEqual([200, 'awh_awh_t20.xvg', join(sim, 'awh'), null, undefined, text('awh/out/awh_t20.xvg')]);
    expect(pmfOf(json, LIMITS)).toMatchObject({ temp: 300, tempFrom: 'the run input', correction: { how: '2kT' } });
    await s.close();
  }, 30_000);

  it('a record from before 7c: gmx dump -s on its own run input, only while that is the file the job read', async () => {
    const { s, sim, r, edit, pmf } = await ask(), older = { refT: undefined, awhUnits: [{ bias: 1, unit: 'nm', what: 'pull coordinate 1, distance' }] };
    edit(older);
    expect((await pmf()).json.read).toEqual({ refT: [300], units: [{ bias: 1, unit: 'nm', what: 'pull coordinate 1, distance', dim: [1, 1, 1] }] });
    // Its place taken by another file; gone; a path out of the allowed folders; no gmx: each said, nothing run.
    writeFileSync(join(sim, 'topol.tpr'), 'another run input\n');
    expect((await pmf()).json.read).toEqual({ why: 'topol.tpr changed since the job read it' });
    renameSync(join(sim, 'topol.tpr'), join(sim, 'moved.tpr'));
    expect((await pmf()).json.read).toEqual({ why: 'topol.tpr is gone from ' + sim });
    edit({ ...older, inputs: { ...r.inputs, runInput: { ...r.inputs.runInput!, path: FIX + 'awh/topol.tpr' } } });
    expect((await pmf()).json.read.why).toContain('outside the allowed folders');
    edit({ ...older, inputs: { ...r.inputs, runInput: undefined } });
    expect((await pmf()).json.read).toEqual({ why: 'its record names no run input' });
    await s.close();
  }, 30_000);

  it('a profile changed or gone since its job; a record that is no PMF\'s; one outside the allowed folders', async () => {
    const { s, sim, at, r, edit, pmf } = await ask(), f = join(sim, 'awh/awh_awh_t20.xvg');
    writeFileSync(f, text('awh/out/awh_t20.xvg') + '# by hand\n');
    expect((await pmf()).json).toMatchObject({ xvg: null, problem: 'awh_awh_t20.xvg changed since its job wrote it' });
    renameSync(f, f + '.old');
    expect((await pmf()).json).toMatchObject({ xvg: null, problem: 'awh_awh_t20.xvg is gone from ' + join(sim, 'awh') });
    edit({ analysis: 'energy' });
    expect(await pmf()).toMatchObject({ status: 400, json: { error: at + ' is not the record of a PMF' } });
    edit({ status: 'failed', outputs: r.outputs });
    expect((await pmf()).status).toBe(400);
    expect((await pmf(FIX + 'awh/awh.edr')).status).toBe(403);
    await s.close();
  }, 30_000);

  it('a named pipe, a folder or a file out of the allowed folders in the place of one is said, and nothing waits on it (review)', async () => {
    const { s, sim, r, edit, pmf } = await ask(), f = join(sim, 'awh/awh_awh_t20.xvg'), older = { refT: undefined };
    renameSync(f, f + '.old');
    execFileSync('mkfifo', [f]);
    expect((await pmf()).json).toMatchObject({ xvg: null, problem: f + ' is not a file' });
    rmSync(f); mkdirSync(f);
    expect((await pmf()).json).toMatchObject({ xvg: null, problem: f + ' is not a file' });
    rmdirSync(f); symlinkSync(FIX + 'awh/out/awh_t20.xvg', f);
    expect((await pmf()).json).toMatchObject({ xvg: null, problem: expect.stringContaining('outside the allowed folders') });
    // A run input of the same size with other bytes isn't the one its job read; one whose record has no SHA-256 can't be told.
    const tpr = join(sim, 'topol.tpr'), bytes = readFileSync(tpr);
    bytes[0] ^= 1; writeFileSync(tpr, bytes);
    edit(older);
    expect((await pmf()).json.read).toEqual({ why: 'topol.tpr changed since the job read it' });
    edit({ ...older, inputs: { ...r.inputs, runInput: { ...r.inputs.runInput!, sha256: undefined } } });
    expect((await pmf()).json.read).toEqual({ why: "its record has no SHA-256 of topol.tpr, so it can't be told whether that is the file the job read" });
    rmSync(tpr); execFileSync('mkfifo', [tpr]);
    edit(older);
    expect((await pmf()).json.read).toEqual({ why: tpr + ' is not a file' });
    await s.close();
  }, 30_000);

  it('a record whose parts have other shapes is refused in words (review)', async () => {
    const { s, at, r, edit, pmf } = await ask();
    for (const bad of [{ awhUnits: 5 }, { awhUnits: [null] }, { refT: 'hot' }, { windows: {} }, { windows: [3] }, { outputs: [null] }, { outputs: [{ kind: 'xvg' }] }, { options: 7 }, { inputs: 'x', refT: undefined }]) {
      edit(bad);
      expect(await pmf(), JSON.stringify(bad)).toMatchObject({ status: 400, json: { error: expect.stringMatching(/^.*awh_awh\.run\.json is not a gmx-cypher run record: its \w+ (is|are) not/) } });
    }
    edit({ outputs: r.outputs });
    expect((await pmf(at)).status).toBe(200);
    await s.close();
  }, 30_000);

  it('an umbrella PMF: the profile with its histograms; an older record\'s dim from its first window', async () => {
    const root = tmp('wham'), us = join(root, 'us'), s = await apiServer();
    cpSync(FIX + 'wham', us, { recursive: true, filter: src => !src.includes('/out') });
    await s.call('/api/config', { allow: [root] });
    const windows = findWindows(us, '*/umbrella.tpr', 'pullx', [root]).map(w => ({ tpr: w.tpr, pull: w.pull! }));
    const r = await (await startRun(s.ctx, { tool: 'wham', inputs: {}, groups: [], options: { b: '2' }, windows, pull: 'pullx' }, [root])).record, at = join(us, 'wham', r.record!);
    const a = (await s.call('/api/pmf', { record: at })).json as PmfFiles;
    expect([a.name, a.problem, a.read, a.xvg === text('wham/out/profile.xvg'), a.histo === text('wham/out/histo.xvg')]).toEqual(['wham_us_profile.xvg', null, undefined, true, true]);
    expect(pmfRows([pmfOf(a, LIMITS)], O).map(numbers)).toEqual([[-4.3247, 0.2763, -0.1798, 0.2574, 0.6974]]);
    writeFileSync(at, JSON.stringify({ ...r, windows: r.windows!.map(w => ({ ...w, coord: { ...w.coord!, dim: undefined } })) }));
    const b = (await s.call('/api/pmf', { record: at })).json as PmfFiles;
    expect(b.read).toEqual({ refT: [300], coord: coord(0.3) });
    expect(pmfOf(b, LIMITS).correction).toEqual({ how: '2kT', why: 'a distance in space (dim 1 1 1)' });
    // The histograms gone: the PMF stays, without marks, and that is said.
    renameSync(join(us, 'wham/wham_us_histo.xvg'), join(us, 'histo.old'));
    const c = pmfOf((await s.call('/api/pmf', { record: at })).json, LIMITS);
    expect([c.problem, c.marks, c.unmarked]).toEqual([null, [], 'low overlap and poor sampling are not marked: wham_us_histo.xvg is gone from ' + join(us, 'wham')]);
    expect(existsSync(at)).toBe(true);
    await s.close();
  }, 30_000);
});
