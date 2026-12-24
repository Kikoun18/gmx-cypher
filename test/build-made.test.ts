// What each step of a build was made from (8c R1): the SHA-256 of every file it read, the mdp files' texts kept in the
// system's folder (T402), and a record whose plan is the one its steps ran with (T407). build-json-plan-v3.json was
// written by the code before this, by the fakes, its base folder as /base.
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { jobsExec, readRecord } from '../server/build-run';
import { Jobs } from '../server/jobs';
import { DEFAULT_PLAN, mdpAsked, systemsOf, type BuildPlan, type MdpStage, type Science } from '../src/lib/build/plan';
import { uses } from '../src/lib/build/made';
import { planSystem } from '../src/lib/build/steps';
import { ionCounts, topologyText } from '../src/lib/build/text';
import { baseFolder, tmp } from './helpers';
import { builder, copied, EIGHT, ONE, opts, plan, prepared, record, S } from './umbrella-system';

const sha = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex');
const W = plan(EIGHT, ['walkers', 'us']), Q = 'hhhhhhhh';
/** A plan with only these stages on, and with other values. */
const only = (p: BuildPlan, ...on: string[]): BuildPlan => ({ ...p, stages: p.stages.map(s => ({ ...s, on: on.includes(s.id) })) });
const sci = (p: BuildPlan, x: Partial<Science>): BuildPlan => ({ ...p, science: { ...p.science, ...x } });
const mdp = (p: BuildPlan, x: Partial<Science['mdp']>) => sci(p, { mdp: { ...p.science.mdp, ...x } });
const step = (base: string, label: string) => record(base).steps.findLast(s => s.label === label)!;
const go = async (base: string, p: BuildPlan, more: Parameters<typeof builder>[0] = {}) => (await builder(more).start(p, ONE, opts(base)).done).systems[0];
const edit = (base: string, f: string) => appendFileSync(join(base, 'inputs', f), 'nsteps = 7\n');
/** Built up to nvt, so that npt's steps are still to do. */
const NVT = only(W, 'sb', 'min', 'nvt'), NPT = only(W, 'sb', 'min', 'nvt', 'npt');
const nvt = async () => { const base = baseFolder(); expect((await go(base, NVT)).status).toBe('built'); return base; };

describe('a step names every file it reads', () => {
  const steps = planSystem({ ...W, stages: W.stages.map(s => ({ ...s, on: true })) }, systemsOf(ONE)[0], { base: '/data' }), reads = (label: string) => steps.find(s => s.label === label)!.reads;
  it('the mdp file, the topology, the index and the structure of its arguments', () => {
    expect(reads('grompp 5.eqnvt')).toEqual([S + '/' + Q + '.top', S + '/4.minim/4.minim.gro', 'inputs/eq_nvt.mdp']);
    expect(reads('grompp 7.awh')).toEqual([S + '/' + Q + '.top', S + '/7.awh/index.ndx', 'inputs/awh_hmr.mdp', S + '/6.eqnpt/6.eqnpt.gro']);
    expect(reads('walker 3: grompp')).toEqual([S + '/9.multiwalker/3/start.gro', 'inputs/hmr_multi.mdp', S + '/' + Q + '.top', S + '/8.pull/index.ndx']);
    expect(reads('pdb2gmx, inside ff/')).toEqual([S + '/' + Q + '.gro', 'ff/charmm36s-jul2022-prosECCo75.ff']);
  });
  it('never one it makes itself, and none twice', () => {
    for (const s of steps) { expect([s.label, s.reads.filter(f => s.writes.includes(f))]).toEqual([s.label, []]); expect(new Set(s.reads).size).toBe(s.reads.length); }
  });
  it('the same from the page, which has no base folder', () => {
    expect(planSystem(W, systemsOf(ONE)[0], { base: '' }).map(s => s.reads)).toEqual(planSystem(W, systemsOf(ONE)[0], { base: '/data' }).map(s => s.reads));
  });
});

describe('the table of what each step uses, against the planner and the texts', () => {
  const all = { ...W, stages: W.stages.map(s => ({ ...s, on: true })) };
  /** All a step is given: its arguments and answers, the files it reads, and the text a write step makes of the plan. */
  const given = (p: BuildPlan, method: string) => {
    const [sys] = systemsOf({ ...ONE, methods: [method] }), sc = p.science;
    const made = (x: ReturnType<typeof planSystem>[number]) => x.make === 'topology' ? topologyText(sys, sc) : x.make === 'merge' ? sc.box
      : x.argv[0] === 'grompp' && x.reads.some(f => /\/(7\.awh|8\.pull|9\.multiwalker)\.mdp$/.test(f)) ? mdpAsked(sc, x.stage as MdpStage, sys.variant) : x.label === 'add salt' ? [ionCounts(3, 11000, sc), ionCounts(-3, 11000, sc)] : /^walker \d+: its start frame/.test(x.label) ? sc.walkers[Number(/\d+/.exec(x.label)![0]) - 1] : null;
    return new Map(planSystem(p, sys, { base: '/data' }).map(x => [x.stage + ' ' + x.label.split(/,| into /)[0], { x, all: JSON.stringify([x.argv, x.stdin, x.reads, x.for2fs, made(x)]) }]));
  };
  const { awh: _, ...TWO_FS } = W.science.mdpOwn.original!;
  const values: [string, Partial<Science>][] = [
    ['forcefield', { forcefield: 'other' }], ['answers', { answers: '1 8 1 1' }], ['shift', { shift: [0, 2, 0] }], ['box', { box: 8 }], ['ionCharge', { ionCharge: 1 }], ['salt', { salt: 0.3 }], ['waterMolarity', { waterMolarity: 50 }],
    ['positive', { positive: 'K_s' }], ['negative', { negative: 'BR' }], ['restraints', { restraints: { POSRES_FC_BB: 1 } }], ['maxwarn', { maxwarn: 9 }], ['walkers.1', { walkers: W.science.walkers.map((x, i) => (i === 1 ? 0.65 : x)) }],
    // awh's file of a variant without hydrogen masses is its own, so the stage's isn't read there; another variant's own is no concern of this one (8d R2).
    ...(['min', 'nvt', 'npt', 'pull', 'walkers', 'us'] as const).map((k): [string, Partial<Science>] => ['mdp.' + k, { mdp: { ...W.science.mdp, [k]: 'other.mdp' } }]),
    ['mdp.awh', { mdp: { ...W.science.mdp, awh: 'other.mdp' }, mdpOwn: { original: TWO_FS, fast: TWO_FS } }], ['', { mdpOwn: { ...W.science.mdpOwn, fast: { awh: 'awh.mdp', pull: 'other.mdp' } } }],
    ['', { strict: true }], ['', { glucose: { file: 'x.gro', conc: 2, tries: 3 } }],
  ];
  // Made for 2 fs, or the file as it is (8d R3).
  const OWN = (['pull', 'walkers', 'us'] as const).map((k): [string, Partial<Science>] => ['mdp.' + k, { mdpOwn: { ...W.science.mdpOwn, original: { ...W.science.mdpOwn.original, [k]: W.science.mdp[k] } } }]);
  it.each(['hmr+fast+6', 'original'])('%s: a value changed changes these steps, and no other', method => {
    const was = given(all, method);
    for (const [key, x] of [...values, ...(method === 'original' ? OWN : [])]) {
      const now = given(sci(all, x), method), changes = [...was].filter(([k, v]) => now.get(k)?.all !== v.all).map(([k]) => k);
      // grompp of a walker is given its start frame, not its distance.
      expect([key, changes]).toEqual([key, key ? [...was].filter(([k, v]) => uses(v.x).includes(key) && !(key.startsWith('walkers') && k.endsWith('grompp'))).map(([k]) => k) : []]);
    }
  });
});

describe('the record keeps what each step read', () => {
  it('every step has the SHA-256 of what it read; the force field by its name only (T405)', async () => {
    const base = await prepared(W), at = (f: string) => join(base, S, f), rec = record(base);
    expect(step(base, 'grompp 5.eqnvt').reads).toEqual({ [S + '/' + Q + '.top']: sha(at(Q + '.top')), [S + '/4.minim/4.minim.gro']: sha(at('4.minim/4.minim.gro')), 'inputs/eq_nvt.mdp': sha(join(base, 'inputs/eq_nvt.mdp')) });
    expect(step(base, 'copy the saccharide').reads).toEqual({ 'molecules/saccharides/o111.gro': sha(join(base, 'molecules/saccharides/o111.gro')) });
    expect(step(base, 'pdb2gmx, inside ff/').reads!['ff/charmm36s-jul2022-prosECCo75.ff']).toBeNull();
    expect(step(base, 'walker 3: its start frame').reads![S + '/8.pull/8.pull.xtc']).toBe(sha(at('8.pull/8.pull.xtc')));
    // The topology as it was then, not as later steps changed it.
    expect(step(base, 'add salt').reads![S + '/' + Q + '.top']).toMatch(/^[0-9a-f]{64}$/);
    expect(step(base, 'add salt').reads![S + '/' + Q + '.top']).not.toBe(sha(at(Q + '.top')));
    expect(rec.steps.filter(s => !s.reads).map(s => s.label)).toEqual([]);
    // It waits for a file still being written, so what it saw is nothing to go by.
    expect(step(base, 'wait for 5.eqnvt.gro').reads).toEqual({});
  });
  it('the programs\' versions', async () => {
    const base = baseFolder(); await go(base, NVT, { gmxVersion: () => '2025.4' });
    expect(step(base, 'grompp 5.eqnvt').version).toBe('2025.4');
    expect(step(base, 'hydrogen masses (gromologist)').version).toBe('python 3.12.3, gromologist 0.334');
    expect(step(base, 'build the peptide (PyMOL)').version).toBe('python 3.12.3, PyMOL 3.1.0');
    expect('version' in step(base, 'write the topology')).toBe(false);
  });
  it('a file changed while a step reads it: said, since which text it used isn\'t known', async () => {
    const base = await nvt(), jobs = new Jobs(join(tmp('home'), 'jobs')), real = jobsExec(jobs);
    const s = await go(base, NPT, { ...real, exec: spec => { const r = real.exec(spec); if (spec.title.endsWith('grompp 6.eqnpt')) edit(base, 'eq_npt.mdp'); return r; } });
    expect(s.notes.filter(n => n.includes('was changed while'))).toEqual(['inputs/eq_npt.mdp was changed while "grompp 6.eqnpt" read it: which text it used isn\'t known']);
  });
});

describe('the mdp files a system was built with stay readable (T402)', () => {
  it('each text once, in inputs/ of its folder, recorded like every file a build writes', async () => {
    const base = await prepared(W), dir = join(base, S, 'inputs'), names = readdirSync(dir).sort();
    expect(names).toEqual(['10.us.1.mdp', 'awh_hmr.mdp', 'eq_npt.mdp', 'eq_nvt.mdp', 'hmr_multi.mdp', 'minim.mdp', 'pull.mdp']);
    for (const f of names) { expect(readFileSync(join(dir, f), 'utf8')).toBe(readFileSync(join(base, 'inputs', f), 'utf8')); expect(record(base).files[S + '/inputs/' + f].sha256).toBe(sha(join(dir, f))); }
    expect(record(base).folders).toContain(S + '/inputs');
  });
  it('an edited one gets the next free name, and the text from before is still there', async () => {
    const base = await nvt(), was = readFileSync(join(base, 'inputs/minim.mdp'), 'utf8');
    edit(base, 'minim.mdp');
    expect((await go(base, NPT)).status).toBe('built');
    const dir = join(base, S, 'inputs');
    expect(readdirSync(dir).sort()).toEqual(['eq_npt.mdp', 'eq_nvt.mdp', 'minim.mdp', 'minim_2.mdp']);
    expect(readFileSync(join(dir, 'minim.mdp'), 'utf8')).toBe(was);
    expect(readFileSync(join(dir, 'minim_2.mdp'), 'utf8')).toBe(was + 'nsteps = 7\n');
    // Each step says which it was.
    expect(step(base, 'grompp 4.minim').reads!['inputs/minim.mdp']).toBe(sha(join(dir, 'minim.mdp')));
    expect(step(base, 'charge check (in a temporary folder)').reads!['inputs/minim.mdp']).toBe(sha(join(dir, 'minim_2.mdp')));
  });
  it('one touched but the same is the same', async () => {
    const base = await nvt(); utimesSync(join(base, 'inputs/minim.mdp'), new Date(), new Date());
    await go(base, NPT);
    expect(readdirSync(join(base, S, 'inputs')).sort()).toEqual(['eq_npt.mdp', 'eq_nvt.mdp', 'minim.mdp']);
  });
  it('a file of yours of that name is never written over, and nothing goes through a link', async () => {
    const base = await nvt(); writeFileSync(join(base, S, 'inputs/eq_npt.mdp'), 'mine\n');
    await go(base, NPT);
    expect(readFileSync(join(base, S, 'inputs/eq_npt.mdp'), 'utf8')).toBe('mine\n');
    expect(existsSync(join(base, S, 'inputs/eq_npt_2.mdp'))).toBe(true);
    const other = baseFolder(), out = tmp('elsewhere');
    await go(other, only(W, 'sb')); rmSync(join(other, S, 'inputs'), { recursive: true }); symlinkSync(out, join(other, S, 'inputs'));
    const s = await go(other, only(W, 'sb', 'min'));
    expect([s.status, s.error]).toEqual(['failed', expect.stringContaining('/inputs is a link: nothing is written through it')]);
    expect(readdirSync(out)).toEqual([]);
  });
});

describe('the record\'s plan is the one its steps ran with (T407)', () => {
  const cases: [string, (p: BuildPlan) => BuildPlan, string][] = [
    ['salt', p => sci(p, { salt: 0.3 }), 'salt 0.15 → 0.3 M'],
    ['the box, which its step\'s label names', p => sci(p, { box: 8 }), 'box 7 → 8 nm'],
    ['another mdp file', p => mdp(p, { nvt: 'eq_nvt2.mdp' }), 'the mdp of nvt eq_nvt.mdp → eq_nvt2.mdp'],
    ['every walker\'s distance', p => sci(p, { walkers: p.science.walkers.map(x => +(x + 0.1).toFixed(2)) }), 'walkers at 0.4, 0.6, 0.8, 1, 1.5, 2, 2.5, 3 → 0.5, 0.7, 0.9, 1.1, 1.6, 2.1, 2.6, 3.1 nm'],
    ['fewer walkers', p => sci(p, { walkers: p.science.walkers.slice(0, 6) }), 'walkers at 0.4, 0.6, 0.8, 1, 1.5, 2, 2.5, 3 → 0.4, 0.6, 0.8, 1, 1.5, 2 nm'],
    ['the answers for this sequence', p => sci(p, { answersBySequence: { [Q]: '1 8 1 1' } }), 'pdb2gmx\'s answers 1 8 0 0 → 1 8 1 1'],
    ['the force field', p => sci(p, { forcefield: 'other' }), 'force field charmm36s-jul2022-prosECCo75 → other'],
    ['the restraints', p => sci(p, { restraints: { ...p.science.restraints, DIHRES_FC: 5 } }), 'restraints POSRES_FC_BB=400 POSRES_FC_SC=40 DIHRES_FC=4 → POSRES_FC_BB=400 POSRES_FC_SC=40 DIHRES_FC=5'],
  ];
  it.each(cases)('%s changed, and nothing rerun: the plan keeps what ran, and it is said', async (_, change, words) => {
    const base = await prepared(W), n = record(base).steps.length, s = await go(base, change(W)), rec = record(base);
    expect(rec.steps.length).toBe(n);
    expect(rec.plan.science).toEqual(W.science);
    expect(s.notes).toContain('not applied to what was done before: ' + words);
    expect(rec.steps.some(x => x.under)).toBe(false);
  });
  it('said once, not again when the plan is the old one', async () => {
    const base = await prepared(W);
    await go(base, sci(W, { salt: 0.3 })); await go(base, sci(W, { salt: 0.3 }));
    expect(record(base).notes.filter(n => n.startsWith('not applied')).length).toBe(1);
    await go(base, W);
    expect(record(base).notes.filter(n => n.startsWith('not applied'))).toEqual([]);
  });
  it('another sequence\'s answers, the plan\'s name and -maxwarn say nothing', async () => {
    const base = await prepared(W), s = await go(base, { ...sci(W, { maxwarn: 9, answersBySequence: { rrrrrrrr: '1 8 1 1' } }), name: 'another' });
    expect(s.notes.filter(n => n.startsWith('not applied'))).toEqual([]);
    expect([record(base).plan.science.maxwarn, record(base).plan.name]).toEqual([6, W.name]);
  });
  it('a tile turned off after its steps ran: the plan keeps it, it is said, and a stage still to do has the new plan\'s', async () => {
    const without = (p: BuildPlan, type: string): BuildPlan => ({ ...p, stages: p.stages.map(s => ({ ...s, tiles: s.tiles.map(t => (t.type === type ? { ...t, on: false } : t)) })) }), base = await prepared(W);
    const s = await go(base, without(without(W, 'hmr'), 'charge'));
    expect([record(base).plan.stages, s.notes.filter(n => n.startsWith('not applied'))]).toEqual([W.stages, ['not applied to what was done before: hydrogen masses on → off · charge check on → off']]);
    const later = await nvt();
    await go(later, without(NPT, 'charge'));
    expect([record(later).plan.stages[3].tiles.map(t => t.on), record(later).steps.some(x => x.label.startsWith('charge check'))]).toEqual([[true, false], false]);
  });
  it('a value whose steps are still to do is the new plan\'s: the walkers after the pull', async () => {
    const base = baseFolder(), later = sci(W, { walkers: [0.5, 0.9] });
    expect((await go(base, W)).status).toBe('cluster');
    const s = await go(base, later);
    expect(record(base).plan.science.walkers).toEqual([0.5, 0.9]);
    expect(s.notes.filter(n => n.startsWith('not applied'))).toEqual([]);
  });
  it('a step that ran under an older plan says so, and the plan is the later steps\'', async () => {
    const base = await nvt(), s = await go(base, sci(NPT, { maxwarn: 9 }));
    expect(s.status).toBe('built');
    expect(record(base).plan.science.maxwarn).toBe(9);
    expect(step(base, 'grompp 4.minim').under).toEqual({ maxwarn: 6 });
    expect(step(base, 'grompp 6.eqnpt').under).toBeUndefined();
    // Back at the old value with nothing to run, each still says what it ran with.
    await go(base, sci(NPT, { maxwarn: 6 }));
    expect([record(base).plan.science.maxwarn, step(base, 'grompp 4.minim').under, step(base, 'grompp 6.eqnpt').argv.join(' ')]).toEqual([9, { maxwarn: 6 }, expect.stringContaining('-maxwarn 9')]);
  });
});

describe('a record from before', () => {
  it('reads as it is: nothing is made up, and the file isn\'t rewritten', () => {
    const root = join(tmp('base'), S); mkdirSync(root, { recursive: true });
    copyFileSync(new URL('./fixtures/build/build-json-plan-v3.json', import.meta.url), join(root, 'build.json'));
    const before = readFileSync(join(root, 'build.json'), 'utf8'), at = statSync(join(root, 'build.json')).mtimeMs, rec = readRecord(root)!;
    expect(rec.steps.some(s => s.reads || s.under || s.version)).toBe(false);
    expect([rec.plan.science.salt, rec.status]).toEqual([DEFAULT_PLAN.science.salt, 'cluster']);
    expect([readFileSync(join(root, 'build.json'), 'utf8') === before, statSync(join(root, 'build.json')).mtimeMs]).toEqual([true, at]);
  });
  it('continued with another value: said by what its build.json has, which may not be what ran', async () => {
    const base = await prepared(W), file = join(base, S, 'build.json'), rec = record(base);
    writeFileSync(file, JSON.stringify({ ...rec, plan: sci(rec.plan, { salt: 0.3 }), steps: rec.steps.map(({ reads: _r, ...s }) => s) }));
    const s = await go(base, W);
    expect(s.notes).toContain('not applied to what was done before: salt 0.3 → 0.15 M (0.3 is what its build.json has: a gmx-cypher from before did not record what ran)');
    expect(record(base).steps.some(x => x.under)).toBe(false);
  });
  it('continued, its old steps stay without, and the new ones have theirs', async () => {
    const base = await copied(await nvt()), file = join(base, S, 'build.json'), rec = record(base);
    writeFileSync(file, JSON.stringify({ ...rec, steps: rec.steps.map(({ reads: _r, version: _v, ...s }) => s) }));
    expect((await go(base, NPT)).status).toBe('built');
    expect(step(base, 'grompp 5.eqnvt').reads).toBeUndefined();
    expect(step(base, 'grompp 6.eqnpt').reads!['inputs/eq_npt.mdp']).toBe(sha(join(base, 'inputs/eq_npt.mdp')));
  });
});
