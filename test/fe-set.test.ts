// A free-energy result as the Matrix's set (8a R3a; matrix/docs/set-format.md): made from the results of a system built
// here with the fake tools (its run inputs and energy files are the fixtures' real ones), written into a test vault's
// inbox, read back and attached by the Matrix's own code. The start frames, targets and mdp files are the build's.
import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { hostname, userInfo } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { NodeBackend } from '../../matrix/scripts/node-backend';
import { getKinds, METHODS } from '../../matrix/src/lib/methods';
import { AREA, metricCell, MIN } from '../../matrix/src/lib/metrics';
import { addColumn } from '../../matrix/src/lib/seq';
import { openSet } from '../../matrix/src/lib/set';
import { LIMITS } from '../../matrix/src/lib/overlap';
import { PMF_RANGE, type PmfNumbers } from '../../matrix/src/lib/correct';
import { samplingPanels } from '../../matrix/src/lib/sampling';
import type { MetricDef, Settings } from '../../matrix/src/lib/types';
import { newVault, reopen, withPmf } from '../../matrix/test/helpers';
import { vaultPmf, vaultRdfs } from '../server/decypher';
import { makeSet, writeSet, type SetAsk } from '../server/feSet';
import { Jobs } from '../server/jobs';
import { startRun, type RunRequest } from '../server/runs';
import { sendToInbox } from '../server/send';
import { Looks } from '../server/stale';
import { openVault } from '../server/vault';
import { changeHere } from '../server/change-system';
import { rerun } from '../server/window-actions';
import { fromRecord, type RecordLike } from '../src/decypher/parse';
import { asPmf, oneGraph, ofVault, PMF_VIEW } from '../src/decypher/pmfGraph';
import { pmfOf, pmfRows, type PmfFiles } from '../src/lib/freeEnergy';
import { held, holds, inTurn, membersOf, namesSomeone, otherThanRun, sendState, type SetView } from '../src/lib/feSet';
import type { Window } from '../src/lib/build/plan';
import type { RunRecord } from '../src/lib/record';
import { apiServer, RUNNER, tmp } from './helpers';
import { attached, setVault } from './set-vault';
import { known, now, plan, prepared, put, record, RUN, S } from './umbrella-system';

const FIX = RUNNER + 'test/fixtures/', NINE: Window[] = Array.from({ length: 9 }, (_, i) => ({ n: i + 1, at: +(0.3 + i * 0.05).toFixed(2), k: 2000 })), PLAN = plan(NINE, ['walkers', 'us'], [0.4, 1.2, 2.0]);
const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex'), text = (p: string) => readFileSync(p, 'utf8'), wham = (n: string) => text(FIX + 'wham/out/' + n);
/** What grompp writes above an mdout, as GROMACS 2025.4 does (the names are invented). */
const HEAD = ['', "\tFile '9.us_mdout.mdp' was generated", '\tBy user: someone (1000)', '\tOn host: node7.example.org', '\tAt date: Thu Dec 10 17:05:15 2026', '', '\tCreated by:', '\t    :-) GROMACS - gmx grompp, 2025.4 (-:', '', '\tExecutable:   /opt/gromacs/bin/gmx', '\tWorking dir:  /home/someone/sims/x', '\tCommand line:', '\t  gmx grompp -f a.mdp'].map(l => ';' + l + '\n').join('') + '\n';

/** The built system, its windows, walkers and AWH run as the cluster leaves them: the fixtures' run inputs, energies and pull forces. */
async function system() {
  const base = await prepared(PLAN), at = (...p: string[]) => join(base, S, ...p);
  for (const w of NINE) { put(base, '9.us/' + w.n, RUN); for (const f of ['.tpr', '_pullf.xvg']) copyFileSync(FIX + 'wham/win0' + (w.n - 1) + '/umbrella' + f, at('9.us', String(w.n), '9.us' + f)); }
  for (const d of ['7.awh', '9.multiwalker/1', '9.multiwalker/2', '9.multiwalker/3']) { copyFileSync(FIX + 'awh/topol.tpr', at(d, d.split('/')[0] + '.tpr')); copyFileSync(FIX + 'awh/awh.edr', at(d, d.split('/')[0] + '.edr')); }
  return { base, at };
}
type Sys = Awaited<ReturnType<typeof system>>;
const windowsAt = (g: Pick<Sys, 'at'>) => NINE.map(w => ({ tpr: g.at('9.us', String(w.n), '9.us.tpr'), pull: g.at('9.us', String(w.n), '9.us_pullf.xvg') }));
/** A finished job's record of set-up's, by its request. */
async function result(g: { base: string }, req: Partial<RunRequest>) {
  const s = await apiServer(), made = await startRun(s.ctx, { inputs: {}, groups: [], options: {}, ...req } as RunRequest, [g.base]), r = await made.record;
  expect(r.status).toBe('done');
  await s.close();
  const path = String(made.job.meta!.record);
  return { path, r: JSON.parse(text(path)) as RunRecord, folder: dirname(path) };
}
const whamOf = (g: Sys, options: RunRequest['options'] = {}) => result(g, { tool: 'wham', windows: windowsAt(g), pull: 'pullf', options: { nBootstrap: '10', ...options } });
const awhOf = (g: Sys, dir: string) => result(g, { tool: 'awh', inputs: { edr: g.at(dir, dir.split('/')[0] + '.edr'), runInput: g.at(dir, dir.split('/')[0] + '.tpr') } });
type Vault = Awaited<ReturnType<typeof setVault>>;
const make = async (t: Vault, base: string, record: string, ask: Partial<SetAsk> = {}) => { const s = await apiServer(); try { return await makeSet(s.ctx, { record, ...ask }, await t.project(), [base], new Looks(1e6)); } finally { await s.close(); } };
const send = async (t: Vault, m: Awaited<ReturnType<typeof make>>) => writeSet(t.v, (await t.project()).project, m);
/** Every file and folder under it, with its size and time: the same before and after means that nothing was written. */
const listing = (d: string) => readdirSync(d, { recursive: true, withFileTypes: true }).map(e => join(e.parentPath, e.name)).sort().map(p => p + ' ' + statSync(p).size + ' ' + statSync(p).mtimeMs);
const words = (m: { set: { notes: string[] } }) => m.set.notes.join('\n');
const mdps = (m: { set: { files: { path: string; role: string; member?: number }[] } }) => m.set.files.filter(f => !/\.xvg$/.test(f.path)).map(f => [f.path, f.role, f.member]);

describe('a set, read back and attached by the Matrix\'s own code (8a R3a)', () => {
  it('an umbrella result: profile, error, histograms, each window with its own mdp', async () => {
    const g = await system(), w = await whamOf(g), t = await setVault(), m = await make(t, g.base, w.path);
    expect(m.set).toMatchObject({ format: 'matrix free-energy set', version: 1, by: 'gmx-cypher 0', kind: 'umbrella', temperature: 300, fields: { group: 'hmr+fast+6', column: 'o111', sequence: 'HHHHHHHH' } });
    expect(m.set.files.map(f => [f.path, f.role, f.errCol ?? f.member])).toEqual([['wham_9.us_profile.xvg', 'pmf', undefined], ['wham_9.us_bsres.xvg', 'error', 3], ['wham_9.us_histo.xvg', 'histograms', undefined], ...NINE.map(w => ['mdp/' + w.n + '.mdp', 'mdp', w.n])]);
    expect(m.set.members).toEqual(NINE.map(w => ({ n: w.n, centre: w.at, k: 2000, start: record(g.base).windows!.find(x => x.window === w.n)!.start, ns: 0.02 })));
    expect(words(m)).toContain('lowest overlap: windows 1 and 2, 0.360');
    const out = await send(t, m);
    expect(out).toMatchObject({ name: 'hmr+fast+6_o111_HHHHHHHH_us', renamed: false, path: expect.stringMatching(/_inbox\/hmr\+fast\+6_o111_HHHHHHHH_us$/) });
    const got = await attached(t.dir, out.name);
    expect(got.sets).toEqual([out.name]);
    // Run 1 is there without a method; the set takes the next free one, of its own method, in the row and column named so.
    expect(got.plan).toEqual([expect.objectContaining({ ok: true, row: 'HHHHHHHH', group: 'hmr+fast+6', col: 'O111', colNew: false, run: 2, type: 'pmf' }), expect.objectContaining({ ok: true, run: 2, type: 'hist' })]);
    expect(got.run).toMatchObject({ kind: 'umbrella', temp: 300, set: { by: 'gmx-cypher 0', members: m.set.members, notes: m.set.notes } });
    expect(got.sampling).toEqual([true]);
    // Every file as it was, by its SHA-256.
    for (const f of ['profile', 'bsres', 'histo']) expect(got.files.get('wham_9.us_' + f + '.xvg')).toBe(sha(wham(f + '.xvg')));
    for (const x of NINE) expect(got.files.get(x.n + '.mdp')).toBe(sha(readFileSync(g.at('9.us', String(x.n), '9.us.mdp'))));
    expect(readdirSync(join(t.dir, dirname(out.path)))).toEqual([]);
  }, 60_000);

  it('an AWH result, with the mdp the build recorded; edited since, with the copy the system kept', async () => {
    const g = await system(), a = await awhOf(g, '7.awh'), t = await setVault(), m = await make(t, g.base, a.path), file = join(g.base, 'inputs/awh_hmr.mdp'), was = readFileSync(file);
    expect(m.name).toBe('hmr+fast+6_o111_HHHHHHHH_awh');
    expect(m.set).toMatchObject({ kind: 'awh', temperature: 300, fields: { time: '0.02 ns' }, members: [{ n: 1, ns: 0.02 }] });
    expect(m.set.files.map(f => [f.path, f.role, f.member])).toEqual([['awh_7.awh_t20.xvg', 'pmf', undefined], ['mdp/awh_hmr.mdp', 'mdp', 1]]);
    writeFileSync(file, was + '; edited since\n');
    const kept = await make(t, g.base, a.path);
    expect(kept.files.get('mdp/awh_hmr.mdp')).toEqual(was);
    const got = await attached(t.dir, (await send(t, kept)).name);
    expect(got.run).toMatchObject({ kind: 'awh', temp: 300, run: 'b', set: { members: [{ n: 1, ns: 0.02 }] } });
    expect(got.files.get('awh_hmr.mdp')).toBe(sha(was));
    expect(got.files.get('awh_7.awh_t20.xvg')).toBe(a.r.outputs.find(o => o.path.endsWith('_t20.xvg'))!.sha256);
  }, 60_000);

  it('a multiwalker result: every walker with its target and start, one mdp for all', async () => {
    const g = await system(), a = await awhOf(g, '9.multiwalker/1'), t = await setVault(), m = await make(t, g.base, a.path);
    // The pull's frame each was cut from is the nearest to its target; its distance is that row's of pullx.xvg.
    const pull = text(g.at('8.pull/pullx.xvg')).trim().split('\n').map(l => l.split('\t').map(Number)), start = (n: number) => pull.find(([at]) => at === Number(record(g.base).values!['t' + n]))![1];
    expect(m.set.members).toEqual([0.4, 1.2, 2].map((target, i) => ({ n: i + 1, target, start: start(i + 1), ns: 0.02 })));
    expect(m.set.members[1].start).toBeCloseTo(1.2, 3);
    expect(mdps(m)).toEqual([['mdp/hmr_multi.mdp', 'mdp', undefined]]);
    const got = await attached(t.dir, (await send(t, m)).name);
    expect(got.run).toMatchObject({ kind: 'multiwalker', temp: 300, set: { members: m.set.members } });
    expect(m.name).toBe('hmr+fast+6_o111_HHHHHHHH_mw');
    // Two walkers prepared with another time step: the one mdp isn't theirs, and the set says so.
    for (const n of [2, 3]) writeFileSync(g.at('9.multiwalker', String(n), '9.multiwalker_mdout.mdp'), 'dt = 0.002\n');
    writeFileSync(g.at('9.multiwalker/1/9.multiwalker_mdout.mdp'), 'dt = 0.004\n'); writeFileSync(join(g.base, 'inputs/hmr_multi.mdp'), 'dt = 0.004\n');
    const at = g.at('build.json'), rec = JSON.parse(text(at)); for (const s of rec.steps) delete s.reads; writeFileSync(at, JSON.stringify(rec)); rmSync(g.at('inputs'), { recursive: true, force: true });
    expect(words(await make(t, g.base, a.path))).toMatch(/^walkers 2 and 3 were run with other settings than this mdp: dt 0\.004, the run input has 0\.002$/m);
  }, 60_000);

  it('a WHAM without histograms or with changed ones: sent without, and said', async () => {
    const g = await system(), w = await whamOf(g), t = await setVault();
    writeFileSync(join(w.folder, 'wham_9.us_histo.xvg'), wham('histo.xvg') + '# changed by hand\n');
    const m = await make(t, g.base, w.path), got = await attached(t.dir, (await send(t, m)).name);
    expect(words(m)).toContain('without the histograms: wham_9.us_histo.xvg changed since its job wrote it');
    expect([got.run.kind, got.run.set!.members.length, got.sampling]).toEqual(['umbrella', 9, []]);
    // The profile itself changed: there is no set.
    writeFileSync(join(w.folder, 'wham_9.us_profile.xvg'), 'x');
    await expect(make(t, g.base, w.path)).rejects.toThrow('wham_9.us_profile.xvg changed since its job wrote it');
  }, 60_000);
});

describe('what a set says and holds', () => {
  it('no file but the xvg headers names the user, the host or a folder; set.json neither', async () => {
    const g = await system(), t = await setVault(), names = [g.base, t.dir, RUNNER, hostname(), 'someone', 'node7'];
    for (const n of [1, 2, 3]) { const f = g.at('9.multiwalker', String(n), '9.multiwalker_mdout.mdp'); writeFileSync(f, HEAD + text(f)); }
    for (const r of [await whamOf(g), await awhOf(g, '7.awh'), await awhOf(g, '9.multiwalker/1')]) {
      const m = await make(t, g.base, r.path), out = await send(t, m), dir = join(t.dir, out.path);
      const all = readdirSync(dir, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => join(e.parentPath, e.name));
      expect(all).toHaveLength(m.set.files.length + 1);
      for (const f of all.filter(f => !f.endsWith('.xvg'))) for (const n of names) expect(text(f), basename(f) + ' names ' + n).not.toContain(n);
    }
  }, 60_000);

  it('a window rerun since: the mdp of the run the PMF is of, and that it is out of date', async () => {
    const g = await system(), w = await whamOf(g), t = await setVault(), was = readFileSync(g.at('9.us/3/9.us.mdp')), { b, run } = await known(g.base, PLAN, { jobsNow: now() });
    await rerun(b, { run, dir: S, window: 3 }, { why: 'values', at: 0.41, k: 1500 });
    const m = await make(t, g.base, w.path);
    expect(m.files.get('mdp/3.mdp')).toEqual(was);
    expect(m.set.members[2]).toEqual({ n: 3, centre: 0.4, k: 2000, ns: 0.02 });
    expect(words(m)).toMatch(/^out of date when it was sent: window 3 rerun \d{4}-\d\d-\d\d \d\d:\d\d, centre 0\.4 → 0\.41 nm, k 2000 → 1500 · not finished yet: window 3$/m);
    // Its folder deleted: the window without its mdp and length, and said.
    rmSync(g.at('9.us/replaced'), { recursive: true });
    const less = await make(t, g.base, w.path);
    expect(less.set.members[2]).toEqual({ n: 3, centre: 0.4, k: 2000 });
    expect(words(less)).toMatch(/^window 3 has no mdp here, and its length isn't known: the run input the PMF was made from is gone$/m);
  }, 60_000);

  it('a system from before the build recorded what it read: the plan\'s file where it agrees with the run, else what grompp wrote', async () => {
    const g = await system(), a = await awhOf(g, '9.multiwalker/1'), t = await setVault(), at = g.at('build.json'), file = join(g.base, 'inputs/hmr_multi.mdp'), mdout = g.at('9.multiwalker/1/9.multiwalker_mdout.mdp');
    const older = JSON.parse(text(at)); for (const s of older.steps) delete s.reads;
    writeFileSync(at, JSON.stringify(older)); rmSync(g.at('inputs'), { recursive: true, force: true });
    writeFileSync(file, text(file) + 'dt = 0.002 ; ps\n'); writeFileSync(mdout, HEAD + '; RUN CONTROL PARAMETERS\ninclude                  =\ndt                       = 0.002\n');
    const same = await make(t, g.base, a.path);
    expect([mdps(same), words(same)]).toEqual([[['mdp/hmr_multi.mdp', 'mdp', undefined]], expect.stringMatching(/^the mdp is inputs\/hmr_multi\.mdp: each of its settings is as in the run input$/m)]);
    writeFileSync(file, text(file).replace(/^dt .*$/m, 'dt = 0.003'));
    const made = await make(t, g.base, a.path);
    expect(mdps(made)).toEqual([['mdp/9.multiwalker_mdout.mdp', 'mdout', undefined]]);
    expect(made.files.get('mdp/9.multiwalker_mdout.mdp')!.toString()).toBe('\n; RUN CONTROL PARAMETERS\ninclude                  =\ndt                       = 0.002\n');
    expect(words(made)).toMatch(/^the mdp is what grompp made of it, 9\.multiwalker_mdout\.mdp, without the lines with the user, host, date, folders and command$/m);
    // The Matrix attaches it in one step: there is no header left to ask about.
    expect((await attached(t.dir, (await send(t, made)).name)).run.setup!.filter(f => f.role === 'mdout')).toHaveLength(1);
    rmSync(mdout);
    expect([mdps(await make(t, g.base, a.path)), words(await make(t, g.base, a.path))]).toEqual([[], expect.stringMatching(/^no mdp: /m)]);
  }, 60_000);

  it('a stage done again since: the mdp that ran is the copy the system kept; the note of what changed names no folder', async () => {
    const g = await system(), [a, mw] = await Promise.all([awhOf(g, '7.awh'), awhOf(g, '9.multiwalker/1')]), t = await setVault(), file = join(g.base, 'inputs/awh_hmr.mdp'), was = [a, mw].map(r => make(t, g.base, r.path)), then = (await Promise.all(was)).map(mdps);
    writeFileSync(file, text(file) + 'include = -I/root/secret-ff\n');
    const { b } = await known(g.base, PLAN, { jobsNow: now() }); await (await changeHere(b, { folder: g.at(), plan: PLAN })).done;
    const moved = (r: { path: string }) => join(g.at('replaced'), readdirSync(g.at('replaced'), { recursive: true }).map(String).find(p => p.endsWith(r.path.split('/').slice(-3).join('/').replace(/^[^/]+/, '')))!), of = async (r: { path: string }) => make(t, g.base, existsSync(r.path) ? r.path : moved(r));
    const now2 = await of(a);
    expect([mdps(now2), mdps(await of(mw))]).toEqual(then);
    expect(now2.files.get('mdp/awh_hmr.mdp')!.toString()).not.toContain('secret');
    expect(words(now2)).toMatch(/^out of date when it was sent: .*include not set → \(left out, it names a folder\)/m);
    expect(words(now2)).not.toContain('secret');
  }, 60_000);

  it('a value that names a folder is left out of a note', async () => {
    const g = await system(), w = await whamOf(g), t = await setVault(), f = g.at('9.us/4/9.us.mdp');
    writeFileSync(f, text(f) + 'include = -I../ff\n'); writeFileSync(g.at('9.us/4/9.us_mdout.mdp'), text(f).replace('-I../ff', '-I/home/realuser/ff'));
    expect(words(await make(t, g.base, w.path))).toMatch(/^window 4 is without its mdp: 9\.us\.mdp isn't the one that ran, include -I\.\.\/ff, the run input has \(left out, it names a folder\)$/m);
  }, 60_000);

  it('a WHAM record from before windows had their numbers: each window\'s number, start and mdp are its folder\'s', async () => {
    const g = await system(), w = await whamOf(g), t = await setVault(), r = JSON.parse(text(w.path)); r.windows.splice(2, 1);
    writeFileSync(w.path, JSON.stringify(r)); const numbered = await make(t, g.base, w.path);
    for (const x of r.windows) delete x.n; writeFileSync(w.path, JSON.stringify(r)); const older = await make(t, g.base, w.path);
    expect(older.set.members.map(m => m.n)).toEqual([1, 2, 4, 5, 6, 7, 8, 9]);
    expect([older.set.members, mdps(older), words(older)]).toEqual([numbered.set.members, mdps(numbered), words(numbered)]);
  }, 60_000);

  it('an mdp that names a folder, the user or the host is left out, with its line', async () => {
    const g = await system(), w = await whamOf(g), t = await setVault(), f = g.at('9.us/4/9.us.mdp');
    writeFileSync(f, text(f) + 'include = -I/home/someone/ff\n');
    const m = await make(t, g.base, w.path), line = text(f).split('\n').length - 1;
    expect(mdps(m).map(x => x[2])).toEqual([1, 2, 3, 5, 6, 7, 8, 9]);
    expect(words(m)).toMatch(new RegExp('^window 4 is without its mdp: line ' + line + ' of 9\\.us\\.mdp names a folder$', 'm'));
    expect(m.set.members[3]).toMatchObject({ centre: 0.45, k: 2000, ns: 0.02 });
  }, 60_000);

  it('the range you gave gmx wham, and a window you left out, are said', async () => {
    const g = await system(), w = await whamOf(g, { min: '0.3', max: '0.7', b: '2' }), t = await setVault(), at = g.at('build.json');
    const rec = JSON.parse(text(at)); rec.plan.science.umbrella.windows.push({ n: 10, at: 0.75, k: 2000 }, { n: 11, at: 0.8, k: 2000 }); rec.plan.science.umbrella.last = 11; rec.whamWithout = [{ window: 10, when: '2026-01-01T00:00:00.000Z' }]; writeFileSync(at, JSON.stringify(rec));
    const n = words(await make(t, g.base, w.path));
    expect(n).toMatch(/^gmx wham was given -b 2, -min 0\.3, -max 0\.7$/m);
    expect(n).toMatch(/^window 10 of the build plan isn't in it: left out by you$/m);
    expect(n).toMatch(/^window 11 of the build plan isn't in it$/m);
  }, 60_000);
});

describe('a system gmx-cypher didn\'t build (T502)', () => {
  /** The nine windows in a folder of their own, with an mdp and, but for window 9, grompp's mdout beside each. */
  async function found() {
    const base = tmp('found'), at = (...p: string[]) => join(base, 'm/o111/cc/9.us', ...p);
    for (const w of NINE) {
      mkdirSync(at(String(w.n)), { recursive: true });
      for (const f of ['.tpr', '_pullf.xvg']) copyFileSync(FIX + 'wham/win0' + (w.n - 1) + '/umbrella' + f, at(String(w.n), 'umbrella' + f));
      const mdp = 'dt = 0.002\nnsteps = 10000\nref-t = 300\npull-coord1-k = 2000\npull-coord1-init = ' + w.at + '\n';
      writeFileSync(at(String(w.n), 'md.mdp'), mdp); if (w.n < 9) writeFileSync(at(String(w.n), 'mdout.mdp'), HEAD + mdp);
    }
    // Another file beside window 2, and window 5's edited since.
    writeFileSync(at('2/nvt.mdp'), 'dt = 0.001\nnsteps = 500\n'); writeFileSync(at('5/md.mdp'), text(at('5/md.mdp')).replace('2000', '3000'));
    const g = { base, at: (...p: string[]) => at(...p.slice(1)) };
    return { ...g, w: await result(g, { tool: 'wham', windows: NINE.map(w => ({ tpr: at(String(w.n), 'umbrella.tpr'), pull: at(String(w.n), 'umbrella_pullf.xvg') })), pull: 'pullf', options: {} }) };
  }
  it('the .mdp beside each run input whose every setting has the value the run had starts ticked; any other doesn\'t, with why', async () => {
    const g = await found(), t = await setVault(), m = await make(t, g.base, g.w.path);
    expect(m.offers!.map(o => [o.name, o.member, o.ticked, o.why])).toEqual([
      ['1/md.mdp', 1, true, 'each of its settings is as in the run input'], ['2/md.mdp', 2, true, expect.any(String)], ['2/nvt.mdp', 2, false, 'dt 0.001, the run input has 0.002 · nsteps 500, the run input has 10000'],
      ['3/md.mdp', 3, true, expect.any(String)], ['4/md.mdp', 4, true, expect.any(String)], ['5/md.mdp', 5, false, 'pull_coord1_k 3000, the run input has 2000'],
      ...[6, 7, 8].map(n => [n + '/md.mdp', n, true, expect.any(String)]), ['9/md.mdp', 9, false, "no mdout.mdp beside it says what the run input was made from"],
    ]);
    expect(mdps(m)).toEqual([1, 2, 3, 4, 6, 7, 8].map(n => ['mdp/' + n + '.mdp', 'mdp', n]));
    // Its fields by the project's folder pattern; the members by their places, with centre and k from the run inputs.
    expect(m.set.fields).toEqual({ group: 'm', column: 'o111', sequence: 'cc' });
    expect(m.set.members[8]).toEqual({ n: 9, centre: 0.7, k: 2000, ns: 0.02 });
    // Ticked and unticked by you: the second of one window goes along as another file.
    const own = await make(t, g.base, g.w.path, { mdp: [g.at('9.us', '2/md.mdp'), g.at('9.us', '2/nvt.mdp'), g.at('9.us', '9/md.mdp')] });
    expect(mdps(own)).toEqual([['mdp/2.mdp', 'mdp', 2], ['mdp/2_nvt.mdp', 'other', undefined], ['mdp/9.mdp', 'mdp', 9]]);
    expect((await attached(t.dir, (await send(t, own)).name)).plan[0]).toMatchObject({ row: 'cc', group: 'm', col: 'O111', run: 1 });
    await expect(make(t, g.base, g.w.path, { mdp: [join(g.base, '../x.mdp')] })).rejects.toThrow('x.mdp is not one of the files beside its run inputs');
  }, 60_000);

  it('walkers with one mdp in the folder above theirs: ticked once for all, only when it fits every one', async () => {
    const base = tmp('walkers'), at = (...p: string[]) => join(base, 'm/o111/cc/9.multiwalker', ...p), mdp = 'dt = 0.002\nref-t = 300\n';
    for (const n of ['1', '2']) { mkdirSync(at(n), { recursive: true }); copyFileSync(FIX + 'awh/topol.tpr', at(n, 'mw.tpr')); copyFileSync(FIX + 'awh/awh.edr', at(n, 'mw.edr')); writeFileSync(at(n, 'mdout.mdp'), HEAD + mdp); }
    writeFileSync(at('hmr_multi.mdp'), mdp); writeFileSync(at('old.mdp'), 'dt = 0.004\n'); writeFileSync(at('mine.mdp'), mdp + 'include = -I/home/someone/ff\n');
    const a = await result({ base }, { tool: 'awh', inputs: { edr: at('1/mw.edr'), runInput: at('1/mw.tpr') } }), t = await setVault(), look = async () => (await make(t, base, a.path));
    expect((await look()).offers!.map(o => [o.name, o.member, o.ticked, o.why, o.out])).toEqual([
      ['hmr_multi.mdp', undefined, true, 'each of its settings is as in the run input', undefined], ['mine.mdp', undefined, false, 'line 3 names a folder', true], ['old.mdp', undefined, false, 'dt 0.004, the run input has 0.002', undefined],
    ]);
    expect(mdps(await look())).toEqual([['mdp/hmr_multi.mdp', 'mdp', undefined]]);
    expect((await look()).set).toMatchObject({ kind: 'multiwalker', members: [{ n: 1, ns: 0.02 }, { n: 2, ns: 0.02 }] });
    await expect(make(t, base, a.path, { mdp: [at('mine.mdp')] })).rejects.toThrow('mine.mdp is not one of the files');
    writeFileSync(at('2/mdout.mdp'), HEAD + mdp.replace('300', '310'));
    expect((await look()).offers![0]).toMatchObject({ ticked: false, why: 'ref_t 300, the run input has 310' });
  }, 60_000);

  it('a walker whose folder is not a number: the set has that one, and says so', async () => {
    const base = tmp('walkers'), at = (...p: string[]) => join(base, 'm/o111/cc/9.multiwalker', ...p), t = await setVault();
    for (const d of ['w1', 'w2', '.']) { mkdirSync(at(d), { recursive: true }); copyFileSync(FIX + 'awh/topol.tpr', at(d, 'mw.tpr')); copyFileSync(FIX + 'awh/awh.edr', at(d, 'mw.edr')); }
    for (const d of ['w1', '.']) {
      const a = await result({ base }, { tool: 'awh', inputs: { edr: at(d, 'mw.edr'), runInput: at(d, 'mw.tpr') } }), m = await make(t, base, a.path);
      expect(m.set).toMatchObject({ kind: 'multiwalker', members: [{ n: 1, ns: 0.02 }], notes: expect.arrayContaining(['only the walker with this run input is in it: its folder is not a number, so the others are not found']) });
    }
  }, 60_000);

  it('without a project pattern that reads its folder: no fields, named by its files', async () => {
    const g = await found(), t = await setVault({ pathPattern: '' }), m = await make(t, g.base, g.w.path);
    expect([m.set.fields, m.name]).toEqual([{}, 'wham_9.us_us']);
    expect((await openSet('x', async p => new Blob([p === 'x/set.json' ? JSON.stringify(m.set) : new Uint8Array(m.files.get(p.slice(2))!)]), getKinds({}))).set.kind).toBe('umbrella');
  }, 60_000);
});

describe('the same system in both apps (the batch\'s acceptance)', () => {
  it('AWH and umbrella: the Matrix\'s tiles and hatched stretches are the free-energy card\'s numbers and the result page\'s marks', async () => {
    const g = await system(), [a, w] = await Promise.all([awhOf(g, '7.awh'), whamOf(g)]), t = await setVault();
    const names: string[] = []; for (const r of [a, w]) names.push((await send(t, await make(t, g.base, r.path))).name);
    const runs = [await attached(t.dir, names[0]), await attached(t.dir, names[1])].map(x => x.run.id), { svc, vault } = await reopen(new NodeBackend(t.dir)), seq = svc.store.seqs.find(q => q.runs.some(r => r.id === runs[0]))!, st = svc.store.settings as Settings;
    const tile = (id: string, def: MetricDef) => { const r = seq.runs.find(x => x.id === id)!, c = metricCell({ ...seq, runs: [r] }, r.sacch, { ...def, kind: r.kind, transform: { kind: 'entropy' } }, { st, skip: null }); return c.kind === 'value' ? c.v.toFixed(2) + ' ' + c.points : JSON.stringify(c); };
    const files = (r: typeof a, name: string, histo: string | null) => pmfOf({ record: r.r, folder: r.folder, name, xvg: text(join(r.folder, name)), histo, problem: null }, LIMITS), here = [files(a, 'awh_7.awh_t20.xvg', null), files(w, 'wham_9.us_profile.xvg', wham('histo.xvg'))];
    const rows = pmfRows(here, { shared: false, set: PMF_RANGE, how: '2kT', temps: {} }).map(r => r.numbers as PmfNumbers);
    expect(runs.map(id => [tile(id, MIN), tile(id, AREA)])).toEqual(rows.map(n => [n.min.toFixed(2) + ' ' + n.points, n.area.toFixed(2) + ' ' + n.points]));
    await svc.loadAnalysis(...seq.extras.map(e => e.id));
    const run = seq.runs.find(r => r.id === runs[1])!, extra = svc.store.seqs.flatMap(q => q.extras).find(e => e.type === 'hist' && e.run === run.run && e.sacch === run.sacch)!, [check] = samplingPanels([{ run, extra, base: { light: '#000', dark: '#fff' } }], { ...st, poorOn: true }, { dark: false, bw: false }).checks;
    expect(check.marks.map(m => [m.word, m.from.toFixed(3), m.to.toFixed(3)])).toEqual(here[1].marks.map(m => [m.word, m.from.toFixed(3), m.to.toFixed(3)]));
    expect(check.marks.length).toBeGreaterThan(0);
    await vault.close();
  }, 60_000);
});

describe('writing it', () => {
  it('a name taken by a folder, by one not finished or by a file is left alone; sent twice, there are two', async () => {
    const g = await system(), w = await whamOf(g), t = await setVault(), m = await make(t, g.base, w.path), { project } = await t.project(), inbox = join(t.dir, project.dir, '_inbox'), N = 'hmr+fast+6_o111_HHHHHHHH_us';
    const names = [(await send(t, m)).name, (await send(t, m)).name];
    mkdirSync(join(inbox, N.toUpperCase() + ' (3).part')); writeFileSync(join(inbox, N + ' (4)'), 'a file');
    names.push((await send(t, m)).name);
    expect(names).toEqual([N, N + ' (2)', N + ' (5)']);
    expect(readdirSync(join(inbox, N.toUpperCase() + ' (3).part'))).toEqual([]);
    expect(readdirSync(inbox).filter(n => n.endsWith('.part'))).toHaveLength(1);
    // Attached, the second one of the two is known to be there.
    await attached(t.dir, N);
    expect((await attached(t.dir, N + ' (2)')).plan[0]).toMatchObject({ ok: false, sameAs: 'Identical to run 2 of HHHHHHHH × O111 (wham_9.us_profile.xvg)' });
  }, 60_000);

  it('a vault that can\'t be written, and a send that stops half-way: .part stays, is said, and the Matrix shows it as not finished', async () => {
    const g = await system(), w = await whamOf(g), t = await setVault(), m = await make(t, g.base, w.path), { project } = await t.project(), root = join(t.dir, project.dir), N = m.name + '.part';
    writeFileSync(join(root, '_inbox'), 'a file, not a folder');
    await expect(send(t, m)).rejects.toThrow('_inbox of ' + project.name + ' can\'t be written');
    rmSync(join(root, '_inbox'));
    // A link would lead a set, or a single file, out of the vault: nothing is written through it (T532).
    const away = tmp('elsewhere'), link = '_inbox of ' + project.name + ' is a link: nothing is written through it, since it can lead out of the vault'; symlinkSync(away, join(root, '_inbox'));
    await expect(send(t, m)).rejects.toThrow(link);
    expect(() => sendToInbox(t.v, project, join(w.folder, 'wham_9.us_profile.xvg'), 'a.xvg', null)).toThrow(link);
    expect(readdirSync(away)).toEqual([]);
    rmSync(join(root, '_inbox'));
    // As a folder that can't be written says it, before a file of the set is there (a test run as root can write anywhere).
    expect(() => writeSet(t.v, project, { ...m, name: 'x'.repeat(300) })).toThrow('_inbox of ' + project.name + ' can\'t be written');
    expect(readdirSync(join(root, '_inbox'))).toEqual([]);
    // The ninth mdp finds a file where its folder should be.
    const files = new Map([...m.files].map(([p, b]) => [p === 'mdp/9.mdp' ? 'mdp/8.mdp/9.mdp' : p, b]));
    expect(() => writeSet(t.v, project, { ...m, files })).toThrow('the set was not finished: ' + project.dir + '/_inbox/' + N + ' stays as it is, and the Matrix shows it as not finished');
    expect(existsSync(join(root, '_inbox', N, 'set.json'))).toBe(false);
    expect(existsSync(join(root, '_inbox', N, 'mdp/8.mdp'))).toBe(true);
    expect((await attached(t.dir, (await send(t, m)).name)).sets).toEqual([m.name + ' (2)', m.name + '.part']);
  }, 60_000);
});

describe('the dialog\'s preview, and the send (8a R3b)', () => {
  /** gmx-cypher's server with this vault and folder: what the dialog asks. */
  async function dialog(t: Vault, base: string, pmfUrl: string | null = null) {
    const s = await apiServer(); s.ctx.config = { ...s.ctx.config, allow: [base], vault: t.dir, pmfUrl };
    const project = (await t.project()).project.id;
    return { look: async (record: string, more: Partial<SetAsk> = {}) => s.call('/api/set', { record, project, ...more }), send: async (id: string) => s.call('/api/set/send', { id }), close: s.close };
  }

  it('the landing it shows is where the Matrix then puts it; nothing is written before send', async () => {
    const g = await system(), t = await setVault(), d = await dialog(t, g.base, 'http://localhost:5173/'), was = listing(t.dir);
    for (const [r, method, run] of [[await whamOf(g), 'umbrella', 2], [await awhOf(g, '7.awh'), 'AWH', 3], [await awhOf(g, '9.multiwalker/1'), 'multiwalker AWH', 4]] as const) {
      // The fake gmx writes one PMF for both AWH results: the walkers' is there already.
      const before = listing(t.dir), { json: l } = await d.look(r.path), twice = run === 4;
      expect(listing(t.dir)).toEqual(before);
      expect(l).toMatchObject({ method, refused: null, taken: false, fields: { group: 'hmr+fast+6', column: 'o111', sequence: 'HHHHHHHH' }, from: 'the folder pattern', lands: { ok: !twice, row: 'HHHHHHHH', rowNew: false, group: 'hmr+fast+6', col: { label: 'O111', isNew: false }, run, same: twice ? [expect.stringContaining('identical to run 3')] : [], problems: [] } });
      expect(l.lands.there[0]).toBe('run 1 AWH (its method is not set)');
      expect(l.files.map((f: { size: number }) => f.size).every((n: number) => n > 0)).toBe(true);
      const { json: sent } = await d.send(l.id), got = await attached(t.dir, sent.name);
      expect(sent).toMatchObject({ name: l.name, link: expect.stringContaining('#/p/'), next: [expect.any(String), expect.any(String), expect.stringContaining('attach set')] });
      expect(got.plan.map(p => [p.row, p.group, p.col, p.run, p.type])).toEqual(l.lands.types.map((type: string) => [l.lands.row, l.lands.group, l.lands.col.label, l.lands.run, type === 'PMF' ? 'pmf' : 'hist']));
      // The PMF's record, in gmx-cypher's own folder of the vault, with each window's centre and k.
      const kept = JSON.parse(text(join(t.dir, sent.record)));
      expect(kept.windows?.map((w: { coord: { init: number; k: number } }) => [w.coord.init, w.coord.k]) ?? null).toEqual(method === 'umbrella' ? NINE.map(w => [w.at, w.k]) : null);
    }
    expect(was.length).toBeLessThan(listing(t.dir).length);
    await d.close();
  }, 60_000);

  it('what is there already, and which run it is; a set still in the inbox', async () => {
    const g = await system(), w = await whamOf(g), t = await setVault(), d = await dialog(t, g.base), first = (await d.look(w.path)).json;
    await d.send(first.id);
    expect((await d.look(w.path)).json).toMatchObject({ name: first.name + ' (2)', taken: true, lands: { ok: true, same: [] } });
    await attached(t.dir, first.name);
    const again = (await d.look(w.path)).json;
    expect(again).toMatchObject({ name: first.name, taken: false, lands: { ok: false, run: 3, problems: [], there: ['run 1 AWH (its method is not set)', 'run 2 umbrella'] } });
    expect(again.lands.same).toEqual(['wham_9.us_profile.xvg: identical to run 2 of HHHHHHHH × O111', 'wham_9.us_histo.xvg: identical to the Histogram on run 2 of HHHHHHHH × O111', 'wham_9.us_bsres.xvg: identical to run 2 of HHHHHHHH × O111', '9 of its 9 mdp files']);
    await d.close();
  }, 60_000);

  it('fields you type: the set says them, its folder is named by them; without a sequence it can\'t be sent', async () => {
    const g = await system(), a = await awhOf(g, '7.awh'), t = await setVault(), d = await dialog(t, g.base);
    const own = (await d.look(a.path, { fields: { group: 'hmr', column: 'XG', sequence: 'WRWYCR' } })).json;
    expect(own).toMatchObject({ name: 'hmr_XG_WRWYCR_awh', fields: { group: 'hmr', column: 'XG', sequence: 'WRWYCR' }, lands: { row: 'WRWYCR', rowNew: true, group: 'hmr', col: { label: 'XG', isNew: true }, run: 1 } });
    expect((await attached(t.dir, (await d.send(own.id)).json.name)).plan[0]).toMatchObject({ row: 'WRWYCR', group: 'hmr', col: 'XG', run: 1 });
    // A row of that sequence in another group: the Matrix makes a second one, which is said.
    expect((await d.look(a.path, { fields: { group: 'fast', column: 'o111', sequence: 'HHHHHHHH' } })).json.lands).toMatchObject({ rowNew: true, twin: { group: 'hmr+fast+6' } });
    // Asked twice at once, one preview is one set.
    const once = (await d.look(a.path, { fields: { group: 'hmr', column: 'XG', sequence: 'MMMMMMMM' } })).json, both = await Promise.all([d.send(once.id), d.send(once.id)]);
    expect(both.map(r => r.status).sort()).toEqual([200, 409]);
    const none = (await d.look(a.path, { fields: { group: '', column: 'o111', sequence: '' } })).json;
    expect(none.lands).toMatchObject({ ok: false, problems: [expect.stringContaining('no row')] });
    expect((await d.send(none.id))).toMatchObject({ status: 409, json: { error: expect.stringContaining('no row') } });
    await d.close();
  }, 60_000);

  it('a method the project doesn\'t have is refused in the Matrix\'s words; so is a preview that is gone', async () => {
    const g = await system(), a = await awhOf(g, '9.multiwalker/1'), t = await setVault({ kinds: METHODS.filter(k => k.k !== 'multiwalker') }), d = await dialog(t, g.base), l = (await d.look(a.path)).json;
    expect(l).toMatchObject({ lands: null, refused: 'Its method is “multiwalker”, which this project’s list of methods doesn’t have' });
    expect(await d.send(l.id)).toMatchObject({ status: 409, json: { error: l.refused } });
    expect(await d.send('gone')).toMatchObject({ status: 409, json: { error: expect.stringContaining('open the dialog again') } });
    expect((await d.look(a.path, { project: 'nope' } as never)).status).toBe(404);
    expect((await d.look(join(g.base, '../x.run.json'))).status).toBeGreaterThanOrEqual(400);
    expect(existsSync(join(t.dir, (await t.project()).project.dir, '_inbox'))).toBe(false);
    await d.close();
  }, 60_000);
});

describe('several at once (8a R4)', () => {
  /** A second system, a copy of the first under another sequence, its record saying so. */
  const second = (g: Sys) => {
    const at = (...p: string[]) => join(g.base, S.replace('hhhhhhhh', 'mmmmmmmm'), ...p);
    cpSync(g.at(), at(), { recursive: true });
    writeFileSync(at('build.json'), text(at('build.json')).replaceAll('hhhhhhhh', 'mmmmmmmm'));
    return { base: g.base, at };
  };
  it('three systems, one with two methods, one sent before: each new, there or out of date, with the runs they get in turn; no run input is read', async () => {
    const g = await system(), two = second(g), t = await setVault(), us = await whamOf(g), awh = await awhOf(g, '7.awh'), other = await whamOf(two), s = await apiServer();
    s.ctx.config = { ...s.ctx.config, allow: [g.base], vault: t.dir };
    const project = (await t.project()).project.id, list = async (...records: string[]) => (await s.call('/api/sets', { sets: records.map(record => ({ record })), project })).json as Record<string, { view: SetView; error?: string }>;
    const l = await list(us.path, awh.path, other.path), views = [us, awh, other].map(r => l[r.path].view);
    expect(views.map(v => [v.name, held(v), v.lands!.row, v.lands!.runs.slice(0, 2), sendState(v).word, sendState(v).on])).toEqual([
      ['hmr+fast+6_o111_HHHHHHHH_us', 'PMF · error · histograms · 9 mdp', 'HHHHHHHH', [2, 3], 'new', true],
      ['hmr+fast+6_o111_HHHHHHHH_awh', 'PMF · 1 mdp', 'HHHHHHHH', [2, 3], 'new', true],
      ['hmr+fast+6_o111_MMMMMMMM_us', 'PMF · error · histograms · 9 mdp', 'MMMMMMMM', [1, 2], 'new', true]]);
    // One after another: the second of a cell gets the run after the first's, unless the first stays here.
    expect(inTurn(views)).toEqual([{ run: 2, rowNew: false, colNew: false }, { run: 3, rowNew: false, colNew: false }, { run: 1, rowNew: true, colNew: false }]);
    expect(inTurn([null, views[1], views[2]])[1]).toMatchObject({ run: 2 });
    // Nothing of it can be sent as it is: the lengths are read when it goes.
    expect([views[0].id, views[0].members[0].ns]).toEqual(['', undefined]);
    // The first two are sent, one after the other, and the Matrix attaches them in that order.
    const names: string[] = [];
    for (const r of [us, awh]) { const { json } = await s.call('/api/set', { record: r.path, project }); expect(json.members[0].ns).toBe(0.02); names.push((await s.call('/api/set/send', { id: json.id })).json.name); }
    expect(sendState((await list(us.path))[us.path].view)).toMatchObject({ word: 'in the inbox', on: false, can: true });
    expect([(await attached(t.dir, names[0])).plan[0].run, (await attached(t.dir, names[1])).plan[0].run]).toEqual([2, 3]);
    rmSync(g.at('9.us/3/9.us.tpr'));
    const again = await list(us.path, awh.path, join(g.base, 'gone.run.json'), other.path);
    expect([us, awh, other].map(r => { const w = sendState(again[r.path].view); return [w.word, w.on, w.can]; })).toEqual([['already there', false, true], ['already there', false, true], ['already there', false, true]]);
    expect(again[join(g.base, 'gone.run.json')]).toEqual({ error: expect.any(String) });
    await s.close();
  }, 90_000);
  it('a system found on disk, by a folder pattern that doesn\'t fit: its names are the overview\'s; a pattern that fits comes first', async () => {
    const g = await system(), a = await awhOf(g, '7.awh'), t = await setVault({ pathPattern: '{seq}' }), known = { group: 'g', column: 'XG', sequence: 'WRWYCR' };
    rmSync(g.at('build.json'));
    expect((await make(t, g.base, a.path)).fields).toEqual({ group: '', column: '', sequence: '' });
    expect(await make(t, g.base, a.path, { known })).toMatchObject({ name: 'g_XG_WRWYCR_awh', fields: known, from: 'the overview' });
    expect((await make(await setVault(), g.base, a.path, { known })).fields).toEqual({ group: 'hmr+fast+6', column: 'o111', sequence: 'hhhhhhhh' });
  }, 60_000);
  it('what is said of one: refused, without a row, out of date', () => {
    const v = { name: 'a_us', taken: false, stale: null, refused: null, notes: [], lands: { ok: true, problems: [], same: [] } } as unknown as SetView;
    expect(sendState({ ...v, refused: 'not in its list', lands: null })).toEqual({ level: 'error', word: 'can\'t be sent', why: 'not in its list', on: false, can: false });
    expect(sendState({ ...v, lands: { ...v.lands!, ok: false, problems: ['no row'] } })).toMatchObject({ word: 'can\'t be sent', why: 'no row', can: false });
    expect(sendState({ ...v, stale: 'out of date', notes: ['out of date when it was sent: window 3 was rerun'] })).toEqual({ level: 'warning', word: 'out of date', why: 'window 3 was rerun', on: false, can: true });
    expect(held({ files: [{ path: 'a', role: 'pmf', size: 1 }, { path: 'b', role: 'mdout', size: 1 }, { path: 'c', role: 'other', size: 1 }] })).toBe('PMF · 2 mdp');
    expect(held({ files: [{ path: 'a', role: 'pmf', size: 1 }] })).toBe('PMF · no mdp');
  });
});

describe('a PMF of the vault in compare (question 3)', () => {
  it('a file written from the largest x to the smallest is drawn as the same file the other way round', async () => {
    const rows = wham('profile.xvg').split('\n').filter(l => /^\s*[-\d]/.test(l)), dir = tmp('vault'), { svc, vault } = await newVault(new NodeBackend(dir)), c = addColumn(svc.store, 'o111', 'O111 core');
    const add = (store: typeof c.store, name: string, lines: string[]) => withPmf(store, { name, col: c.col.k, file: name + '.xvg', bytes: Buffer.from(lines.join('\n') + '\n'), group: 'g' });
    const one = add(c.store, 'AAAA', rows), two = add(one.store, 'CCCC', [...rows].reverse()); svc.commit(two.store, new Map([...one.uploads, ...two.uploads])); await svc.close(); await vault.close();
    const v = await openVault(dir), p = (await vaultRdfs(v, new Jobs(join(tmp('home'), 'jobs')))).projects[0], [up, down] = await Promise.all(['AAAA', 'CCCC'].map(n => { const r = p.rows.find(x => x.name === n)!; return vaultPmf(v, p.id, r.id, r.rdfs[0].id); }));
    expect([down.x, down.y]).toEqual([up.x, up.y]);
    expect(up.x[0]).toBeLessThan(up.x[9]);
  }, 60_000);
  it('the same curve, numbers, temperature and marks\' ranges as its result here, and the band the Matrix draws; nothing is written', async () => {
    const g = await system(), w = await whamOf(g), t = await setVault(), out = await send(t, await make(t, g.base, w.path));
    await attached(t.dir, out.name);
    const v = await openVault(t.dir), before = listing(t.dir), jobs = new Jobs(join(tmp('home'), 'jobs')), list = (await vaultRdfs(v, jobs)).projects[0], row = list.rows.find(r => r.name === 'HHHHHHHH')!;
    // The one that was there says no method, so none is said; the set's has its own.
    expect(row.rdfs.map(a => [a.column, a.slot, a.pmf])).toEqual([['O111', 'a', { method: null, temp: 310.15, band: false }], ['O111', 'b', { method: 'umbrella', temp: 300, band: true }]]);
    const got = await vaultPmf(v, list.id, row.id, row.rdfs[1].id), a = ofVault('v', row.name + ' × O111', 'b', 'vault', got), numbers = (xvg: string) => xvg.split('\n').filter(l => /^\s*[-\d]/.test(l)).map(l => l.trim().split(/\s+/).map(Number));
    expect(got).toMatchObject({ kind: 'umbrella', method: 'umbrella', temp: 300, band: 'σ, 10 bootstraps', centres: NINE.map(x => x.at), notes: [] });
    expect([a.x, a.sels[0].y]).toEqual([0, 1].map(k => numbers(wham('profile.xvg')).map(l => l[k])));
    expect(a.sels[0].err).toEqual(numbers(wham('bsres.xvg')).map(l => +l[2].toFixed(4)));
    // Beside the job's own, over the ranges compare gives an umbrella PMF: the same numbers.
    const files = { record: w.r, folder: w.folder, name: 'wham_9.us_profile.xvg', xvg: wham('profile.xvg'), histo: wham('histo.xvg'), problem: null } as PmfFiles;
    const here = asPmf(fromRecord({ id: 'j', kind: 'job', title: 'wham', label: 'wham', source: 'job', record: w.r as unknown as RecordLike, xvg: files.xvg!, struct: null, structNote: '' }), files, LIMITS);
    const both = oneGraph(a, [a, here], ['PMF'], { ...PMF_VIEW, how: '2kT' }, PMF_RANGE, []).pmf!.rows;
    const said = both.map(({ numbers: n, temp, range }) => ('error' in n ? n.error : [n.min.toFixed(3), n.at.toFixed(3), n.area.toFixed(3), n.points, temp, range]));
    // -4.3247 by hand from the file: y + 2kT ln r over 0.25 to 0.7 nm, its last 16 of 164 points at 0.
    expect(said[0]).toEqual(['-4.325', '0.276', expect.any(String), 164, 300, "from 0.25 nm to the last window's centre, 0.7 nm"]);
    expect(said[1]).toEqual(said[0]);
    expect(listing(t.dir)).toEqual(before);
    await expect(vaultPmf(v, list.id, row.id, 'no-such-run')).rejects.toThrow('no longer in the vault');
    rmSync(join(t.dir, '.matrix/cache'), { recursive: true, force: true });
    for (const f of listing(t.dir)) if (/profile\.xvg /.test(f)) rmSync(f.split(' ')[0]);
    await expect(vaultPmf(v, list.id, row.id, row.rdfs[1].id)).rejects.toThrow(/profile\.xvg can't be read in the vault/);
  }, 60_000);

  it('what the Matrix says of one: a range typed there, an error that isn\'t its own', () => {
    const p = { kind: 'awh', method: 'AWH · not set', temp: 310.15, x: [0.3, 0.4, 0.5], y: [1, 0, 2], sd: null, band: null, centres: [], notes: ['the Matrix takes its numbers over 0.3 to 0.4 nm'], file: 'awh.xvg' };
    expect(ofVault('v', 'M × O111', 'a', 'vault · p', p)).toMatchObject({ label: 'M × O111 · a', sub: 'vault · p · AWH · not set · 310.15 K · the Matrix takes its numbers over 0.3 to 0.4 nm', pmf: { kind: 'other', band: 'none', temp: 310.15, tempFrom: 'the Matrix' } });
  });
});

describe('the rules, one by one', () => {
  it('members: no centre for a coordinate that isn\'t in nm or that moves, no length without an end; nothing unknown is written', () => {
    const coord = { type: 'umbrella', geometry: 'distance', start: false, init: 0.3, rate: 0, k: 2000 }, dump = { dt: 0.002, nsteps: 10000, tinit: 500 };
    expect(membersOf([{ n: 1, dump, coord }], 'nm')).toEqual([{ n: 1, centre: 0.3, k: 2000, ns: 0.02 }]);
    expect(membersOf([{ n: 1, dump, coord }], 'deg')).toEqual([{ n: 1, ns: 0.02 }]);
    expect(membersOf([{ n: 1, dump: { ...dump, nsteps: -1 }, coord: { ...coord, rate: 0.01 } }, { n: 2, dump: null, coord: null, target: NaN }], 'nm')).toEqual([{ n: 1 }, { n: 2 }]);
  });
  it('a line that names someone: a folder, the user or a host as a word; not GROMACS\'s own example, a unit or a path below here', () => {
    const who = ['ann', 'pc12'];
    expect(['define = -DPOSRES', 'k = 1000 ; kJ/mol/nm^2', '; e.g.: -I/home/joe/doe -I/home/mary/roe', '; annealing = no', 'include = -I../ff', '; 1/2/3', '; https://manual.gromacs.org/current/x', '; ~2/3 of it'].map(l => namesSomeone(l, who))).toEqual(Array(8).fill(null));
    expect(['include = -I~bob/ff', 'include = -I//scratch/bob/ff', '; ~bob//ff'].map(l => namesSomeone(l, who))).toEqual(Array(3).fill('line 1 names a folder'));
    expect(['x = 1\ninclude = -I/home/bob/ff', 'define = ; ~/ff/x', '; by Ann', '; on pc12.example.org'].map(l => namesSomeone(l, who))).toEqual(['line 2 names a folder', 'line 1 names a folder', 'line 1 names the user or a host', 'line 1 names the user or a host']);
    expect(namesSomeone('; by ' + userInfo().username + 'x', [userInfo().username])).toBeNull();
  });
  it('an mdp against its run: as grompp wrote it, a number as a number; a key grompp didn\'t print was not read', () => {
    expect(otherThanRun('ref_t = 300 300\ngen-vel = yes\nnstxtcout = 5', 'ref-t = 300  300\ngen_vel = yes')).toEqual([]);
    expect(otherThanRun('dt = 0.0040 ; ps', 'dt = 0.004')).toEqual([]);
    expect(otherThanRun('dt = 0.002\nnsteps = 5', 'dt = 0.004\nnsteps = 5', { dt: 0.004, nsteps: 6, refT: [300] })).toEqual(['dt 0.002, the run input has 0.004', 'nsteps 5, the run input has 6']);
    // A window that starts where its frame is: grompp added that distance to its centre.
    expect(otherThanRun('pull-coord1-init = 0', 'pull-coord1-init = 0', { pull: { type: 'umbrella', geometry: 'distance', start: true, init: 0.41, rate: 0, k: 1000 } })).toEqual([]);
  });
  it('what a set holds, line by line', () => {
    const mdp = (n: number) => ({ path: 'mdp/' + n + '.mdp', role: 'mdp', size: 100, member: n }), view = { temperature: 300, tempFrom: "the WHAM job's -temp", kind: 'umbrella', size: 900, members: [{ n: 1, centre: 0.3, k: 2000, start: 0.3, ns: 500 }, { n: 2, centre: 0.4, k: 2000, ns: 500 }] };
    expect(holds({ ...view, files: [{ path: 'p.xvg', role: 'pmf', size: 10 }, { path: 'b.xvg', role: 'error', size: 20 }, { path: 'h.xvg', role: 'histograms', size: 30 }, mdp(1), mdp(2)] })).toEqual([
      ['PMF', 'p.xvg', "300 K, the WHAM job's -temp", 10], ['error', 'b.xvg', 'one standard deviation, by its bootstraps', 20], ['histograms', 'h.xvg', '2 windows', 30],
      ['setup', 'mdp/1.mdp … 2.mdp', '2 files, one per window', 200], ['windows', 'in set.json', '2 × 500 ns · centre and k of each · start of 1', 900],
    ]);
    expect(holds({ ...view, members: [1, 2, 3].map(n => ({ n })), files: [{ path: 'p.xvg', role: 'pmf', size: 10 }, mdp(1), mdp(3)] })[3]).toEqual(['setup', 'mdp/1.mdp … 3.mdp', '2 files, for 2 of the 3 windows', 200]);
    expect(holds({ ...view, files: [{ path: 'p.xvg', role: 'pmf', size: 10 }, mdp(2)] })[3]).toEqual(['setup', 'mdp/2.mdp', 'of window 2 alone', 100]);
    expect(holds({ ...view, files: [{ path: 'p.xvg', role: 'pmf', size: 10 }, mdp(1), { path: 'mdp/1_b.mdp', role: 'other', size: 1 }] })[3][2]).toBe('2 files, for 1 of the 2 windows');
    const walkers = { ...view, kind: 'multiwalker', tempFrom: 'the run input', members: [{ n: 1, target: 0.4, ns: 500 }, { n: 2, target: 1, ns: 200 }] };
    expect(holds({ ...walkers, files: [{ path: 'a.xvg', role: 'pmf', size: 10 }, { path: 'mdp/m_mdout.mdp', role: 'mdout', size: 5 }] }).slice(1)).toEqual([
      ['error', '', 'none: gmx awh gives none', null], ['setup', 'mdp/m_mdout.mdp', 'one for all 2 walkers', 5], ['walkers', 'in set.json', '200 to 500 ns · target of each', 900],
    ]);
    expect(holds({ ...view, kind: 'awh', members: [{ n: 1 }], files: [{ path: 'a.xvg', role: 'pmf', size: 10 }] }).slice(1)).toEqual([['error', '', 'none: gmx awh gives none', null], ['setup', '', 'no mdp file', null], ['length', 'in set.json', 'its length is not known', 900]]);
    expect(holds({ ...view, files: [{ path: 'p.xvg', role: 'pmf', size: 10 }] }).slice(1, 3)).toEqual([['error', '', 'none: a WHAM job with bootstraps has one', null], ['histograms', '', 'none', null]]);
  });
  it('the folder is named with the project\'s own short name', async () => {
    const g = await system(), a = await awhOf(g, '7.awh'), t = await setVault({ kinds: METHODS.map(k => (k.k === 'awh' ? { ...k, short: 'My/AWH--2' } : k)) });
    expect((await make(t, g.base, a.path)).name).toBe('hmr+fast+6_o111_HHHHHHHH_my_awh-2');
  }, 60_000);
});
