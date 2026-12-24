// What would change (8c R2): a finished system against the build plan open now, by the values its steps ran with and the
// SHA-256 of the files they read. The first step each difference touches, and stage by stage what would run again.
import { createHash } from 'node:crypto';
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, readdirSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { comparePlan, planWord } from '../server/compare-plan';
import type { BuildPlan, Science } from '../src/lib/build/plan';
import { fateText } from '../src/lib/build/compare';
import { apiServer, baseFolder, RUNNER } from './helpers';
import { builder, copied, EIGHT, ONE, opts, plan, prepared, record, S, stamps } from './umbrella-system';

const W = plan(EIGHT, ['walkers', 'us']), Q = 'hhhhhhhh';
const sci = (x: Partial<Science>, p = W): BuildPlan => ({ ...p, science: { ...p.science, ...x } });
const mdp = (x: Partial<Science['mdp']>) => sci({ mdp: { ...W.science.mdp, ...x } });
const only = (p: BuildPlan, ...on: string[]): BuildPlan => ({ ...p, stages: p.stages.map(s => ({ ...s, on: on.includes(s.id) })) });
const edit = (base: string, f: string, text = 'nsteps = 7\n') => appendFileSync(join(base, f), text);
let made: string;
beforeAll(async () => { made = await prepared(W); }, 60_000);
/** A finished system of its own, and the comparison of it. */
const own = () => copied(made);
const cmp = (base: string, p: BuildPlan) => comparePlan(join(base, S), p);
/** A record as gmx-cypher wrote it before R1. */
const older = (base: string) => { const file = join(base, S, 'build.json'), rec = record(base); writeFileSync(file, JSON.stringify({ ...rec, steps: rec.steps.map(({ reads: _r, version: _v, under: _u, ...s }) => s) })); return base; };
const fates = (c: ReturnType<typeof cmp>) => Object.fromEntries(c.stages.map(s => [s.stage, s.fate === 'again' && s.from ? 'from ' + s.from : s.fate]));
const stay = { sb: 'stays', min: 'stays', nvt: 'stays', npt: 'stays', awh: 'stays', pull: 'stays', walkers: 'stays', us: 'stays' };
const later = { awh: 'submit', pull: 'submit', walkers: 'after', us: 'after' }, all = (from: number) => ({ sb: 'from ' + from, min: 'again', nvt: 'again', npt: 'again', ...later });

describe('a changed value', () => {
  const cases: [string, Partial<Science>, [string, string, string, string], object][] = [
    ['the salt', { salt: 0.3 }, ['salt', '0.15 M · 30 NA_s and 30 CL_2s added', '0.3 M', 'solution builder: add salt'], all(13)],
    ['the ion charge', { ionCharge: 1 }, ['ion charge', '0.75 e', '1 e', 'solution builder: add salt'], all(13)],
    ['the restraints', { restraints: { ...W.science.restraints, DIHRES_FC: 5 } }, ['restraints', 'POSRES_FC_BB=400 POSRES_FC_SC=40 DIHRES_FC=4', 'POSRES_FC_BB=400 POSRES_FC_SC=40 DIHRES_FC=5', 'solution builder: hydrogen masses (gromologist)'], all(13)],
    ['the box', { box: 8 }, ['box', '7 nm', '8 nm', 'solution builder: merge into a 7.0 nm box'], all(12)],
    ['the answers for this sequence', { answersBySequence: { [Q]: '1 8 1 1' } }, ['pdb2gmx\'s answers', '1 8 0 0', '1 8 1 1', 'solution builder: pdb2gmx, inside ff/'], all(7)],
    ['the force field\'s name', { forcefield: 'other' }, ['force field', 'charmm36s-jul2022-prosECCo75', 'other', 'solution builder: pdb2gmx, inside ff/'], all(7)],
    ['the saccharide\'s shift', { shift: [0, 2, 0] }, ['the saccharide\'s shift', '0, 1.5, 0 nm', '0, 2, 0 nm', 'solution builder: shift and align the saccharide'], all(3)],
    ['one walker\'s distance', { walkers: [0.4, 0.6, 0.85, 1, 1.5, 2, 2.5, 3] }, ['walkers', '8: 0.4, 0.6, 0.8, 1, 1.5, 2, 2.5, 3 nm', '8: 0.4, 0.6, 0.85, 1, 1.5, 2, 2.5, 3 nm', 'multiwalker: walker 3'], { ...stay, walkers: 'submit' }],
    ['a ninth walker', { walkers: [...W.science.walkers, 3.2] }, ['walkers', '8: 0.4, 0.6, 0.8, 1, 1.5, 2, 2.5, 3 nm', '9: 0.4, 0.6, 0.8, 1, 1.5, 2, 2.5, 3, 3.2 nm', 'multiwalker: walker 9'], { ...stay, walkers: 'submit' }],
    ['one walker fewer', { walkers: W.science.walkers.slice(0, 7) }, ['walkers', '8: 0.4, 0.6, 0.8, 1, 1.5, 2, 2.5, 3 nm', '7: 0.4, 0.6, 0.8, 1, 1.5, 2, 2.5 nm', 'multiwalker: walker 8'], { ...stay, walkers: 'submit' }],
  ];
  it.each(cases)('%s: from what, to what, the first step it touches, and what would run again', (_, x, [what, was, now, step], stages) => {
    const c = cmp(made, sci(x));
    expect([c.word, c.differs]).toEqual(['differs', [{ what, was, now, step }]]);
    expect(fates(c)).toEqual(stages);
  });
  it('the answers of another sequence, the plan\'s name, strict and -maxwarn: nothing runs again, and it is said', () => {
    expect([cmp(made, W).word, cmp(made, W).nothing, fates(cmp(made, W))]).toEqual(['as the plan', [], stay]);
    const c = cmp(made, { ...sci({ answersBySequence: { rrrrrrrr: '1 8 1 1' }, maxwarn: 9, strict: true }), name: 'another' });
    expect([c.word, c.differs, fates(c)]).toEqual(['as the plan', [], stay]);
    expect(c.nothing).toEqual(['the plan\'s name', '-maxwarn 6 → 9', 'strict off → on']);
  });
  it('a qq script unlike its profile\'s is said for a stage that stays, and for one prepared again by the one in scripts/, which is kept', async () => {
    const b = await own(); edit(b, S + '/7.awh/hmr+fast+6_awh_' + Q + '.sh', '# mine\n'); edit(b, S + '/9.multiwalker/hmr+fast+6_awh_multi_' + Q + '.sh', '# mine\n');
    expect(cmp(b, W)).toMatchObject({ word: 'as the plan', nothing: ['the qq script of awh', 'the qq script of multiwalker'] });
    // Nine walkers get a script of their own; another distance takes the one there, as it is.
    const other = sci({ walkers: [0.5, ...W.science.walkers.slice(1)] }), file = 'scripts/awh_multi/hmr+fast+6_awh_multi_' + Q + '.sh';
    expect([cmp(b, sci({ walkers: [...W.science.walkers, 3.2] })).nothing, cmp(b, other).nothing]).toEqual([['the qq script of awh'], ['the qq script of awh']]);
    edit(b, file, '# mine\n');
    expect(cmp(b, other).nothing).toEqual(['the qq script of awh', 'the qq script of multiwalker, kept and used: ' + file]);
  });
  it.each([['hmr', 'hydrogen masses (gromologist)', 'no such step', 13], ['termini', 'check the termini', 'align the peptide', 7], ['merge', 'merge', 'write the topology', 12]])('the %s tile turned off: from the step where the two part', (type, was, is, from) => {
    const c = cmp(made, { ...W, stages: W.stages.map(s => ({ ...s, tiles: s.tiles.map(t => (t.type === type ? { ...t, on: false } : t)) })) });
    expect([c.differs, fates(c)]).toEqual([[expect.objectContaining({ what: 'the solution builder\'s tiles', was, now: is })], all(from)]);
  });
  it('two at once: the solution builder starts at the earlier one', () => expect(fates(cmp(made, sci({ salt: 0.3, box: 8 })))).toEqual(all(12)));
});

describe('a changed file', () => {
  const cases: [string, string, string, object][] = [
    ['inputs/eq_nvt.mdp', 'nvt: grompp 5.eqnvt', 'the nvt mdp', { ...stay, nvt: 'again', npt: 'again', ...later }],
    ['inputs/eq_npt.mdp', 'npt: grompp 6.eqnpt', 'the npt mdp', { ...stay, npt: 'again', ...later }],
    ['inputs/awh_hmr.mdp', 'awh: grompp 7.awh', 'the awh mdp: awh only', { ...stay, awh: 'submit' }],
    ['inputs/pull.mdp', 'pull: grompp 8.pull', 'the pull mdp', { ...stay, pull: 'submit', walkers: 'after', us: 'after' }],
    ['inputs/hmr_multi.mdp', 'multiwalker: walker 1', 'the walkers\' mdp', { ...stay, walkers: 'submit' }],
    ['inputs/minim.mdp', 'solution builder: grompp before the salt', 'the minimisation\'s mdp, which the ions need first', all(13)],
    ['molecules/saccharides/o111.gro', 'solution builder: copy the saccharide', 'the saccharide', all(3)],
    ['inputs/10.us.1.mdp', 'umbrella: window 1', 'the windows\' template: each window is rerun from its own card', { ...stay, us: 'windows' }],
  ];
  it.each(cases)('%s edited: %s · %s', async (file, step, _, stages) => {
    const base = await own(); edit(base, file);
    const c = cmp(base, W);
    expect(c.differs).toEqual([{ what: file, was: 'as it was when its step ran', now: expect.stringMatching(file.endsWith('.mdp') ? /^edited since · nsteps .* → 7$/ : /^edited since$/), step }]);
    expect([c.word, fates(c)]).toEqual(['differs', stages]);
  });
  it('touched but the same, or put back: nothing differs', async () => {
    const base = await own(), file = join(base, 'inputs/eq_nvt.mdp'), was = readFileSync(file);
    utimesSync(file, new Date(), new Date()); expect(cmp(base, W).word).toBe('as the plan');
    edit(base, 'inputs/eq_nvt.mdp'); writeFileSync(file, was); expect(cmp(base, W).word).toBe('as the plan');
  });
  it('only a comment of it changed: said, and nothing runs again', async () => {
    const base = await own(); edit(base, 'inputs/eq_nvt.mdp', '; a word of mine\n');
    expect(cmp(base, W)).toMatchObject({ word: 'as the plan', differs: [], nothing: ['inputs/eq_nvt.mdp edited since, none of its settings'] });
  });
  it('another file of another text, one renamed with the same text, and one that is gone', async () => {
    const base = await own(), at = (f: string) => join(base, 'inputs', f);
    copyFileSync(at('eq_nvt.mdp'), at('eq_nvt2.mdp'));
    expect(cmp(base, mdp({ nvt: 'eq_nvt2.mdp' }))).toMatchObject({ word: 'as the plan', nothing: ['the mdp of nvt eq_nvt.mdp → eq_nvt2.mdp, with the same settings'] });
    edit(base, 'inputs/eq_nvt2.mdp');
    expect(cmp(base, mdp({ nvt: 'eq_nvt2.mdp' })).differs).toEqual([{ what: 'the mdp of nvt', was: 'eq_nvt.mdp', now: expect.stringMatching(/^eq_nvt2\.mdp · nsteps .* → 7$/), step: 'nvt: grompp 5.eqnvt' }]);
    rmSync(at('eq_nvt.mdp'));
    expect(cmp(base, W).differs).toEqual([{ what: 'inputs/eq_nvt.mdp', was: 'as it was when its step ran', now: 'not there now', step: 'nvt: grompp 5.eqnvt' }]);
  });
  it('a kept text edited by hand is not shown as what ran', async () => {
    const base = await own(); edit(base, 'inputs/eq_nvt.mdp'); edit(base, S + '/inputs/eq_nvt.mdp', 'dt = 1\n');
    expect(cmp(base, W).differs[0].now).toBe('edited since');
  });
});

describe('what isn\'t the plan\'s to change', () => {
  it('a system built part of the way is as the plan so far, with what is still to do', async () => {
    const base = baseFolder(); await builder().start(only(W, 'sb', 'min', 'nvt'), ONE, opts(base)).done;
    expect([cmp(base, W).word, fates(cmp(base, W))]).toEqual(['as the plan', { ...stay, npt: 'todo', awh: 'todo', pull: 'todo', walkers: 'todo', us: 'todo' }]);
  });
  it('a stage done that the plan has off stays, unless what it was made from runs again', () => {
    const off = only(W, 'sb', 'min', 'nvt', 'npt', 'pull');
    expect(fates(cmp(made, off))).toEqual(stay);
    expect(fates(cmp(made, sci({ salt: 0.3 }, off)))).toEqual({ ...all(13), awh: 'aside', walkers: 'aside', us: 'aside' });
  });
  it('windows with other values have their own card; ones changed on the page are the system\'s own (T366)', async () => {
    const us = { ...W.science.umbrella, windows: W.science.umbrella.windows.map(w => (w.n === 3 ? { ...w, k: 2000 } : w)) }, c = cmp(made, sci({ umbrella: us }));
    expect([c.differs, fates(c)]).toEqual([[{ what: 'umbrella windows', was: 'window 3: 0.8 nm, k 1000', now: 'window 3: 0.8 nm, k 2000', step: 'umbrella: window 3' }], { ...stay, us: 'windows' }]);
    const base = await own(), file = join(base, S, 'build.json'); writeFileSync(file, JSON.stringify({ ...record(base), windowsChanged: new Date().toISOString() }));
    expect(cmp(base, sci({ umbrella: us })).word).toBe('as the plan');
  });
  it('a step that ran under an older plan is compared by what it ran with', async () => {
    const base = await own(), file = join(base, S, 'build.json'), rec = record(base);
    writeFileSync(file, JSON.stringify({ ...rec, plan: sci({ salt: 0.3 }, rec.plan), steps: rec.steps.map(s => (s.label === 'add salt' ? { ...s, under: { salt: 0.15 } } : s)) }));
    expect([cmp(base, W).word, cmp(base, sci({ salt: 0.3 })).differs[0].what]).toEqual(['as the plan', 'salt']);
  });
});

describe('a record from before 8c', () => {
  it('its commands are the plan\'s: not known, with what wasn\'t recorded', async () => {
    const c = cmp(older(await own()), W);
    expect([c.word, c.differs, fates(c)]).toEqual(['not known', [], stay]);
    expect(c.unknown).toEqual(['molecules/saccharides/o111.gro', 'the box beyond 0.1 nm', 'inputs/minim.mdp', 'inputs/eq_nvt.mdp', 'inputs/eq_npt.mdp', 'inputs/awh_hmr.mdp', 'inputs/pull.mdp', 'inputs/hmr_multi.mdp', 'inputs/10.us.1.mdp', 'the walkers\' distances']);
  });
  it('the salt by its ions, also where build.json says otherwise; an mdp by its name; an edited one isn\'t known', async () => {
    const base = older(await own()), file = join(base, S, 'build.json');
    expect(cmp(base, sci({ salt: 0.3 }))).toMatchObject({ word: 'differs', differs: [{ what: 'ions', was: '30 NA_s and 30 CL_2s', now: '60 NA_s and 60 CL_2s, at 0.3 M', step: 'solution builder: add salt' }] });
    // Continued with 0.3 before 8c: its plan says so, and its ions don't.
    writeFileSync(file, JSON.stringify({ ...record(base), plan: sci({ salt: 0.3 }) }));
    expect(cmp(base, sci({ salt: 0.3 })).differs.map(d => d.what)).toEqual(['ions']);
    expect(cmp(base, mdp({ nvt: 'eq_nvt2.mdp' })).differs).toEqual([{ what: 'the mdp of nvt', was: 'eq_nvt.mdp', now: 'eq_nvt2.mdp', step: 'nvt: grompp 5.eqnvt' }]);
    edit(base, 'inputs/eq_nvt.mdp');
    expect(cmp(base, W)).toMatchObject({ word: 'not known', differs: [] });
  });
  it('its answers, box, shift, restraints and force field, by its arguments and its topology', async () => {
    const base = older(await own()), what = (x: Partial<Science>) => cmp(base, sci(x)).differs.map(d => [d.what, d.was]);
    expect(what({ answers: '1 8 1 1' })).toEqual([['pdb2gmx\'s answers', '1 8 0 0']]);
    expect(what({ box: 8 })).toEqual([['box', '7 nm']]);
    expect(what({ shift: [0, 2, 0] })).toEqual([['the saccharide\'s shift', '0, 1.5, 0 nm']]);
    expect(what({ restraints: { ...W.science.restraints, DIHRES_FC: 5 } })).toEqual([['restraints', 'POSRES_FC_BB=400 POSRES_FC_SC=40 DIHRES_FC=4']]);
    expect(what({ forcefield: 'other' })).toEqual([['force field', 'charmm36s-jul2022-prosECCo75']]);
    expect(what({ walkers: W.science.walkers.slice(0, 7) })).toEqual([['walkers', '8 walkers']]);
  });
  it('one frozen from the version before, read as it is', () => {
    const base = baseFolder(), root = join(base, S); mkdirSync(root, { recursive: true });
    copyFileSync(new URL('./fixtures/build/build-json-plan-v3.json', import.meta.url), join(root, 'build.json'));
    const c = comparePlan(root, plan([{ n: 1, at: 0.4, k: 1000 }, { n: 2, at: 0.6, k: 1000 }], ['walkers', 'us'], [0.4, 0.8]));
    // Its topology isn't there, so neither its ions nor its force field can be read.
    expect([c.word, c.differs, c.unknown.slice(0, 4)]).toEqual(['not known', [], ['molecules/saccharides/o111.gro', 'the force field\'s name', 'the box beyond 0.1 nm', 'inputs/minim.mdp']]);
    expect(c.unknown).toContain('the salt');
  });
});

describe('what the page is told', () => {
  it('the overview\'s word for a system, and why', async () => {
    expect(planWord(join(made, S), W)).toEqual({ word: 'as the plan', text: '' });
    expect(planWord(join(made, S), sci({ salt: 0.3, walkers: [0.4] }))).toEqual({ word: 'differs', text: 'salt, walkers' });
    const base = older(await own()); edit(base, 'inputs/eq_nvt.mdp');
    expect(planWord(join(base, S), W)).toEqual({ word: 'not known', text: 'what its steps read was not recorded' });
    expect(planWord(join(base, 'solutions'), W)).toBeNull();
    const part = baseFolder(); await builder().start(only(W, 'sb', 'min'), ONE, opts(part)).done;
    expect(planWord(join(part, S), W)!.text).toBe('still to do: nvt, npt, awh, pull, multiwalker, umbrella');
    writeFileSync(join(part, S, 'build.json'), JSON.stringify({ ...record(part), steps: [] }));
    expect(planWord(join(part, S), W)).toEqual({ word: 'not known', text: 'no step of it is done' });
  });
  it('each stage\'s folder, its size, the results in it, and how long it ran, from the end of its log', async () => {
    const base = await own(), at = (f: string) => join(base, S, f);
    // The end of a real .log, whose averages, with their number of steps, come before what the sample has.
    writeFileSync(at('7.awh/7.awh.log'), '\tStatistics over 125000001 steps using 1250001 frames\n\n' + readFileSync(new URL('./fixtures/build/us/finished/9.us.log-end.txt', import.meta.url), 'utf8'));
    writeFileSync(at('7.awh/7.awh_mdout.mdp'), 'dt = 0.004\n'); mkdirSync(at('7.awh/awh')); writeFileSync(at('7.awh/awh/a.run.json'), '{}');
    const c = cmp(base, sci({ salt: 0.3 })), row = (id: string) => c.stages.find(s => s.stage === id)!;
    expect(row('awh')).toMatchObject({ folder: '7.awh', ran: '500 ns · last job 14 h 52 min', results: 1 });
    // What is set aside: not the result, which stays (T409).
    expect(row('awh').size).toBe(readdirSync(at('7.awh'), { recursive: true, withFileTypes: true }).filter(e => e.isFile() && e.name !== 'a.run.json').reduce((n, e) => n + statSync(join(e.parentPath, e.name)).size, 0));
    expect(row('pull')).toMatchObject({ folder: '8.pull', ran: null, results: 0 });
    expect(row('sb')).toMatchObject({ from: 13, of: 21, folder: null, files: expect.any(Number) });
    expect(c.stages.map(fateText)).toEqual(['steps 13 to 21 of 21', 'again, here', 'again, here', 'again, here', 'prepared, then yours to submit', 'prepared, then yours to submit', 'after the new pull', 'after the new pull']);
    expect(row('sb').why).toBe('from write the topology: a file it writes is changed in place by a later step');
  });
  it('nothing is written, and no program runs', async () => {
    const base = await own(), seen = () => readdirSync(base, { recursive: true }).map(f => { const st = statSync(join(base, String(f))); return f + ' ' + st.size + ' ' + st.mtimeMs; }).sort();
    edit(base, 'inputs/eq_nvt.mdp'); const before = seen();
    cmp(base, sci({ salt: 0.3 })); planWord(join(base, S), W);
    expect(seen()).toEqual(before);
  });
  it('a base folder moved since is still compared, by the files in it now', async () => {
    const base = await own(), to = base + '-moved'; renameSync(base, to);
    try { expect(cmp(to, W).word).toBe('as the plan'); expect(cmp(older(to), W).differs).toEqual([]); } finally { renameSync(to, base); }
  });
});

describe('POST /api/build/change', () => {
  it('beside: the build it starts; what can\'t be done is said, and nothing is written', async () => {
    const b = await own(), s = await apiServer(), folder = join(b, S), was = stamps(b), ask = (body: object) => s.call('/api/build/change', { folder, plan: sci({ salt: 0.3 }), how: 'beside', method: 'hmr+fast+6_salt0.3', ...body });
    await s.call('/api/config', { allow: [b], base: b });
    Object.assign(s.ctx.config, { python: RUNNER + 'test/fake-python.mjs', buildWait: { every: 0.02, max: 2 } });
    for (const [body, status, error] of [
      [{ how: 'over' }, 400, 'how is here or beside'], [{ from: 'x' }, 400, 'no stage x'], [{ plan: { name: 'x' } }, 400, ''], [{ folder: join(b, 'solutions') }, 404, 'no build.json of gmx-cypher\'s in '],
      [{ folder: '/etc' }, 403, 'outside the allowed folders'], [{ method: 'hmr+fast+6' }, 409, 'exists already: choose another name'], [{ how: 'here' }, 409, 'this gmx-cypher didn\'t build '],
    ] as const) expect([body, await ask(body)]).toEqual([body, expect.objectContaining({ status, json: { error: expect.stringContaining(error) } })]);
    expect([stamps(b), readdirSync(join(b, 'solutions'))]).toEqual([was, ['hmr+fast+6']]);
    expect(await ask({})).toMatchObject({ status: 200, json: { status: 'running', systems: [{ dir: 'solutions/hmr+fast+6_salt0.3/o111/' + Q }] } });
    await expect.poll(async () => (await s.call('/api/build/runs')).json[0].status, { timeout: 30_000 }).not.toBe('running');
    expect([stamps(b), existsSync(join(b, 'solutions/hmr+fast+6_salt0.3/o111', Q, '8.pull/8.pull.tpr'))]).toEqual([was, true]);
    await s.close();
  }, 60_000);
});

describe('POST /api/build/compare, and /system for one', () => {
  it('a word for each system asked, all of one, with the settings\' qq profile; nothing outside the allowed folders is read', async () => {
    const b = await own(), s = await apiServer(), root = join(b, 'solutions'), rel = 'hmr+fast+6/o111/' + Q, folder = join(root, rel), changed = sci({ salt: 0.3 });
    mkdirSync(join(root, 'x/ha/aa'), { recursive: true });
    await s.call('/api/config', { allow: [b], base: b });
    expect(await s.call('/api/build/compare', { root, rels: [rel, 'x/ha/aa'], plan: changed })).toMatchObject({ status: 200, json: { systems: { [rel]: { word: 'differs', text: 'salt' }, 'x/ha/aa': null } } });
    expect((await s.call('/api/build/compare/system', { folder, plan: changed })).json).toEqual({ ...JSON.parse(JSON.stringify(cmp(b, changed))), beside: 'hmr+fast+6_salt0.3', job: null, submits: false, seen: expect.stringMatching(/^\S+ sb:13:\d+:\d+ min:1:/),
      // The settings' profile of the walkers is another one than this system's was written for.
      nothing: ['the qq script of multiwalker, kept and used: scripts/awh_multi/hmr+fast+6_awh_multi_' + Q + '.sh'] });
    expect(await s.call('/api/build/compare/system', { folder: join(root, 'x/ha/aa'), plan: W })).toMatchObject({ status: 404, json: { error: expect.stringMatching(/^no build\.json of gmx-cypher's in/) } });
    for (const [to, body] of [['', { root, rels: [rel] }], ['/system', { folder }]] as const) {
      expect((await s.call('/api/build/compare' + to, { ...body, plan: { name: 'x' } })).status).toBe(400);
      // Only solutions/ allowed: the inputs beside it aren't read.
      await s.call('/api/config', { allow: [root], base: null });
      expect(await s.call('/api/build/compare' + to, { ...body, plan: W })).toMatchObject({ status: 403, json: { error: b + ' is outside the allowed folders' } });
      await s.call('/api/config', { allow: [b], base: b });
    }
    await s.close();
  });
});

describe('what the review found shown as the plan', () => {
  it('a stage the plan has off is compared too, but nothing of it runs again', async () => {
    const b = await own(), awh = only(sci({ salt: 0.3 }), 'awh', 'pull', 'walkers', 'us');
    expect(cmp(b, awh)).toMatchObject({ word: 'differs', differs: [{ what: 'salt', step: 'solution builder: add salt' }] });
    expect([fates(cmp(b, awh)), cmp(b, awh).stages[0].why]).toEqual([stay, 'the plan has it off, so what differs in it isn\'t applied']);
    edit(b, 'inputs/eq_nvt.mdp');
    expect(planWord(join(b, S), only(W, 'awh'))).toMatchObject({ word: 'differs', text: 'eq_nvt.mdp' });
  });
  it('a tile turned on since, at the end of the solution builder', async () => {
    const tile = (on: boolean): BuildPlan => ({ ...W, stages: W.stages.map(s => ({ ...s, tiles: s.tiles.map(t => (t.type === 'hmr' ? { ...t, on } : t)) })) }), b = await own(), file = join(b, S, 'build.json'), rec = record(b);
    // As one built before 8d with the tile off: such a build is refused since.
    writeFileSync(file, JSON.stringify({ ...rec, plan: tile(false), steps: rec.steps.filter(s => !/^hydrogen masses|^the topology on Protein/.test(s.label)) }));
    const c = cmp(b, tile(true));
    expect([c.word, c.differs, fates(c).sb]).toEqual(['differs', [{ what: 'the solution builder\'s tiles', was: 'no such step', now: 'hydrogen masses (gromologist)', step: 'solution builder: hydrogen masses (gromologist)' }], 'from 13']);
  }, 60_000);
  it('a stage that failed part of the way is still to do', async () => {
    const b = await own(), file = join(b, S, 'build.json'), rec = record(b), at = rec.steps.findIndex(s => s.label === 'mdrun 5.eqnvt');
    writeFileSync(file, JSON.stringify({ ...rec, status: 'failed', steps: rec.steps.slice(0, at + 1).map((s, i) => (i === at ? { ...s, status: 'failed' } : s)) }));
    expect(planWord(join(b, S), W)).toEqual({ word: 'as the plan', text: 'still to do: nvt, npt, awh, pull, multiwalker, umbrella' });
    expect(cmp(b, W).stages[2]).toMatchObject({ stage: 'nvt', fate: 'todo', why: 'not finished' });
  });
  it('an mdp value after a #, which grompp reads', async () => {
    const b = await own(), rec = record(b), at = join(b, 'inputs/eq_nvt.mdp'), ran = rec.steps.find(s => s.label === 'grompp 5.eqnvt')!;
    edit(b, 'inputs/eq_nvt.mdp', 'define = -DPOSRES\n');
    const text = readFileSync(at), sha = createHash('sha256').update(text).digest('hex');
    writeFileSync(join(b, S, 'inputs/eq_nvt.mdp'), text); ran.reads!['inputs/eq_nvt.mdp'] = sha; writeFileSync(join(b, S, 'build.json'), JSON.stringify(rec));
    expect(cmp(b, W).word).toBe('as the plan');
    writeFileSync(at, text.toString().replace('-DPOSRES\n', '-DPOSRES # -DDIHRES\n'));
    expect(cmp(b, W).differs).toMatchObject([{ what: 'inputs/eq_nvt.mdp', now: 'edited since · define -DPOSRES → -DPOSRES # -DDIHRES' }]);
  });
  it('an older record\'s box is known to 0.1 nm, and no more is said', async () => {
    const b = older(await own());
    expect([cmp(b, sci({ box: 7.04 })).differs, cmp(b, sci({ box: 7.04 })).unknown.includes('the box beyond 0.1 nm'), cmp(b, sci({ box: 7.1 })).differs[0]]).toEqual([[], true, expect.objectContaining({ what: 'box', was: '7 nm', now: '7.1 nm' })]);
  });
});
