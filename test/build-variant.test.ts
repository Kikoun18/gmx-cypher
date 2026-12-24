// The variant is a choice (8d R1): a method's hydrogen masses and water are kept beside its name, and a name without
// one still says it. The frozen files come first, written by the code before 8d: build-plan-v3.json (a saved plan),
// build-draft-v3.json (the page's draft), build-json-8c.json (one system built with the fakes, its base folder as
// /base) and steps-before-8d.txt (every step of the four methods of that plan with every stage on).
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readRecord } from '../server/build-run';
import { buildAgain, buildBeside, changeHere, previewChange } from '../server/change-system';
import { readBuildDraft } from '../src/buildDraft';
import { howBuilt, type BuiltRecord } from '../src/lib/build/howBuilt';
import { inputsOf } from '../src/lib/build/inputs';
import { alone, DEFAULT_PLAN, methodVariant, nameAgainst, systemsOf, systemsProblems, upgradePlan, variantName, variantOf, variantProblems, type BuildPlan, type Systems, type Variant } from '../src/lib/build/plan';
import { systemsFromProject } from '../src/lib/build/project';
import { planSystem } from '../src/lib/build/steps';
import { hmrTopology, topologyText } from '../src/lib/build/text';
import { apiServer, baseFolder, tmp } from './helpers';
import { builder, ONE, opts } from './umbrella-system';

const fixture = (f: string) => new URL('./fixtures/build/' + f, import.meta.url), read = (f: string) => readFileSync(fixture(f), 'utf8');
const V3 = upgradePlan(JSON.parse(read('build-plan-v3.json'))) as BuildPlan, BEFORE = read('steps-before-8d.txt').split('\n\n').map(p => p.trim().split('\n'));
const every = (p: BuildPlan): BuildPlan => ({ ...p, stages: p.stages.map(s => ({ ...s, on: true })) });
const v = (hmr: boolean, fast: boolean): Variant => ({ hmr, fast });
const systems = (methods: string[], more: Partial<Systems> = {}): Systems => ({ methods, saccharides: ['o111'], sequences: ['hhhhhhhh'], repeats: 0, ...more });
const planned = (s: Systems) => planSystem(every(V3), systemsOf(s)[0], { base: '/base' }).map(x => JSON.stringify([x.stage, x.cwd, x.program, ...x.argv].concat(x.stdin ? ['<', x.stdin] : [])));
const FOUR: [string, string, Variant][] = [['original', 'orig+6', v(false, false)], ['fast water', 'fast+6', v(false, true)], ['hmr', 'hmr+6', v(true, false)], ['hmr + fast water', 'hmr+fast+6', v(true, true)]];
/** The build plan without the tile that repartitions the hydrogen masses. */
const noTile: BuildPlan = { ...DEFAULT_PLAN, stages: DEFAULT_PLAN.stages.map(s => ({ ...s, tiles: s.tiles.map(t => (t.type === 'hmr' ? { ...t, on: false } : t)) })) };
/** The test base folder with plain water, which only a method without fast reads. */
const base = () => { const b = baseFolder(); writeFileSync(join(b, 'ff/charmm36s-jul2022-prosECCo75.ff/tip3p.itp'), '; yours\n'); return b; };

describe('each variant, from the choice and not the name', () => {
  it.each(FOUR)('%s: every step as the planner before 8d made it for %s, by its name, and under a name that says nothing', (name, method, variant) => {
    const was = BEFORE.find(p => p[0] === '# ' + method)!.slice(1);
    expect(variantName(variant)).toBe(name);
    expect(planned(systems([method]))).toEqual(was);
    expect(planned(systems(['mine'], { variants: { mine: variant } }))).toEqual(was.map(l => l.replaceAll('/' + method + '/', '/mine/').replaceAll(method + '_', 'mine_')));
  });
  it('its topology, its water and its input files too', () => {
    const [plain, fast] = [v(true, false), v(true, true)].map(x => systemsOf(systems(['mine'], { variants: { mine: x } }))[0]);
    expect([plain, fast].map(s => /ff\/\S*\/(\w+)\.itp" +; fast and slow/.exec(topologyText(s, V3.science))![1])).toEqual(['tip3p', 'TIP3PF_orig']);
    expect([plain, fast].map(s => hmrTopology(topologyText(s, V3.science), s).includes('TIP3PF_HMR.itp'))).toEqual([false, true]);
    expect([plain, fast].map(s => inputsOf(V3, s).filter(i => /tip3/i.test(i.path)).map(i => i.path.split('/').pop()))).toEqual([['tip3p.itp'], ['TIP3PF_orig.itp', 'TIP3PF_HMR.itp']]);
  });
  it('a repeat has its method\'s variant; one named like a method listed has that one\'s', () => {
    const s = systems(['mine', 'miner'], { repeats: 1, variants: { mine: v(true, true), miner: v(true, false) } });
    expect(systemsOf(s).map(x => [x.method, variantName(x.variant)])).toEqual([['mine', 'hmr + fast water'], ['miner', 'hmr'], ['minerr', 'hmr']]);
  });
});

describe('a name without a variant says it, as before', () => {
  const store = new Map<string, string>();
  beforeEach(() => { (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, x: string) => store.set(k, x) }; });
  afterEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage; });
  it('the frozen draft: its methods, by the letters of their names', () => {
    store.set('gmx-cypher-build', read('build-draft-v3.json'));
    const s = readBuildDraft().systems;
    expect(s.variants).toBeUndefined();
    expect(s.methods.map(m => [m, variantName(methodVariant(s, m))])).toEqual([['hmr+fast+6', 'hmr + fast water'], ['orig+6', 'original'], ['fasthmr', 'hmr + fast water'], ['HMR+x', 'original']]);
    expect(methodVariant({ variants: {} }, 'constructor')).toEqual(v(false, false));
  });
  it('the frozen build.json: read, not rewritten, and in the text of how it was built', () => {
    const root = join(tmp('base'), 'solutions/hmr+fast+6/o111/hhhhhhhh');
    mkdirSync(root, { recursive: true }); copyFileSync(fixture('build-json-8c.json'), join(root, 'build.json'));
    const rec = readRecord(root)!;
    expect([rec.system.variant, variantOf(rec.system)]).toEqual([undefined, v(true, true)]);
    expect(readFileSync(join(root, 'build.json'), 'utf8')).toBe(read('build-json-8c.json'));
    expect(howBuilt(rec as BuiltRecord, '0')).toContain('variant: hmr + fast water · TIP3PF water, hydrogen masses repartitioned by gromologist');
    writeFileSync(join(root, 'build.json'), JSON.stringify({ ...rec, system: { ...rec.system, variant: { hmr: 'yes' } } }));
    expect(readRecord(root)).toBeNull();
  });
  it('a project\'s row groups: shown as they are read, capitals included', () => {
    const s = systemsFromProject({ name: 'p', columns: [{ k: 'o111', label: 'O111' }], rows: ['hmr+fast+6', 'HMR+fast', 'slow'].map(group => ({ name: 'H', seq: 'HHHHHHHH', group, runs: {} })), settings: { pattern: '', pathPattern: '' } } as never).systems;
    expect(s.methods.map(m => variantName(methodVariant(s, m)))).toEqual(['hmr + fast water', 'fast water', 'original']);
    expect(nameAgainst('HMR+fast', methodVariant(s, 'HMR+fast'))).toEqual({ stop: [], note: ['capitals in a name are not read as hmr: its hydrogen masses stay as they are'] });
  });
});

describe('a name against its variant (T456), and the hydrogen masses tile', () => {
  it.each([
    ['hmr+6', v(false, false), ['its name says hmr, and its hydrogen masses stay as they are: change one of them'], []],
    ['hmr+fast+6', v(true, false), ['its name says fast, and its water is TIP3P: change one of them'], []],
    ['batch7', v(true, true), [], ['its name doesn\'t say hmr or fast: only build.json does']],
    ['hmr+6', v(true, true), [], ['its name doesn\'t say fast: only build.json does']],
    ['hmr+fast+6', v(true, true), [], []], ['original+6', v(false, false), [], []],
  ])('%s, %j', (method, variant, stop, note) => { expect(nameAgainst(method, variant)).toEqual({ stop, note }); });
  it('stops the build; the tile off stops only what has the masses, and not while the solution builder is off', () => {
    expect(variantProblems(DEFAULT_PLAN, systems(['hmr+6', 'fast+6'], { variants: { 'hmr+6': v(false, false) } }))).toEqual(['hmr+6: its name says hmr, and its hydrogen masses stay as they are: change one of them']);
    expect(variantProblems(noTile, systems(['hmr+6', 'fast+6', 'mine'], { variants: { mine: v(true, false) } }))).toEqual([expect.stringMatching(/^hmr\+6, mine: the build plan's hydrogen masses tile is off/)]);
    expect(variantProblems({ stages: noTile.stages.map(s => (s.id === 'sb' ? { ...s, on: false } : s)) }, systems(['hmr+6']))).toEqual([]);
    // A repeat's name counts as well.
    expect(variantProblems(DEFAULT_PLAN, systems(['hm'], { repeats: 1 }))).toEqual([expect.stringMatching(/^hmr: its name says hmr/)]);
  });
  it('systems from the page: a variant is two choices, on or off', () => {
    expect(systemsProblems(systems(['m'], { variants: { m: v(true, false) } }))).toEqual([]);
    for (const variants of [[], { m: { hmr: true } }, { m: { hmr: 1, fast: 0 } }, 'x']) expect(systemsProblems({ ...systems(['m']), variants })).toEqual(['variants has hmr and fast, on or off, for each method']);
  });
  it('POST /api/build/start refuses both, in words, with nothing written', async () => {
    const b = base(), api = await apiServer();
    api.ctx.config.base = b; api.ctx.config.allow = [b];
    try {
      const start = (plan: BuildPlan, s: Systems) => api.call<{ error: string }>('/api/build/start', { plan, systems: s });
      const said = await start(DEFAULT_PLAN, systems(['hmr+6'], { variants: { 'hmr+6': v(false, false) } })), off = await start(noTile, systems(['hmr+6']));
      expect([said.status, said.json.error]).toEqual([409, expect.stringMatching(/^hmr\+6: its name says hmr/)]);
      expect([off.status, off.json.error]).toEqual([409, expect.stringMatching(/tile is off/)]);
      expect(existsSync(join(b, 'solutions'))).toBe(false);
    } finally { await api.close(); }
  });
});

describe('a build in a variant', () => {
  const short = (...on: string[]): BuildPlan => ({ ...DEFAULT_PLAN, stages: DEFAULT_PLAN.stages.map(s => ({ ...s, on: on.includes(s.id) })) });
  const at = (b: string, m: string) => join(b, 'solutions', m, 'o111/hhhhhhhh'), record = (b: string, m: string) => readRecord(at(b, m))!, go = async (b: string, p: BuildPlan, s: Systems) => (await builder().start(p, s, opts(b)).done).systems[0];
  const heavy = (b: string, m: string) => record(b, m).steps.some(s => s.label.startsWith('hydrogen masses'));
  it('build.json has it, and what follows from the record keeps it: beside, again, continued', async () => {
    const b = base(), p = short('sb');
    expect((await go(b, p, systems(['batch7'], { variants: { batch7: v(true, false) } }))).status).toBe('built');
    expect(record(b, 'batch7').system).toEqual({ dir: 'solutions/batch7/o111/hhhhhhhh', method: 'batch7', variant: v(true, false), saccharide: 'o111', sequence: 'hhhhhhhh' });
    expect(record(b, 'batch7').notes).toContain('its name doesn\'t say hmr: only build.json does');
    expect([heavy(b, 'batch7'), readFileSync(join(at(b, 'batch7'), 'hhhhhhhh.top'), 'utf8').includes('tip3p.itp')]).toEqual([true, true]);
    const run = builder(), beside = { ...p, science: { ...p.science, salt: 0.3 } };
    expect(() => buildBeside(run, { folder: at(b, 'batch7'), plan: beside, method: 'fast7' })).toThrow('fast7: its name says fast, and its water is TIP3P');
    await buildBeside(run, { folder: at(b, 'batch7'), plan: beside, method: 'batch7_salt0.3' }).done;
    await buildAgain(run, { folder: at(b, 'batch7') }).done;
    for (const m of ['batch7_salt0.3', 'batch7r']) expect([m, record(b, m).system.variant, heavy(b, m)]).toEqual([m, v(true, false), true]);
    const on = await go(b, short('sb', 'min'), systems(['batch7'], { variants: { batch7: v(true, false) } }));
    expect([on.status, record(b, 'batch7').system.variant]).toEqual(['built', v(true, false)]);
  });
  it('the same name in another variant leaves the system there as it is', async () => {
    const b = base(), p = short('sb');
    await go(b, p, systems(['batch7'], { variants: { batch7: v(true, false) } }));
    const was = readFileSync(join(at(b, 'batch7'), 'build.json'), 'utf8'), s = await go(b, short('sb', 'min'), systems(['batch7']));
    expect([s.status, s.notes.at(-1)]).toEqual(['skipped', 'solutions/batch7/o111/hhhhhhhh was built as hmr, and original is asked: it is left as it is · build that one under another name']);
    expect(readFileSync(join(at(b, 'batch7'), 'build.json'), 'utf8')).toBe(was);
  });
  it('the tile off: no build of one with the masses, no change that would do its solution builder again, and nothing moved', async () => {
    const b = base(), p = short('sb', 'min'), off = { ...noTile, stages: noTile.stages.map(s => ({ ...s, on: ['sb', 'min'].includes(s.id) })) };
    expect((await go(b, off, ONE)).error).toMatch(/tile is off/);
    expect(existsSync(at(b, 'hmr+fast+6'))).toBe(false);
    const run = builder();
    await run.start(p, ONE, opts(b)).done;
    const ask = { folder: at(b, 'hmr+fast+6'), plan: { ...off, science: { ...off.science, box: 8 } } }, was = readFileSync(join(ask.folder, 'build.json'), 'utf8');
    expect(previewChange(run, ask).stuck).toMatch(/tile is off/);
    await expect(changeHere(run, ask, true)).rejects.toThrow(/tile is off/);
    expect(() => buildBeside(run, { ...ask, method: 'hmr+fast+6_box8' })).toThrow(/tile is off/);
    expect([readFileSync(join(ask.folder, 'build.json'), 'utf8') === was, existsSync(join(ask.folder, 'replaced'))]).toEqual([true, false]);
    // One system alone, as a build takes it.
    expect(systemsOf(alone(record(b, 'hmr+fast+6').system))[0]).toMatchObject({ method: 'hmr+fast+6', variant: v(true, true) });
  });
});
