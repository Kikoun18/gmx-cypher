// One umbrella window of a built system, changed on a press (8b): rerun (R2), added, taken out, left out of WHAM, put
// back (R4). A window's folder moves whole inside the system's, never deleted, so a run and the run input it ran with
// stay together; one rerun or added is prepared by the build's own steps, for that window and no other. Nothing is moved while a job of it waits or runs, as qq says at that moment
// and as qq's own file in its folder says. When a step fails, the old folder comes back. gmx-cypher doesn't kill jobs.

import { existsSync, readdirSync, readFileSync, readlinkSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { jobSystem, type JobSystem } from '../src/lib/build/jobs';
import { repartitioned } from '../src/lib/build/made';
import { forTwoFs, longStep, mdpDifferences, mdpSettings, tooLong } from '../src/lib/build/mdp';
import { BASE, FOR_2FS, madeFor2fs, mdpAsked, mdpFile, NAMES, type BuildPlan, type Umbrella, type Window } from '../src/lib/build/plan';
import { refT } from '../src/lib/build/pmf';
import { DEFAULT_QUEUE, PROFILES, qqScript } from '../src/lib/build/qq';
import { quarantineName } from '../src/lib/build/retry';
import { planSystem, type Step } from '../src/lib/build/steps';
import { windowMdp } from '../src/lib/build/text';
import { boxLimit, boxProblems, neighbours, overlap, templateChecks, UMBRELLA_TEMP, windowState, type AddAsk, type AddPreview, type RerunAsk, type RerunPreview } from '../src/lib/build/windows';
import type { JobState } from '../src/lib/cluster';
import { readMdp, tail } from './build-check';
import { local } from './build-report';
import { isStartFrame, linkIn, moveAside, pullOf, removedTo, scriptOf, undoChange, windowStarts, writeJson, type Builder, type BuilderOptions, type SystemWindows, type WindowRecord } from './build-run';
import { goes, resultsIn, weigh } from './set-aside';

/** qq gave no answer: nothing is moved, unless you say for this window that it isn't running. */
export class Unanswered extends Error {}
/** A system, by any build that has it; and a window of it. */
export interface In { run: string; dir: string }
export interface At extends In { window: number }

const MDP = NAMES.us + '.mdp', GRO = NAMES.us + '.gro', START = 'start.gro', TWO = ' · the two windows then no longer start independently';
/** A window's folder, below its system's. */
const folderOf = (n: number) => NAMES.us + '/' + n;
export const linked = (base: string, ...paths: string[]) => { for (const p of paths) { const l = linkIn(base, p); if (l) throw new Error(l + ' is a link: nothing is moved through it'); } };

/** The window at `n` in the system's own plan, its folder there and made by gmx-cypher; `into`: where in 9.us/ it moves, if it does. */
function windowOf(w: SystemWindows, n: number, into?: string): Window {
  const now = w.rec.plan.science.umbrella.windows.find(x => x.n === n), dir = folderOf(n);
  if (!now) throw new Error('this system has no window ' + n);
  linked(w.base, join(w.root, dir), join(w.root, NAMES.us, into ?? ''));
  if (!existsSync(join(w.root, dir))) throw new Error('window ' + n + ' has no folder ' + dir + ': continue the system to prepare it');
  if (!w.rec.folders.includes(w.sys.dir + '/' + dir)) throw new Error(dir + ' was not made by gmx-cypher: it is left as it is');
  if (into) noLinkOut(w.root, dir);
  return now;
}
/** A folder's new place is one folder deeper: a relative link out of it would lead nowhere. */
export function noLinkOut(root: string, dir: string) {
  for (const e of readdirSync(join(root, dir), { recursive: true, withFileTypes: true }).filter(x => x.isSymbolicLink())) {
    const at = join(e.parentPath, e.name), to = readlinkSync(at);
    if (!isAbsolute(to) && relative(join(root, dir), resolve(dirname(at), to)).startsWith('..')) throw new Error(relative(root, at) + ' is a link to ' + to + ', which would lead nowhere once the folder is moved: make it a link by its whole path first');
  }
}
/** A system has at most 64 windows, as a build plan has. */
function room(us: Umbrella) { if (us.windows.length >= 64) throw new Error('a system has at most 64 windows'); }
/** Another window at that centre is refused, in words. */
function free(us: Umbrella, x: Window) {
  const same = us.windows.find(y => y.n !== x.n && y.at === x.at);
  if (same) throw new Error('window ' + same.n + ' has the centre ' + same.at + ' nm already');
}
/** A window's centre and k as typed: refused in words when they can't be. */
function usable(w: SystemWindows, x: Window) {
  if (!(x.at > 0 && Number.isFinite(x.at))) throw new Error('a centre is a distance above 0 nm');
  if (!(x.k > 0 && Number.isFinite(x.k))) throw new Error('a force constant is a number above 0');
  free(w.rec.plan.science.umbrella, x);
  const gro = tail(join(w.root, NAMES.npt, NAMES.npt + '.gro')), limit = gro == null ? null : boxLimit(gro), past = limit == null ? [] : boxProblems([x], limit, w.sys.sequence);
  if (past.length) throw new Error(past[0]);
}
const withWindows = (plan: BuildPlan, umbrella: Umbrella): BuildPlan => ({ ...plan, science: { ...plan.science, umbrella } });
/** The pull's frame nearest a window's centre: the windows' records with it, and in words. */
function pullStart(w: SystemWindows, read: Exclude<ReturnType<typeof pullOf>, string>, plan: BuildPlan, x: Window, notes: string[]) {
  const windows = windowStarts(w.root, read, plan, w.rec.windows ?? [], [x.n], notes), f = windows.find(y => y.window === x.n)!;
  return { windows, frame: f, said: 'the pull\'s frame nearest ' + x.at + ' nm: ' + f.time + ' ps, ' + f.pullx!.toFixed(3) + ' nm in ' + NAMES.pull + '/pullx.xvg' };
}
const gone = (read: string) => read + (read.includes(' ') ? '' : ' isn\'t there');
/** The template as it is now, made for 2 fs where the system's plan says so, with a window's centre and k; one that can't work is refused with the check's own words. */
function fromTemplate(w: SystemWindows, x: Window): { file: string; text: string } {
  const sc = w.rec.plan.science, file = BASE.inputs + '/' + mdpFile(sc, 'us', w.sys.variant), { text, why } = readMdp(w.base, file), wrong = text == null ? [why ?? file + ' is not in the base folder'] : templateChecks(text, file, 1).filter(c => c.level === 'error').map(c => c.text);
  if (wrong.length) throw new Error(wrong.join('\n'));
  const made = madeFor2fs(mdpAsked(sc, 'us', w.sys.variant)) ? forTwoFs(text!) : null;
  if (made?.why) throw new Error(file + ' can\'t be made for 2 fs: ' + made.why);
  return { file: file + (made?.changes.length ? FOR_2FS : ''), text: windowMdp(made?.text ?? text!, x, file) };
}
/**
 * The build's own steps for one window, by their places in the plan's. `from`, files below the base folder: its start
 * frame copied from `start` in place of the pull's; its mdp copied from `copy`, or made from `mdp`, in place of the template's.
 */
function stepsOf(o: BuilderOptions, w: SystemWindows, plan: BuildPlan, n: number, from: { start?: string; mdp?: string; copy?: string }): [Step, number][] {
  return planSystem(plan, w.sys, { base: w.base, profiles: o.profiles?.() ?? {} }).flatMap((x, i): [Step, number][] => {
    if (x.stage !== 'us' || x.cwd !== w.sys.dir + '/' + folderOf(n)) return [];
    const copy = (file: string, to: string): [Step, number][] => [[{ ...x, program: 'copy', argv: [file, to], reads: [file], resolves: undefined, make: undefined }, i]];
    if (isStartFrame(x) && from.start) return copy(from.start, START);
    if (x.make === 'us-mdp' && from.copy) return copy(from.copy, MDP);
    // Its source is in its record's arguments, by which a build continued knows that it isn't the template's (T397).
    return [[x.make === 'us-mdp' && from.mdp ? { ...x, reads: [from.mdp], argv: [...x.argv, from.mdp] } : x, i]];
  });
}
/** A window's mdp with a time step its system doesn't hold is refused, before anything is moved (8d R2a). */
function holds(w: SystemWindows, file: string, text: string) { const dt = repartitioned(w.rec.steps) ? null : longStep(text); if (dt != null) throw new Error(tooLong(w.sys.method, 'us', file, dt, 'give that file a step of 2 fs first')); }
/** What the steps write in the window's folder, and its submit line. */
function outcome(o: BuilderOptions, w: SystemWindows, n: number, steps: [Step, number][]) {
  const sub = o.submit?.() ?? null;
  return { prepared: steps.flatMap(([x]) => x.writes.filter(p => p.startsWith(w.sys.dir + '/')).map(p => basename(p))), submit: qqScript('us', w.sys, PROFILES[0], 1, sub?.queue ?? o.queue?.() ?? DEFAULT_QUEUE, n)!.submit, submits: !!sub };
}

interface Rerun {
  now: Window; next: Window; plan: BuildPlan
  /** Why, as the record and the page say it; its start frame and its mdp, in words. */
  why: string; start: string; mdp: RerunPreview['mdp']; temp: number
  windows: WindowRecord[]; notes: string[]
  /** The build's steps for it, reading what is kept from the folder it was moved to. */
  steps: (was: string) => [Step, number][]
}

/** A window rerun, worked out from the files as they are now; what can't be done is refused in words, with nothing written. */
function rerunOf(o: BuilderOptions, w: SystemWindows, n: number, ask: RerunAsk): Rerun {
  const { root, sys, rec } = w, us = rec.plan.science.umbrella, now = windowOf(w, n, 'replaced'), dir = folderOf(n), has = (f: string) => existsSync(join(root, dir, f));
  const values = ask.why === 'values', next = values ? { n, at: ask.at ?? now.at, k: ask.k ?? now.k } : now;
  if (values) usable(w, next);
  // Its mdp's own centre and k: edited by hand, they are not the window's.
  const was = has(MDP) ? readFileSync(join(root, dir, MDP), 'utf8') : '', of = (key: string) => Number(mdpSettings(was).findLast(x => x.key === key)?.value), own = { at: of('pull_coord1_init'), k: of('pull_coord1_k') }, edited = !!was && (own.at !== now.at || own.k !== now.k);
  if (edited && (ask.why === 'same' || ask.why === 'start')) throw new Error(dir + '/' + MDP + ' has the centre ' + own.at + ' nm and k ' + own.k + ', not window ' + n + '\'s ' + now.at + ' nm and k ' + now.k + ': it was edited since it was prepared · put them back there, or rerun it with another k or centre');
  if (values && next.at === now.at && next.k === now.k) throw new Error(now.at + ' nm and k ' + now.k + ' are what window ' + n + ' has: change one, or rerun it as it was');
  const plan = withWindows(rec.plan, { ...us, windows: us.windows.map(x => (x.n === n ? next : x)) });

  // Its start frame: the one it had, the pull's nearest its centre (always when the centre moves), or a neighbour's last.
  const pull = next.at !== now.at || (ask.why === 'start' && ask.from === 'pull'), donor = ask.why === 'start' && !pull ? Number(ask.from) : null;
  if (donor != null) {
    const by = neighbours(us.windows, n).map(x => x.n);
    if (!by.includes(donor)) throw new Error('window ' + donor + ' is not a neighbour of window ' + n + ': its neighbour' + (by.length > 1 ? 's are windows ' : ' is window ') + by.join(' and '));
    if (!existsSync(join(root, folderOf(donor), GRO))) throw new Error('window ' + donor + ' isn\'t finished (no ' + GRO + ' in ' + folderOf(donor) + '): only a finished neighbour\'s last frame is taken');
  }
  if (ask.why !== 'template' && !has(MDP)) throw new Error(dir + ' has no ' + MDP + ': rerun it from the mdp template');
  if (!pull && donor == null && !has(START)) throw new Error(dir + ' has no ' + START + ': choose another start frame');
  const notes: string[] = [], had = rec.windows?.find(x => x.window === n);
  let windows = (rec.windows ?? []).map(x => (x.window === n ? { ...x, k: next.k, start: undefined, reference: undefined, ...(donor != null ? { donor, last: true } : {}) } : x)), start = 'the start frame it had';
  if (donor != null) start = 'window ' + donor + '\'s last frame, ' + folderOf(donor) + '/' + GRO + TWO;
  if (pull) {
    const read = pullOf(root);
    if (typeof read === 'string') throw new Error('the pull\'s frames can\'t be read: ' + gone(read));
    const f = pullStart(w, read, plan, next, notes);
    windows = f.windows.map(x => (x.window === n && had?.added ? { ...x, added: had.added } : x));
    start = f.said + (next.at === now.at && had?.donor == null && had?.time === f.frame.time ? ' · it is the frame it had: only the random seed is new' : '');
  }

  // Its mdp: the one it had, with its new k and centre when they change, or the template as it is now.
  const tpl = ask.why === 'template' ? fromTemplate(w, next) : null, then = tpl ? tpl.text : values ? windowMdp(was, next, dir + '/' + MDP) : was, { changes, same } = mdpDifferences(was, then);
  holds(w, tpl ? tpl.file : dir + '/' + MDP, then);
  const why = values ? [next.at !== now.at ? 'centre ' + now.at + ' → ' + next.at + ' nm' : '', next.k !== now.k ? 'k ' + now.k + ' → ' + next.k : ''].filter(Boolean).join(', ')
    : tpl ? (changes.length ? 'after the mdp template changed: ' + changes.map(c => c.key).join(', ') : 'from the mdp template, which is as it was')
    : donor != null ? 'from window ' + donor + '\'s last frame' : pull ? 'from the pull\'s frame nearest its centre' : 'as it was';
  const steps = (from: string) => stepsOf(o, w, plan, n, { start: donor != null ? sys.dir + '/' + folderOf(donor) + '/' + GRO : pull ? undefined : from + '/' + START, ...(tpl ? {} : { [values ? 'mdp' : 'copy']: from + '/' + MDP }) });
  return { now, next, plan, why, start, windows, notes, steps, temp: refT(then) ?? UMBRELLA_TEMP, mdp: { from: values ? 'its own, with these values' : tpl ? tpl.file + ' as it is now' : 'its own', changes, same } };
}

const over = (s: JobState) => s.letter === 'F' || !!s.failed;
/** What a job may not be in: a window, or a system's stages; its name in words, and its folders below the system's. */
export interface Untouched { sys: { dir: string }; root: string; what: string; dirs: string[]; is: (j: JobSystem) => boolean }
const windowIn = (w: SystemWindows, n: number): Untouched => ({ sys: w.sys, root: w.root, what: 'window ' + n, dirs: [folderOf(n)], is: j => j.window === n });
/** Its first job that waits or runs in a read of qq; one of a state it doesn't know counts too. */
export const jobIn = (u: Untouched, jobs: { key: string; state: JobState; inputDir: string | null }[]) => {
  const j = jobs.find(x => { const at = !over(x.state) && jobSystem(x.inputDir, [u.sys]); return at && u.is(at); }), { state, job } = windowState({ gro: false, tpr: true, failed: [], jobs: j ? [j] : [] });
  return j && { key: j.key, dir: j.inputDir, word: job ? state : j.state.word };
};

export const wasIn = (j: NonNullable<ReturnType<typeof jobIn>>, at: string) => 'qq job ' + j.key + ' was ' + j.word + ' at ' + local(at).day + ' ' + local(at).hm + ', in ' + j.dir;

/** What a rerun would do, before the press: nothing is written, and no program is run. */
export function previewRerun(b: Builder, at: At, ask: RerunAsk): RerunPreview {
  const n = at.window, w = b.windowsOf(at.run, at.dir), r = rerunOf(b.o, w, n, ask), folder = folderOf(n), read = b.o.jobs?.(), seen = read?.qq.ok ? jobIn(windowIn(w, n), read.qq.table.jobs) : null;
  const own = join(w.root, folder), stay = resultsIn(own);
  return {
    was: r.now, window: r.next, start: r.start, mdp: r.mdp, temp: r.temp, ...outcome(b.o, w, n, r.steps('')),
    moved: { from: folder, to: NAMES.us + '/replaced/' + n + '_<date>_<time>', ...weigh(own, goes(own)), ...(stay ? { stay } : {}) },
    overlaps: neighbours(r.plan.science.umbrella.windows, n).map(x => ({ n: x.n, at: x.at, now: overlap(r.now, x, r.temp), then: overlap(r.next, x, r.temp) })),
    job: seen ? wasIn(seen, read!.at) : null,
  };
}

/**
 * Refuses, in words, while a job of a window or of a stage waits or runs: as qq says now, and as qq's own file in its folder
 * says (job_state). `submitted`: whether one could be there at all; with none, qq's silence is no reason.
 */
export async function noJob(o: BuilderOptions, u: Untouched, notRunning: boolean, submitted = true) {
  const no = (why: string) => new Error(u.what + ' is not touched: ' + why), qq = (await o.jobsNow?.())?.qq ?? { ok: false as const, error: 'qq isn\'t set up here' };
  const jobs = qq.ok ? qq.table.jobs : [], here = jobIn(u, jobs), other = qq.ok ? qq.table.other : [];
  // As good as no answer: a row it can't read, or a job without its folder, could be this window's; and with no job, qq's only line is "No jobs found."
  const lost = other.find(l => /^[A-Z]\s+\d{3,}\S*\s/.test(l)) ?? (jobs.length ? undefined : other.find(l => !/\bNo jobs found\b/.test(l))), bare = jobs.find(j => !over(j.state) && !j.inputDir);
  const unread = !qq.ok ? qq.error : lost ? 'a line of its answer is not one gmx-cypher knows: ' + lost : bare ? 'qq gave no folder for its job ' + bare.key + ', which could be ' + (u.what.startsWith('window') ? 'this window' : 'this system') + '\'s' : null;
  if (here) throw no('qq job ' + here.key + ' is ' + here.word + ', as qq says now, in ' + here.dir + ' · wait for it, or end it yourself with qq kill ' + here.key + ' · gmx-cypher doesn\'t kill jobs');
  if (unread && !notRunning && submitted) throw new Unanswered('qq can\'t be read, so nothing was moved: ' + unread);
  if (unread) return;
  for (const dir of u.dirs) for (const f of readdirSync(join(u.root, dir)).filter(x => x.endsWith('.qqinfo'))) {
    const text = readFileSync(join(u.root, dir, f), 'utf8'), key = /^job_id:\s*(\d+)/m.exec(text)?.[1] ?? '?', state = /^job_state:\s*(\w+)/m.exec(text)?.[1] ?? 'unknown';
    if (['finished', 'failed', 'killed'].includes(state) || jobs.some(j => j.key === key && over(j.state))) continue;
    throw no(dir + '/' + f + ' says its job ' + key + ' is ' + state + ', and qq jobs doesn\'t list it as ended · if it is gone, qq clear in ' + dir + ' takes qq\'s files away');
  }
}

/** The record as a change leaves it, from `was`: the plan, the windows' records, and window n's frame for its steps. */
function changed(w: SystemWindows, was: SystemWindows['rec'], c: { plan: BuildPlan; windows?: WindowRecord[]; notes?: string[] }, n: number, when: Date | null) {
  const time = c.windows?.find(x => x.window === n)?.time;
  Object.assign(w.rec, { plan: c.plan, ...(c.windows ? { windows: c.windows } : {}), notes: [...was.notes, ...(c.notes ?? [])], values: { ...was.values, ...(time != null ? { ['u' + n]: String(time) } : {}) }, ...(when ? { windowsChanged: when.toISOString() } : {}) });
}
/** The record written first, with the change under way (T396), then what it says is moved; when that fails the record is as it was. */
function moving(w: SystemWindows, was: SystemWindows['rec'], from: string, to: string, n: number, when: Date, why: string) {
  w.rec.changing = { window: n, to, why, was };
  try { moveAside(w.base, w.rec, { from: w.sys.dir + '/' + from, to: w.sys.dir + '/' + to, window: n, when: when.toISOString(), why }); }
  catch (e) { w.rec = was; writeJson(join(w.root, 'build.json'), was); throw e; }
}
/** The change is made: nothing of it is undone from here. */
function made(w: SystemWindows) { delete w.rec.changing; writeJson(join(w.root, 'build.json'), w.rec); }
/** A window's steps; one that fails undoes the change. Its last, its script's, may submit it: the change is made before that. */
async function prepare(w: SystemWindows, steps: [Step, number][], step: (x: Step, i: number) => Promise<void>) {
  const change = w.rec.changing;
  try { for (const [x, i] of steps) { if (scriptOf(x)) made(w); await step(x, i); } }
  catch (e) { w.rec.changing = change; throw undone(w, e as Error); }
}
/** What a prepared window needs from you: its submit line, or what was said when it was submitted for you, or why it wasn't. */
const toSubmit = (w: SystemWindows, was: SystemWindows['rec'], n: number) => ({ submit: w.rec.submit.find(l => l.includes('/' + folderOf(n) + '/'))!, submitted: w.rec.notes.slice(was.notes.length).find(x => /^window \d+: (qq |not submitted )/.test(x)) ?? null });

/** Reruns a window: its folder moved to 9.us/replaced/<n>_<stamp>/, then the window prepared by the build's own steps. */
export function rerun(b: Builder, at: At, ask: RerunAsk, notRunning = false): Promise<{ moved: string; submit: string; submitted: string | null }> {
  return b.change(at.run, at.dir, async (w, step) => {
    const n = at.window;
    // What can't be done is said before qq is asked, and looked at again after: its answer may take a while.
    rerunOf(b.o, w, n, ask);
    await noJob(b.o, windowIn(w, n), notRunning);
    const r = rerunOf(b.o, w, n, ask), was = structuredClone(w.rec), when = new Date(), to = NAMES.us + '/replaced/' + quarantineName(String(n), when);
    changed(w, was, r, n, r.next.at !== r.now.at || r.next.k !== r.now.k ? when : null);
    moving(w, was, folderOf(n), to, n, when, r.why);
    await prepare(w, r.steps(w.sys.dir + '/' + to), step);
    return { moved: to, ...toSubmit(w, was, n) };
  });
}

/** A step failed: the change is undone, or, when that fails, its folder is where the message says, and the record says so too. */
function undone(w: SystemWindows, e: Error): Error {
  const { window: n, to } = w.rec.changing!, dir = folderOf(n);
  try {
    const { rec, half } = undoChange(w.base, w.rec, 'a step failed');
    w.rec = rec;
    return new Error('window ' + n + (to ? ' was not prepared, and its folder is back as it was' : ' was not added') + ' · ' + e.message + (half ? ' · what was half prepared is in ' + half : ''));
  } catch (back) {
    writeJson(join(w.root, 'build.json'), w.rec);
    return new Error('window ' + n + ' was not prepared: ' + e.message + '\n' + (to ? 'and its folder could not be put back (' + (back as Error).message + '): it is whole in ' + to + ' · move what is in ' + dir + ' away, and that folder back there' : 'and what was half prepared could not be moved (' + (back as Error).message + '): it is in ' + dir));
  }
}

/** The number a new window takes: one above the highest the plan, its record or a folder of 9.us/ has, so none is ever given twice (T356). */
function nextNumber(w: SystemWindows): number {
  const u = w.rec.plan.science.umbrella, names = ['', 'failed', 'replaced', 'removed'].map(d => join(w.root, NAMES.us, d)).filter(d => existsSync(d)).flatMap(d => readdirSync(d));
  return Math.max(u.last, ...u.windows.map(x => x.n), ...(w.rec.windows ?? []).map(x => x.window), ...names.flatMap(x => { const m = /^(\d+)(_\d{8}_\d{6}.*)?$/.exec(x); return m ? [Number(m[1])] : []; })) + 1;
}

/** A window added (R4), worked out from the files as they are now, as a rerun is. */
function addOf(o: BuilderOptions, w: SystemWindows, ask: AddAsk) {
  const { root, sys, rec } = w, us = rec.plan.science.umbrella, next = { n: nextNumber(w), at: Number(ask.at), k: Number(ask.k) }, dir = folderOf(next.n);
  linked(w.base, join(root, dir));
  usable(w, next);
  room(us);
  const plan = withWindows(rec.plan, { windows: [...us.windows, next], last: next.n }), by = neighbours(plan.science.umbrella.windows, next.n), has = (x: Window, f: string) => existsSync(join(root, folderOf(x.n), f)), notes: string[] = [];
  let windows: WindowRecord[], start: string, donor: number | null = null;
  const read = pullOf(root);
  if (typeof read === 'string') {
    // The pull's trajectory is gone: the nearest finished neighbour's last frame (T361).
    const near = by.filter(x => has(x, GRO)).sort((a, b) => Math.abs(a.at - next.at) - Math.abs(b.at - next.at))[0];
    if (!near) throw new Error('the pull\'s frames can\'t be read (' + gone(read) + '), and no neighbour is finished: window' + (by.length > 1 ? 's ' : ' ') + by.map(x => x.n).join(' and '));
    donor = near.n; start = 'window ' + donor + '\'s last frame, ' + folderOf(donor) + '/' + GRO + ': ' + gone(read) + TWO;
    windows = [...(rec.windows ?? []), { window: next.n, centre: next.at, k: next.k, donor, last: true }].sort((a, b) => a.centre - b.centre);
  } else { const f = pullStart(w, read, plan, next, notes); windows = f.windows; start = f.said; }

  const own = (x: Window) => windowMdp(readFileSync(join(root, folderOf(x.n), MDP), 'utf8'), next, folderOf(x.n) + '/' + MDP), as = ask.mdp == null ? null : by.find(x => x.n === ask.mdp && has(x, MDP));
  if (as === undefined) throw new Error('window ' + ask.mdp + ' is not a neighbour with an ' + MDP + ' of its own');
  const tpl = as ? null : fromTemplate(w, next), text = as ? own(as) : tpl!.text;
  holds(w, as ? folderOf(as.n) + '/' + MDP : tpl!.file, text);
  const differs = by.filter(x => x !== as && has(x, MDP)).map(x => ({ n: x.n, changes: mdpDifferences(own(x), text).changes })).filter(d => d.changes.length);
  const steps = stepsOf(o, w, plan, next.n, { start: donor != null ? sys.dir + '/' + folderOf(donor) + '/' + GRO : undefined, mdp: as ? sys.dir + '/' + folderOf(as.n) + '/' + MDP : undefined });
  return { next, plan, windows, notes, start, steps, temp: refT(text) ?? UMBRELLA_TEMP, mdp: { from: as ? 'window ' + as.n + '\'s, with this centre and k' : tpl!.file + ' as it is now', differs } };
}

/** What adding a window would do, before the press: nothing is written, and no program is run. */
export function previewAdd(b: Builder, at: In, ask: AddAsk): AddPreview {
  const w = b.windowsOf(at.run, at.dir), r = addOf(b.o, w, ask);
  return { window: r.next, start: r.start, mdp: r.mdp, temp: r.temp, ...outcome(b.o, w, r.next.n, r.steps) };
}
/** Adds a window, prepared by the build's own steps in a new folder: nothing of the others is touched, so no job is asked for. */
export function add(b: Builder, at: In, ask: AddAsk): Promise<{ window: number; submit: string; submitted: string | null }> {
  return b.change(at.run, at.dir, async (w, step) => {
    const r = addOf(b.o, w, ask), n = r.next.n, was = structuredClone(w.rec), when = new Date();
    changed(w, was, { ...r, windows: r.windows.map(x => (x.window === n ? { ...x, added: when.toISOString() } : x)) }, n, when);
    w.rec.changing = { window: n, why: 'added', was };
    writeJson(join(w.root, 'build.json'), w.rec);
    await prepare(w, r.steps, step);
    return { window: n, ...toSubmit(w, was, n) };
  });
}

/** Takes a window out: its folder moved to 9.us/removed/<n>_<stamp>/, and out of the system's own plan. */
export function takeOut(b: Builder, at: At, notRunning = false): Promise<{ moved: string }> {
  return b.change(at.run, at.dir, async w => {
    const n = at.window, look = () => { windowOf(w, n, 'removed'); if (w.rec.plan.science.umbrella.windows.length < 2) throw new Error('window ' + n + ' is the only one left: turn the umbrella stage off in the build plan instead'); };
    look();
    await noJob(b.o, windowIn(w, n), notRunning);
    look();
    const us = w.rec.plan.science.umbrella, was = structuredClone(w.rec), when = new Date(), to = NAMES.us + '/removed/' + quarantineName(String(n), when);
    changed(w, was, { plan: withWindows(w.rec.plan, { ...us, windows: us.windows.filter(x => x.n !== n) }) }, n, when);
    moving(w, was, folderOf(n), to, n, when, 'taken out');
    made(w);
    return { moved: to };
  });
}
/** Leaves a window out of WHAM only: nothing moves, and set-up's WHAM names it, unticked. */
export function leaveOut(b: Builder, at: At): Promise<{ moved: null }> {
  return b.change(at.run, at.dir, async w => {
    windowOf(w, at.window);
    w.rec.whamWithout = [...(w.rec.whamWithout ?? []).filter(x => x.window !== at.window), { window: at.window, when: new Date().toISOString() }].sort((x, y) => x.window - y.window);
    writeJson(join(w.root, 'build.json'), w.rec);
    return { moved: null };
  });
}
/** Puts a window back: its folder from 9.us/removed/ with its place in the plan, or its place in WHAM. */
export function putBack(b: Builder, at: At): Promise<{ moved: string | null }> {
  return b.change(at.run, at.dir, async w => {
    const n = at.window, S = w.sys.dir + '/', us = w.rec.plan.science.umbrella, from = removedTo(w.rec, n), rec = w.rec.windows?.find(x => x.window === n), was = structuredClone(w.rec);
    if (!from || !rec) {
      if (!w.rec.whamWithout?.some(x => x.window === n)) throw new Error('window ' + n + ' is not taken out');
      w.rec.whamWithout = w.rec.whamWithout.filter(x => x.window !== n);
      writeJson(join(w.root, 'build.json'), w.rec);
      return { moved: null };
    }
    linked(w.base, join(w.base, from), join(w.root, folderOf(n)));
    if (!existsSync(join(w.base, from))) throw new Error('window ' + n + ' is not in ' + NAMES.us + '/removed/ any more');
    const back = { n, at: rec.centre, k: rec.k }, when = new Date();
    free(us, back); room(us);
    changed(w, was, { plan: withWindows(w.rec.plan, { ...us, windows: [...us.windows, back].sort((a, b) => a.n - b.n) }) }, n, when);
    moving(w, was, from.slice(S.length), folderOf(n), n, when, 'put back');
    made(w);
    return { moved: folderOf(n) };
  });
}
