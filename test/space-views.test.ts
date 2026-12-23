// Saved compare views in the space (R14b): a view names its records on disk by their path relative to their allowed
// folder, wherever it names them (its sources, its view's keys, its labels), and finds them again under the allowed
// folders of whichever gmx-cypher opens it; a view is written once, never replaced.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { NodeBackend } from '../../matrix/scripts/node-backend';
import { newVault } from '../../matrix/test/helpers';
import { portableView, resolvedView, spacePaths, type SavedView } from '../src/lib/space';
import { copyRecord, listRecords, listViews, readRecordCopy, readView, saveView } from '../server/space';
import { DEFAULT_VIEW, openGraph, viewOf, withoutFiles, type View } from '../src/decypher/state';
import { draftText } from '../src/lib/draft';
import { apiServer, RUNNER, tmp } from './helpers';

const view = (sources: SavedView['sources'], v: Record<string, unknown> = {}, labels: SavedView['labels'] = {}): SavedView =>
  ({ format: 'gmx-cypher view', version: 1, name: 'two runs', saved: '2026-10-20T12:00:00.000Z', by: 'gmx-cypher 0.1.0', sources, view: v, labels });

describe('a saved view names its records relative to their allowed folder (R14b, T158)', () => {
  const A = '/sims/WRWYCR/ha/rdf/rdf_H.run.json', B = '/data/x/rdf/rdf_S.run.json';
  const full = view(
    [{ kind: 'job', id: 'jmk2abcd1x9z' }, { kind: 'record', path: A }, { kind: 'record', path: B }, { kind: 'vault', project: 'p1', row: 'r1', rdf: 'a1' }],
    { hidden: ['record:' + B], focus: 'record:' + A, selected: { ['record:' + A]: ['water'] }, pins: { ['record:' + A]: { marks: [] } }, morphed: [{ ids: ['record:' + A, 'record:' + B], off: [] }] },
    { ['record:' + A]: { 'O5...S': 'ether O' }, 'job:jmk2abcd1x9z': { water: 'W' } },
  );

  it('table: every place a record\'s path is named, and nothing else', () => {
    const p = portableView(full, ['/sims', '/data']);
    expect(p.sources).toEqual([{ kind: 'job', id: 'jmk2abcd1x9z' }, { kind: 'record', path: 'WRWYCR/ha/rdf/rdf_H.run.json' }, { kind: 'record', path: 'x/rdf/rdf_S.run.json' }, { kind: 'vault', project: 'p1', row: 'r1', rdf: 'a1' }]);
    expect(p.view).toEqual({ hidden: ['record:x/rdf/rdf_S.run.json'], focus: 'record:WRWYCR/ha/rdf/rdf_H.run.json', selected: { 'record:WRWYCR/ha/rdf/rdf_H.run.json': ['water'] }, pins: { 'record:WRWYCR/ha/rdf/rdf_H.run.json': { marks: [] } }, morphed: [{ ids: ['record:WRWYCR/ha/rdf/rdf_H.run.json', 'record:x/rdf/rdf_S.run.json'], off: [] }] });
    expect(p.labels).toEqual({ 'record:WRWYCR/ha/rdf/rdf_H.run.json': { 'O5...S': 'ether O' }, 'job:jmk2abcd1x9z': { water: 'W' } });
    expect(JSON.stringify(p)).not.toMatch(/\/sims|\/data/);
  });

  it('the longest allowed folder wins; a record outside them is refused', () => {
    expect(portableView(view([{ kind: 'record', path: A }]), ['/sims', '/sims/WRWYCR']).sources).toEqual([{ kind: 'record', path: 'ha/rdf/rdf_H.run.json' }]);
    expect(() => portableView(view([{ kind: 'record', path: '/home/me/r.run.json' }]), ['/sims'])).toThrow('/home/me/r.run.json is outside the allowed folders');
  });

  it('opened again: each record under the first allowed folder that has it; one found nowhere is said', () => {
    const p = portableView(full, ['/sims', '/data']), has = new Set(['/mnt/other/WRWYCR/ha/rdf/rdf_H.run.json']);
    const r = resolvedView(p, ['/mnt/sims', '/mnt/other'], f => has.has(f));
    expect(r.view.sources[1]).toEqual({ kind: 'record', path: '/mnt/other/WRWYCR/ha/rdf/rdf_H.run.json' });
    expect(r.view.view.focus).toBe('record:/mnt/other/WRWYCR/ha/rdf/rdf_H.run.json');
    expect(r.view.labels).toHaveProperty(['record:/mnt/other/WRWYCR/ha/rdf/rdf_H.run.json']);
    expect(r.missing).toEqual(['x/rdf/rdf_S.run.json']);
  });
});

describe('views in the space: listed, read and saved once (R14b)', () => {
  it('saves exclusively, lists by name, reads with the records found again; never replaces one', () => {
    const vault = tmp('vault'), sims = tmp('sims'), rec = join(sims, 'a/rdf/rdf_H.run.json');
    mkdirSync(join(sims, 'a/rdf'), { recursive: true }); writeFileSync(rec, '{}');
    const body = { name: 'two runs', sources: [{ kind: 'record' as const, path: rec }], view: { focus: 'record:' + rec }, labels: {} };
    expect(saveView(vault, 'p1', body, [sims], 'gmx-cypher 0.1.0')).toMatchObject({ name: 'two runs' });
    const onDisk = JSON.parse(readFileSync(join(vault, spacePaths.view('p1', 'two runs')), 'utf8'));
    expect(onDisk).toMatchObject({ format: 'gmx-cypher view', version: 1, name: 'two runs', by: 'gmx-cypher 0.1.0', sources: [{ kind: 'record', path: 'a/rdf/rdf_H.run.json' }] });
    expect(() => saveView(vault, 'p1', { ...body, view: {} }, [sims], 'x')).toThrow('a view named "two runs" exists: nothing was replaced; choose another name');
    expect(readFileSync(join(vault, spacePaths.view('p1', 'two runs')), 'utf8')).toBe(JSON.stringify(onDisk, null, 2) + '\n');
    expect(listViews(vault, 'p1')).toEqual([{ name: 'two runs', saved: onDisk.saved, sources: 1 }]);
    expect(listViews(vault, 'p2')).toEqual([]);
    expect(readView(vault, 'p1', 'two runs', [sims])).toMatchObject({ view: { sources: [{ kind: 'record', path: rec }], view: { focus: 'record:' + rec } }, missing: [] });
    expect(() => readView(vault, 'p1', 'none', [sims])).toThrow('no view named "none"');
    expect(() => saveView(vault, 'p1', { ...body, name: '../x' }, [sims], 'x')).toThrow('not a plain name');
  });

  it('the record copies, listed newest first and read by the sent file\'s SHA-256 (R13, R14c)', () => {
    const vault = tmp('vault'), rec = JSON.parse(readFileSync(RUNNER + 'test/fixtures/decypher/rdf_o111_Methionine_H.run.json', 'utf8'))
    const sha = rec.outputs.find((o: { kind: string }) => o.kind === 'xvg').sha256
    copyRecord(vault, sha, rec, [], '/home/me', 'gmx-cypher 0.1.0')
    expect(listRecords(vault)).toEqual([{ sha256: sha, name: 'rdf_o111_Methionine_H', analysis: 'rdf', ended: rec.ended }])
    expect(readRecordCopy(vault, sha)).toMatchObject({ groups: rec.groups, env: {}, copy: { env: 'names only' } })
    expect(() => readRecordCopy(vault, 'b'.repeat(64))).toThrow('no record copy of bbbbbbbbbbbb… in the vault')
    expect(() => readRecordCopy(vault, '../x')).toThrow('not a SHA-256')
    expect(listRecords(tmp('empty'))).toEqual([])
  })

  it('the routes: no project is said in words; with one, save, list and open', async () => {
    const s = await apiServer();
    try {
      expect(await s.call('/api/space/views')).toEqual({ status: 409, json: { error: 'connect a project in settings to save compare views in the vault' } });
      const dir = tmp('vault'), { svc, vault } = await newVault(new NodeBackend(dir));
      const pid = (await vault.listProjects())[0].id;
      await svc.flush(); await vault.close();
      s.ctx.config.vault = dir; s.ctx.config.project = 'nowhere';
      expect((await s.call('/api/space/views')).status).toBe(404);
      s.ctx.config.project = pid;
      const saved = await s.call('/api/space/views', { name: 'mine', sources: [{ kind: 'job', id: 'jmk2abcd1x9z' }], view: { mode: 'one' }, labels: {} });
      expect(saved.status).toBe(200);
      expect((await s.call<{ views: { name: string }[] }>('/api/space/views')).json.views.map(v => v.name)).toEqual(['mine']);
      expect((await s.call('/api/space/views', { name: 'mine', sources: [], view: {}, labels: {} })).status).toBe(409);
      const one = await s.call<{ view: SavedView }>('/api/space/views/' + encodeURIComponent('mine'));
      expect(one.json.view).toMatchObject({ name: 'mine', sources: [{ kind: 'job', id: 'jmk2abcd1x9z' }], view: { mode: 'one' } });
    } finally { await s.close() }
  });
});

describe('what compare keeps of dropped files, and of what it held before (review)', () => {
  const pmf = { ...DEFAULT_VIEW.pmf, called: { 'file:fes.dat': 'metadynamics', 'file:b/fes.dat': 'other' }, temps: { 'file:fes.dat': 300, 'record:/s/a.run.json': 310 } }
  it('a file that is gone leaves nothing a new one of its name would get: being a PMF, a typed temperature', () => {
    const v = { ...DEFAULT_VIEW, hidden: ['file:fes.dat'], pmf } as View
    expect(withoutFiles(v, []).pmf).toMatchObject({ called: {}, temps: { 'record:/s/a.run.json': 310 } })
    expect(withoutFiles(v, ['file:fes.dat']).pmf).toMatchObject({ called: { 'file:fes.dat': 'metadynamics' }, temps: { 'file:fes.dat': 300, 'record:/s/a.run.json': 310 } })
    expect(withoutFiles(v, []).hidden).toEqual(['file:fes.dat'])
    const minus = (m: string, files: string[]) => withoutFiles({ ...v, pmf: { ...pmf, minus: m } }, files).pmf.minus
    expect([minus('file:fes.dat', []), minus('file:fes.dat', ['file:fes.dat']), minus('job:j', [])]).toEqual([null, 'file:fes.dat', 'job:j'])
  })
  it('the overview\'s PMFs open on one graph alone: what compare held stays, hidden, a dropped file called a PMF too', () => {
    const kept: Record<string, string> = { 'gmx-cypher-decypher-view': JSON.stringify({ ...DEFAULT_VIEW, selected: { 'record:/s/a.run.json': ['PMF'], 'job:j': ['w'] }, pins: { one: { points: [], lines: [{ axis: 'x', v: 0.4 }, { axis: 'y', v: 0 }] } }, pmf }) }, was = globalThis.localStorage, added: unknown[] = []
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => { kept[k] = v } } })
    try { openGraph({ refs: [{ kind: 'job', id: 'j' }, { kind: 'record', path: '/s/a.run.json' }], add: r => { added.push(...r) } }, ['/s/a.run.json', '/s/b.run.json'], '2kT', { '/s/b.run.json': 320 }) }
    finally { Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: was }) }
    expect(added).toEqual([{ kind: 'record', path: '/s/a.run.json' }, { kind: 'record', path: '/s/b.run.json' }])
    expect(JSON.parse(kept['gmx-cypher-decypher-view'])).toMatchObject({ mode: 'one', colorBy: 'job', focus: 'record:/s/a.run.json', hidden: ['job:j', 'file:fes.dat', 'file:b/fes.dat'], selected: { 'job:j': ['w'] },
      pins: { one: { lines: [{ axis: 'y', v: 0 }] } }, pmf: { how: '2kT', zero: null, temps: { 'record:/s/a.run.json': 310, 'record:/s/b.run.json': 320 } } })
  })
  it('a typed field shows what is typed until its value is set from outside', () => {
    expect([draftText({ text: '30', over: 30 }, 30), draftText({ text: '3x', over: null }, null), draftText({ text: '300', over: 300 }, 310), draftText({ text: '300', over: 300 }, null)]).toEqual(['30', '3x', '310', ''])
  })
})

describe('a saved view carries only its sources, each by one path (review)', () => {
  it('two records that would read the same relative path are refused; so is a record named but not a source', () => {
    const v = view([{ kind: 'record', path: '/scratch/p/rdf/a.run.json' }, { kind: 'record', path: '/home/u/p/rdf/a.run.json' }])
    expect(() => portableView(v, ['/scratch', '/home/u'])).toThrow('/scratch/p/rdf/a.run.json and /home/u/p/rdf/a.run.json would both be saved as p/rdf/a.run.json')
    const stray = view([{ kind: 'record', path: '/scratch/a.run.json' }], { hidden: ['record:/home/me/gone.run.json'] })
    expect(() => portableView(stray, ['/scratch'])).toThrow('the view still names /home/me/gone.run.json, which is not among its sources')
  });

  it('the page leaves out what a removed source left behind', () => {
    const A = 'record:/s/a.run.json', B = 'record:/s/gone.run.json', J = 'job:jmk2abcd1x9z'
    const v = { ...DEFAULT_VIEW, hidden: [B], selected: { [A]: ['w'], [B]: ['x'] }, focus: B, morphed: [{ ids: [A, B], off: [] }, { ids: [A, J], off: [J] }], ownScale: [B, J],
      styles: { [A + '|w|w']: { dash: 'dot' }, [B + '|x|x']: { dash: 'dot' } }, pins: { one: { marks: [] }, [B]: { marks: [] } }, pair: [[A], [B]] } as unknown as View
    expect(viewOf(v, new Set([A, J]))).toMatchObject({ hidden: [], selected: { [A]: ['w'] }, focus: null, morphed: [{ ids: [A, J], off: [J] }], ownScale: [J], styles: { [A + '|w|w']: { dash: 'dot' } }, pins: { one: { marks: [] } }, pair: null })
  });
});
