// A result whose input changed since (8c R5): what its record says of each input held against the file as it is now, the
// pace files are looked at with, and several results rerun in one batch, each by its own record. The records here are
// constructed but for the batch's, which the fake gmx's jobs wrote.
import { createHash } from 'node:crypto';
import { appendFileSync, copyFileSync, cpSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, truncateSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { reportOf } from '../server/build-report';
import { findWindows } from '../server/wham';
import { Looks, requestAgain, staleOf } from '../server/stale';
import { leaveOut, rerun, takeOut } from '../server/window-actions';
import type { RunRecord } from '../src/lib/record';
import { canRerun, type Stale } from '../src/lib/stale';
import { apiServer, FAKE_GMX, RUNNER, tmp } from './helpers';
import { finished, put, RUN, S, US } from './umbrella-system';

const DATE = /\d{4}-\d\d-\d\d \d\d:\d\d/g, MB = 1 << 20;
const info = (path: string, hash = true) => { const st = statSync(path); return { path, size: st.size, mtime: st.mtime.toISOString(), ...(hash ? { sha256: createHash('sha256').update(readFileSync(path)).digest('hex') } : {}) }; };
const write = (path: string, size: number, time: string, fill = 'x') => { writeFileSync(path, Buffer.alloc(size, fill)); utimesSync(path, new Date(time), new Date(time)); return path; };
/** An RDF's record on a trajectory of 3 MB, its run input and its structure, in a folder of their own. */
function rdf(more: Partial<RunRecord> = {}) {
  const dir = tmp('stale'), at = (f: string) => join(dir, f);
  write(at('md.xtc'), 3 * MB, '2026-12-01T10:00:00Z'); write(at('md.tpr'), 2000, '2026-12-01T09:00:00Z'); write(at('md.gro'), 900, '2026-12-01T09:00:00Z');
  const r = { format: 'gmx-cypher run', version: 3, analysis: 'rdf', status: 'done', started: '2026-12-02T10:00:00Z', ended: '2026-12-02T10:01:00Z', groups: [], outputs: [], recipe: { options: {}, template: '{analysis}_{trajectory}', outDir: null }, inputs: { trajectory: info(at('md.xtc'), false), runInput: info(at('md.tpr')), structure: info(at('md.gro')) }, ...more } as unknown as RunRecord;
  return { dir, at, r };
}
const said = async (r: RunRecord, roots: string[]) => { const s = await staleOf(r, roots, new Looks(1e6)); return { ...s, why: s.why.map(w => w.replace(DATE, 'DATE')) }; };
const none: Stale = { word: null, why: [], rerun: true };

describe('a result against its inputs as they are now', () => {
  it('the same files: nothing; a longer trajectory: out of date, its sizes then and now; a shorter or older one is another file', async () => {
    const { dir, at, r } = rdf();
    expect(await said(r, [dir])).toEqual(none);
    write(at('md.xtc'), 5 * MB, '2026-12-05T10:00:00Z');
    expect(await said(r, [dir])).toEqual({ word: 'out of date', why: ['its trajectory is newer, 3.0 MB → 5.0 MB'], rerun: true });
    write(at('md.xtc'), 2 * MB, '2026-11-05T10:00:00Z');
    expect((await said(r, [dir])).why).toEqual(['its trajectory is another file, 3.0 MB → 2.0 MB']);
    write(at('md.xtc'), 3 * MB + 5, '2026-12-05T10:00:00Z');
    expect((await said(r, [dir])).why).toEqual(['its trajectory is newer, 3145728 → 3145733 bytes']);
  });

  it('the same size and another time: a file with a SHA-256 is read, one without has a word of its own', async () => {
    const { dir, at, r } = rdf();
    // Copied over by itself: the same bytes, so nothing is out of date, as the run diff has it.
    write(at('md.tpr'), 2000, '2026-12-05T10:00:00Z');
    expect(await said(r, [dir])).toEqual(none);
    write(at('md.xtc'), 3 * MB, '2026-12-05T10:00:00Z');
    expect(await said(r, [dir])).toEqual({ word: 'touched since', why: ['its trajectory has the size it had, 3.0 MB, and another time, DATE: a copy, or a rerun of the same length'], rerun: true });
    write(at('md.tpr'), 2000, '2026-12-06T10:00:00Z', 'y');
    const s = await said(r, [dir]);
    expect([s.word, s.why[0], s.why.length]).toEqual(['out of date', 'its run input is another file of the same size, of DATE', 2]);
  });

  it('a large file with a SHA-256 is not read for the list, only when its result is opened', async () => {
    const { dir, at, r } = rdf(), path = at('md.xtc');
    truncateSync(path, (100 << 20) + 1);
    r.inputs.trajectory = info(path);
    utimesSync(path, new Date('2026-12-05T10:00:00Z'), new Date('2026-12-05T10:00:00Z'));
    expect(await said(r, [dir])).toEqual({ word: 'touched since', why: ['its trajectory has the size it had, 100.0 MB, and another time, DATE: opening this result compares its SHA-256'], rerun: true });
    expect(await staleOf(r, [dir], new Looks(1e6), true)).toEqual(none);
  });

  it('gone: its own word, and not offered; outside the allowed folders: not looked at', async () => {
    const { dir, at, r } = rdf();
    renameSync(at('md.xtc'), at('moved.xtc'));
    expect(await said(r, [dir])).toEqual({ word: 'input gone', why: ['its trajectory is no longer there'], rerun: false });
    write(at('md.tpr'), 2100, '2026-12-05T10:00:00Z');
    expect(await said(r, [dir])).toEqual({ word: 'out of date', why: ['its run input is newer, 2.0 kB → 2.1 kB', 'its trajectory is no longer there'], rerun: false });
    expect(await said(rdf().r, [tmp('elsewhere')])).toMatchObject({ word: 'not checked', why: ['its trajectory is outside the allowed folders', 'its run input is outside the allowed folders', 'its structure is outside the allowed folders'], rerun: false });
  });

  it('groups picked by number on a structure of another size: out of date, and for set-up, where they are seen', async () => {
    const group = (kind: object) => [{ index: 0, role: 'reference', name: 'ion', tone: 'sky', steps: [{ op: 'add', rule: kind }], atoms: '1-3', count: 3, gmxCount: 3 }] as unknown as RunRecord['groups'];
    for (const [kind, rerunnable] of [[{ kind: 'atoms', atoms: '1-3' }, false], [{ kind: 'resname', value: 'Na' }, true]] as const) {
      const { dir, at, r } = rdf({ groups: group(kind) });
      write(at('md.gro'), 1200, '2026-12-05T10:00:00Z');
      const s = await said(r, [dir]);
      expect([s.word, s.rerun, s.why.length]).toEqual(['out of date', rerunnable, rerunnable ? 1 : 2]);
      if (!rerunnable) expect(s.why[1]).toBe('its group ion is picked by number, and the structure may have other atoms there: open it in set-up');
    }
  });

  it('gmx wham\'s windows by their place, the first of them named', async () => {
    const { dir, at, r } = rdf(), names = Array.from({ length: 9 }, (_, i) => 'w' + (i + 1));
    for (const n of names) { mkdirSync(at(n)); write(at(n + '/u.tpr'), 100, '2026-12-01T10:00:00Z'); write(at(n + '/u_pullx.xvg'), 100, '2026-12-01T10:00:00Z'); }
    const w = { ...r, analysis: 'wham', inputs: {}, windows: names.map(n => ({ tpr: info(at(n + '/u.tpr')), pull: info(at(n + '/u_pullx.xvg')) })) } as RunRecord;
    expect(await said(w, [dir])).toEqual(none);
    write(at('w3/u_pullx.xvg'), 300, '2026-12-05T10:00:00Z');
    expect(await said(w, [dir])).toEqual({ word: 'out of date', why: ['window 3\'s pull file is newer, 100 B → 300 B'], rerun: true });
    for (const n of names) write(at(n + '/u_pullx.xvg'), 300, '2026-12-05T10:00:00Z');
    expect((await said(w, [dir])).why.slice(-2)).toEqual(['window 6\'s pull file is newer, 100 B → 300 B', 'and 3 more']);
  });
});

describe('a result in a built system', () => {
  it('its window rerun: set aside, with why, also before the new files are there; taken out: gone', async () => {
    const g = await finished(), { base, b } = g, xtc = join(base, US, '3/9.us.xtc'), started = new Date().toISOString();
    const r = { ...rdf().r, started, inputs: { trajectory: info(xtc, false) } } as RunRecord, five = { ...r, inputs: { trajectory: info(join(base, US, '5/9.us.xtc'), false) } } as RunRecord;
    await new Promise(z => setTimeout(z, 5));
    await rerun(b, { run: g.at.run, dir: S, window: 3 }, { why: 'values', at: 0.8, k: 1500 });
    expect(await said(r, [base])).toEqual({ word: 'out of date', why: ['its trajectory was set aside DATE, k 1000 → 1500, and the new one isn\'t there yet'], rerun: false });
    // As long as the last one, so its size alone would not tell.
    put(base, '9.us/3', RUN);
    expect(await said(r, [base])).toEqual({ word: 'out of date', why: ['its trajectory was set aside DATE, k 1000 → 1500'], rerun: true });
    await takeOut(b, { run: g.at.run, dir: S, window: 5 });
    expect(await said(five, [base])).toMatchObject({ word: 'input gone', rerun: false });
  }, 60_000);

  it('a WHAM\'s windows: batch 8b\'s words, and the windows it is rerun with are those the system has now', async () => {
    const g = await finished(), { base, b } = g, started = new Date().toISOString();
    const w = findWindows(join(base, US), '*/9.us.tpr', 'pullf', [base]);
    const r = { ...rdf().r, analysis: 'wham', started, ended: started, inputs: {}, windows: w.map(x => ({ n: x.n, tpr: info(x.tpr), pull: info(x.pull!) })), recipe: { options: {}, template: '{analysis}_{trajectory}', outDir: null, pull: 'pullf', windows: w.map(x => ({ tpr: x.tpr, pull: x.pull })) } } as unknown as RunRecord;
    expect(await said(r, [base])).toEqual(none);
    await new Promise(z => setTimeout(z, 5));
    await rerun(b, { run: g.at.run, dir: S, window: 3 }, { why: 'values', at: 0.8, k: 1500 }); await takeOut(b, { run: g.at.run, dir: S, window: 5 });
    const why = ['window 3 rerun DATE, k 1000 → 1500', 'window 5 taken out DATE'];
    // Not in a batch while window 3 is to come: the PMF would have a gap no one chose.
    expect(await said(r, [base])).toEqual({ word: 'out of date', why: [...why, 'not finished yet: window 3; to go without, open it in set-up'], rerun: false });
    put(base, '9.us/3', RUN);
    expect(await said(r, [base])).toEqual({ word: 'out of date', why, rerun: true });
    const { windows } = await requestAgain(r, [base], new Looks(1e6), async () => []);
    expect(windows!.map(x => x.tpr.split('/').at(-2))).toEqual(['1', '2', '3', '4', '6', '7', '8']);
  }, 60_000);

  it('a WHAM with a window you ticked yourself: that a rerun leaves it out is said', async () => {
    const g = await finished(), { base, b } = g, win = (window: number) => ({ run: g.at.run, dir: S, window });
    await leaveOut(b, win(5));
    await new Promise(z => setTimeout(z, 5));
    const started = new Date().toISOString(), all = findWindows(join(base, US), '*/9.us.tpr', 'pullf', [base]).filter(x => x.n !== 2);
    const r = { ...rdf().r, analysis: 'wham', started, ended: started, inputs: {}, windows: all.map(x => ({ n: x.n, tpr: info(x.tpr), pull: info(x.pull!) })), recipe: { options: {}, template: '{analysis}_{trajectory}', outDir: null, pull: 'pullf', windows: [] } } as unknown as RunRecord;
    expect(await said(r, [base])).toEqual({ word: 'out of date', why: ['window 2 is not in it', 'a rerun is without window 5, which you left out'], rerun: true });
  }, 60_000);

  it('the summary says when the walkers\' PMF is older than walker 1\'s energy file', async () => {
    const g = await finished(), { base, b } = g, w1 = join(base, S, '9.multiwalker/1'), out = join(w1, 'awh');
    mkdirSync(out, { recursive: true });
    writeFileSync(join(w1, '9.multiwalker.edr'), 'energy'); writeFileSync(join(w1, '9.multiwalker.tpr'), 'tpr');
    copyFileSync(RUNNER + 'test/fixtures/awh/out/awh_t20.xvg', join(out, 'awh_x_t20.xvg'));
    const at = new Date().toISOString();
    writeFileSync(join(out, 'awh_x.run.json'), JSON.stringify({ format: 'gmx-cypher run', version: 3, analysis: 'awh', record: 'awh_x.run.json', job: 'j1', status: 'done', complete: true, started: at, ended: at, inputs: { edr: info(join(w1, '9.multiwalker.edr')) }, refT: [310.15], outputs: [{ kind: 'xvg', ...info(join(out, 'awh_x_t20.xvg')) }] }));
    const pmf = () => reportOf(b.get(g.at.run)!, '2025.4', [base]).pmfRows[0].pmf!;
    expect(pmf().since).toBeNull();
    appendFileSync(join(w1, '9.multiwalker.edr'), ' of a longer run');
    expect(pmf().since).toMatch(/^walker 1's energy file is newer, of \d{4}-\d\d-\d\d \d\d:\d\d$/);
    rmSync(join(w1, '9.multiwalker.edr'));
    expect(pmf().since).toBe('walker 1\'s energy file is no longer there');
  }, 60_000);
});

describe('many files', () => {
  it('at most so many a second, each once however many results read it, and once more when asked afresh', async () => {
    const { dir, r } = rdf(), looks = new Looks(200), from = Date.now();
    await Promise.all(Array.from({ length: 50 }, () => staleOf(r, [dir], looks)));
    expect(looks.done).toBe(3);
    const files = Array.from({ length: 60 }, (_, i) => write(join(dir, 'f' + i), 1, '2026-12-01T10:00:00Z'));
    await Promise.all(files.map(f => looks.file(f, [dir])));
    // 63 files at 200 a second: 0.3 s, whatever the disk.
    expect(looks.done).toBe(63);
    expect(Date.now() - from).toBeGreaterThanOrEqual(290);
    await staleOf(r, [dir], looks, true);
    expect(looks.done).toBe(66);
  });

  it('2,000 results: the list answers while they are being looked at, and every one asked for has its answer', async () => {
    const { dir, r } = rdf(), home = tmp('home'), { Jobs } = await import('../server/jobs'), at = '2026-12-02T10:00:00.000Z', ids = Array.from({ length: 2000 }, (_, i) => 'j' + String(i).padStart(11, '0'));
    mkdirSync(join(home, 'jobs')); mkdirSync(join(dir, 'rdf'));
    for (const id of ids) {
      const record = join(dir, 'rdf', id + '.run.json');
      writeFileSync(record, JSON.stringify(r));
      writeFileSync(join(home, 'jobs', id + '.ndjson'), [{ t: 'created', at, spec: { kind: 'rdf', title: id, file: 'gmx', args: ['rdf'], cwd: dir, meta: { stem: id, outDir: join(dir, 'rdf'), record } } }, { t: 'started', at, pid: 1 }, { t: 'ended', at, status: 'done', code: 0, signal: null }].map(e => JSON.stringify(e)).join('\n') + '\n');
    }
    appendFileSync(join(dir, 'md.xtc'), 'longer');
    const s = await apiServer({ jobs: new Jobs(join(home, 'jobs')) });
    await s.call('/api/config', { allow: [dir] });
    let checked = false;
    const asked = s.call('/api/jobs/stale', { ids: ids.slice(0, 150) }).then(x => { checked = true; return x; }), list = await s.call('/api/jobs');
    expect([list.json.length, checked]).toEqual([2000, false]);
    const { json } = await asked;
    expect([Object.keys(json).length, new Set(Object.values(json).map(x => (x as Stale).word))]).toEqual([150, new Set(['out of date'])]);
    expect((await s.call('/api/jobs/stale', { ids: ['jnotthere0000'] })).json).toEqual({ jnotthere0000: { word: null, why: [], rerun: false } });
    // One that can't be read or compared says so, and the others asked for with it still have their answers.
    writeFileSync(join(dir, 'rdf', ids[0] + '.run.json'), 'half a rec'); writeFileSync(join(dir, 'rdf', ids[1] + '.run.json'), JSON.stringify({ ...r, inputs: { trajectory: {} } }));
    const two = (await s.call('/api/jobs/stale', { ids: ids.slice(0, 3) })).json as Record<string, Stale>;
    expect(ids.slice(0, 3).map(id => two[id].word)).toEqual(['not checked', 'not checked', 'out of date']);
    expect(two[ids[0]].why).toEqual(['its record can\'t be read']);
    await s.close();
  }, 60_000);
});

describe('several results rerun in one batch', () => {
  it('a WHAM\'s temperature: refused when the run inputs have another now, or several', async () => {
    const r = { ...rdf().r, analysis: 'wham', inputs: {}, windows: [], recipe: { options: { temp: '300' }, template: '{analysis}_{trajectory}', outDir: null, pull: 'pullx', windows: [{ tpr: '/x/1/u.tpr', pull: '/x/1/u_pullx.xvg' }] } } as unknown as RunRecord;
    const again = (...temps: number[]) => requestAgain(r, [], new Looks(1e6), async () => [], async () => temps);
    expect((await again(300)).options).toEqual({ temp: '300' });
    // Nothing read there: gmx-cypher can't say more than the record does.
    expect((await again()).options).toEqual({ temp: '300' });
    await expect(again(310)).rejects.toThrow('it was made at 300 K, and its run inputs have 310 K now: open it in set-up');
    await expect(again(300, 310)).rejects.toThrow('it was made at 300 K, and its run inputs have 300 and 310 K now: open it in set-up');
  });

  it('one whose rerun is queued, running or done is not started again, and is not offered', async () => {
    const root = tmp('twice'), nvt = RUNNER + 'test/fixtures/nvt/';
    copyFileSync(nvt + 'rerun.edr', join(root, 'rerun.edr'));
    const s = await apiServer({ gmx: { ok: true, name: 'gmx', path: FAKE_GMX, version: '2025.4-PLUMED_spack' } });
    await s.call('/api/config', { allow: [root] });
    // Its record is completed, with its log, a moment after the job is done.
    const done = async (id: string) => expect.poll(async () => (await s.call('/api/jobs/' + id + '/record')).json.complete, { timeout: 20_000 }).toBe(true);
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) { ids.push((await s.call('/api/runs', { tool: 'energy', inputs: { edr: join(root, 'rerun.edr') }, groups: [], options: {}, terms: [1, 6] })).json.id); await done(ids[i]); }
    appendFileSync(join(root, 'rerun.edr'), '\n');
    const old: Stale = { word: 'out of date', why: [], rerun: true }, first = (await s.call('/api/batches/again', { ids })).json, second = (await s.call('/api/batches/again', { ids })).json;
    expect(second.items.map((i: { status: string; error?: string }) => [i.status, i.error])).toEqual(ids.map(() => ['refused', 'its rerun is queued, running or done already']));
    expect(ids.map(id => canRerun([], id, old, [first]))).toEqual([false, false, false]);
    await expect.poll(async () => (await s.call('/api/batches')).json.flatMap((b: { items: { status: string; error?: string }[] }) => b.items.map(i => i.status + ' ' + (i.error ?? ''))).sort(), { timeout: 20_000 }).toEqual([...ids.map(() => 'refused its rerun is queued, running or done already'), ...ids.map(() => 'started ')]);
    for (const i of (await s.call('/api/batches')).json.flatMap((x: { items: { job?: string }[] }) => x.items)) if (i.job) await done(i.job);
    await s.close();
  }, 60_000);

  it('an RDF, an energy and a WHAM: each its own command on the inputs as they are now, beside the old result, which stays', async () => {
    const root = tmp('again'), at = (f: string) => join(root, f), nvt = RUNNER + 'test/fixtures/nvt/';
    for (const f of ['nvt.xtc', 'nvt.tpr', 'nvt.gro', 'rerun.edr']) copyFileSync(nvt + f, at(f));
    cpSync(RUNNER + 'test/fixtures/wham', at('us'), { recursive: true, filter: x => !x.includes('/out') });
    const s = await apiServer({ gmx: { ok: true, name: 'gmx', path: FAKE_GMX, version: '2025.4-PLUMED_spack' } });
    await s.call('/api/config', { allow: [root] });
    const steps = (value: string) => [{ op: 'add', rule: { kind: 'name', value } }], windows = findWindows(at('us'), '*/umbrella.tpr', 'pullx', [root]).map(w => ({ tpr: w.tpr, pull: w.pull }));
    const reqs = [
      // The name of a batch's own path fields: only that batch had them, so the rerun is called as the old result.
      { tool: 'rdf', inputs: { trajectory: at('nvt.xtc'), runInput: at('nvt.tpr'), structure: at('nvt.gro') }, groups: [{ role: 'reference', name: 'sulfur', tone: 'coral', steps: steps('S1') }, { role: 'selection', name: 'water_O', tone: 'sky', steps: steps('OW1') }], options: { bin: '0.004' }, template: 'rdf_{seq}', names: { seq: 'WRWYCR' } },
      { tool: 'energy', inputs: { edr: at('rerun.edr') }, groups: [], options: {}, terms: [1, 6] },
      { tool: 'wham', inputs: {}, groups: [], options: { b: '2' }, windows, pull: 'pullx' }];
    const ids: string[] = [];
    for (const r of reqs) { const j = await s.call('/api/runs', r); expect(j).toMatchObject({ status: 200 }); ids.push(j.json.id); }
    const ended = async (id: string) => { await expect.poll(async () => (await s.call('/api/jobs')).json.find((j: { id: string }) => j.id === id)?.status, { timeout: 20_000 }).toBe('done'); return (await s.call('/api/jobs/' + id + '/record')).json as RunRecord; };
    const was: RunRecord[] = []; for (const id of ids) was.push(await ended(id));
    const bytes = () => was.flatMap(r => [...r.outputs.map(o => o.path), String(join(r.outputs[0].path, '..', r.record!))]).map(p => readFileSync(p, 'utf8')), had = bytes();
    for (const f of ['nvt.xtc', 'rerun.edr', 'us/win03/umbrella_pullx.xvg']) appendFileSync(at(f), '\n');
    expect(Object.values((await s.call('/api/jobs/stale', { ids })).json).map(x => (x as Stale).word)).toEqual(['out of date', 'out of date', 'out of date']);
    const batch = await s.call('/api/batches/again', { ids });
    expect(batch.json.items).toHaveLength(3);
    const started = async () => (await s.call('/api/batches')).json[0].items as { status: string; job?: string; error?: string }[];
    await expect.poll(async () => (await started()).map(i => i.error ?? i.status), { timeout: 20_000 }).toEqual(['started', 'started', 'started']);
    const items = await started(), now: RunRecord[] = []; for (const i of items) now.push(await ended(i.job!));
    now.forEach((r, i) => {
      const o = was[i], stem = (x: RunRecord) => x.record!.replace('.run.json', '');
      expect([stem(o), stem(r)]).toEqual([['rdf_WRWYCR', 'energy_rerun', 'wham_us'][i], ['rdf_WRWYCR (2)', 'energy_rerun (2)', 'wham_us (2)'][i]]);
      expect(r.command.args.map(a => a.replaceAll(stem(r), 'STEM'))).toEqual(o.command.args.map(a => a.replaceAll(stem(o), 'STEM')));
      expect([r.groups, r.stdin, r.windows?.map(w => w.tpr.path)]).toEqual([o.groups, o.stdin, o.windows?.map(w => w.tpr.path)]);
    });
    expect(bytes()).toEqual(had);
    const jobs = (await s.call('/api/jobs')).json;
    expect(items.map(i => jobs.find((j: { id: string }) => j.id === i.job).meta)).toMatchObject(ids.map(again => ({ again, batch: batch.json.id })));
    // Offered once: what a rerun of it is running or done for isn't counted again.
    const old: Stale = { word: 'out of date', why: [], rerun: true }, list = jobs.map((j: object) => j);
    expect(ids.map(id => canRerun(list, id, old))).toEqual([false, false, false]);
    expect(canRerun(list, items[0].job!, old)).toBe(true);
    await s.close();
  }, 60_000);

  it('an energy term is found by its name: a new file\'s menu has other numbers; one that isn\'t in it is refused', async () => {
    const menu = (names: string[]) => names.map((name, i) => ({ number: i + 1, name })), log = readFileSync(RUNNER + 'test/fixtures/gmx-2025.4/energy-stats.txt', 'utf8');
    const r = { ...rdf().r, analysis: 'energy', log, recipe: { options: {}, template: '{analysis}_{trajectory}', outDir: null, terms: [1, 6] } } as unknown as RunRecord, then = [1, 6].map(n => /./.test(String(n)) && n);
    const names = (await import('../src/lib/energy')).parseEnergyMenu(log).filter(t => then.includes(t.number)).map(t => t.name);
    expect(names).toHaveLength(2);
    expect((await requestAgain(r, [], new Looks(1e6), async () => menu(['Coul-SR:New', names[1], names[0]]))).terms).toEqual([3, 2]);
    await expect(requestAgain(r, [], new Looks(1e6), async () => menu([names[0]]))).rejects.toThrow(names[1] + ' is not a term of the energy file now');
    await expect(requestAgain({ ...r, log: '' }, [], new Looks(1e6), async () => menu(names))).rejects.toThrow('its log has no list of terms');
  });
});
