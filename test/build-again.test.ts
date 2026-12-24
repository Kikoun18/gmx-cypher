// A system built again exactly, and the text that says how it was built (8c R4): a repeat from its own record gives the
// same arguments, step for step, on the same files; an input that changed or is gone is said first, and read from the
// copy the system kept only if asked. The text is held against the record it is made from. Fake tools.
import { appendFileSync, existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildAgain, changeHere, previewAgain, previewChange } from '../server/change-system';
import type { BuildRecord } from '../server/build-run';
import type { BuildPlan } from '../src/lib/build/plan';
import { shellQuote } from '../src/lib/command';
import { howBuilt } from '../src/lib/build/howBuilt';
import { apiServer, RUNNER, tmp } from './helpers';
import { copied, EIGHT, known, now, ONE, opts, plan, prepared, put, record, S, stamps } from './umbrella-system';

const W = plan(EIGHT, ['walkers', 'us']), Q = 'hhhhhhhh', R = 'solutions/hmr+fast+6r/o111/' + Q;
beforeAll(async () => { await prepared(W); }, 60_000);
const system = async () => { const base = await prepared(W), { b } = await known(base, W, { jobsNow: now() }); return { base, b, folder: join(base, S), was: stamps(base) }; };
const recordOf = (base: string, dir = R): BuildRecord => JSON.parse(readFileSync(join(base, dir, 'build.json'), 'utf8'));
const inputs = (c: ReturnType<typeof previewAgain>) => Object.fromEntries(c.inputs.filter(x => x.state !== 'same').map(x => [x.path, x.state + (x.copy ? ', kept' : '')]));
/** The pull of the repeat as the cluster leaves it, and the build taken on. */
const afterPull = async (g: Awaited<ReturnType<typeof system>>, p: BuildPlan) => {
  for (const f of ['pullx.xvg', '8.pull.xtc', '8.pull.edr']) writeFileSync(join(g.base, R, '8.pull', f), readFileSync(join(g.folder, '8.pull', f)));
  return g.b.start(p, { ...ONE, methods: ['hmr+fast+6r'] }, opts(g.base)).done;
};
/** Each finished step's command, whatever the system's own name; its scripts are named by it. */
const commands = (rec: BuildRecord, base: string) => rec.steps.filter(s => s.status === 'done' && s.label !== 'charge check (in a temporary folder)').map(s => [s.label, s.program, s.argv.map(a => a.replaceAll(rec.system.method, 'M').replace(/^.*\/inputs\//, 'inputs/').replace(base, '')), s.stdin]);

describe('built again exactly', () => {
  it('the same arguments, step for step, and the first system as it was', async () => {
    const g = await system(), c = previewAgain(g.b, g.folder);
    expect(c).toMatchObject({ method: 'hmr+fast+6r', unlike: [] });
    expect([inputs(c), c.inputs.map(x => x.path)]).toEqual([{ 'ff/charmm36s-jul2022-prosECCo75.ff': 'by name only' }, ['ff/charmm36s-jul2022-prosECCo75.ff', ...['10.us.1', 'awh_hmr', 'eq_npt', 'eq_nvt', 'hmr_multi', 'minim', 'pull'].map(f => 'inputs/' + f + '.mdp'), 'molecules/saccharides/o111.gro']]);
    expect((await buildAgain(g.b, { folder: g.folder }).done).systems[0]).toMatchObject({ dir: R, status: 'cluster', notes: expect.arrayContaining(['built again exactly, from the record of ' + S]) });
    await afterPull(g, recordOf(g.base).plan);
    const [a, b] = [recordOf(g.base, S), recordOf(g.base)];
    expect(commands(b, g.base)).toEqual(commands(a, g.base));
    // Every input by the same SHA-256.
    const read = (r: BuildRecord) => Object.assign({}, ...r.steps.map(s => Object.fromEntries(Object.entries(s.reads ?? {}).filter(([p]) => !p.startsWith('solutions/')))));
    expect([read(b), stamps(g.base)]).toEqual([read(a), g.was]);
    expect(previewAgain(g.b, g.folder).method).toBe('hmr+fast+6r1');
  }, 60_000);

  it('an input changed or gone: refused until its kept copy is asked for, which also the stages after the pull read', async () => {
    const g = await system(), [nvt, multi] = ['eq_nvt.mdp', 'hmr_multi.mdp'].map(f => join(g.base, 'inputs', f)), then = readFileSync(nvt, 'utf8'), walkers = readFileSync(multi, 'utf8');
    appendFileSync(nvt, 'nsteps = 7\n'); renameSync(multi, multi + '.away');
    expect(inputs(previewAgain(g.b, g.folder))).toMatchObject({ 'inputs/eq_nvt.mdp': 'changed, kept', 'inputs/hmr_multi.mdp': 'gone, kept' });
    expect(() => buildAgain(g.b, { folder: g.folder })).toThrow(/^inputs\/eq_nvt\.mdp changed since, and inputs\/hmr_multi\.mdp is gone: take them from the copies this system kept, or build it beside with the files as they are now$/);
    expect(existsSync(join(g.base, R))).toBe(false);
    const run = await buildAgain(g.b, { folder: g.folder, copies: true }).done, r = recordOf(g.base), own = R + '/inputs/eq_nvt.mdp';
    expect(run.systems[0].notes).toContain('inputs/eq_nvt.mdp is read from the copy kept of the text it had: ' + own);
    const step = r.steps.find(s => s.label === 'grompp 5.eqnvt')!;
    expect([step.argv[2], step.reads![own], r.steps.some(s => 'inputs/eq_nvt.mdp' in (s.reads ?? {}))]).toEqual([join(g.base, own), recordOf(g.base, S).steps.find(s => s.label === 'grompp 5.eqnvt')!.reads!['inputs/eq_nvt.mdp'], false]);
    expect((await afterPull(g, r.plan)).systems[0].status).toBe('cluster');
    const walker = recordOf(g.base).steps.find(s => s.label === 'walker 3: grompp')!;
    expect([walker.argv[2], readFileSync(join(g.base, R, 'inputs/hmr_multi.mdp'), 'utf8'), readFileSync(join(g.base, own), 'utf8')]).toEqual([join(g.base, R, 'inputs/hmr_multi.mdp'), walkers, then]);
    // Compared, the repeat is one made from another text than inputs/ has now; built again itself, it takes its own copies.
    expect(previewChange(g.b, { folder: join(g.base, R), plan: W }).differs.map(d => d.what)).toEqual(['inputs/eq_nvt.mdp', 'inputs/hmr_multi.mdp']);
    expect(inputs(previewAgain(g.b, join(g.base, R)))).toMatchObject({ 'inputs/eq_nvt.mdp': 'changed, kept', 'inputs/hmr_multi.mdp': 'gone, kept' });
    // Changed here, what is done again reads inputs/ as it is now.
    renameSync(multi + '.away', multi);
    await (await changeHere(g.b, { folder: join(g.base, R), plan: W, from: 'nvt' })).done;
    expect(recordOf(g.base).steps.findLast(s => s.label === 'grompp 5.eqnvt')!.argv[2]).toBe(nvt);
  }, 60_000);

  it('a file with no copy, or one input read with two texts: refused; one from a failed repeat goes on with the copies', async () => {
    const g = await system(), gro = join(g.base, 'molecules/saccharides/o111.gro');
    writeFileSync(gro, readFileSync(gro, 'utf8').replace(/^.*/, 'another title'));
    expect(() => buildAgain(g.b, { folder: g.folder, copies: true })).toThrow(/^molecules\/saccharides\/o111\.gro changed since, and no copy of it was kept: it can't be built again exactly · build it beside with the files as they are now$/);
    const h = await system(), file = join(h.folder, 'build.json'), rec = record(h.base);
    rec.steps.find(s => s.label === 'grompp 4.minim')!.reads!['inputs/minim.mdp'] = 'f'.repeat(64);
    writeFileSync(file, JSON.stringify(rec));
    expect(() => buildAgain(h.b, { folder: h.folder, copies: true })).toThrow(/^inputs\/minim\.mdp was read with two texts, which one build can't do/);
    const f = await system(), nvt = join(f.base, 'inputs/eq_nvt.mdp'); appendFileSync(nvt, 'nsteps = 7\n');
    process.env.FAKE_GMX_FATAL = '6.eqnpt.tpr'; let run;
    try { run = await buildAgain(f.b, { folder: f.folder, copies: true }).done; } finally { delete process.env.FAKE_GMX_FATAL; }
    expect(run.systems[0].status).toBe('failed');
    expect((await f.b.retry(run.id, R, 'rebuild').done).systems[0].status).toBe('cluster');
    expect(recordOf(f.base).steps.find(s => s.label === 'grompp 5.eqnvt')!.argv[2]).toBe(join(f.base, R, 'inputs/eq_nvt.mdp'));
  }, 60_000);

  it('what one build can\'t do the same way is said: a value two steps ran with, a window another way; and an older record\'s inputs', async () => {
    const g = await system(), file = join(g.folder, 'build.json'), rec = record(g.base), mdp = rec.steps.find(s => s.label.startsWith('window 3: 9.us.mdp'))!;
    mdp.argv = ['9.us.mdp', '../replaced/3_x/9.us.mdp']; rec.steps.find(s => s.label === 'add salt')!.under = { salt: 0.3 };
    writeFileSync(file, JSON.stringify(rec));
    expect(previewAgain(g.b, g.folder).unlike).toEqual(['salt 0.3 M · 30 NA_s and 30 CL_2s added → 0.15 M', 'window 3: 9.us.mdp: done another way then: write 9.us.mdp ../replaced/3_x/9.us.mdp']);
    writeFileSync(file, JSON.stringify({ ...record(await copied(g.base)), steps: rec.steps.map(({ reads: _r, version: _v, under: _u, ...s }) => s) }));
    expect(inputs(previewAgain(g.b, g.folder))).toMatchObject({ 'inputs/eq_nvt.mdp': 'not recorded', 'molecules/saccharides/o111.gro': 'not recorded' });
    // Not called exact, then: the new system's own notes say which files it can't vouch for.
    expect((await buildAgain(g.b, { folder: g.folder }).done).systems[0].notes).toContainEqual(expect.stringMatching(/^taken as they are now, since what they were then was not recorded: .*inputs\/eq_nvt\.mdp.*molecules\/saccharides\/o111\.gro/));
  }, 60_000);

  it('-maxwarn that steps ran with otherwise is said; a walker rebuilt from its neighbour too, also in the text', async () => {
    const g = await system(), nine = [...EIGHT, { n: 9, at: 3.2, k: 1000 }];
    process.env.FAKE_GMX_FATAL = '3/9.multiwalker.tpr'; process.env.FAKE_GMX_FATAL_ONCE = join(tmp('once'), 'm');
    try { await (await changeHere(g.b, { folder: g.folder, plan: W, from: 'walkers' })).done; } finally { delete process.env.FAKE_GMX_FATAL; delete process.env.FAKE_GMX_FATAL_ONCE; }
    await g.b.start({ ...W, science: { ...W.science, maxwarn: 7, umbrella: { windows: nine, last: 9 } } }, ONE, opts(g.base)).done;
    const c = previewAgain(g.b, g.folder), text = howBuilt(record(g.base), '1.2');
    expect([c.unlike, c.nothing]).toEqual([['walker 3: its start frame was walker 2\'s, after its own failed'], ['-maxwarn 6 → 7']]);
    expect([text.includes('walker 3: 0.8 nm, from walker 2\'s start'), text.includes('walker 4: 1 nm, the pull\'s frame at ')]).toEqual([true, true]);
  }, 60_000);

  it('the pull went on since: the walkers prepared before keep their times, and only a new one has another', async () => {
    const g = await system(), t3 = record(g.base).values!.t3, pullx = join(g.folder, '8.pull/pullx.xvg');
    writeFileSync(pullx, readFileSync(pullx, 'utf8').split('\n').filter(Boolean).map((l, i) => (100000 + 2 * i).toFixed(1) + '\t' + l.split('\t')[1]).join('\n') + '\n');
    await g.b.start({ ...W, science: { ...W.science, walkers: [...W.science.walkers, 3.2] } }, ONE, opts(g.base)).done;
    expect([record(g.base).values!.t3, record(g.base).steps.filter(s => s.label === 'walker 3: its start frame').length]).toEqual([t3, 1]);
    expect(Number(record(g.base).values!.t9)).toBeGreaterThanOrEqual(100000);
  }, 60_000);
});

it('a copy that can\'t be taken: the build fails, and its record still says what it reads from, so going on never reads inputs/ instead', async () => {
  const g = await system(), at = { base: g.base, ifExists: 'continue' as const, onFailure: 'next' as const }, sys = { methods: ['hmr+fast+6r'], saccharides: ['o111'], sequences: [Q], repeats: 0 };
  expect((await g.b.start(W, sys, { ...at, copies: { 'inputs/eq_nvt.mdp': 'nowhere/eq_nvt.mdp' } }).done).systems[0]).toMatchObject({ status: 'failed', error: expect.stringContaining('nowhere/eq_nvt.mdp') });
  expect(recordOf(g.base).from).toEqual({ 'inputs/eq_nvt.mdp': 'solutions/hmr+fast+6r/o111/hhhhhhhh/inputs/eq_nvt.mdp' });
  // The real grompp stops at a file that isn't there; the fake one doesn't, so what is asked of it is read.
  await g.b.start(W, sys, at).done;
  expect(recordOf(g.base).steps.find(s => s.label === 'grompp 5.eqnvt')!.argv).toContain(g.base + '/solutions/hmr+fast+6r/o111/hhhhhhhh/inputs/eq_nvt.mdp');
}, 60_000);

it('a topology edited by hand between two of its steps: said in the check, in the repeat\'s notes and in the text', async () => {
  const g = await system(), top = join(g.base, R, Q + '.top'), said = /^hhhhhhhh\.top was edited after gmx-cypher wrote it, before .*walker 1.* read it$/;
  await buildAgain(g.b, { folder: g.folder }).done;
  appendFileSync(top, '; edited by hand\n');
  await afterPull(g, recordOf(g.base).plan);
  expect(previewAgain(g.b, g.folder).unlike).toEqual([]);
  expect(previewAgain(g.b, join(g.base, R)).unlike).toEqual([expect.stringMatching(said)]);
  expect(howBuilt(recordOf(g.base), '1.2').split('\n').map(l => l.trim())).toContainEqual(expect.stringMatching(said));
  expect((await buildAgain(g.b, { folder: join(g.base, R) }).done).systems[0].notes).toContainEqual(expect.stringMatching(/^not as it was: hhhhhhhh\.top was edited/));
}, 60_000);

describe('how it was built', () => {
  /** The text read back: each command with its answers, and each input with its SHA-256. */
  const back = (t: string) => ({ steps: [...t.matchAll(/^ *\d+\. (.+)\n {5}\w+, in .*\n {5}(?:\$ (.+)|.+)\n(?: {5}answers: (.*)\n)?/gm)].map(m => [m[1], m[2] ?? null, m[3] ?? null]), sums: Object.fromEntries([...t.matchAll(/^ {2}(\S+)\n {4}SHA-256 ([0-9a-f]{64})/gm)].map(m => [m[1], m[2]])) });

  it('read back against the record: every command in order with its answers, every input\'s SHA-256, what was worked out', async () => {
    const { base } = await system(), r = record(base), text = howBuilt(r, '1.2', base, new Date('2026-12-24T10:00:00Z')), t = back(text);
    expect(t.steps.map(x => x[0])).toEqual(r.steps.map(s => s.label));
    const gmx = r.steps.map((s, i) => [s, t.steps[i]] as const).filter(([s]) => s.program === 'gmx' || s.program === 'python');
    for (const [s, x] of gmx) expect(x).toEqual([s.label, [s.program, ...s.argv.map(a => (a.startsWith('/') && a.includes('/inputs/') ? 'BASE/inputs/' + a.split('/').pop() : a))].map(shellQuote).join(' '), s.stdin == null ? null : s.stdin.trim().split('\n').join(' ⏎ ')]);
    expect(t.sums).toEqual(Object.assign({}, ...r.steps.map(s => Object.fromEntries(Object.entries(s.reads ?? {}).filter(([p, h]) => h && !p.startsWith('solutions/'))))));
    for (const words of ['net charge before the salt: 0 e', '30 NA_s and 30 CL_2s', 'walker 3: 0.8 nm, the pull\'s frame at 4180 ps', 'window 3: centre 0.8 nm, k 1000 kJ mol⁻¹ nm⁻², the pull\'s frame at 4200 ps', 'python 3.12.3, PyMOL 3.1.0', 'known by its name only', 'not the same trajectory', 'salt: 0.15 M']) expect(text).toContain(words);
    expect([text.includes(base), text.includes('undefined')]).toEqual([false, false]);
  }, 60_000);

  it('an older record says what it doesn\'t know, and one changed since, what was set aside', async () => {
    const g = await system(), r = record(g.base), old = howBuilt({ ...r, steps: r.steps.map(({ reads: _r, version: _v, under: _u, ...s }) => s) }, '1.2');
    expect(old).toMatch(/what these steps read was not recorded[^]*the values below are what its build\.json has, and may not be what ran/);
    expect(back(old).steps).toEqual(back(howBuilt(r, '1.2')).steps);
    // Failed before its first grompp: no command has the base folder's path, its error does.
    const failed = howBuilt({ ...r, steps: [{ ...r.steps[0], status: 'failed', error: 'no such file: ' + g.base + '/molecules/x.pdb' }] }, '1.2', g.base);
    expect([failed.includes(g.base), failed.includes('failed: no such file: BASE/molecules/x.pdb')]).toEqual([false, true]);
    // A note may name the system's folder on the cluster's storage, which has your name in it too.
    const noted = howBuilt({ ...r, notes: ['qq job 1, running · in /mnt/storage-brno12/home/x/' + S + '/9.us/2'] }, '1.2', g.base);
    expect([noted.includes('home/x'), noted.includes('in BASE/' + S + '/9.us/2')]).toEqual([false, true]);
    put(g.base, '7.awh', ['7.awh.gro']);
    await (await changeHere(g.b, { folder: g.folder, plan: W, from: 'awh' })).done;
    expect(howBuilt(record(g.base), '1.2')).toMatch(/\d{4}-\d\d-\d\d \d\d:\d\d {2}awh again: 7\.awh\/ → replaced\/7\.awh_\d{8}_\d{6}\//);
  }, 60_000);
});

describe('POST /api/build/again and /api/build/how', () => {
  it('the check, the text, and the build; a folder outside or without a record is refused', async () => {
    const base = await prepared(W), s = await apiServer(), folder = join(base, S);
    await s.call('/api/config', { allow: [base], base });
    Object.assign(s.ctx.config, { python: RUNNER + 'test/fake-python.mjs', buildWait: { every: 0.02, max: 2 } });
    expect(await s.call('/api/build/again/check', { folder })).toMatchObject({ status: 200, json: { method: 'hmr+fast+6r', unlike: [] } });
    expect(await s.call('/api/build/how', { folder })).toMatchObject({ status: 200, json: { name: 'how_hmr+fast+6_o111_' + Q + '.txt', text: expect.stringMatching(/^How hmr\+fast\+6 \/ o111 \/ hhhhhhhh was built\n/) } });
    for (const to of ['/api/build/again', '/api/build/again/check', '/api/build/how']) expect([to, (await s.call(to, { folder: '/etc' })).status, (await s.call(to, { folder: join(base, 'solutions') })).status]).toEqual([to, 403, 404]);
    expect(readdirSync(join(base, 'solutions'))).toEqual(['hmr+fast+6']);
    expect(await s.call('/api/build/again', { folder })).toMatchObject({ status: 200, json: { status: 'running', systems: [{ dir: expect.any(String) }] } });
    await expect.poll(async () => (await s.call('/api/build/runs')).json[0].status, { timeout: 30_000 }).not.toBe('running');
    expect(recordOf(base).status).toBe('cluster');
    await s.close();
  }, 60_000);
});
