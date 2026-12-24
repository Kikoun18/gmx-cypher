// A finished system changed (8c R3): built beside it, or in its own folder, where what the change replaces moves to
// replaced/ first; a stage done again without a change; and a failed system rebuilt. What came before the first step the
// change touches stays as it was, by SHA-256 and time; nothing moves while a job waits or runs, as qq says at that very
// moment. Fake tools; what a run left, and the results, are constructed.
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { umbrellaRows } from '../server/build-report';
import { buildBeside, changeHere, previewChange, rebuild } from '../server/change-system';
import { goes } from '../server/set-aside';
import { takeOut, Unanswered } from '../server/window-actions';
import type { BuildPlan, Science, StageId } from '../src/lib/build/plan';
import { asideText, besideName, offNeeded } from '../src/lib/build/compare';
import { tmp } from './helpers';
import { builder, copied, EIGHT, known, now, ONE, opts, plan, prepared, put, record, RUN, S, stamps } from './umbrella-system';

const W = plan(EIGHT, ['walkers', 'us']), Q = 'hhhhhhhh', REPLACED = /^replaced\/(sb|4\.minim|5\.eqnvt|6\.eqnpt|7\.awh|8\.pull|9\.multiwalker|9\.us)_\d{8}_\d{6}\//;
const sci = (x: Partial<Science>, p = W): BuildPlan => ({ ...p, science: { ...p.science, ...x } });
const NINE = sci({ walkers: [...W.science.walkers, 3.2] });
const off = (id: StageId, p = W): BuildPlan => ({ ...p, stages: p.stages.map(s => (s.id === id ? { ...s, on: false } : s)) });
const write = (base: string, f: string, text = 'constructed\n') => { mkdirSync(dirname(join(base, S, f)), { recursive: true }); writeFileSync(join(base, S, f), text); };
beforeAll(async () => { await prepared(W); }, 60_000);
afterEach(() => { for (const k of ['FAKE_GMX_FATAL', 'FAKE_QQ_LOG']) delete process.env[k]; });

/** A system the cluster is done with, but for `not`: awh, the walkers and the windows ran; an RDF of awh's in its own folder, an energy beside the pull. */
async function finished(more: Parameters<typeof known>[2] = {}) {
  const base = await prepared(W);
  put(base, '7.awh', ['7.awh.gro', '7.awh.xtc', '7.awh.edr']); put(base, '8.pull', ['8.pull.gro']);
  for (const w of EIGHT) { put(base, '9.us/' + w.n, RUN); put(base, '9.multiwalker/' + w.n, ['9.multiwalker.gro', '9.multiwalker.edr']); }
  for (const f of ['7.awh/rdf/rdf_7.awh.xvg', '7.awh/rdf/rdf_7.awh.run.json', '9.us/wham/profile.xvg']) write(base, f);
  write(base, '8.pull/8.pull.xvg'); write(base, '8.pull/8.pull.run.json', JSON.stringify({ outputs: [{ kind: 'xvg', path: '/elsewhere/8.pull.xvg' }] })); write(base, '9.us/wham/wham.run.json', '{}');
  const { b, run } = await known(base, W, { jobsNow: now(), ...more });
  return { base, b, run, folder: join(base, S), was: stamps(base), had: record(base) };
}
const RESULTS = /^(7\.awh\/rdf\/|8\.pull\/8\.pull\.(xvg|run\.json)$|9\.us\/wham\/)/;
/** What isn't as it was: gone from its place, or another file there; build.json, and what replaced/ got, aside. */
const touched = (base: string, was: Record<string, string>) => { const is = stamps(base); return Object.keys(was).filter(p => p !== 'build.json' && is[p] !== was[p]); };
/** Where each file went: the same SHA-256 and time, in replaced/. */
const moved = (base: string, was: Record<string, string>) => { const is = Object.entries(stamps(base)).filter(([p]) => REPLACED.test(p)); return is.map(([p, h]) => [p, Object.entries(was).some(([, x]) => x === h)] as const).filter(([, same]) => !same).map(([p]) => p); };
const folders = (paths: string[]) => [...new Set(paths.map(p => (p.includes('/') ? p.split('/')[0] : 'sb')))].sort();

describe('beside', () => {
  it('a system with the change, under a name made from it; the one it came from is the same by SHA-256 and time', async () => {
    const { base, b, folder, was } = await finished(), asked = sci({ salt: 0.3 });
    expect(previewChange(b, { folder, plan: asked }).beside).toBe('hmr+fast+6_salt0.3');
    const run = await buildBeside(b, { folder, plan: asked, method: 'hmr+fast+6_salt0.3' }).done, root = join(base, 'solutions/hmr+fast+6_salt0.3/o111/' + Q);
    expect(run.systems[0]).toMatchObject({ dir: 'solutions/hmr+fast+6_salt0.3/o111/' + Q, status: 'cluster', notes: expect.arrayContaining(['waits for its pull: 8.pull/pullx.xvg']) });
    expect(JSON.parse(readFileSync(join(root, 'build.json'), 'utf8')).plan.science.salt).toBe(0.3);
    expect(stamps(base)).toEqual(was);
    expect(previewChange(b, { folder, plan: asked }).beside).toBe('hmr+fast+6_salt0.3_2');
  }, 60_000);
  it.each([
    ['hmr+6_salt0.3', /turns fast off/], ['fast+6', /turns hmr off/], ['hmr+fast+6r', /is the name of an exact repeat of hmr\+fast\+6/], ['hmr+fast+6r2', /exact repeat/], ['hmr+fast+6', /exists already: choose another name/], ['../hmr+fast', /a method is letters/], ['', /a method is letters/],
  ])('the name %j is refused', async (method, words) => {
    const { base, b, folder, was } = await finished();
    expect(() => buildBeside(b, { folder, plan: sci({ salt: 0.3 }), method })).toThrow(words);
    expect([stamps(base), readdirSync(join(base, 'solutions'))]).toEqual([was, ['hmr+fast+6']]);
  }, 60_000);
  it('a plan that has a stage off which a new system needs is refused, and nothing is made', async () => {
    const { base, b, folder, was } = await finished();
    expect(() => buildBeside(b, { folder, plan: off('npt', sci({ salt: 0.3 })), method: 'hmr+fast+6_x' })).toThrow('the plan has npt off, which awh needs in a new system: turn it on');
    // awh is no way to anything else.
    expect(offNeeded(off('awh'))).toBe(null);
    expect([stamps(base), readdirSync(join(base, 'solutions'))]).toEqual([was, ['hmr+fast+6']]);
  }, 60_000);
  it('names from what differs: a value, the walkers, an mdp by its stage, a file, at most three', () => {
    const d = (what: string, was: string, now: string, step = 'nvt: grompp 5.eqnvt') => ({ what, was, now, step }), name = (...x: ReturnType<typeof d>[]) => besideName('m', x, () => false);
    expect([name(d('salt', '0.15 M · 30 NA_s and 30 CL_2s added', '0.3 M')), name(d('walkers', '8: 0.4 nm', '9: 0.4 nm')), name(d('inputs/eq_nvt.mdp', '', 'edited since · dt 0.002 → 0.004')), name(d('force field', 'a', 'other')), name(d('molecules/saccharides/o111.gro', '', 'edited since'))])
      .toEqual(['m_salt0.3', 'm_9walkers', 'm_nvt', 'm_forcefield', 'm_o111']);
    expect(name(d('salt', '', '0.3 M'), d('box', '', '8 nm'), d('walkers', '', '9: 1 nm'), d('ion charge', '', '1 e'))).toBe('m_salt0.3_box8_9walkers');
  });
});

describe('here', () => {
  it('the salt: steps 1 to 12 stay, the rest and every stage move to replaced/, the results stay, and the build goes on to its new pull', async () => {
    const { base, b, folder, was, had } = await finished(), asked = sci({ salt: 0.3 }), before = previewChange(b, { folder, plan: asked });
    const run = await (await changeHere(b, { folder, plan: asked })).done, rec = record(base), is = stamps(base);
    // Each file is where it was, or in replaced/, the same by SHA-256 and time; the results are where they were.
    expect(moved(base, was)).toEqual([]);
    expect(folders(touched(base, was))).toEqual(['4.minim', '5.eqnvt', '6.eqnpt', '7.awh', '8.pull', '9.multiwalker', '9.us', 'sb', 'visualization']);
    for (const f of ['pre.gro', '01.conf.gro', Q + '.itp', 'o111.gro', 'inputs/minim.mdp', ...Object.keys(was).filter(p => RESULTS.test(p))]) expect([f, is[f]]).toEqual([f, was[f]]);
    expect(Object.keys(is).filter(p => REPLACED.test(p)).length).toBe(before.stages.reduce((n, s) => n + s.files, 0));
    expect(Object.keys(is).filter(p => /^replaced\/4\.minim_\d+_\d+\/visualization\/4\.potE_minim\.xvg$/.test(p))).toHaveLength(1);
    // The record as it was is beside them; the one now has the plan that ran, the steps done now, and where things went.
    const copy = readdirSync(join(folder, 'replaced')).find(f => f.startsWith('build_'))!;
    expect(JSON.parse(readFileSync(join(folder, 'replaced', copy), 'utf8'))).toEqual(had);
    expect(run.systems[0]).toMatchObject({ status: 'cluster', notes: expect.arrayContaining(['waits for its pull: 8.pull/pullx.xvg', expect.stringMatching(/^changed \d{4}-\d\d-\d\d \d\d:\d\d \(salt 0\.15 M · 30 NA_s and 30 CL_2s added → 0\.3 M\): what it replaces is in replaced\//)]) });
    expect(run.systems[0].notes.filter(n => n.startsWith('not applied'))).toEqual([]);
    expect(rec.plan.science.salt).toBe(0.3);
    expect(rec.replacing).toBeUndefined();
    expect(rec.moved!.map(m => [m.stage, m.from.slice(S.length + 1)])).toEqual([['sb', ''], ['min', '4.minim'], ['nvt', '5.eqnvt'], ['npt', '6.eqnpt'], ['awh', '7.awh'], ['pull', '8.pull'], ['walkers', '9.multiwalker'], ['us', '9.us']]);
    for (const [p, f] of Object.entries(rec.files)) if (p.startsWith(S + '/')) expect([p, is[p.slice(S.length + 1)]?.split(' ')[0]]).toEqual([p, f.sha256]);
    expect(rec.steps.filter(s => s.stage === 'sb').map(s => s.i).sort((x, y) => x - y)).toEqual([...Array(21).keys()]);
    expect(rec.steps.some(s => s.stage === 'walkers' || s.stage === 'us')).toBe(false);
    expect(run.systems[0].submit.map(l => l.split('/').at(-2))).toEqual(['7.awh', '8.pull']);
    expect(Object.keys(rec.values ?? {}).filter(k => /^[tu]\d/.test(k))).toEqual([]);
    expect(b.get(had.build)!.systems[0].wentOn).toBe(run.id);
    // The new pull ran: go on prepares the walkers and the windows, beside the old results.
    writeFileSync(join(folder, '8.pull/pullx.xvg'), Array.from({ length: 15001 }, (_, i) => (2 * i).toFixed(1) + '\t' + (0.4 + (3.27 - 0.4) * i / 15000).toFixed(4)).join('\n') + '\n'); put(base, '8.pull', ['8.pull.xtc']);
    const on = await b.goOn(run.id, S).done;
    expect([on.systems[0].error, on.systems[0].status, existsSync(join(folder, '9.us/8/9.us.tpr')), existsSync(join(folder, '9.multiwalker/8/9.multiwalker.tpr'))]).toEqual([undefined, 'cluster', true, true]);
    expect(previewChange(b, { folder, plan: asked }).word).toBe('as the plan');
  }, 60_000);

  it('awh\'s mdp: awh alone; the pull, the walkers, the windows and everything before stay', async () => {
    const { base, b, folder, was } = await finished();
    appendFileSync(join(base, 'inputs/awh.mdp'), 'nsteps = 7\n'); appendFileSync(join(base, 'inputs/awh_hmr.mdp'), 'nsteps = 7\n');
    const run = await (await changeHere(b, { folder, plan: W })).done;
    expect([run.systems[0].status, folders(touched(base, was)), moved(base, was)]).toEqual(['cluster', ['7.awh'], []]);
    expect(existsSync(join(folder, '7.awh/7.awh.tpr'))).toBe(true);
    expect(run.systems[0].submit.filter(l => l.includes('/7.awh/'))).toHaveLength(1);
    expect(previewChange(b, { folder, plan: W }).word).toBe('as the plan');
  }, 60_000);

  it('nvt again without a change: nvt and what comes of it, by the system\'s own plan, whatever plan is open', async () => {
    const { base, b, folder, was } = await finished(), asked = sci({ salt: 0.3 }), c = previewChange(b, { folder, plan: W, from: 'nvt' });
    expect(c.stages.map(s => s.fate)).toEqual(['stays', 'stays', 'again', 'again', 'submit', 'submit', 'after', 'after']);
    // What the open plan has isn't applied, so it isn't listed; an input edited for a stage that stays is, and said.
    appendFileSync(join(base, 'inputs/minim.mdp'), 'nsteps = 7\n');
    const d = previewChange(b, { folder, plan: asked, from: 'nvt' });
    expect([d.differs.map(x => x.what), d.stages[1]]).toEqual([['inputs/minim.mdp'], expect.objectContaining({ stage: 'min', fate: 'stays', why: 'what differs in it isn\'t applied' })]);
    const run = await (await changeHere(b, { folder, plan: asked, from: 'nvt' })).done;
    expect([run.systems[0].status, folders(touched(base, was)), moved(base, was)]).toEqual(['cluster', ['5.eqnvt', '6.eqnpt', '7.awh', '8.pull', '9.multiwalker', '9.us'], []]);
    expect([record(base).plan, record(base).moved![0].why]).toEqual([W, 'nvt again']);
  }, 60_000);

  it('nine walkers: their script is another file that names nine, the old one stays; the windows aren\'t touched', async () => {
    const { base, b, folder, was } = await finished(), old = join(base, 'scripts/awh_multi/hmr+fast+6_awh_multi_' + Q + '.sh'), eight = readFileSync(old, 'utf8');
    const run = await (await changeHere(b, { folder, plan: NINE })).done, name = 'hmr+fast+6_awh_multi_' + Q + '_9walkers.sh';
    expect([run.systems[0].status, folders(touched(base, was)), moved(base, was), readFileSync(old, 'utf8')]).toEqual(['cluster', ['9.multiwalker'], [], eight]);
    expect(readFileSync(join(base, 'scripts/awh_multi', name), 'utf8')).toContain(' -multidir 1 2 3 4 5 6 7 8 9 ');
    expect(run.systems[0].submit.filter(l => l.includes('/9.multiwalker/'))).toEqual(['qq submit -q gpu ' + S + '/9.multiwalker/' + name]);
    expect(readdirSync(join(folder, '9.multiwalker')).filter(f => f.endsWith('.sh'))).toEqual([name]);
    expect(previewChange(b, { folder, plan: NINE }).word).toBe('as the plan');
    // Continued, nothing is left; and back to eight, the first script is used again.
    expect((await b.start(NINE, ONE, opts(base)).done).systems[0].notes).toContain('every step was done before');
    expect(previewChange(b, { folder, plan: W }).nothing).toEqual([]);
  }, 60_000);

  it('a plan with awh off: awh stays, and the pull isn\'t made again for it; windows that differ have their own card', async () => {
    const { base, b, folder, was } = await finished(), k = EIGHT.map(w => (w.n === 3 ? { ...w, k: 2000 } : w));
    const run = await (await changeHere(b, { folder, plan: off('awh', sci({ umbrella: { windows: k, last: 9 }, walkers: NINE.science.walkers })) })).done;
    expect([run.systems[0].error, folders(touched(base, was)), record(base).plan.science.umbrella.windows[2].k]).toEqual([undefined, ['9.multiwalker'], 1000]);
  }, 60_000);

  it('awh again in a system whose last plan had it off: it is done again, not only set aside', async () => {
    const { base, b, folder, was } = await finished();
    await b.start(off('awh'), ONE, opts(base)).done;
    expect(previewChange(b, { folder, plan: W, from: 'awh' }).stages[4]).toMatchObject({ stage: 'awh', fate: 'submit' });
    await (await changeHere(b, { folder, plan: W, from: 'awh' })).done;
    expect([folders(touched(base, was)), moved(base, was), existsSync(join(folder, '7.awh/7.awh.tpr'))]).toEqual([['7.awh'], [], true]);
  }, 60_000);

  it('the windows\' page says when all were done again, and WHAM\'s old histograms are not theirs', async () => {
    const { base, b, folder } = await finished(), run = await (await changeHere(b, { folder, plan: W, from: 'us' })).done;
    const [row] = umbrellaRows(b.get(run.id)!, null);
    expect(row.windows.map(w => w.state)).toEqual(Array(8).fill('prepared'));
    expect(row.windows[2].said).toEqual([expect.stringMatching(/^rerun \d{4}-\d\d-\d\d \d\d:\d\d, umbrella again$/)]);
    expect(existsSync(join(base, S, '9.us/wham/profile.xvg'))).toBe(true);
  }, 60_000);
});

describe('refused, with every file as it was', () => {
  const no = async (g: Awaited<ReturnType<typeof finished>>, ask: { plan?: BuildPlan; from?: StageId }, words: RegExp) => { await expect(changeHere(g.b, { folder: g.folder, plan: W, ...ask })).rejects.toThrow(words); expect(stamps(g.base)).toEqual(g.was); };
  it.each([['7.awh', 'R', 'running'], ['8.pull', 'Q', 'queued'], ['9.multiwalker', 'R', 'running'], ['9.us/4', 'R', 'running']])('a job in %s, %s in qq now', async (dir, letter, word) => {
    const g = await finished({ jobsNow: now(dir, letter) });
    await no(g, { from: 'nvt' }, new RegExp('is not touched: qq job 1500135 is ' + word + ', as qq says now, in .*' + dir + ' · wait for it, or end it yourself'));
    // It may go on where the change doesn't reach.
    if (dir !== '7.awh') expect((await (await changeHere(g.b, { folder: g.folder, plan: W, from: 'awh' })).done).systems[0].status).toBe('cluster');
  }, 60_000);
  it('qq not answering, until you say it isn\'t running; and qq\'s own file in a window\'s folder', async () => {
    const g = await finished({ jobsNow: async () => ({ ...(await now()()), qq: { ok: false, error: 'qq: command not found' } }) as never });
    await expect(changeHere(g.b, { folder: g.folder, plan: W, from: 'awh' })).rejects.toBeInstanceOf(Unanswered);
    expect(stamps(g.base)).toEqual(g.was);
    expect((await (await changeHere(g.b, { folder: g.folder, plan: W, from: 'awh' }, true)).done).systems[0].status).toBe('cluster');
    const h = await finished();
    write(h.base, '9.us/4/x.qqinfo', 'job_id: 77\njob_state: running\n'); h.was = stamps(h.base);
    await no(h, { from: 'us' }, /9\.us\/4\/x\.qqinfo says its job 77 is running/);
  }, 60_000);
  it('nothing differs, only its windows do, a stage never done, or a system another gmx-cypher built', async () => {
    const g = await finished();
    await no(g, {}, /^nothing of .* would be done again$/);
    await no(g, { plan: sci({ umbrella: { windows: EIGHT.slice(1), last: 9 } }) }, /its windows are changed from their own card$/);
    await expect(changeHere(builder(), { folder: g.folder, plan: NINE })).rejects.toThrow(/this gmx-cypher didn't build/);
    const base = await copied(g.base);
    await expect(changeHere(g.b, { folder: join(base, S), plan: NINE })).rejects.toThrow(/this gmx-cypher didn't build/);
    const part = await copied(g.base), b = builder({ jobsNow: now() }); await b.start(W, { ...ONE, methods: ['hmr+fast+7'] }, opts(part)).done;
    await expect(changeHere(b, { folder: join(part, 'solutions/hmr+fast+7/o111', Q), plan: W, from: 'walkers' })).rejects.toThrow(/^multiwalker was never done in/);
  }, 60_000);
});

describe('refused after the panel was read, with every file as it was', () => {
  it('more would be set aside than it said; an input that is gone, unless no step of it is done again', async () => {
    const g = await finished(), at = async (ask: { plan: BuildPlan; from?: StageId; seen?: string }, words: RegExp) => { await expect(changeHere(g.b, { folder: g.folder, ...ask })).rejects.toThrow(words); expect(stamps(g.base)).toEqual(g.was); };
    const seen = previewChange(g.b, { folder: g.folder, plan: NINE }).seen, mdp = join(g.base, 'inputs/eq_nvt.mdp');
    expect([NINE, sci({ salt: 0.3 })].map(p => asideText(previewChange(g.b, { folder: g.folder, plan: p }).stages))).toEqual(['multiwalker', 'solution builder from step 13, minimisation, nvt, npt, awh, pull, multiwalker, umbrella']);
    appendFileSync(mdp, 'nsteps = 7\n');
    await at({ plan: NINE, seen }, /^what would be set aside is no longer what was shown \(now nvt, npt, awh, pull, multiwalker, umbrella, \d+ files, [\d.]+ [kM]B\): open the panel again$/);
    renameSync(mdp, mdp + '.away');
    await at({ plan: W, from: 'min' }, /^inputs\/eq_nvt\.mdp is not there now, and nvt: grompp 5\.eqnvt needs it: put it back first$/);
    expect((await (await changeHere(g.b, { folder: g.folder, plan: W, from: 'awh', seen: previewChange(g.b, { folder: g.folder, plan: W, from: 'awh' }).seen })).done).systems[0].status).toBe('cluster');
  }, 60_000);
});

describe('something goes wrong', () => {
  it('a step fails half-way: what was set aside is in replaced/, and resume goes on at that step', async () => {
    const { base, b, folder, was } = await finished(), asked = sci({ salt: 0.3 });
    process.env.FAKE_GMX_FATAL = '5.eqnvt.tpr';
    const run = await (await changeHere(b, { folder, plan: asked })).done;
    expect(run.systems[0]).toMatchObject({ status: 'failed', error: expect.stringMatching(/^NVT · grompp 5\.eqnvt/) });
    expect(moved(base, was)).toEqual([]);
    delete process.env.FAKE_GMX_FATAL;
    const min = stamps(base)['4.minim/4.minim.tpr'], again = await b.retry(run.id, S, 'resume').done;
    expect(again.systems[0]).toMatchObject({ status: 'cluster', notes: expect.arrayContaining([expect.stringMatching(/^continued at step 28 of \d+: grompp 5\.eqnvt/)]) });
    expect([stamps(base)['4.minim/4.minim.tpr'], readdirSync(join(folder, 'replaced')).filter(f => f.startsWith('4.minim'))]).toEqual([min, [expect.any(String)]]);
    expect(previewChange(b, { folder, plan: asked }).word).toBe('as the plan');
  }, 60_000);
  it('a file in the way of a move: every file is back, and the record says so', async () => {
    const g = await finished();
    writeFileSync(join(g.folder, 'replaced'), ''); g.was = stamps(g.base);
    await expect(changeHere(g.b, { folder: g.folder, plan: NINE })).rejects.toThrow(/was not changed, and every file is back as it was/);
    expect(touched(g.base, g.was)).toEqual([]);
    const { notes, ...rec } = record(g.base), { notes: had, ...of } = g.had;
    expect([rec, notes.slice(0, had.length), notes.at(-1)]).toEqual([of, had, expect.stringMatching(/^not changed \(walkers .*, and every file is back as it was$/)]);
  }, 60_000);
  it('gmx-cypher stopped between two of the moves: at the next start every file is where it was', async () => {
    const home = tmp('home'), { base, folder, was } = await finished({ home }), had = record(base), pairs: [string, string][] = [];
    // As the change leaves it there: the record written, awh's files and three of the pull's moved, the rest not.
    for (const d of ['7.awh', '8.pull']) for (const p of goes(join(folder, d))) pairs.push([S + '/' + d + '/' + p, S + '/replaced/' + d + '_20261223_101500/' + p]);
    writeFileSync(join(folder, 'build.json'), JSON.stringify({ ...had, steps: [], replacing: { why: 'npt again', was: had, pairs } }));
    for (const [from, to] of pairs.slice(0, goes(join(folder, '7.awh')).length + 3)) { mkdirSync(dirname(join(base, to)), { recursive: true }); renameSync(join(base, from), join(base, to)); }
    const file = join(home, 'builds/runs', had.build + '.json'), r = JSON.parse(readFileSync(file, 'utf8')); writeFileSync(file, JSON.stringify({ ...r, changing: S }));
    const b = builder({ home, jobsNow: now() });
    expect([touched(base, was), existsSync(join(folder, 'replaced')), record(base).replacing]).toEqual([[], false, undefined]);
    expect(b.get(had.build)!.systems[0].notes).toContain('not changed (npt again): gmx-cypher stopped in the middle, and every file is back as it was');
    expect((await b.start(W, ONE, opts(base)).done).systems[0].notes).toContain('every step was done before');
  }, 60_000);
});

describe('rebuild of a failed system', () => {
  it('is refused while a job of it runs, and when qq doesn\'t answer; then its folder moves to failed/', async () => {
    const base = await copied(await prepared(W)); let read = now('9.us/2');
    appendFileSync(join(base, S, '9.us/2/9.us.mdp'), '');
    const { b } = await known(base, W, { jobsNow: () => read() });
    process.env.FAKE_GMX_FATAL = '9.multiwalker.tpr';
    const failed = await (await changeHere(b, { folder: join(base, S), plan: NINE }, true)).done, was = stamps(base);
    expect(failed.systems[0].status).toBe('failed');
    delete process.env.FAKE_GMX_FATAL;
    await expect(rebuild(b, failed.id, S)).rejects.toThrow(/is not touched: qq job 1500135 is running, as qq says now/);
    read = async () => ({ ...(await now()()), qq: { ok: false, error: 'no qq' } }) as never;
    await expect(rebuild(b, failed.id, S)).rejects.toBeInstanceOf(Unanswered);
    expect(stamps(base)).toEqual(was);
    read = now();
    expect((await (await rebuild(b, failed.id, S)).done).systems[0]).toMatchObject({ status: 'cluster', notes: expect.arrayContaining([expect.stringMatching(/^the failed folder was moved to/)]) });
  }, 60_000);
});

// Found by the review of batch 8c: each moved finished work, and then the build couldn't go on.
describe('what the build could not go on from is said before the press, and nothing moves', () => {
  const stuck = async (g: Awaited<ReturnType<typeof finished>>, ask: { plan: BuildPlan; from?: StageId }, words: string) => {
    g.was = stamps(g.base);
    expect(previewChange(g.b, { folder: g.folder, ...ask }).stuck).toBe(words);
    await expect(changeHere(g.b, { folder: g.folder, ...ask })).rejects.toThrow(words);
    expect(stamps(g.base)).toEqual(g.was);
  };
  it('a stage the plan has off, which a later one needs', async () => {
    const g = await finished(), nvt = sci({ mdp: { ...W.science.mdp, nvt: 'other.mdp' } });
    writeFileSync(join(g.base, 'inputs/other.mdp'), 'integrator = md\nnsteps = 9\n');
    await stuck(g, { plan: off('npt', nvt) }, '6.eqnpt/6.eqnpt.gro would be set aside with npt, which the plan has off, and awh: make_ndx needs it: turn npt on');
    await stuck(g, { plan: off('pull', sci({ salt: 0.3 })) }, '8.pull/8.pull.xtc would be set aside with pull, which the plan has off, and multiwalker: walker 1 needs it: turn pull on');
  }, 60_000);
  it('an input that is gone, which the solution builder read first, also in a record from before', async () => {
    const g = await finished(), mdp = join(g.base, 'inputs/minim.mdp'), file = join(g.folder, 'build.json');
    renameSync(mdp, mdp + '.away');
    await stuck(g, { plan: W, from: 'min' }, 'inputs/minim.mdp is not there now, and minimisation: grompp 4.minim needs it: put it back first');
    renameSync(mdp + '.away', mdp); renameSync(join(g.base, 'inputs/eq_nvt.mdp'), join(g.base, 'inputs/eq_nvt.away'));
    writeFileSync(file, JSON.stringify({ ...record(g.base), steps: record(g.base).steps.map(({ reads: _r, version: _v, under: _u, ...s }) => s) }));
    await stuck(g, { plan: W, from: 'nvt' }, 'inputs/eq_nvt.mdp is not there now, and nvt: grompp 5.eqnvt needs it: put it back first');
  }, 60_000);
});

describe('what the panel promised is what is done', () => {
  it('nvt again in a system last continued with only awh and the pull on: npt too, by everything it was built with', async () => {
    const { base, b, folder, was } = await finished();
    await b.start({ ...W, stages: W.stages.map(s => ({ ...s, on: s.id === 'awh' || s.id === 'pull' })) }, ONE, opts(base)).done;
    expect(previewChange(b, { folder, plan: W, from: 'nvt' }).stages.map(s => s.fate)).toEqual(['stays', 'stays', 'again', 'again', 'submit', 'submit', 'after', 'after']);
    const run = await (await changeHere(b, { folder, plan: W, from: 'nvt' })).done;
    expect([run.systems[0].status, run.systems[0].error, folders(touched(base, was))]).toEqual(['cluster', undefined, ['5.eqnvt', '6.eqnpt', '7.awh', '8.pull', '9.multiwalker', '9.us']]);
  }, 60_000);
  it.each(['saccharide', 'peptide'])('the %s\'s editconf tile off: from the step that writes its file anew, and the build ends', async mol => {
    const { base, b, folder, was } = await finished(), asked: BuildPlan = { ...W, stages: W.stages.map(s => ({ ...s, tiles: s.tiles.map(t => (t.type === 'editconf' && t.mol === mol ? { ...t, on: false } : t)) })) };
    expect(previewChange(b, { folder, plan: asked }).stages[0]).toMatchObject({ stage: 'sb', from: mol === 'saccharide' ? 3 : 7 });
    const run = await (await changeHere(b, { folder, plan: asked })).done;
    expect([run.systems[0].status, run.systems[0].error, moved(base, was)]).toEqual(['cluster', undefined, []]);
    expect(previewChange(b, { folder, plan: asked }).word).toBe('as the plan');
  }, 60_000);
  it('more in the folders than the panel showed, or changed by another page since: refused', async () => {
    const g = await finished(), ask = { folder: g.folder, plan: NINE }, seen = previewChange(g.b, ask).seen, no = async () => { const was = stamps(g.base); await expect(changeHere(g.b, { ...ask, seen })).rejects.toThrow(/^what would be set aside is no longer what was shown \(now multiwalker, \d+ files, /); expect(stamps(g.base)).toEqual(was); };
    writeFileSync(join(g.folder, '9.multiwalker/1/9.multiwalker.xtc'), Buffer.alloc(1 << 20));
    await no();
    const again = previewChange(g.b, { ...ask, from: 'walkers' }).seen;
    await (await changeHere(g.b, { ...ask, from: 'walkers', seen: again })).done;
    // The same press from another page that still shows the first.
    await expect(changeHere(g.b, { ...ask, from: 'walkers', seen: again })).rejects.toThrow(/no longer what was shown/);
  }, 60_000);
  it('qq silent, an older read that has the job, and your word that it ended: the build goes on', async () => {
    const old = await now('8.pull')(), g = await finished({ jobs: () => old, jobsNow: async () => ({ ...old, qq: { ok: false, error: 'qq: command not found' } }) as never });
    await expect(changeHere(g.b, { folder: g.folder, plan: W, from: 'pull' })).rejects.toBeInstanceOf(Unanswered);
    const run = await (await changeHere(g.b, { folder: g.folder, plan: W, from: 'pull' }, true)).done;
    expect([run.systems[0].status, run.systems[0].error]).toEqual(['cluster', undefined]);
  }, 60_000);
});

describe('the record says what became of it', () => {
  it('gmx-cypher stopped in the first step after a change: the record has the change, and resume goes on with it', async () => {
    const home = tmp('home'), { base, b, folder } = await finished({ home, exec: () => ({ id: 'never', done: new Promise(() => {}) }) }), { run } = await changeHere(b, { folder, plan: NINE });
    await expect.poll(() => run.systems[0].stage).toBe('walkers');
    expect([record(base).build, record(base).plan.science.walkers.length, record(base).status]).toEqual([run.id, 9, 'building']);
    const next = builder({ home, jobsNow: now() });
    expect((await next.retry(run.id, S, 'resume').done).systems[0]).toMatchObject({ status: 'cluster' });
    expect(previewChange(next, { folder, plan: NINE }).word).toBe('as the plan');
  }, 60_000);
  it('a stage whose folder you deleted is not said to be moved, and every folder it names is there', async () => {
    const { base, b, folder } = await finished();
    rmSync(join(folder, '7.awh'), { recursive: true });
    await takeOut(b, { run: record(base).build, dir: S, window: 3 });
    await (await changeHere(b, { folder, plan: W, from: 'nvt' })).done;
    const rec = record(base);
    expect(rec.moved!.map(m => m.stage).filter(Boolean)).toEqual(['nvt', 'npt', 'pull', 'walkers', 'us']);
    expect(rec.folders.filter(f => !existsSync(join(base, f)))).toEqual([]);
  }, 60_000);
  it('stopped between the [ CARB ] group and the record: it is in the index once', async () => {
    const { base, b, folder } = await finished(), file = join(folder, 'build.json');
    await (await changeHere(b, { folder, plan: W, from: 'awh' })).done;
    const rec = record(base), at = rec.steps.findLastIndex(s => s.stage === 'awh' && s.label === '[ CARB ] appended');
    writeFileSync(file, JSON.stringify({ ...rec, steps: rec.steps.filter((s, i) => s.stage !== 'awh' || i < at) }));
    await b.start(W, ONE, opts(base)).done;
    expect(readFileSync(join(folder, '7.awh/index.ndx'), 'utf8').match(/^\[ CARB \]$/gm)).toHaveLength(1);
  }, 60_000);
});

describe('links', () => {
  it('a folder of the system that is a link: nothing is taken out of where it leads; a link to nothing beside a result', async () => {
    const g = await finished(), there = tmp('elsewhere');
    renameSync(join(g.folder, 'visualization'), join(there, 'visualization')); symlinkSync(join(there, 'visualization'), join(g.folder, 'visualization'));
    await expect(changeHere(g.b, { folder: g.folder, plan: W, from: 'min' })).rejects.toThrow(/visualization is a link/);
    expect([existsSync(join(there, 'visualization/4.potE_minim.xvg')), existsSync(join(g.folder, 'replaced'))]).toEqual([true, false]);
    const h = await finished();
    symlinkSync(join(there, 'nothing'), join(h.folder, '7.awh/gone.xtc'));
    expect(previewChange(h.b, { folder: h.folder, plan: W, from: 'awh' }).stages[4]).toMatchObject({ stage: 'awh', fate: 'submit' });
  }, 60_000);
});
