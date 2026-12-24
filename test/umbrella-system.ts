// A system whose umbrella windows are prepared and wait for the cluster, for the tests of what may be done to them (G1,
// 8b R2, R4): built with the fake tools once per plan, copied for each test. What a run left there is constructed.
import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { Builder, jobsExec, type BuildRecord } from '../server/build-run';
import type { ClusterRead } from '../server/cluster';
import { Jobs } from '../server/jobs';
import { stateOf } from '../src/lib/cluster';
import { DEFAULT_PLAN, type BuildPlan, type Window } from '../src/lib/build/plan';
import { expect } from 'vitest';
import { baseFolder, FAKE_GMX, RUNNER, tmp } from './helpers';

export const ONE = { methods: ['hmr+fast+6'], saccharides: ['o111'], sequences: ['hhhhhhhh'], repeats: 0 };
export const S = 'solutions/hmr+fast+6/o111/hhhhhhhh', RUN = ['9.us.gro', '9.us.xtc', '9.us_pullf.xvg'];
export const EIGHT: Window[] = [0.4, 0.6, 0.8, 1, 1.5, 2, 2.5, 3].map((at, i) => ({ n: i + 1, at, k: 1000 }));
export const plan = (windows: Window[], stages: string[] = ['us'], walkers = DEFAULT_PLAN.science.walkers): BuildPlan => ({
  ...DEFAULT_PLAN, science: { ...DEFAULT_PLAN.science, walkers, umbrella: { windows, last: 9 } },
  stages: DEFAULT_PLAN.stages.map(s => ({ ...s, on: !['walkers', 'us'].includes(s.id) || stages.includes(s.id), tiles: s.tiles.map(t => ({ ...t, on: t.type !== 'glucose' })) })),
});
export const opts = (base: string) => ({ base, ifExists: 'continue' as const, onFailure: 'next' as const });
export function builder(more: Partial<ConstructorParameters<typeof Builder>[0]> = {}) {
  const home = tmp('home'), jobs = new Jobs(join(home, 'builds/jobs')), { exec, cancel } = jobsExec(jobs);
  return new Builder({ home, version: '0', exec, cancel, tools: () => ({ gmx: FAKE_GMX, python: RUNNER + 'test/fake-python.mjs' }), wait: { every: 20, max: 2000 }, ...more });
}
/** Every file under a system's folder with its SHA-256. */
export function hashes(base: string): Record<string, string> {
  const root = join(base, S);
  return Object.fromEntries(readdirSync(root, { recursive: true, withFileTypes: true }).filter(e => e.isFile())
    .map(e => join(e.parentPath, e.name)).sort().map(p => [relative(root, p), createHash('sha256').update(readFileSync(p)).digest('hex')]));
}
/** Every file there with its SHA-256 and its time: what an action on one window leaves as it was. */
export const stamps = (base: string) => Object.fromEntries(Object.entries(hashes(base)).map(([p, h]) => [p, h + ' ' + statSync(join(base, S, p)).mtimeMs]));
export const record = (base: string): BuildRecord => JSON.parse(readFileSync(join(base, S, 'build.json'), 'utf8'));
export const put = (base: string, folder: string, names: string[]) => names.forEach(n => writeFileSync(join(base, S, folder, n), 'constructed: left by a run on the cluster\n'));
/** The cluster tab's last read, with one job in a step's folder (as qq prints it from the storage). */
export const queued = (folder: string, letter: string): ClusterRead => ({ at: '2026-12-22T10:00:00.000Z', finished: false, ended: [], eta: { ok: true, path: '', sha256: '', lines: [], other: [] },
  qq: { ok: true, path: 'qq', args: ['jobs', '-e'], table: { jobs: [{ id: '1500135.robox', key: '1500135', state: stateOf(letter), inputDir: '/mnt/storage-brno12/home/x/' + S + '/' + folder }], other: [] } } } as unknown as ClusterRead);

/** A base folder whose system waits for the cluster, its windows (and walkers) prepared; built once per plan, copied for each test. */
const made = new Map<string, Promise<string>>();
export async function prepared(p: BuildPlan): Promise<string> {
  const key = JSON.stringify(p);
  if (!made.has(key)) made.set(key, (async () => {
    const base = baseFolder(), b = builder();
    cpSync(new URL('./fixtures/build/us/10.us.1.mdp', import.meta.url), join(base, 'inputs/10.us.1.mdp'));
    writeFileSync(join(base, 'inputs/pull.mdp'), '; pull.mdp\ndt                      = 0.004\nnstxout-compressed      = 10000\n');
    await b.start(p, ONE, opts(base)).done;
    // The pull as the cluster leaves it: a pullx.xvg row every 2 ps over the notebook's span, its trajectory a placeholder.
    writeFileSync(join(base, S, '8.pull/pullx.xvg'), Array.from({ length: 15001 }, (_, i) => (2 * i).toFixed(1) + '\t' + (0.4 + (3.27 - 0.4) * i / 15000).toFixed(4)).join('\n') + '\n');
    put(base, '8.pull', ['8.pull.xtc', '8.pull.edr']);
    const s = (await b.start(p, ONE, opts(base)).done).systems[0];
    if (s.status !== 'cluster' || s.error) throw new Error('not prepared: ' + s.error);
    return base;
  })());
  return copied(await made.get(key)!);
}
export async function copied(base: string): Promise<string> {
  const copy = tmp('held');
  cpSync(base, copy, { recursive: true, preserveTimestamps: true });
  return copy;
}
/** A builder that knows a prepared system (its build does nothing: every step was done), and that build's id. */
export async function known(base: string, p: BuildPlan, more: Parameters<typeof builder>[0] = {}) {
  const b = builder(more), run = (await b.start(p, ONE, opts(base)).done).id;
  return { b, run };
}
/** qq's answer to a read made now: no job, or the one in a folder. */
export const now = (folder?: string, letter = 'R'): (() => Promise<ClusterRead>) => async () => {
  const r = queued(folder ?? '', letter);
  return { ...r, at: new Date().toISOString(), ...(folder == null && r.qq.ok ? { qq: { ...r.qq, table: { ...r.qq.table, jobs: [] } } } : {}) };
};

export const PLAN = plan(EIGHT), US = S + '/9.us', QQINFO = 'hmr+fast+6_us_hhhhhhhh_3.qqinfo';
/** The eight windows as the cluster leaves them, all but `not` done; window 3 with qq's own file, and a start frame that is its own. */
export async function finished(more: Parameters<typeof known>[2] = {}, not: number[] = []) {
  const base = await prepared(PLAN);
  for (const w of EIGHT) if (!not.includes(w.n)) put(base, '9.us/' + w.n, RUN);
  writeFileSync(join(base, S, '9.us/4/9.us.gro'), 'constructed: window 4\'s last frame\n');
  copyFileSync(RUNNER + 'test/fixtures/build/us/finished/job.qqinfo', join(base, US, '3', QQINFO));
  const { b, run } = await known(base, PLAN, { jobsNow: now(), ...more });
  return { base, b, at: { run, dir: S, window: 3 } };
}
/** Refused: in these words, with every file as it was, by SHA-256 and by time. */
export async function refused(base: string, does: () => Promise<unknown>, words: RegExp) {
  const was = stamps(base);
  await expect(does()).rejects.toThrow(words);
  expect(stamps(base)).toEqual(was);
}
