// One system in several variants (8d R4): every system ticked in one ticked in all four, built together, each with its
// own folder, files and place in the Matrix; together in the overview, with what else differs between them by their
// records; their PMFs of one kind on one graph, each under its method's name.
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { NodeBackend } from '../../matrix/scripts/node-backend';
import { newVault } from '../../matrix/test/helpers';
import { besides } from '../server/compare-plan';
import { listOverview } from '../server/overview';
import { kit } from '../src/core/index';
import { recordNames } from '../src/decypher/sources';
import { firstOf, groupsOf, groupText, OVERVIEW_TEMPLATE, overviewRows, type OverviewRow } from '../src/lib/build/overview';
import { forTwoFs } from '../src/lib/build/mdp';
import { systemLanding } from '../src/lib/build/landing';
import { allFour, DEFAULT_PLAN, fourName, systemsOf, tickedCells, variantKey, VARIANTS, withMdp, type BuildPlan, type Science, type Systems } from '../src/lib/build/plan';
import { listProjects, openVault, readProject } from '../server/vault';
import { apiServer, baseFolder, tmp } from './helpers';
import { builder, copied, opts } from './umbrella-system';

const ALL = VARIANTS.map(variantKey), FOUR = ALL.map(k => fourName(k, '6')), Q = 'hhhhhhhh', at = (m: string) => 'solutions/' + m + '/o111/' + Q;
const systems = (more: Partial<Systems> = {}): Systems => ({ methods: ['hmr+fast+6'], saccharides: ['o111'], sequences: [Q], repeats: 0, ...more });
const sci = (x: Partial<Science>, p: BuildPlan = DEFAULT_PLAN): BuildPlan => ({ ...p, science: { ...p.science, ...x } });
const LONG = 'dt = 0.004\nnsteps = 1000\n';
// awh.mdp is awh_hmr.mdp at 2 fs, as your own two are meant to be.
const inputs = (b: string) => { writeFileSync(join(b, 'ff/charmm36s-jul2022-prosECCo75.ff/tip3p.itp'), '; yours\n'); for (const f of ['pull', 'awh_hmr']) writeFileSync(join(b, 'inputs/' + f + '.mdp'), LONG); writeFileSync(join(b, 'inputs/awh.mdp'), forTwoFs(LONG).text); };
let four: string;
beforeAll(async () => {
  four = baseFolder(); inputs(four);
  const run = await builder().start(DEFAULT_PLAN, allFour(systems(), '6'), opts(four)).done;
  if (run.systems.some(s => s.status !== 'cluster')) throw new Error(run.systems.map(s => s.method + ' ' + s.status + ' ' + s.error).join('\n'));
}, 60_000);
/** Built beside the four, in a copy of their base folder. */
const beside = async (methods: string[], plan: BuildPlan, before = (_b: string) => {}) => { const b = await copied(four); before(b); await builder().start(plan, systems({ methods }), opts(b)).done; return b; };
const differs = (b: string, first: string, other: string) => besides(join(b, at(first)), join(b, at(other)));
const same = { from: 'original+6', differs: [], unknown: [], todo: false };

describe('all four variants of these systems', () => {
  it('a system ticked in one is ticked in all four; what isn\'t ticked stays so, and your own methods stay', () => {
    const s = allFour(systems({ methods: ['mine', 'hmr+6'], saccharides: ['o111', 'pg'], only: ['mine/pg/' + Q, 'hmr+6/o111/' + Q], sequences: [Q, 'aaaaaaaa'] }), '6');
    expect(s.methods).toEqual(['mine', 'hmr+6', 'original+6', 'fast+6', 'hmr+fast+6']);
    expect([...tickedCells(s)].sort()).toEqual(['mine/pg/' + Q, ...FOUR.flatMap(m => [m + '/o111/' + Q, m + '/pg/' + Q])].sort());
    expect(allFour(s, '6')).toEqual(s);
  });
  it('before a method is there: every system of the lists, in the four', () => {
    expect(systemsOf(allFour(systems({ methods: [] }), '7')).map(x => [x.method, variantKey(x.variant)])).toEqual(ALL.map(k => [k + '+7', k]));
    expect(tickedCells(allFour(systems({ only: [] }), '6')).size).toBe(0);
  });
});

describe('one system in four variants', () => {
  it('four folders, four sets of files, one landing each, by the Matrix\'s own code', async () => {
    const made = FOUR.map(m => ['build.json', Q + '.top', '3.salted.gro', '7.awh/7.awh.tpr', '8.pull/8.pull.tpr'].filter(f => existsSync(join(four, at(m), f))).length);
    expect(made).toEqual([5, 5, 5, 5]);
    expect(new Set(FOUR.map(m => readFileSync(join(four, at(m), 'build.json'), 'utf8'))).size).toBe(4);
    const dir = tmp('vault'), { svc, vault } = await newVault(new NodeBackend(dir));
    await svc.flush(); await vault.close();
    const v = await openVault(dir), { store } = await readProject(v, (await listProjects(v))[0].id);
    const lands = systemsOf(allFour(systems(), '6')).map(sys => systemLanding(store, DEFAULT_PLAN, sys, four)!);
    expect(lands.map(l => [l.group, l.folder, l.run, l.problems]).sort()).toEqual(FOUR.map(m => [m, at(m) + '/9.multiwalker/1', 1, []]).sort());
    expect(new Set(lands.map(l => l.name)).size).toBe(4);
  });
});

describe('what differs between them', () => {
  it('nothing but the variant, for four built from one plan: also where one\'s files were made for 2 fs', () => {
    for (const m of FOUR.slice(1)) expect([m, differs(four, FOUR[0], m)]).toEqual([m, same]);
  });
  it('the first with a 2 fs file of its own, or the others by a plan without 2 fs files', async () => {
    const own = withMdp(DEFAULT_PLAN.science, 'pull', VARIANTS[0], 'pull_own.mdp'), text = (b: string) => writeFileSync(join(b, 'inputs/pull_own.mdp'), 'dt = 0.002\nnsteps = 2000\nnstcalcenergy = 100\nref_t = 310\n');
    const b = await beside(['original+own'], sci(own), text), d = differs(b, 'original+own', 'hmr+6')!;
    expect(d.differs).toEqual([expect.stringMatching(/^the mdp of pull pull_own\.mdp → pull\.mdp made for 2 fs · .*ref_t 310 → not set/)]);
    expect(d.differs[0]).not.toMatch(/dt |nsteps/);
    // Another length is one, whatever the time step.
    const c = await copied(four);
    writeFileSync(join(c, 'inputs/awh.mdp'), 'dt = 0.002\nnsteps = 9000\nnstlog = 2000\nnstenergy = 2000\n');
    await builder().start(DEFAULT_PLAN, systems({ methods: ['original+long'] }), opts(c)).done;
    expect(differs(c, 'original+long', 'hmr+6')!.differs).toEqual(['the mdp of awh awh.mdp → awh_hmr.mdp made for 2 fs · nsteps 9000 → 2000']);
    const bare = await beside(['hmr+old'], sci({ mdpOwn: {} }));
    expect(differs(bare, 'original+6', 'hmr+old')).toEqual(same);
  });
  it('the salt, the box, and a file edited between two builds, in words', async () => {
    const b = await beside(['hmr+salt'], sci({ salt: 0.3, box: 8 }), x => writeFileSync(join(x, 'inputs/eq_nvt.mdp'), readFileSync(join(x, 'inputs/eq_nvt.mdp'), 'utf8') + 'nsteps = 7\n'));
    expect(differs(b, 'original+6', 'hmr+salt')!.differs).toEqual(['box 7 nm → 8 nm', 'salt 0.15 M → 0.3 M', expect.stringMatching(/^inputs\/eq_nvt\.mdp another text · nsteps .* → 7$/)]);
  });
  it('one built part of the way, one recorded before 8c, and a folder without a build.json: only what is known is said', async () => {
    const part = await beside(['original+part'], { ...DEFAULT_PLAN, stages: DEFAULT_PLAN.stages.map(s => ({ ...s, on: s.id === 'sb' })) });
    expect(differs(part, 'original+part', 'hmr+6')).toEqual({ ...same, from: 'original+part', todo: true });
    const b = await copied(four), file = join(b, at('hmr+6'), 'build.json'), rec = JSON.parse(readFileSync(file, 'utf8'));
    writeFileSync(file, JSON.stringify({ ...rec, steps: rec.steps.map(({ reads: _reads, ...s }: { reads: unknown }) => s) }));
    expect(differs(b, 'original+6', 'hmr+6')).toMatchObject({ unknown: ['what its steps read'] });
    cpSync(join(b, at('fast+6')), join(b, at('found')), { recursive: true, filter: f => !f.endsWith('build.json') });
    expect(differs(b, 'original+6', 'found')).toBeNull();
  });
});

describe('the overview groups them', () => {
  const rowsOf = (b: string) => overviewRows(listOverview(join(b, 'solutions'), OVERVIEW_TEMPLATE, [b])).rows, said = (r: OverviewRow) => [r.method, r.variant && r.variant.key + ' by ' + r.variant.by];
  it('by saccharide and sequence, its variants together in their order; a system found is said by its name, or not known', async () => {
    const b = await copied(four);
    for (const m of ['hmr+9', 'charmm+4']) cpSync(join(b, at('fast+6')), join(b, at(m)), { recursive: true, filter: f => !f.endsWith('build.json') });
    cpSync(join(b, at('hmr+9')), join(b, 'solutions/hmr+9/pg/' + Q), { recursive: true });
    const groups = groupsOf(rowsOf(b));
    expect(groups.map(g => [g.key, g.rows.map(said)])).toEqual([
      ['o111 / ' + Q, [['original+6', 'original by record'], ['fast+6', 'fast by record'], ['hmr+6', 'hmr by record'], ['hmr+9', 'hmr by name'], ['hmr+fast+6', 'hmr+fast by record'], ['charmm+4', null]]],
      ['pg / ' + Q, [['hmr+9', 'hmr by name']]],
    ]);
    expect(groups.map(g => groupText(g.rows))).toEqual(['6 systems', '1 variant']);
    expect(groupText(rowsOf(four))).toBe('4 variants');
    // Each built here against the first built here; a system found isn't compared.
    expect(firstOf(rowsOf(b))).toEqual(Object.fromEntries(FOUR.slice(1).map(m => [m + '/o111/' + Q, 'original+6/o111/' + Q])));
  });
  it('the answer the page asks for, with the plan\'s: only inside the allowed folders', async () => {
    const s = await apiServer(), root = join(four, 'solutions'), rels = FOUR.map(m => m + '/o111/' + Q);
    await s.call('/api/config', { allow: [four], base: four });
    const { json } = await s.call('/api/build/compare', { root, rels, plan: DEFAULT_PLAN, first: { [rels[2]]: rels[0] } });
    expect(json).toMatchObject({ systems: { [rels[2]]: { word: 'as the plan' } }, besides: { [rels[2]]: same } });
    expect((await s.call('/api/build/compare', { root, rels: [], plan: DEFAULT_PLAN, first: { [rels[2]]: '../../elsewhere' } })).status).toBeGreaterThanOrEqual(400);
    await s.close();
  });
});

describe('their PMFs on one graph', () => {
  it('without a project, each by the folders that tell it from the others: its method\'s, and its sequence\'s where two systems are there', () => {
    const rec = (m: string, q = Q) => ({ label: 'awh_7.awh', path: '/b/solutions/' + m + '/o111/' + q + '/7.awh/awh/awh_7.awh.run.json' });
    expect(recordNames(FOUR.map(m => rec(m)))).toEqual(FOUR.map(m => 'awh_7.awh · ' + m));
    expect(recordNames([rec('hmr+6'), rec('fast+6'), rec('hmr+6', 'aa'), rec('fast+6', 'aa'), { label: 'awh_7.awh', path: null }, { label: 'rdf', path: '/b/x/rdf.run.json' }]))
      .toEqual(['hmr+6/' + Q, 'fast+6/' + Q, 'hmr+6/aa', 'fast+6/aa'].map(n => 'awh_7.awh · ' + n).concat('awh_7.awh', 'rdf'));
  });
  it('in the connected project, each by its method\'s folder', () => {
    const place = (method: string) => ({ analysis: 'PMF', by: 'multiwalker AWH', project: 'p', method, column: 'o111', sequence: Q, run: '1' });
    expect(kit.resultNames(FOUR.map(m => ({ label: 'awh', place: place(m) })))).toEqual(FOUR);
  });
});
