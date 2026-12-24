// SymBuilder's builds (R5): the systems of a build plan, one at a time (T210), each step from the planner run as it
// says. gmx and python run through a job list of their own, <state>/builds/jobs (T217), without a shell; copies,
// renames and the texts gmx-cypher computes (text.ts) are done here. The writing rule (T205): a system's folder is
// created by the build that makes it, a step may write only a file that does not exist, and replace only one this
// build wrote; nothing is written outside the system's folder and the base folder's scripts/ (qq scripts, kept if
// they exist). Every file written or replaced is in the system's build record, <system>/build.json (T208), with its
// size and SHA-256, and so are GROMACS's own backups (#name.N#). A run's state is <state>/builds/runs/<id>.json.

import { createHash } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { constants, copyFileSync, createReadStream, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fatalText } from '../src/lib/build/fatal';
import { local, writeSummary } from './build-report';
import { afterPull, alone, BASE, isVariant, madeFor2fs, mdpAs, mdpAsked, nameAgainst, NAMES, nameProblem, NO_HMR_TILE, plannedWindows, planProblems, systemsOf, upgradePlan, variantName, variantOf, type BuildPlan, type Named, type Systems, type System, type Umbrella } from '../src/lib/build/plan';
import { jobSystem } from '../src/lib/build/jobs';
import { stageName } from '../src/lib/build/compare';
import { changed, continuedPlan, keptMdp, repartitioned, work } from '../src/lib/build/made';
import { forTwoFs, longRuns, longSteps, madeText, mdpSettings } from '../src/lib/build/mdp';
import { freeRepeat, hint, needed, quarantineName, stepsLeft } from '../src/lib/build/retry';
import { DEFAULT_QUEUE, PROFILES, qqScript, qqSubmit, STEP_FOLDER, type Profile } from '../src/lib/build/qq';
import type { StageId } from '../src/lib/build/plan';
import { planSystem, readFrom, type Step } from '../src/lib/build/steps';
import { carbGroup, gromppPull, hmrTopology, ionCounts, mergeGro, moleculetype, nearestWalker, netCharge, ownIncludes, pullx, renameWater, topologyText, walkerFrames, waters, windowFrames, windowMdp, xtcFrames } from '../src/lib/build/text';
import { windowsInOrder, windowState } from '../src/lib/build/windows';
import type { ClusterRead } from './cluster';
import type { Job, JobStatus, Jobs } from './jobs';
import { goes, moving, renameAll, resultFiles } from './set-aside';

export const BUILD_FORMAT = 'gmx-cypher build', BUILD_VERSION = 1;

export type SystemStatus = 'waiting' | 'building' | 'built' | 'cluster' | 'failed' | 'skipped' | 'cancelled';
export type IfExists = 'continue' | 'skip' | 'repeat';

/** One system of a run, as the progress view shows it. */
export interface SystemRun {
  dir: string; method: string; saccharide: string; sequence: string;
  status: SystemStatus;
  /** Steps done, of how many. */
  step: number; steps: number;
  /** The step running or the last one, its job's id while it runs. */
  label?: string; stage?: string; job?: string;
  started?: string; ended?: string;
  /** The stage and GROMACS's fatal text, or why it stopped. */
  error?: string;
  /** Worth knowing, never stopping it: ions added, a walker's frame far from its target, a script kept. */
  notes: string[];
  /** The qq submit lines of its cluster stages (T206: printed, not run). */
  submit: string[];
  /** Its try: 1, or more when it is a retry (R6). */
  attempt?: number;
  /** The build that retried it, when one did. */
  retried?: string;
  /** The build that took it on from the cluster's outputs (R7b), when one did. */
  wentOn?: string;
}

export interface BuildRun {
  id: string; created: string; ended?: string;
  /** Its build summary in the base folder (R9), logs/build_summary_<stamp>.log, once it ended. */
  log?: string;
  status: 'running' | 'done' | 'failed' | 'cancelled' | 'interrupted';
  plan: string; base: string; ifExists: IfExists; onFailure: 'next' | 'stop';
  systems: SystemRun[];
  /** The stages after the pull its plan has on (T247), which go on prepares; a run saved before batch 6 has none recorded. */
  afterPull?: ('walkers' | 'us')[];
  /** The system of it one of whose windows is being changed on the page (T396). */
  changing?: string;
}

export interface FileRecord { size: number; sha256: string; step: number }
export interface StepRecord {
  i: number; stage: string; label: string; program: Step['program']; cwd: string; argv: string[]; stdin?: string;
  started: string; ended?: string; status: 'done' | 'failed' | 'cancelled' | 'refused';
  job?: string; exit?: number | null; error?: string;
  /** The files it read (8c R1), relative to the base folder, by SHA-256 as it started; null for the force field's folder, known by its name only (T405). None for a step recorded before. */
  reads?: Record<string, string | null>;
  /** What ran it: GROMACS's version, or python's and its package's. */
  version?: string;
  /** The science values it ran with where the record's plan has others since (T407): { "mdp.min": "minim.mdp" }. */
  under?: Record<string, unknown>;
  /** What an mdp made for 2 fs has otherwise than the one it was made from (8d R3), a line each. */
  changes?: string[];
}
/** A system's build record, <system>/build.json (T208). */
export interface BuildRecord {
  format: typeof BUILD_FORMAT; version: number; runner: string; build: string;
  /** `variant`: absent in one from before 8d, whose name says it. */
  system: Named & { dir: string };
  /** The plan its steps ran with (T407), but for the values a step has in `under`. */
  plan: BuildPlan; started: string; ended?: string; status: SystemStatus;
  steps: StepRecord[];
  /** Every file this build wrote or replaced, relative to the base folder, with the step that last wrote it. */
  files: Record<string, FileRecord>;
  /** GROMACS's backups of files this build replaced (#name.N#), relative to the base folder. */
  backups: string[];
  /** Folders this build created, relative to the base folder. */
  folders: string[];
  notes: string[]; submit: string[];
  /** What earlier steps found (the net charge, the ions, the walkers' frames), for a build that continues (R6). */
  values?: Record<string, string>;
  /** Folders moved aside, never deleted (R6): a walker's or a window's that failed, with the one it was rebuilt from (T219, T248). */
  moved?: Moved[];
  /** When its windows were last changed on the page (8b R2): it keeps its own when another plan continues it (T366). */
  windowsChanged?: string;
  /** The inputs read from this system's own copy, whatever inputs/ has now (8c R4, built again exactly): { "inputs/eq_nvt.mdp": "<system>/inputs/eq_nvt.mdp" }. */
  from?: Record<string, string>;
  /** The windows left out of WHAM on the page (8b R4), and when: their folders stay where they are. */
  whamWithout?: { window: number; when: string }[];
  /**
   * A change to one window under way (T396): where its folder goes, relative to the system's (none for one added), and
   * the record as it was. Gone once the change is made; found later, gmx-cypher was stopped in it. `moving`: while a
   * folder goes in more than one rename, since its results stay (T409): what of it went comes back first.
   */
  changing?: { window: number; to?: string; why: string; was: BuildRecord; moving?: { from: string; to: string } };
  /** Stages being set aside (8c R3): each rename, below the base folder, and the record as it was. Found later, gmx-cypher was stopped in it: they are taken back. */
  replacing?: { why: string; was: BuildRecord; pairs: [from: string, to: string][] };
  /** GROMACS's WARNING and NOTE lines per stage (R9), as the notebook's summary counts them: { SB: 7, MIN: 4, … }. */
  warnings?: Record<string, number>;
  /**
   * The umbrella windows (R3b), by their own numbers (T356): the pull's time and distance (pullx.xvg) of each one's start frame,
   * and grompp's distance at start and reference at t=0 once its grompp ran, nm.
   */
  windows?: WindowRecord[];
}
/** `when` and `why`: of a window replaced, taken out or put back from the page (8b), or of a whole `stage` set aside (8c R3), the solution builder's by its files. */
export interface Moved { from: string; to: string; stage?: StageId; walker?: number; window?: number; donor?: number; when?: string; why?: string }
/** `donor`: the window whose start it was rebuilt from (T248), or, with `last`, whose last frame it starts from (T361); its time and pullx stay its own frame's, none for one added without the pull's. `added`: when, on the page (8b R4). */
export interface WindowRecord { window: number; centre: number; k: number; time?: number; pullx?: number; start?: number; reference?: number; donor?: number; last?: boolean; added?: string }
/** A system whose windows are read or changed (8b R2): the build that made it last, its record and its folder. */
export interface SystemWindows { run: BuildRun; s: SystemRun; base: string; root: string; sys: System; rec: BuildRecord }

/** How a gmx or python step runs: the build's job list, or a test's stand-in. Its id is known at once, its end later. */
export type Exec = (spec: { title: string; file: string; args: string[]; cwd: string; stdin?: string; env?: Record<string, string>; meta: Record<string, unknown> }) => { id: string; done: Promise<{ status: JobStatus; code: number | null; log: string; error?: string }> };

export interface BuilderOptions {
  home: string; version: string; exec: Exec;
  /** Cancels the job a step runs. */
  cancel?: (job: string) => void;
  /** The tools as the settings say now: gmx's path, python by name or path. */
  tools: () => { gmx: string | null; python: string | null };
  /** Waiting for a local mdrun's .gro (R5c): every `every` ms, up to `max` ms; a function reads the settings as they are now. */
  wait?: { every: number; max: number } | (() => { every: number; max: number });
  /** The qq profile each stage's script is written for (R7a); a stage not named takes MetaCentrum 2025's. */
  profiles?: () => Partial<Record<StageId, Profile>>;
  /** The GROMACS version for the build summary's header (R9). */
  gmxVersion?: () => string;
  /** qq, and the queue, when the settings say gmx-cypher submits the cluster stages' scripts (T206); null: it doesn't. */
  submit?: () => { qq: string; queue: string } | null;
  /** The queue the submit lines name when gmx-cypher doesn't submit (T240); without it, DEFAULT_QUEUE. */
  queue?: () => string;
  /** The cluster tab's last answered qq jobs -e, for the jobs queued or running in a step's folder (G1); nothing runs. */
  jobs?: () => ClusterRead | null;
  /** The jobs at this moment (8b R2): qq jobs -e run now, before a window's folder is moved. */
  jobsNow?: () => Promise<ClusterRead>;
}

/**
 * A walker's or a window's folder moved inside its system's, never deleted: to failed/ (R6), or to replaced/ (8b R2). It
 * is in build.json first, the files the record has under their new names; a move that fails is taken out of it again.
 * The results in it stay where they are (T409).
 */
export function moveAside(base: string, rec: BuildRecord, m: Moved) {
  const into = dirname(m.to), link = linkIn(base, join(base, m.from)) ?? linkIn(base, join(base, into)), file = join(base, rec.system.dir, 'build.json');
  if (link) throw new Error(link + ' is a link: nothing is moved through it');
  if (!existsSync(join(base, into))) { mkdirSync(join(base, into)); rec.folders.push(into); }
  const [from, to] = [join(base, m.from), join(base, m.to)], pairs = moving(from, to), c = rec.changing;
  if (existsSync(to) && goes(to).length) throw new Error(m.to + ' exists already');
  if (!pairs.length) throw new Error(m.from + ' holds nothing but results: they stay where they are');
  if (c && (pairs[0][0] !== from || existsSync(to))) c.moving = { from: m.from, to: m.to };
  const { files, backups, moved } = rec, at = (p: string) => (p.startsWith(m.from + '/') ? m.to + p.slice(m.from.length) : p);
  Object.assign(rec, { files: Object.fromEntries(Object.entries(files).map(([p, f]) => [at(p), f])), backups: backups.map(at), moved: [...(moved ?? []), m] });
  writeJson(file, rec);
  try { renameAll(pairs); if (c?.moving) { delete c.moving; writeJson(file, rec); } }
  catch (e) { delete c?.moving; Object.assign(rec, { files, backups, moved }); writeJson(file, rec); throw e; }
}

/** The shipped python scripts (R5b), by the name the planner gives them. */
export const PYTHON_DIR = fileURLToPath(new URL('./python/', import.meta.url));

const now = () => new Date().toISOString();
export const writeJson = (file: string, v: unknown) => { const part = file + '.' + process.pid + '.part'; writeFileSync(part, JSON.stringify(v, null, 2) + '\n'); renameSync(part, file); };
const inside = (child: string, parent: string) => child === parent || child.startsWith(parent.endsWith(sep) ? parent : parent + sep);
/**
 * The first folder or file on the way from the base folder to `path` that is a link, relative to the base, or null: a
 * build never writes through a link, which could lead anywhere (the review's finding 6). The base folder itself is
 * real (settings resolve it).
 */
export function linkIn(base: string, path: string): string | null {
  let cur = base;
  for (const part of relative(base, path).split(sep).filter(Boolean)) {
    cur = join(cur, part);
    let st;
    try { st = lstatSync(cur); } catch { return null; }
    if (st.isSymbolicLink()) return relative(base, cur);
  }
  return null;
}
/** A file's size and time, or null: what a step changed, compared before and after. */
const mark = (p: string) => { try { const st = statSync(p); return st.size + ':' + st.mtimeMs; } catch { return null; } };

export function sha256File(path: string): Promise<string> {
  return new Promise((done, fail) => { const h = createHash('sha256'); createReadStream(path).on('data', d => h.update(d)).on('error', fail).on('end', () => done(h.digest('hex'))); });
}

/** The SHA-256 of the files a build's steps read, each once while its size and time stay the same: every walker and window reads the pull's .xtc. */
const sums = new Map<string, { mark: string | null; sha256: string }>();
export async function sumOf(path: string): Promise<string> {
  const at = mark(path), had = sums.get(path);
  if (had && had.mark === at) return had.sha256;
  const sha256 = await sha256File(path);
  sums.set(path, { mark: at, sha256 });
  return sha256;
}

/** The stages that run on the cluster: a system waits for them once their qq script is written (the windows' since R4a). */
const CLUSTER = ['awh', 'pull', 'walkers', 'us'];
/**
 * What a system that waits for the cluster waits for, from the scripts among its steps (the review): the stages after
 * the pull it has (after go on), else awh and the pull, as its plan has them on.
 */
export function clusterWait(steps: Step[]): string {
  const has = (id: string) => steps.some(x => scriptOf(x) && x.stage === id);
  const after = ['walkers', 'us'].filter(has), words: Record<string, string> = { awh: 'awh', pull: 'the pull', walkers: 'its walkers', us: 'its umbrella windows' };
  return 'waits for the cluster: ' + (after.length ? after : ['awh', 'pull'].filter(has)).map(id => words[id]).join(' and ');
}
/** The notebook's stage tags in its summary. */
export const TAG: Record<string, string> = { sb: 'SB', min: 'MIN', nvt: 'NVT', npt: 'NPT', awh: 'AWH', pull: 'PULL', walkers: 'WALKERS', us: 'US' };

class Stop extends Error {
  readonly status: 'failed' | 'cancelled' | 'cluster';
  constructor(status: 'failed' | 'cancelled' | 'cluster', message: string) { super(message); this.status = status; }
}

const STOPPED = 'gmx-cypher stopped in the middle';
/**
 * A window's rerun or addition undone (T396): what was half prepared goes to 9.us/failed/ (`half`), the folder that was
 * moved comes back, and the record is as it was but for that and a note with `why` it was not made.
 */
export function undoChange(base: string, rec: BuildRecord, why: string): { rec: BuildRecord; half: string | null } {
  const c = rec.changing!, was = c.was, S = rec.system.dir + '/', dir = NAMES.us + '/' + c.window, when = new Date(), m = c.moving, at = (p: string) => join(base, p);
  // Stopped between two renames of one folder: it is whole again first. When it was the window's own, that is all.
  if (m && existsSync(at(m.to))) renameAll(moving(at(m.to), at(m.from)));
  const own = !!m && (m.to === S + c.to || m.from === S + c.to);
  const half = !own && existsSync(at(S + dir)) && goes(at(S + dir)).length > 0, job = half && readdirSync(at(S + dir)).find(f => f.endsWith('.qqinfo'));
  if (job) throw new Error(dir + ' holds a qq job\'s files, ' + job + ': it is not moved');
  if (half) moveAside(base, rec, { from: S + dir, to: S + NAMES.us + '/failed/' + quarantineName(String(c.window), when), window: c.window, when: when.toISOString(), why: (c.to ? 'rerun, ' : '') + c.why + ': not prepared' });
  const link = c.to && linkIn(base, join(base, S + c.to));
  if (link) throw new Error(link + ' is a link: nothing is moved through it');
  if (c.to && !own) {
    if (existsSync(at(S + dir))) { c.moving = { from: S + dir, to: S + c.to }; writeJson(at(S + 'build.json'), rec); }
    renameAll([[at(S + c.to), at(S + dir)]]);
  }
  const halves = (rec.moved ?? []).slice(was.moved?.length ?? 0).filter(m => m.to.startsWith(S + NAMES.us + '/failed/')), left = (p: string) => halves.some(m => p.startsWith(m.to + '/')) || (p.startsWith(S + NAMES.inputs + '/') && !(p in was.files));
  const now: BuildRecord = {
    ...was, folders: [...new Set([...was.folders, ...rec.folders])], backups: [...was.backups, ...rec.backups.filter(left)], files: { ...was.files, ...Object.fromEntries(Object.entries(rec.files).filter(([p]) => left(p))) },
    moved: [...(was.moved ?? []), ...halves], notes: [...was.notes, 'window ' + c.window + (!c.to ? ' was not added: ' + why : ' was not ' + (c.to.startsWith(NAMES.us + '/replaced/') ? 'rerun (' + c.why + ')' : c.why) + ': ' + why + ', and its folder is back as it was')],
  };
  writeJson(join(base, S, 'build.json'), now);
  return { rec: now, half: halves.at(-1)?.to.slice(S.length) ?? null };
}
/** Stages set aside put back where they were, the record as it was with a note of `why`. */
export function undoReplacing(base: string, rec: BuildRecord, why: string): BuildRecord {
  const { was, pairs, why: what } = rec.replacing!, root = join(base, rec.system.dir);
  for (const [from, to] of [...pairs].reverse()) {
    if (existsSync(join(base, to))) renameAll([[join(base, to), join(base, from)]]);
    for (let d = dirname(join(base, to)); inside(d, join(root, 'replaced')); d = dirname(d)) try { rmdirSync(d); } catch { break; }
  }
  const now = { ...was, notes: [...was.notes, 'not changed (' + what + '): ' + why + ', and every file is back as it was'] };
  writeJson(join(root, 'build.json'), now);
  return now;
}
/** The plan a system was built with: its record's, with every stage that was done on, since the last plan it was continued with may have some off. */
export const planThen = (rec: BuildRecord): BuildPlan => ({ ...rec.plan, stages: rec.plan.stages.map(s => ({ ...s, on: s.on || rec.steps.some(x => x.stage === s.id && x.status === 'done') })) });
const textAt = (path: string) => { try { return readFileSync(path, 'utf8'); } catch { return null; } };
/**
 * The stages of a build whose time step is too long for its systems (8d R2a), in words, by the files as they are now. What
 * a system there has done doesn't count, nor one that is left as it is. `text`: a file of the base folder.
 */
export function tooFast(base: string, plan: BuildPlan, systems: System[], ifExists: IfExists, text = (path: string) => textAt(join(base, path))): string[] {
  const alike = new Map<string, { sys: System; rec: BuildRecord | null; done: string[]; methods: Set<string> }>();
  for (const sys of systems) {
    const there = ifExists !== 'repeat' && existsSync(join(base, sys.dir)), rec = there && ifExists === 'continue' ? readRecord(join(base, sys.dir)) : null;
    if (there && (!rec || variantName(variantOf(rec.system)) !== variantName(sys.variant))) continue;
    const redo = notRun(join(base, sys.dir), rec), done = [...new Set((rec?.steps ?? []).filter(s => s.status === 'done' && s.argv[0] === 'grompp' && !redo.includes(s.stage)).map(s => s.stage))], key = [variantName(sys.variant), !!rec && repartitioned(rec.steps), rec?.from ? sys.dir : '', ...done].join(' ');
    const of = alike.get(key) ?? { sys, rec, done, methods: new Set() };
    if (!sys.repeat || !of.methods.size) of.methods.add(sys.method);
    alike.set(key, of);
  }
  return [...alike.values()].flatMap(({ sys, rec, done, methods }) => {
    const steps = readFrom(planSystem(plan, sys), '', rec?.from);
    return longSteps({ dir: sys.dir, method: [...methods].join(', ') }, steps.filter(s => !done.includes(s.stage)), repartitioned(rec?.steps ?? []) || steps.some(s => s.tile === 'hmr'), text);
  });
}
/** What grompp wrote of each run input a built system has, its walkers' and windows' too, below its folder. */
const processed = (root: string) => Object.values(STEP_FOLDER).filter(Boolean).flatMap(d => {
  const parts = existsSync(join(root, d)) ? readdirSync(join(root, d)).filter(n => /^[1-9]\d*$/.test(n)).map(n => d + '/' + n) : [];
  return [d, ...parts].map(x => x + '/' + d + '_mdout.mdp').filter(f => existsSync(join(root, f)));
});
/** A built system's run inputs whose time step is too long for it (T459), in words; `under`: only those below that folder of it. */
export const longIn = (root: string, steps: StepRecord[], under = '') => longRuns(steps, processed(root).filter(f => f.startsWith(under)), f => textAt(join(root, f)));
/** nvt or npt, prepared here with such a time step and not run yet: it isn't run, and is prepared again (T489). */
const notRun = (root: string, rec: BuildRecord | null): string[] => (rec ? ['nvt', 'npt'].filter(id => rec.steps.findLast(s => s.stage === id && s.argv[0] === 'mdrun')?.status !== 'done' && longIn(root, rec.steps, STEP_FOLDER[id as StageId] + '/').length) : []);
type ToDo = { steps: Step[]; left: number[] };
/** The asked plan with the tiles of each finished stage as its own plan has them, and which of those it has off. */
function ownTiles(prev: BuildRecord, asked: BuildPlan, now: ToDo, was: ToDo): { plan: BuildPlan; not: string[] } {
  const idle = (t: ToDo, id: string) => !t.left.some(i => t.steps[i].stage === id), not: string[] = [];
  const stages = asked.stages.map(s => {
    const own = prev.plan.stages.find(x => x.id === s.id);
    if (!own || !prev.steps.some(x => x.stage === s.id && x.status === 'done') || !idle(was, s.id) || (s.on && !idle(now, s.id))) return s;
    const off = !s.on || CLUSTER.includes(s.id) ? [] : was.steps.filter(x => x.stage === s.id && !now.steps.some(y => work(y) === work(x)));
    not.push(...off.filter((x, i) => x.tile !== off[i - 1]?.tile).map(x => (x.tile === 'md' ? stageName(s.id) : x.label.replace(/ \(.*\)$/, '')) + ' on → off'));
    return { ...s, tiles: own.tiles };
  });
  return { plan: { ...asked, stages }, not };
}
/** The asked plan with a finished stage's mdp as its own plan has it, where one of the two is made for 2 fs (8d R3): the step that makes it is no reason to prepare the stage again. */
function ownMade(prev: BuildRecord, asked: BuildPlan, was: ToDo): { plan: BuildPlan; not: string[] } {
  const v = variantOf(prev.system), not: string[] = [];
  let science = asked.science;
  for (const id of ['awh', 'pull', 'walkers'] as const) {
    const [mine, now] = [prev.plan.science, science].map(sc => mdpAsked(sc, id, v));
    if (mine === now || ![mine, now].some(madeFor2fs) || !prev.steps.some(s => s.stage === id && s.status === 'done') || was.left.some(i => was.steps[i].stage === id)) continue;
    science = mdpAs(science, prev.plan.science, id);
    not.push(changed('mdp.' + id, mine, now));
  }
  return { plan: { ...asked, science }, not };
}
/** The record a build goes on from: a change that gmx-cypher was stopped in is undone first. */
const settled = (base: string, rec: BuildRecord | null) => (rec?.replacing ? undoReplacing(base, rec, STOPPED) : rec?.changing ? undoChange(base, rec, STOPPED).rec : rec);

export class Builder extends EventEmitter {
  private readonly runs = new Map<string, BuildRun>();
  private readonly dir: string;
  /** The build running, or what is being changed (`changing`): a system, or a window of it. */
  private current: { id: string; cancelled: boolean; job?: string; changing?: string; looked?: StageId[] } | null = null;

  readonly o: BuilderOptions;

  constructor(o: BuilderOptions) {
    super();
    this.o = o;
    this.dir = join(o.home, 'builds', 'runs');
    mkdirSync(this.dir, { recursive: true });
    for (const f of readdirSync(this.dir).filter(n => n.endsWith('.json'))) {
      let r: BuildRun;
      try { r = JSON.parse(readFileSync(join(this.dir, f), 'utf8')); } catch { continue; }
      // A run gmx-cypher stopped during: what was building is cancelled, nothing is invented about it.
      if (r.status === 'running') {
        r.status = 'interrupted'; r.ended = now();
        for (const s of r.systems) if (s.status === 'building' || s.status === 'waiting') { s.status = 'cancelled'; s.error = 'gmx-cypher stopped while this build ran'; }
        writeJson(join(this.dir, f), r);
      }
      // Stopped while a window of its system was being changed: undone now, or, when that fails, said at the next change.
      const s = r.changing && r.systems.find(x => x.dir === r.changing);
      if (s) {
        try { const root = join(r.base, s.dir), rec = settled(r.base, readRecord(root)); if (rec) { writeJson(join(root, 'build.json'), rec); s.notes = rec.notes; } } catch { /* windowsOf says so */ }
        delete r.changing;
        writeJson(join(this.dir, f), r);
      }
      this.runs.set(r.id, r);
    }
  }

  list(): BuildRun[] { return [...this.runs.values()].sort((a, b) => b.created.localeCompare(a.created)); }
  get(id: string) { return this.runs.get(id); }
  running() { return this.current ? this.runs.get(this.current.id) : undefined; }

  /** One thing at a time: a build, or a change to a system. */
  private alone() { if (this.current) throw new Error((this.current.changing ? this.current.changing + ' is being changed' : 'a build is running') + ': one at a time'); }
  private save(r: BuildRun) { writeJson(join(this.dir, r.id + '.json'), r); this.emit('build', r); }

  /** Starts a build of every system (one at a time); `done` resolves when it ends. Refused while one runs. `copies`: inputs a new system reads from the texts kept of them, each copied into its folder first (8c R4). `looked`: stages just set aside, where no job is, as was made sure before (8c R3). */
  start(plan: BuildPlan, systems: Systems, o: { base: string; ifExists: IfExists; onFailure: 'next' | 'stop'; copies?: Record<string, string>; looked?: StageId[] }): { run: BuildRun; done: Promise<BuildRun> } {
    this.alone();
    const list = systemsOf(systems), fast = tooFast(o.base, plan, list, o.ifExists, p => textAt(join(o.base, o.copies?.[p] ?? p)));
    if (fast.length) throw new Error(fast.join('\n'));
    const id = 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const run: BuildRun = {
      id, created: now(), status: 'running', plan: plan.name, base: o.base, ifExists: o.ifExists, onFailure: o.onFailure, afterPull: afterPull(plan),
      systems: list.map(s => ({ dir: s.dir, method: s.method, saccharide: s.saccharide, sequence: s.sequence, status: 'waiting', step: 0, steps: 0, notes: [], submit: [] })),
    };
    this.runs.set(id, run);
    sums.clear();
    this.current = { id, cancelled: false, looked: o.looked };
    this.save(run);
    const done = (async () => {
      for (let i = 0; i < list.length; i++) {
        const s = run.systems[i];
        if (this.current?.cancelled) { s.status = 'cancelled'; continue; }
        // Whatever goes wrong outside a step (a folder moved away, a record unreadable) stops this system, not gmx-cypher.
        try { await this.system(run, plan, list[i], s, o.copies); }
        catch (e) { s.status = 'failed'; s.error = 'gmx-cypher could not go on with ' + s.dir + ': ' + (e as Error).message; s.ended = now(); s.job = undefined; }
        if (s.status === 'failed' && run.onFailure === 'stop') {
          for (const t of run.systems.slice(i + 1)) { t.status = 'skipped'; t.notes.push('the build stopped at ' + s.dir); }
          break;
        }
      }
      run.ended = now();
      run.status = this.current?.cancelled ? 'cancelled' : run.systems.some(s => s.status === 'failed') ? 'failed' : 'done';
      // The build summary in the base folder (R9, question 11: dated, never replaced).
      try { run.log = writeSummary(run, this.o.gmxVersion?.() ?? 'unknown'); } catch (e) { run.systems[0]?.notes.push('the build summary was not written: ' + (e as Error).message); }
      this.current = null;
      this.save(run);
      return run;
    })();
    return { run, done };
  }

  /** Stops the run: its current step's process group, then every system not built yet. */
  cancel(id: string) {
    if (this.current?.id !== id) throw new Error('build ' + id + ' is not running');
    this.current.cancelled = true;
    if (this.current.job) this.o.cancel?.(this.current.job);
  }

  /**
   * Retries a failed or cancelled system (R6): `resume` continues its folder at the first step not done; `rebuild`
   * first moves its folder to failed/<sequence>_<stamp>/ with FAILED.txt (never deleted), then builds it anew.
   */
  retry(runId: string, dir: string, how: 'resume' | 'rebuild'): { run: BuildRun; done: Promise<BuildRun> } {
    const old = this.runs.get(runId), s = old?.systems.find(x => x.dir === dir);
    if (!old || !s) throw new Error('no system ' + dir + ' in build ' + runId);
    if (s.status !== 'failed' && s.status !== 'cancelled') throw new Error('only a failed or cancelled system is retried: ' + dir + ' is ' + s.status);
    if (s.retried || s.wentOn) throw new Error(dir + ' was taken again by build ' + (s.retried ?? s.wentOn) + ': retry that one');
    if (s.status === 'failed' && !s.steps) throw new Error(dir + ' stopped before its first step, its folder as it was: nothing to resume or rebuild');
    this.alone();
    const root = join(old.base, dir), rec = settled(old.base, readRecord(root));
    if (!rec) throw new Error(dir + ' has no build.json of gmx-cypher\'s: nothing to retry from');
    if (rec.build !== runId) throw new Error(dir + ' was taken again by build ' + rec.build + ': retry that one');
    const link = linkIn(old.base, root);
    if (link) throw new Error(link + ' is a link: nothing is moved or written through it');
    let copies: Record<string, string> | undefined;
    if (how === 'rebuild') {
      if (!rec.folders.includes(dir)) throw new Error(dir + ' was not created by a gmx-cypher build: it is not moved');
      const fast = tooFast(old.base, rec.plan, systemsOf(alone(rec.system)), 'repeat', p => textAt(join(old.base, rec.from?.[p] ?? p)));
      if (fast.length) throw new Error(fast.join('\n'));
      const to = join(dirname(root), 'failed', quarantineName(rec.system.sequence, new Date()));
      mkdirSync(dirname(to), { recursive: true });
      renameSync(root, to);
      copies = rec.from && Object.fromEntries(Object.keys(rec.from).map(p => [p, relative(old.base, join(to, p))]));
      writeFileSync(join(to, 'FAILED.txt'), (s.error ?? s.status) + '\n\nbuild ' + runId + ', ' + (s.ended ?? '') + '; moved here by gmx-cypher to build ' + dir + ' anew\n', { flag: 'wx' });
    }
    const started = this.start(rec.plan, alone(rec.system), { base: old.base, ifExists: 'continue', onFailure: 'next', copies });
    started.run.systems[0].attempt = (s.attempt ?? 1) + 1;
    if (how === 'rebuild') started.run.systems[0].notes.push('the failed folder was moved to ' + relative(old.base, join(dirname(root), 'failed')) + '/');
    return this.taken(old, s, 'retried', started);
  }

  /**
   * Takes a system on from what the cluster left (R7b), on a press: its folder continued with its build plan as it is,
   * so once the pull's pullx.xvg is there the stages after the pull that the plan has on are prepared: the walkers, the
   * umbrella windows, or both (T247). With neither on, nothing is started and it says so.
   */
  goOn(runId: string, dir: string): { run: BuildRun; done: Promise<BuildRun> } {
    const old = this.runs.get(runId), s = old?.systems.find(x => x.dir === dir);
    if (!old || !s) throw new Error('no system ' + dir + ' in build ' + runId);
    if (s.status !== 'cluster') throw new Error(dir + ' does not wait for the cluster: it is ' + s.status);
    if (s.retried || s.wentOn) throw new Error(dir + ' was taken on already by build ' + (s.wentOn ?? s.retried) + ': go on from that one');
    this.alone();
    const rec = settled(old.base, readRecord(join(old.base, dir)));
    if (!rec) throw new Error(dir + ' has no build.json of gmx-cypher\'s');
    if (rec.build !== runId) throw new Error(dir + ' was taken on already by build ' + rec.build + ': go on from that one');
    if (!afterPull(rec.plan).length) throw new Error(dir + ': its build plan has neither the walkers nor the umbrella windows on, so there is no stage after the pull to prepare');
    const started = this.start(rec.plan, alone(rec.system), { base: old.base, ifExists: 'continue', onFailure: 'next' });
    return this.taken(old, s, 'wentOn', started);
  }

  /** A system by any build that has it, held by the one that made it last, whose pages show it. */
  windowsOf(id: string, dir: string): SystemWindows {
    const w = this.systemOf(id, dir);
    if (!afterPull(w.rec.plan).includes('us')) throw new Error('the umbrella windows are off in its build plan: turn the stage on, and continue the system first');
    return w;
  }
  /** The same for any built system, whatever its plan has on. */
  systemOf(id: string, dir: string): SystemWindows {
    const unknown = (b: string) => new Error('this gmx-cypher doesn\'t know build ' + b + ': continue the system first (systems, if a folder already exists: continue)');
    const asked = this.runs.get(id);
    if (!asked) throw unknown(id);
    const root = join(asked.base, dir), link = linkIn(asked.base, root);
    if (!asked.systems.some(x => x.dir === dir)) throw new Error('no system ' + dir + ' in build ' + id);
    if (link) throw new Error(link + ' is a link: nothing is moved or written through it');
    const rec = readRecord(root);
    if (!rec) throw new Error(dir + ' has no build.json of gmx-cypher\'s');
    const run = this.runs.get(rec.build), s = run?.systems.find(x => x.dir === dir);
    if (!run || !s) throw unknown(rec.build);
    // A base folder copied over another: the build it names made the other one, whose files would be moved.
    if (run.base !== asked.base) throw new Error(dir + ' was made by a build in another base folder, ' + run.base + ': continue the system first (systems, if a folder already exists: continue)');
    const c = rec.changing;
    if (c) {
      this.alone();
      throw new Error('a change to window ' + c.window + ' was not finished, and could not be undone: ' + (c.to ? 'its folder is whole in ' + c.to + ' · move what is in ' + NAMES.us + '/' + c.window + ' away, and that folder back there' : 'what was half prepared is in ' + NAMES.us + '/' + c.window + ' · continue the system, which tries again'));
    }
    if (rec.replacing) {
      this.alone();
      throw new Error('a change of ' + dir + ' (' + rec.replacing.why + ') was not finished, and could not be put back: continue the system, which tries again');
    }
    const [sys] = systemsOf(alone(rec.system));
    return { run, s, base: run.base, root, sys, rec };
  }

  /**
   * One change to a system's windows (8b R2), or to the system (`whole`, 8c R3), alone: no build and no other change
   * meanwhile. `work` (window-actions.ts, change-system.ts) runs the build's own steps, for the window it chose, by the
   * record's plan; what it leaves is shown by the build.
   */
  async change<T>(id: string, dir: string, work: (w: SystemWindows, step: (x: Step, i: number) => Promise<void>) => Promise<T>, whole = false): Promise<T> {
    this.alone();
    const w = whole ? this.systemOf(id, dir) : this.windowsOf(id, dir);
    sums.clear();
    this.current = { id: w.run.id, cancelled: false, changing: whole ? dir : 'a window of ' + dir };
    w.run.changing = dir; this.save(w.run);
    try { return await work(w, async (x, i) => { await this.step(w.run, w.rec.plan, w.sys, x, i, w.rec.values ??= {}, w.rec); writeJson(join(w.root, 'build.json'), w.rec); }); }
    finally {
      this.current = null;
      delete w.run.changing;
      w.s.job = undefined; w.s.notes = w.rec.notes; w.s.submit = offered(w.rec.submit, w.sys, w.rec.plan);
      this.save(w.run);
    }
  }

  /** A system taken from a build by a later one; not so when that one stopped before its first step (G1): the folder is still the old build's. */
  taken(old: BuildRun, s: SystemRun, how: 'retried' | 'wentOn', started: { run: BuildRun; done: Promise<BuildRun> }) {
    s[how] = started.run.id;
    this.save(old);
    started.done.then(r => { if (r.systems[0].status === 'failed' && !r.systems[0].steps) { delete s[how]; this.save(old); } }).catch(() => { /* the build says it itself */ });
    return started;
  }

  /**
   * What a cluster step's run left in its folder, or the job that waits or runs there (G1), in words; null for nothing.
   * Left by a run: every file no build of this system wrote (qq's files too), but for an analysis's results, GROMACS's backups, hidden files
   * (the system's own, such as .DS_Store) and what the steps themselves write (`own`, or the .part of one), which the
   * writing rule keeps. The walkers run as one job: their folders are one.
   */
  private holds(base: string, sys: System, step: Step, own: string[], files: BuildRecord['files']): string | null {
    const at = runFolder(step), list = (d: string) => { try { return readdirSync(join(base, at, d), { withFileTypes: true }); } catch { return []; } };
    const walkers = step.stage === 'walkers' ? list('').filter(e => e.isDirectory() && /^\d+$/.test(e.name)).map(e => e.name + '/') : [];
    const left = ['', ...walkers].flatMap(d => { const mine = existsSync(join(base, at, d)) ? resultFiles(join(base, at, d)) : null; return list(d).filter(e => !e.isDirectory() && !mine?.has(e.name)).map(e => d + e.name); })
      .filter(f => !files[at + '/' + f] && !own.includes(at + '/' + f.replace(/\.part$/, '')) && !/^(#.*#$|\.)/.test(basename(f))).sort();
    if (left.length) return few(left);
    // The last read of the cluster tab is older than the look before a change.
    if (this.current?.looked?.includes(step.stage)) return null;
    const read = this.o.jobs?.(), here = (dir: string | null) => { const j = jobSystem(dir, [sys]); return j?.stage === step.stage && (j.window ?? null) === (step.stage === 'us' ? Number(basename(at)) : null); };
    const jobs = read?.qq.ok ? read.qq.table.jobs.filter(j => here(j.inputDir)) : [], { state, job } = windowState({ gro: false, tpr: true, failed: [], jobs });
    if (!job || !(state === 'queued' || state === 'running')) return null;
    const when = local(read!.at);
    // Only the end of its folder is compared (jobSystem), so it is named: a system of the same name in another base folder looks the same.
    return 'qq job ' + job.key + ', ' + state + ' as qq said at ' + when.day + ' ' + when.hm + ' · in ' + jobs.find(j => j.key === job.key)!.inputDir;
  }

  /**
   * Why a continued system stops before its first step (G1), or null: a step still to do (`left`) writes a run input, a
   * start frame or an mdp file where a run or its job already is. gmx wham and gmx awh read the run input beside a run's
   * output, so a new one there would give that run a centre or a k it did not have.
   */
  private inTheWay(base: string, sys: System, steps: Step[], left: number[], plan: BuildPlan, prev: BuildRecord): string | null {
    const own = steps.flatMap(x => x.writes), again = new Map(left.map(i => steps[i]).filter(preparesRun).map(x => [runFolder(x), x]));
    const held = [...again].flatMap(([at, x]) => { const h = this.holds(base, sys, x, own, prev.files); return h ? [{ x, at, line: relative(sys.dir, at) + ' holds ' + h + ' · ' + askedOf(base, x, plan, prev.plan) }] : []; });
    if (!held.length) return null;
    // Steps to do again only because a file is gone: the files, by the window they are of, or none for a stage before them.
    const asDone = new Set(stepsLeft(steps, prev, () => true)), gone = new Map<string, string[]>();
    for (const x of left.filter(i => !asDone.has(i)).map(i => steps[i])) {
      if (x.stage === 'us' && !held.some(h => h.at === runFolder(x))) continue;
      for (const p of x.writes) if (needed(p) && (x.stage === 'us' || p in prev.files) && !existsSync(join(base, p))) { const of = x.stage === 'us' ? basename(x.cwd) : ''; gone.set(of, [...(gone.get(of) ?? []), relative(sys.dir, p)]); }
    }
    const lost = [...gone].map(([n, f]) => few(f) + ', which a build wrote, ' + (f.length > 1 ? 'are' : 'is') + ' gone, so ' + (n ? 'window ' + n + ' would be prepared' : 'its step and what comes of it would be done') + ' again: put ' + (f.length > 1 ? 'them' : 'it') + ' back');
    // Done, but before a step it follows was done again (T488): by its own plan it isn't finished either.
    const first = steps[left[0]], at = prev.steps.findLastIndex(x => x.stage === first.stage && x.label === first.label), since = prev.steps[at]?.status === 'done' && first.stage !== 'sb' && first.stage !== 'us' ? prev.steps.slice(at + 1).find(x => x.stage !== first.stage && steps.findIndex(y => y.stage === x.stage) < left[0]) : undefined;
    const old = since && [TAG[first.stage] + ' · ' + first.label + ': steps before it (' + stageName(since.stage as StageId) + ') were done again since, so it and what follows it are of the system before · choose repeat to build it anew beside this one'];
    return ['stopped before its first step, and nothing was changed: the plan writes a new run input where a cluster job already ran, runs or waits', ...held.map(h => h.line),
      ...(lost.length ? lost : old ?? ['the plan these were prepared with still continues' + (held.some(h => h.x.stage === 'us') ? ', and so does it with windows added or taken out' : '')])].join('\n');
  }

  private async system(run: BuildRun, plan: BuildPlan, asked: System, s: SystemRun, copies: Record<string, string> = {}) {
    const base = run.base, rel = (abs: string) => relative(base, abs);
    let sys = asked, root = join(base, sys.dir), prev: BuildRecord | null = null;
    s.status = 'building'; s.started = now(); this.save(run);
    const leave = (why: string) => { s.status = 'skipped'; s.ended = now(); s.notes.push(why); this.save(run); };
    const linked = linkIn(base, root);
    if (linked) { s.status = 'failed'; s.error = linked + ' is a link: nothing is written through it'; s.ended = now(); this.save(run); return; }
    // A folder that exists (R6): continued if a gmx-cypher build made it, else left as it is; skipped; or built beside it as a repeat.
    if (existsSync(root)) {
      if (run.ifExists === 'skip') return leave(sys.dir + ' exists: it is left as it is');
      if (run.ifExists === 'repeat') {
        const m = freeRepeat(sys.method, x => existsSync(join(base, BASE.solutions, x, sys.saccharide, sys.sequence)));
        sys = { ...sys, method: m, dir: [BASE.solutions, m, sys.saccharide, sys.sequence].join('/') };
        root = join(base, sys.dir);
        s.notes.push(asked.dir + ' exists: built as the repeat ' + m + ' beside it');
        s.dir = sys.dir; s.method = m;
      } else {
        prev = settled(base, readRecord(root));
        if (!prev) return leave(sys.dir + ' exists, and no gmx-cypher build made it (no build.json of its own): it is left as it is · choose repeat to build beside it');
        // What it was built with doesn't change under it (8d R1).
        if (variantName(variantOf(prev.system)) !== variantName(sys.variant)) return leave(sys.dir + ' was built as ' + variantName(variantOf(prev.system)) + ', and ' + variantName(sys.variant) + ' is asked: it is left as it is · build that one under another name');
      }
    }
    // Its windows changed on the page: it keeps its own, whatever the plan says of them (T366).
    const own = prev && ownWindows(prev, plan);
    if (prev?.windowsChanged) plan = { ...plan, science: { ...plan.science, umbrella: prev.plan.science.umbrella } };
    const from = prev?.from ?? Object.fromEntries(Object.keys(copies).map(p => [p, sys.dir + '/' + p]));
    // Continue: the steps the record does not have as done, or whose output is gone (T376); one whose label names another box now is done (T407).
    const named = (steps: Step[]) => ({ ...prev!, steps: prev!.steps.map(x => (x.stage === 'sb' ? { ...x, label: steps.find(y => work(y) === work(x))?.label ?? x.label } : x)) });
    const redo = notRun(root, prev).map(id => sys.dir + '/' + STEP_FOLDER[id as StageId] + '/' + STEP_FOLDER[id as StageId] + '.tpr');
    const toDo = (p: BuildPlan) => { const steps = readFrom(planSystem(p, sys, { base, profiles: this.o.profiles?.() ?? {}, script: f => { try { return readFileSync(join(base, f), 'utf8'); } catch { return null; } } }), base, from); return { steps, left: prev ? stepsLeft(steps, named(steps), f => existsSync(resolve(base, f)) && !redo.includes(f)) : steps.map((_, i) => i) }; };
    const was = prev && toDo(planThen(prev)), made = prev && ownMade(prev, plan, was!);
    if (made) plan = made.plan;
    let { steps, left } = toDo(plan);
    // What is done keeps the values it ran with, and the record's plan with it (T407); a stage with nothing left to do, by this plan or its own, its tiles too.
    const kept = prev && ownTiles(prev, plan, { steps, left }, was!);
    if (kept) plan = kept.plan;
    const goes = prev && continuedPlan(prev, plan, left.map(i => steps[i]));
    if (goes) { plan = goes.plan; ({ steps, left } = toDo(plan)); }
    const held = (sys.variant.hmr && left.some(i => steps[i].stage === 'sb') && !steps.some(x => x.tile === 'hmr') ? NO_HMR_TILE : null)
      ?? (longSteps(sys, left.map(i => steps[i]), repartitioned(prev?.steps ?? []) || left.some(i => steps[i].tile === 'hmr'), p => textAt(resolve(base, p))).join('\n') || null)
      ?? (prev && this.inTheWay(base, sys, steps, left, plan, prev));
    if (held) { s.status = 'failed'; s.error = held; s.ended = now(); this.save(run); return; }
    // A continued system keeps what its earlier builds noted and the submit lines they printed (the review's finding 9).
    if (prev) { s.notes.unshift(...prev.notes.filter(n => !/^(continued at|waits for|its own|not applied to) /.test(n))); s.submit = offered(prev.submit, sys, plan); }
    if (!prev) s.notes.push(...nameAgainst(sys.method, sys.variant).note);
    if (own) s.notes.push('its own ' + own + ': the build plan\'s are not used');
    const not = [...(made?.not ?? []), ...(kept?.not ?? []), ...(goes?.not ?? [])];
    if (not.length) s.notes.push('not applied to what was done before: ' + not.join(' · '));
    const record: BuildRecord = prev
      ? { ...prev, runner: this.o.version, build: run.id, plan, started: s.started!, ended: undefined, status: 'building', notes: s.notes, submit: [...prev.submit] }
      : {
        format: BUILD_FORMAT, version: BUILD_VERSION, runner: this.o.version, build: run.id, system: { dir: sys.dir, method: sys.method, variant: sys.variant, saccharide: sys.saccharide, sequence: sys.sequence },
        plan, started: s.started!, status: 'building', steps: [], files: {}, backups: [], folders: [], notes: s.notes, submit: [],
      };
    const recordFile = join(root, 'build.json');
    if (!prev) {
      const made = (dir: string) => {
        const missing: string[] = [];
        for (let d = dir; !existsSync(d) && inside(d, base); d = dirname(d)) missing.unshift(d);
        for (const d of missing) { mkdirSync(d); record.folders.push(rel(d)); }
      };
      try { made(dirname(root)); mkdirSync(root); record.folders.push(sys.dir); }
      catch (e) { s.status = 'failed'; s.error = 'could not create ' + sys.dir + ': ' + (e as Error).message; s.ended = now(); this.save(run); return; }
      if (Object.keys(copies).length) { record.from = from; mkdirSync(join(root, NAMES.inputs)); record.folders.push(sys.dir + '/' + NAMES.inputs); }
      writeFileSync(recordFile, JSON.stringify(record, null, 2) + '\n', { flag: 'wx' });
      for (const [p, copy] of Object.entries(copies)) {
        copyFileSync(join(base, copy), join(base, from[p]), constants.COPYFILE_EXCL);
        record.files[from[p]] = await fileRecord(join(base, from[p]), -1);
        s.notes.push(p + ' is read from the copy kept of the text it had: ' + from[p]);
      }
    }
    s.steps = steps.length;
    const values: Record<string, string> = { ...(prev?.values ?? {}) };
    record.values = values;
    if (goes) { record.steps = goes.steps; s.notes.push(left.length ? 'continued at step ' + (left[0] + 1) + ' of ' + steps.length + ': ' + steps[left[0]].label + othersStay(steps, left) : 'every step was done before'); }
    // T233: a build before the fix wrote the peptide's .itp (and gromologist's split of it) with its position
    // restraints included from ff/, where pdb2gmx ran: from the system's folder that leads nowhere. Files a build of
    // this system wrote, so they are put right in place, said, and recorded anew.
    if (prev) for (const [key, f] of Object.entries(prev.files)) {
      const at = resolve(base, key);
      if (dirname(key) !== sys.dir || !key.endsWith('.itp') || !existsSync(at) || linkIn(base, at)) continue;
      const was = readFileSync(at, 'utf8'), fixed = ownIncludes(was, sys.dir);
      if (fixed === was) continue;
      writeFileSync(at, fixed);
      record.files[key] = await fileRecord(at, f.step);
      s.notes.push(basename(key) + ': its includes of files in this folder now read ./<file> (written from ff/ before, they led nowhere)');
    }
    // Its first step may take long: the record names this build, and what it goes on with, before it.
    if (prev && left.length) writeJson(recordFile, record);
    let cluster = steps.some((x, i) => !left.includes(i) && scriptOf(x) && CLUSTER.includes(x.stage));
    // The walkers and the windows that failed to prepare, each with why: the others go on (T219, T248).
    const failed: Record<Group, Map<number, string>> = { walkers: new Map(), us: new Map() };
    let frames = false, windowed = false, pulled: ReturnType<typeof pullx> | null = null;
    try {
      for (const i of left) {
        const step = steps[i];
        if (this.current?.cancelled) throw new Stop('cancelled', 'cancelled');
        // The walkers and the umbrella windows start from the pull's frames, which the cluster makes: without them the
        // system waits (R7b, R3a). Read each time such a stage is reached, from the pull as it is now (the review's finding 10).
        if ((step.stage === 'walkers' || step.stage === 'us') && !pulled) {
          const read = pullOf(root);
          if (typeof read === 'string') { cluster = true; throw new Stop('cluster', 'waits for its pull: ' + read); }
          pulled = read;
        }
        if (step.stage === 'walkers' && !frames && pulled) {
          frames = true;
          const mine = new Set(left.map(k => steps[k]).filter(x => x.stage === 'walkers' && isStartFrame(x)).map(x => member(x)!.n));
          for (const w of walkerFrames(pulled, plan.science.walkers).filter(w => mine.has(w.walker))) {
            values['t' + w.walker] = String(w.time);
            if (w.far) s.notes.push('walker ' + w.walker + ' starts at ' + w.distance.toFixed(3) + ' nm, ' + w.off.toFixed(2) + ' nm from its target ' + w.target + ' nm');
          }
        }
        // Each window starts from the pull's frame nearest its centre, of those its .xtc holds (T239): the frame times
        // from the pull's processed mdp, the distances from pullx.xvg.
        if (step.stage === 'us' && !windowed && pulled) {
          windowed = true;
          record.windows = windowStarts(root, pulled, plan, record.windows ?? [], left.map(k => steps[k]).filter(isStartFrame).flatMap(x => (x.stage === 'us' ? [member(x)!.n] : [])), s.notes);
          for (const w of record.windows) values['u' + w.window] = String(w.time);
        }
        // A walker or a window that failed keeps the others going (the notebook's cell does); once they are all prepared,
        // each failed one is rebuilt from the nearest working one, once (T219, T248): before the walkers' qq script, and
        // after the last window.
        const wk = member(step);
        if (wk && failed[wk.group].has(wk.n)) { s.step = i + 1; continue; }
        await this.rebuildFailed(run, plan, sys, steps, failed, step, values, record, s);
        // Ions for prosECCo75's charges, from grompp's net charge and the waters in the topology (neutralizing_counts).
        if (step.resolves?.includes('np')) {
          const ions = ionCounts(Number(values.net ?? 0), waters(readFileSync(join(root, sys.sequence + '.top'), 'utf8')), plan.science);
          values.np = String(ions.positive); values.nn = String(ions.negative);
          s.notes.push('net charge ' + Number(values.net ?? 0).toFixed(2) + ' e: ' + ions.positive + ' ' + plan.science.positive + ' and ' + ions.negative + ' ' + plan.science.negative);
        }
        if (step.resolves?.includes('tmp')) values.tmp = mkdtempSync(join(tmpdir(), 'gmx-cypher-charge-'));
        // A window's start frame made anew: what its grompp said, and a donor it was rebuilt from, no longer hold.
        if (wk?.group === 'us' && isStartFrame(step)) {
          const w = record.windows?.find(x => x.window === wk.n);
          if (w) { delete w.donor; delete w.last; delete w.start; delete w.reference; }
        }
        s.step = i; s.label = step.label; s.stage = step.stage; this.save(run);
        let r: { net?: number };
        try { r = await this.step(run, plan, sys, step, i, values, record); }
        catch (e) {
          if (!wk || !(e instanceof Stop) || e.status !== 'failed') throw e;
          const why = e.message.split('\n').slice(0, 2).join(' ');
          failed[wk.group].set(wk.n, why);
          s.notes.push(WORD[wk.group] + ' ' + wk.n + ' failed: ' + why);
          s.step = i + 1;
          continue;
        }
        // awh, the pull and the walkers run on the cluster; min, nvt and npt get a script too, but run here.
        if (scriptOf(step) && CLUSTER.includes(step.stage)) { cluster = true; s.submit = offered(record.submit, sys, plan); }
        if (r.net != null) values.net = String(r.net);
        s.step = i + 1;
        writeJson(recordFile, record);
      }
      await this.rebuildFailed(run, plan, sys, steps, failed, undefined, values, record, s);
      s.step = steps.length;
      record.status = s.status = cluster ? 'cluster' : 'built';
      if (cluster) s.notes.push(clusterWait(steps));
    } catch (e) {
      const stop = e instanceof Stop ? e : new Stop('failed', (e as Error).message);
      record.status = s.status = stop.status;
      if (stop.status === 'cluster') s.notes.push(stop.message);
      else {
        s.error = stop.message;
        const h = hint(stop.message);
        if (h) s.notes.push('hint: ' + h);
      }
    }
    s.job = undefined;
    record.ended = s.ended = now();
    writeJson(recordFile, record);
    this.save(run);
  }

  /** The failed walkers or windows rebuilt once the steps of their group are behind (`next` is not one of them). */
  private async rebuildFailed(run: BuildRun, plan: BuildPlan, sys: System, steps: Step[], failed: Record<Group, Map<number, string>>, next: Step | undefined, values: Record<string, string>, record: BuildRecord, s: SystemRun) {
    for (const g of GROUPS) {
      if (!failed[g].size || (next && member(next)?.group === g)) continue;
      await this.rebuild(run, plan, sys, steps, g, failed[g], values, record, s);
      failed[g].clear();
    }
  }

  /**
   * Each failed walker's or window's folder moved to <group>/failed/<n>_<stamp>/, and it is prepared again from the start
   * of the nearest working one, by distance (its target, or its centre): its steps after the start frame run again.
   */
  private async rebuild(run: BuildRun, plan: BuildPlan, sys: System, steps: Step[], g: Group, failed: Map<number, string>, values: Record<string, string>, record: BuildRecord, s: SystemRun) {
    const base = run.base, root = join(base, sys.dir), rel = (abs: string) => relative(base, abs), word = WORD[g];
    const dirName = g === 'walkers' ? NAMES.walkers : NAMES.us, at = new Map(g === 'walkers' ? plan.science.walkers.map((x, k) => [k + 1, x]) : windowsInOrder(plan.science.umbrella.windows).map(w => [w.n, w.at]));
    const folder = (n: number | string) => join(root, dirName, String(n)), say = (n: number, m: string) => new Stop('failed', TAG[g] + ' · ' + word + ' ' + n + ': ' + m);
    const working = [...at.keys()].filter(n => !failed.has(n) && existsSync(join(folder(n), dirName + '.tpr')));
    for (const n of [...failed.keys()].sort((a, b) => a - b)) {
      const donor = nearestWalker(n, working, k => at.get(k)!);
      // Why it failed (its step's words, which name it), then that none can stand in.
      if (donor == null) throw new Stop('failed', failed.get(n) + ' · no working ' + word + ' to rebuild it from');
      const dir = folder(n), to = join(root, dirName, 'failed', quarantineName(String(n), new Date()));
      if (existsSync(dir)) {
        if (!record.folders.includes(rel(dir))) throw say(n, rel(dir) + ' is not this build\'s folder: it is left as it is');
        try { moveAside(base, record, { from: rel(dir), to: rel(to), [word]: n, donor }); } catch (e) { throw say(n, (e as Error).message); }
      } else {
        // A link there (a dangling one is not seen by existsSync): nothing is made through it (batch 6 review, finding 8).
        const link = linkIn(base, dir);
        if (link) throw say(n, link + ' is a link: nothing is written through it');
        record.folders.push(rel(dir));
      }
      mkdirSync(dir);
      copyFileSync(join(folder(donor), 'start.gro'), join(dir, 'start.gro'), constants.COPYFILE_EXCL);
      record.files[rel(join(dir, 'start.gro'))] = await fileRecord(join(dir, 'start.gro'), -1);
      const w = g === 'us' ? record.windows?.find(x => x.window === n) : undefined;
      if (w) { w.donor = donor; delete w.last; delete w.start; delete w.reference; }
      // A walker's grompp; a window's mdp, then its grompp.
      for (let k = 0; k < steps.length; k++) {
        const m = member(steps[k]);
        if (m?.group !== g || m.n !== n || isStartFrame(steps[k])) continue;
        try { await this.step(run, plan, sys, steps[k], k, values, record); }
        catch (e) { if (e instanceof Stop && e.status === 'cancelled') throw e; throw new Stop('failed', word + ' ' + n + ', rebuilt from ' + word + ' ' + donor + '\'s start: ' + (e as Error).message); }
      }
      s.notes.push(word + ' ' + n + ' (' + at.get(n) + ' nm) rebuilt once from ' + word + ' ' + donor + '\'s start (' + at.get(donor) + ' nm); its failed folder is ' + rel(to));
    }
  }

  /** One step: the writing rule, then the program, then its outputs required and recorded. */
  private async step(run: BuildRun, plan: BuildPlan, sys: System, step: Step, i: number, values: Record<string, string>, record: BuildRecord): Promise<{ net?: number }> {
    const argv = step.argv.map(a => a.replace(/\{(\w+)\}/g, (m, k: string) => values[k] ?? m));
    const rec: StepRecord = { i, stage: step.stage, label: step.label, program: step.program, cwd: step.cwd, argv, ...(step.stdin != null ? { stdin: step.stdin } : {}), started: now(), status: 'done' };
    record.steps.push(rec);
    const stop = (status: 'failed' | 'cancelled', why: string, refused = false) => { rec.status = refused ? 'refused' : status; rec.error = why; rec.ended = now(); return new Stop(status, step.stage.toUpperCase() + ' · ' + step.label + ': ' + why); };
    // What a step changed before it failed or was stopped (grompp's -po, a stopped mdrun's log) is this build's, so a
    // resume may write over it (the review's finding 2); a step refused by the writing rule changed nothing.
    const outs = [...step.writes, ...step.replaces], abs = (p: string) => resolve(run.base, p), before = new Map(outs.map(p => [p, mark(abs(p))]));
    const backed = new Set(backupsOf(step, run.base));
    try { return await this.stepBody(run, plan, sys, step, i, record, rec, argv, stop); }
    catch (e) {
      const st = e instanceof Stop ? e : stop('failed', (e as Error).message);
      if (rec.status !== 'refused') {
        for (const p of outs) { const now2 = mark(abs(p)); if (now2 && now2 !== before.get(p) && !(p.startsWith('scripts/') && !record.files[p])) record.files[p] = await fileRecord(abs(p), i); }
        for (const b of backupsOf(step, run.base)) if (!backed.has(b) && !record.backups.includes(b)) { record.backups.push(b); record.files[b] = await fileRecord(abs(b), i); }
      }
      throw st;
    }
  }

  private async stepBody(run: BuildRun, plan: BuildPlan, sys: System, step: Step, i: number, record: BuildRecord, rec: StepRecord, argv: string[],
    stop: (status: 'failed' | 'cancelled', why: string, refused?: boolean) => Stop): Promise<{ net?: number }> {
    const base = run.base, root = join(base, sys.dir), abs = (p: string) => resolve(base, p), cwd = abs(step.cwd);
    const unresolved = argv.find(a => /\{\w+\}/.test(a));
    if (unresolved) throw stop('failed', 'no value for ' + unresolved);
    const scripts = join(base, 'scripts');
    for (const p of [step.cwd, ...step.writes, ...step.replaces]) { const link = linkIn(base, abs(p)); if (link) throw stop('failed', link + ' is a link: nothing is written through it', true); }
    // The writing rule (T205).
    for (const p of [...step.writes, ...step.replaces]) {
      const a = abs(p), ours = !!record.files[p];
      if (!inside(a, root) && !(inside(a, scripts) && scriptOf(step))) throw stop('failed', p + ' is outside the system\'s folder: nothing is written there', true);
      if (existsSync(a) && !ours && !(inside(a, scripts) && scriptOf(step)))
        throw stop('failed', p + ' exists, and this build did not write it: nothing is ' + (step.replaces.includes(p) ? 'replaced' : 'overwritten'), true);
    }
    // On the text it is about to read, and by the masses its topology has: a file edited since the build began counts (8d R2a).
    // And before mdrun on what grompp wrote: the run input may be older than the check, or the file was edited while grompp started (T489).
    const ready = step.argv[0] === 'mdrun' ? longIn(root, record.steps, relative(root, cwd) + '/')[0] : undefined;
    const long = ready ? ready + ' · it isn\'t run: continue prepares it again, from its mdp file as it is then' : longSteps(sys, [step], repartitioned(record.steps), p => textAt(abs(p)))[0];
    if (long) throw stop('failed', long, true);
    // Its folder and its outputs' folders (visualization/, 8.pull/), inside the system's folder, created by the build.
    for (const dir of [cwd, ...step.writes.filter(p => !p.startsWith('scripts/')).map(p => dirname(abs(p)))]) {
      if (existsSync(dir)) continue;
      if (!inside(dir, root)) throw stop('failed', 'no folder ' + relative(base, dir));
      const missing: string[] = [];
      for (let d = dir; !existsSync(d); d = dirname(d)) missing.unshift(d);
      for (const d of missing) { mkdirSync(d); if (!record.folders.includes(relative(base, d))) record.folders.push(relative(base, d)); }
    }
    const before = new Set(backupsOf(step, base)), read = new Map(step.reads.map(p => [p, mark(abs(p))]));
    rec.reads = {};
    for (const p of step.reads) {
      // One that isn't there: the step says so. One waited for may still be written.
      if (!read.get(p) || step.program === 'wait') continue;
      rec.reads[p] = statSync(abs(p)).isDirectory() ? null : await sumOf(abs(p));
      if (dirname(p) === BASE.inputs) { const link = await this.keepMdp(base, sys, p, i, record); if (link) throw stop('failed', link + ' is a link: nothing is written through it'); }
    }
    let net: number | undefined;
    switch (step.program) {
      case 'gmx': case 'python': {
        const t = this.o.tools();
        const file = step.program === 'gmx' ? t.gmx : t.python ?? 'python3';
        if (!file) throw stop('failed', 'no working gmx: set it in settings');
        const args = step.program === 'gmx' ? argv : [join(PYTHON_DIR, argv[0]), ...argv.slice(1)];
        const job = this.o.exec({ title: sys.dir + ' · ' + step.label, file, args, cwd, ...(step.stdin != null ? { stdin: step.stdin } : {}), env: { GMX_MAXBACKUP: '99' }, meta: { build: run.id, system: sys.dir, step: i } });
        rec.job = job.id;
        if (this.current) this.current.job = job.id;
        const sr = run.systems.find(x => x.dir === sys.dir);
        if (sr) { sr.job = job.id; this.save(run); }
        const r = await job.done;
        if (this.current) this.current.job = undefined;
        rec.exit = r.code;
        if (r.status === 'cancelled' || this.current?.cancelled) throw stop('cancelled', 'cancelled');
        const fatal = fatalText(r.log);
        if (fatal) throw stop('failed', fatal);
        // Strict mode stops on any non-zero exit; off, only GROMACS's fatal text does (the notebook's STRICT=False).
        // python is not GROMACS: its failure stops the system either way.
        if (r.status !== 'done' && (plan.science.strict || step.program === 'python' || r.code == null)) {
          // python's own last line says why (a traceback's), gmx's error is its fatal block or its exit.
          const last = step.program === 'python' ? r.log.trim().split('\n').pop() : undefined;
          throw stop('failed', (last ? last + ' (exit ' + r.code + ')' : r.error) ?? 'exit ' + r.code);
        }
        const version = step.program === 'gmx' ? this.o.gmxVersion?.() : /^versions: (.+)$/m.exec(r.log)?.[1];
        if (version && version !== 'unknown') rec.version = version;
        if (step.label === 'grompp before the salt') net = netCharge(r.log);
        if (step.stage === 'us' && argv[0] === 'grompp') windowGrompp(r.log, record, Number(basename(cwd)), stop);
        // The summary's warnings per stage, as the notebook counts them; the charge check is not a stage's build.
        const warned = (r.log.match(/^(WARNING|NOTE)\b/gm) ?? []).length;
        if (warned && step.tile !== 'charge') { const w = (record.warnings ??= {}), tag = TAG[step.stage]; w[tag] = (w[tag] ?? 0) + warned; }
        if (step.tile === 'charge') record.notes.push('net charge after npt: ' + netCharge(r.log).toFixed(2) + ' e');
        break;
      }
      case 'copy': {
        const from = abs(argv[0]), to = join(cwd, argv[1]);
        // T206: with the setting on, qq submit runs here, in the step's folder; the line printed names the same queue (T240).
        const script = scriptOf(step), sub = script && CLUSTER.includes(step.stage) ? this.o.submit?.() : null, who = script?.window ? 'window ' + script.window : step.stage;
        // Not where a run or its job already is (G1): a continued build writes every window's script again when one is added.
        const ran = sub ? this.holds(base, sys, step, step.writes, record.files) : null, long = sub ? longIn(root, record.steps, relative(sys.dir, runFolder(step)) + '/')[0] : null;
        if (script) {
          // R7a: the script in scripts/, created exclusively; one that exists is kept and used, as the notebook does.
          const s = qqScript(step.stage, sys, this.o.profiles?.()[step.stage] ?? PROFILES[0], plan.science.walkers.length, sub?.queue ?? this.o.queue?.() ?? DEFAULT_QUEUE, script.window)!;
          mkdirSync(dirname(from), { recursive: true });
          try { writeFileSync(from, s.text, { flag: 'wx', mode: 0o755 }); record.files[argv[0]] = await fileRecord(from, i); }
          catch { record.notes.push(argv[0] + ' exists: kept, and used'); }
          // One line a folder: a script written again, maybe with another queue or name since, replaces its line (batch 6 review, finding 5).
          if (CLUSTER.includes(step.stage)) {
            const line = s.submit.replace(/[^/]*$/, argv[1]), k = record.submit.findIndex(l => dirname(l.split(' ').pop()!) === dirname(line.split(' ').pop()!));
            if (k < 0) record.submit.push(line); else record.submit[k] = line;
          }
        }
        if (!existsSync(from)) throw stop('failed', 'no ' + argv[0]);
        // A copy this build made before is written over (a resume); any other file there was refused above.
        if (existsSync(to)) { copyFileSync(from, to + '.part'); renameSync(to + '.part', to); }
        else copyFileSync(from, to, constants.COPYFILE_EXCL);
        if (ran) record.notes.push(who + ': not submitted again: ' + relative(sys.dir, runFolder(step)) + ' holds ' + ran);
        else if (long) record.notes.push(who + ': not submitted for you: ' + long);
        else if (sub) {
          const job = this.o.exec({ title: sys.dir + ' · qq submit', file: sub.qq, args: qqSubmit(sub.queue, argv[1]), cwd, env: {}, meta: { build: run.id, system: sys.dir, step: i } });
          const r = await job.done, said = /Job '([^']+)' submitted successfully/.exec(r.log);
          record.notes.push(said ? who + ': qq job ' + said[1] + ' submitted' : who + ': qq submit did not submit it (' + (r.log.trim().split('\n').pop() ?? 'exit ' + r.code) + '): submit it yourself');
        }
        break;
      }
      case 'rename': renameSync(join(cwd, argv[0]), join(cwd, argv[1])); delete record.files[relative(base, join(cwd, argv[0]))]; break;
      case 'write': {
        const file = join(cwd, argv[0]), text = this.make(step, sys, plan, cwd, base, rec), note = step.reads[0] + ' is made for 2 fs in ' + STEP_FOLDER[step.stage] + '/: each line that changes is in export how it was built';
        if (rec.changes && !record.notes.includes(note)) record.notes.push(note);
        // Replacing, or writing again a file this build wrote (a resume): never over one it did not (refused above).
        if (step.replaces.length || existsSync(file)) { writeFileSync(file + '.part', text); renameSync(file + '.part', file); }
        else writeFileSync(file, text, { flag: 'wx' });
        break;
      }
      case 'read': readFileSync(join(cwd, argv[0]), 'utf8'); break;
      case 'wait': {
        const w0 = this.o.wait, w = (typeof w0 === 'function' ? w0() : w0) ?? { every: 10_000, max: 600_000 }, file = join(cwd, argv[0]);
        for (let t = 0; !existsSync(file); t += w.every) {
          if (t >= w.max) throw stop('failed', 'no ' + argv[0] + ' after ' + Math.round(w.max / 60_000) + ' min');
          if (this.current?.cancelled) throw stop('cancelled', 'cancelled');
          await new Promise(r => setTimeout(r, w.every));
        }
        // The file mdrun wrote, recorded once it is there.
        record.files[relative(base, file)] = await fileRecord(file, i - 1);
        break;
      }
    }
    // Which text it read isn't known when the file changed meanwhile: none is recorded, and it is said. A rename takes its own file away.
    for (const p of Object.keys(rec.reads)) if (step.program !== 'rename' && !step.replaces.includes(p) && mark(abs(p)) !== read.get(p)) { delete rec.reads[p]; record.notes.push(p + ' was changed while "' + step.label + '" read it: which text it used isn\'t known'); }
    // What it should have made (require): a step whose output is missing stops the system. mdrun's trajectory and
    // checkpoint depend on its mdp, and its .gro is the next step's wait.
    const optional = (p: string) => p.startsWith('scripts/') || /\.(trr|cpt|xtc)$/.test(p) || (step.argv[0] === 'mdrun' && p.endsWith('.gro'));
    const missing = step.writes.filter(p => !existsSync(abs(p)) && !optional(p));
    if (missing.length) throw stop('failed', 'expected output missing: ' + missing.join(', '));
    // A script that was there before is not this build's (kept, not recorded).
    for (const p of [...step.writes, ...step.replaces]) if (existsSync(abs(p)) && !(p.startsWith('scripts/') && !record.files[p])) record.files[p] = await fileRecord(abs(p), i);
    for (const b of backupsOf(step, base)) if (!before.has(b) && !record.backups.includes(b)) { record.backups.push(b); record.files[b] = await fileRecord(abs(b), i); }
    rec.ended = now();
    return { ...(net != null ? { net } : {}) };
  }

  /**
   * The text of an mdp file a step reads, kept in the system's folder (T402): once per different text, under the first
   * free name, never over a file. Returns the link it would have gone through, if any.
   */
  private async keepMdp(base: string, sys: System, file: string, i: number, record: BuildRecord): Promise<string | null> {
    const text = readFileSync(join(base, file)), dir = sys.dir + '/' + NAMES.inputs, link = linkIn(base, join(base, dir));
    if (link) return link;
    if (!existsSync(join(base, dir))) { mkdirSync(join(base, dir)); record.folders.push(dir); }
    for (let n = 1; ; n++) {
      const to = keptMdp(sys.dir, basename(file), n), at = join(base, to);
      if (existsSync(at)) { if (lstatSync(at).isFile() && readFileSync(at).equals(text)) return null; continue; }
      try { writeFileSync(at, text, { flag: 'wx' }); } catch (e) { if ((e as NodeJS.ErrnoException).code === 'EEXIST') continue; throw e; }
      record.files[to] = await fileRecord(at, i);
      return null;
    }
  }

  /** The text a write step writes (text.ts), from the files it reads. */
  private make(step: Step, sys: System, plan: BuildPlan, cwd: string, base: string, rec: StepRecord): string {
    const read = (f: string) => readFileSync(join(cwd, f), 'utf8'), q = sys.sequence;
    switch (step.make) {
      case 'moleculetype': return moleculetype(read(q + '.top'), sys.dir);
      case 'merge': return mergeGro(read(NAMES.pre), read(sys.saccharide + '.gro'), plan.science.box);
      case 'topology': return topologyText(sys, plan.science);
      case 'water-tip3f': return renameWater(read(q + '.top'), 'TIP3F');
      case 'water-sol': return renameWater(read(q + '.top'), 'SOL');
      case 'hmr': return hmrTopology(read(q + '.top'), sys);
      case 'carb': {
        const carb = readFileSync(resolve(base, step.reads[0]), 'utf8'), ndx = read(step.argv[0]);
        // There already when gmx-cypher was stopped before the record said so.
        return /^\[ CARB \]$/m.test(ndx) ? ndx : ndx + carbGroup(Number(carb.split('\n')[1].trim()));
      }
      case 'mdp': case 'us-mdp': {
        const from = readFileSync(resolve(base, step.reads[0]), 'utf8'), made = step.for2fs ? forTwoFs(from) : null, text = made?.text ?? from;
        if (made?.why) throw new Error(step.reads[0] + ' can\'t be made for 2 fs: ' + made.why);
        if (made?.changes.length) rec.changes = madeText(made);
        if (step.make === 'mdp') return text;
        // The window of the folder's number (T356); its template is the one the step reads.
        const w = plan.science.umbrella.windows.find(x => x.n === Number(basename(cwd)));
        if (!w) throw new Error('no window ' + basename(cwd) + ' in the build plan');
        return windowMdp(text, w, step.reads[0]);
      }
      default: throw new Error('nothing to write for ' + step.label);
    }
  }
}

/** The folder a window taken out on the page went to (8b R4), while its plan is without it. */
export const removedTo = (rec: BuildRecord, n: number): string | null => {
  const m = rec.plan.science.umbrella.windows.some(w => w.n === n) ? undefined : rec.moved?.findLast(x => x.window === n);
  return m && dirname(m.to) === rec.system.dir + '/' + NAMES.us + '/removed' && basename(m.to) !== '..' ? m.to : null;
};
/** The pull as the cluster left it, which the walkers and the windows start from; or, in words, what isn't there yet. */
export function pullOf(root: string): ReturnType<typeof pullx> | string {
  const px = join(root, NAMES.pull, 'pullx.xvg');
  if (!existsSync(px)) return NAMES.pull + '/pullx.xvg';
  if (!existsSync(join(root, NAMES.pull, NAMES.pull + '.xtc'))) return NAMES.pull + '/' + NAMES.pull + '.xtc';
  const read = pullx(readFileSync(px, 'utf8'));
  return read.dists.length ? read : NAMES.pull + '/pullx.xvg has no distances yet';
}

/**
 * The windows' records, by centre: those of `anew` and any without one read from the pull as it is now. Every other
 * window's stays, a window's that the plan no longer has too, with what its grompp said, its donor, and k as the plan has it.
 */
export function windowStarts(root: string, pulled: ReturnType<typeof pullx>, plan: BuildPlan, was: WindowRecord[], anew: number[], notes: string[]): WindowRecord[] {
  const mdout = NAMES.pull + '/' + NAMES.pull + '_mdout.mdp', why = (m: string) => new Stop('failed', TAG.us + ' · the windows\' start frames: ' + m);
  if (!existsSync(join(root, mdout))) throw why('no ' + mdout + ', which says how often the pull wrote its .xtc frames');
  let starts: ReturnType<typeof windowFrames>;
  try { starts = windowFrames(pulled, xtcFrames(readFileSync(join(root, mdout), 'utf8'), mdout), plan.science.umbrella.windows); }
  catch (e) { throw why((e as Error).message); }
  const all = new Map(was.map(w => [w.window, w]));
  for (const w of starts) {
    const old = all.get(w.window);
    if (old && !anew.includes(w.window)) { all.set(w.window, { ...old, k: w.k }); continue; }
    const said = 'window ' + w.window + ' starts at ' + w.distance.toFixed(3) + ' nm, ' + w.off.toFixed(2) + ' nm from its centre ' + w.centre + ' nm';
    if (w.far && !notes.includes(said)) notes.push(said);
    all.set(w.window, { window: w.window, centre: w.centre, k: w.k, time: w.time, pullx: w.distance });
  }
  return [...all.values()].sort((a, b) => a.centre - b.centre);
}

/**
 * What grompp printed of an umbrella window's pull (R3b): its reference at t=0 must be the window's centre, to the 3
 * decimals grompp prints (pull-coord1-start = yes adds the distance at start to it), or the window fails in words; its distance at start is
 * recorded, and said when it is more than 0.10 nm from the centre while its frame's pullx distance is not.
 */
function windowGrompp(log: string, record: BuildRecord, n: number, stop: (status: 'failed', why: string) => Stop) {
  const w = record.windows?.find(x => x.window === n), p = gromppPull(log)[0];
  if (!w) return;
  if (!p) { record.notes.push('window ' + n + ': grompp printed no pull table, so its reference was not checked against its centre'); return; }
  w.start = p.start; w.reference = p.reference;
  if (Math.abs(p.reference - w.centre) > 0.0005 + 1e-9)
    throw stop('failed', 'grompp\'s reference at t=0 is ' + p.reference.toFixed(3) + ' nm, not the window\'s centre ' + w.centre + ' nm: with pull-coord1-start = yes grompp adds the distance at start to it; the template must set no');
  // Its frame's distance in pullx.xvg was said already when far; grompp's is said when it alone is far (the two
  // disagree). A rebuilt window starts from another's frame, which its rebuild says.
  const said = 'window ' + n + ': grompp\'s distance at start is ' + p.start.toFixed(3) + ' nm, ' + Math.abs(p.start - w.centre).toFixed(3) + ' nm from its centre ' + w.centre + ' nm, though its frame in pullx.xvg is at ' + w.pullx?.toFixed(3) + ' nm';
  if (w.donor == null && w.pullx != null && Math.abs(p.start - w.centre) > 0.10 && Math.abs(w.pullx - w.centre) <= 0.10 && !record.notes.includes(said)) record.notes.push(said);
}

/** The groups prepared one per folder from the pull's frames: the walkers (9.multiwalker/<n>) and the windows (9.us/<n>). */
type Group = 'walkers' | 'us';
const GROUPS: Group[] = ['walkers', 'us'];
const WORD: Record<Group, 'walker' | 'window'> = { walkers: 'walker', us: 'window' };
/** The walker or window a step prepares, from its label ("walker 3: grompp", "window 2: its start frame, nearest 0.6 nm"). */
function member(step: Step): { group: Group; n: number } | null {
  const m = /^(walker|window) (\d+): /.exec(step.label);
  return m && (step.stage === 'walkers' || step.stage === 'us') ? { group: step.stage, n: Number(m[2]) } : null;
}
/** A step that writes a qq script, and for an umbrella window's, the window ("qq script for window 3"); null for any other. */
export function scriptOf(step: Step): { window?: number } | null {
  const m = /^qq script(?: for window (\d+))?$/.exec(step.label);
  return m ? (m[1] ? { window: Number(m[1]) } : {}) : null;
}
/** A step that writes a run input, a start frame or an mdp file of a stage that runs on the cluster. */
const preparesRun = (step: Step) => CLUSTER.includes(step.stage) && step.writes.some(p => /(\.tpr|\.mdp|\/start\.gro)$/.test(p));
/** The folder a cluster step's job runs in, relative to the base folder: its own, or 9.multiwalker/ for every walker. */
const runFolder = (step: Step) => (step.stage === 'walkers' ? step.cwd.replace(/\/\d+$/, '') : step.cwd);
/** What a cluster step's folder was prepared for, and what a plan now asks for there (G1): a window by its 9.us.mdp, the walkers by the record's plan. */
function askedOf(base: string, step: Step, plan: BuildPlan, was: BuildPlan): string {
  const said = (a: string, b: string) => 'prepared for ' + a + ' · the plan now asks for ' + (a === b ? 'the same' : b);
  if (step.stage === 'walkers') return said(...[was, plan].map(p => 'walkers at ' + p.science.walkers.join(', ') + ' nm') as [string, string]);
  if (step.stage !== 'us') return 'the plan prepares it again';
  const w = plan.science.umbrella.windows.find(x => x.n === Number(basename(step.cwd)))!, mdp = join(base, step.cwd, NAMES.us + '.mdp');
  const set = existsSync(mdp) ? mdpSettings(readFileSync(mdp, 'utf8')) : [], get = (k: string) => set.findLast(x => x.key === k)?.value ?? '?';
  return said(get('pull_coord1_init') + ' nm, k ' + get('pull_coord1_k'), w.at + ' nm, k ' + w.k);
}
/** The submit lines a plan's stages have: one of a window the plan no longer has stays in the record, and is not offered. */
const offered = (lines: string[], sys: System, plan: BuildPlan) => lines.filter(l => { const n = jobSystem(dirname(l.split(' ').pop()!), [sys])?.window; return n == null || plannedWindows(plan)?.includes(n) !== false; });
/** A system's own windows, changed on the page, where the plan that continues it has others (T366), in words; null where the two are the same. */
export function ownWindows(rec: BuildRecord, plan: BuildPlan): string | null {
  const own = rec.plan.science.umbrella, of = (u: Umbrella) => JSON.stringify(windowsInOrder(u.windows).map(w => [w.n, w.at, w.k]));
  if (!rec.windowsChanged || !plannedWindows(plan) || of(own) === of(plan.science.umbrella)) return null;
  const at = local(rec.windowsChanged);
  return own.windows.length + ' umbrella windows are kept, as changed on the page on ' + at.day + ' ' + at.hm;
}
/** The windows a continued build prepares, when it does nothing but some of them. */
function othersStay(steps: Step[], left: number[]): string {
  const of = (x: Step) => Number(basename(x.cwd)), mine = [...new Set(left.map(i => of(steps[i])))], all = new Set(steps.filter(x => x.stage === 'us').map(of));
  return left.some(i => steps[i].stage !== 'us') || mine.length === all.size ? '' : ' · only window' + (mine.length > 1 ? 's ' : ' ') + mine.join(', ') + ': the others stay as they are';
}
/** The first of a list of files, and how many more. */
const few = (f: string[]) => f.slice(0, 4).join(', ') + (f.length > 4 ? ' and ' + (f.length - 4) + ' more' : '');
/** A walker's or a window's step that takes its start frame from the pull's .xtc. */
export const isStartFrame = (step: Step) => member(step) != null && /: its start frame(, |$)/.test(step.label);

async function fileRecord(path: string, step: number): Promise<FileRecord> {
  sums.delete(path);
  return { size: statSync(path).size, sha256: await sumOf(path), step };
}

/** GROMACS's backups (#name.N#) of the files a step writes or replaces, relative to the base folder. */
function backupsOf(step: Step, base: string): string[] {
  const out: string[] = [];
  for (const p of [...step.writes, ...step.replaces]) {
    const dir = dirname(join(base, p)), name = basename(p);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) if (f.startsWith('#' + name + '.') && f.endsWith('#')) out.push(relative(base, join(dir, f)));
  }
  return out;
}

/** Steps run as jobs of the build's own list (T217): each its own process group, its log kept, cancel as for jobs. */
export function jobsExec(jobs: Jobs): { exec: Exec; cancel: (id: string) => void } {
  return {
    exec: spec => {
      const j = jobs.start({ kind: 'build', title: spec.title, file: spec.file, args: spec.args, cwd: spec.cwd, env: spec.env, meta: spec.meta, ...(spec.stdin != null ? { stdin: spec.stdin } : {}) });
      const done = new Promise<{ status: JobStatus; code: number | null; log: string; error?: string }>(resolve => {
        const end = (x: Job) => {
          if (x.id !== j.id || !x.ended) return;
          jobs.off('job', end);
          resolve({ status: x.status, code: x.exit?.code ?? null, log: jobs.logText(x.id), ...(x.error ? { error: x.error } : {}) });
        };
        jobs.on('job', end);
        const now = jobs.get(j.id);
        if (now) end(now);
      });
      return { id: j.id, done };
    },
    cancel: id => jobs.cancel(id),
  };
}

/**
 * A system's record, when a gmx-cypher build of this version or older wrote it and it is whole: its lists are lists, its
 * plan a build plan, its names names, its folder this one (the review's findings 5 and 7: a retry moves folders by it).
 */
export function readRecord(root: string): BuildRecord | null {
  try { return recordOf(readFileSync(join(root, 'build.json'), 'utf8'), root); } catch { return null; }
}
/** A build.json's text as a gmx-cypher build record of the system folder root, or null (the overview reads the text itself). */
export function recordOf(text: string, root: string): BuildRecord | null {
  try {
    const r = JSON.parse(text) as BuildRecord;
    if (r.format !== BUILD_FORMAT || !(r.version >= 1 && r.version <= BUILD_VERSION)) return null;
    if (![r.steps, r.folders, r.backups, r.notes, r.submit].every(Array.isArray) || !r.files || typeof r.files !== 'object' || Array.isArray(r.files)) return null;
    // A build.json written before format 2 holds a version 1 plan: read as version 2 (R2a); the file is left as it is.
    r.plan = upgradePlan(r.plan) as BuildPlan;
    if (planProblems(r.plan).length || !r.system) return null;
    const { method, saccharide, sequence, dir, variant } = r.system;
    if (variant !== undefined && !isVariant(variant)) return null;
    if (nameProblem('method', method) || nameProblem('saccharide', saccharide) || nameProblem('sequence', sequence)) return null;
    if (dir !== [BASE.solutions, method, saccharide, sequence].join('/') || !root.replace(/\/+$/, '').endsWith('/' + dir)) return null;
    // One left out of WHAM by its number alone, before each had its time.
    r.whamWithout = r.whamWithout?.map(x => (typeof x === 'number' ? { window: x, when: '' } : x));
    // A window's folder that isn't where its change moves it: not moved, or back by your hand, so the record is the one before.
    const c = r.changing;
    if (c?.to && !existsSync(join(root, c.to))) return recordOf(JSON.stringify(c.was), root);
    // Only a rerun has steps to do after the move: one taken out or put back is done.
    if (c?.to && !c.moving && !c.to.startsWith(NAMES.us + '/replaced/')) delete r.changing;
    return r;
  } catch { return null; }
}
