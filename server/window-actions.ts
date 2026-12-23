// One umbrella window of a built system, changed on a press (8b): rerun (R2). The window's folder moves whole inside
// the system's, never deleted, so a run and the run input it ran with stay together; then the build's own steps prepare
// it again, for that window and no other. Nothing is moved while a job of it waits or runs, as qq says at that moment
// and as qq's own file in its folder says. When a step fails, the old folder comes back. gmx-cypher doesn't kill jobs.

import { existsSync, readdirSync, readFileSync, renameSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { jobSystem } from '../src/lib/build/jobs';
import { mdpSettings } from '../src/lib/build/mdp';
import { BASE, NAMES, type BuildPlan, type Window } from '../src/lib/build/plan';
import { refT } from '../src/lib/build/pmf';
import { DEFAULT_QUEUE, PROFILES, qqScript } from '../src/lib/build/qq';
import { quarantineName } from '../src/lib/build/retry';
import { planSystem, type Step } from '../src/lib/build/steps';
import { windowMdp } from '../src/lib/build/text';
import { boxLimit, boxProblems, neighbours, overlap, templateChecks, UMBRELLA_TEMP, windowState, type RerunAsk, type RerunPreview } from '../src/lib/build/windows';
import type { JobState } from '../src/lib/cluster';
import { readMdp, tail } from './build-check';
import { local } from './build-report';
import { isStartFrame, linkIn, moveAside, pullOf, windowStarts, writeJson, type Builder, type BuilderOptions, type SystemWindows, type WindowRecord } from './build-run';

/** qq gave no answer: nothing is moved, unless you say for this window that it isn't running. */
export class Unanswered extends Error {}
/** A window of a system, by any build that has it. */
export interface At { run: string; dir: string; window: number }

const MDP = NAMES.us + '.mdp', GRO = NAMES.us + '.gro', START = 'start.gro';
/** A window's folder, below its system's. */
const folderOf = (n: number) => NAMES.us + '/' + n;

interface Rerun {
  now: Window; next: Window; plan: BuildPlan
  /** Why, as the record and the page say it; its start frame and its mdp, in words. */
  why: string; start: string; mdp: RerunPreview['mdp']; temp: number
  windows: WindowRecord[]; notes: string[]
  /** The build's steps for it, by their places in the plan's, reading what is kept from the folder it was moved to. */
  steps: (was: string) => [Step, number][]
}

/** A window rerun, worked out from the files as they are now; what can't be done is refused in words, with nothing written. */
function rerunOf(o: BuilderOptions, w: SystemWindows, n: number, ask: RerunAsk): Rerun {
  const { base, root, sys, rec } = w, us = rec.plan.science.umbrella, now = us.windows.find(x => x.n === n), dir = folderOf(n), folder = sys.dir + '/' + dir;
  if (!now) throw new Error('this system has no window ' + n);
  const link = linkIn(base, join(base, folder)) ?? linkIn(base, join(root, NAMES.us, 'replaced')), has = (f: string) => existsSync(join(root, dir, f));
  if (link) throw new Error(link + ' is a link: nothing is moved through it');
  if (!has('')) throw new Error('window ' + n + ' has no folder ' + dir + ': continue the system to prepare it');
  if (!rec.folders.includes(folder)) throw new Error(dir + ' was not made by gmx-cypher: it is left as it is');

  const values = ask.why === 'values', next = values ? { n, at: ask.at ?? now.at, k: ask.k ?? now.k } : now;
  if (values) {
    if (!(next.at > 0 && Number.isFinite(next.at))) throw new Error('a centre is a distance above 0 nm');
    if (!(next.k > 0 && Number.isFinite(next.k))) throw new Error('a force constant is a number above 0');
    const same = us.windows.find(x => x.n !== n && x.at === next.at), gro = tail(join(root, NAMES.npt, NAMES.npt + '.gro')), limit = gro == null ? null : boxLimit(gro);
    if (same) throw new Error('window ' + same.n + ' has the centre ' + same.at + ' nm already');
    if (next.at === now.at && next.k === now.k) throw new Error(now.at + ' nm and k ' + now.k + ' are what window ' + n + ' has: change one, or rerun it as it was');
    const past = limit == null ? [] : boxProblems([next], limit, sys.sequence);
    if (past.length) throw new Error(past[0]);
  }
  const plan = { ...rec.plan, science: { ...rec.plan.science, umbrella: { ...us, windows: us.windows.map(x => (x.n === n ? next : x)) } } };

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
  if (donor != null) start = 'window ' + donor + '\'s last frame, ' + folderOf(donor) + '/' + GRO + ' · the two windows then no longer start independently';
  if (pull) {
    const read = pullOf(root);
    if (typeof read === 'string') throw new Error('the pull\'s frames can\'t be read: ' + read + (read.includes(' ') ? '' : ' isn\'t there'));
    windows = windowStarts(root, read, plan, rec.windows ?? [], [n], notes);
    const f = windows.find(x => x.window === n)!, same = next.at === now.at && had?.donor == null && had?.time === f.time;
    start = 'the pull\'s frame nearest ' + next.at + ' nm: ' + f.time + ' ps, ' + f.pullx.toFixed(3) + ' nm in ' + NAMES.pull + '/pullx.xvg' + (same ? ' · it is the frame it had: only the random seed is new' : '');
  }

  // Its mdp: the one it had, with its new k and centre when they change, or the template as it is now.
  const template = BASE.inputs + '/' + rec.plan.science.mdp.us, was = has(MDP) ? readFileSync(join(root, dir, MDP), 'utf8') : '';
  let then = values ? windowMdp(was, next, dir + '/' + MDP) : was;
  if (ask.why === 'template') {
    const { text, why } = readMdp(base, template), wrong = text == null ? [why ?? template + ' is not in the base folder'] : templateChecks(text, template, 1).filter(c => c.level === 'error').map(c => c.text);
    if (wrong.length) throw new Error(wrong.join('\n'));
    then = windowMdp(text!, next, template);
  }
  const set = (t: string) => new Map(mdpSettings(t).map(x => [x.key, x.value])), a = set(was), b = set(then), keys = [...new Set([...a.keys(), ...b.keys()])];
  const changes = keys.filter(k => a.get(k) !== b.get(k)).map(key => ({ key, now: a.get(key) ?? null, then: b.get(key) ?? null }));
  const why = values ? [next.at !== now.at ? 'centre ' + now.at + ' → ' + next.at + ' nm' : '', next.k !== now.k ? 'k ' + now.k + ' → ' + next.k : ''].filter(Boolean).join(', ')
    : ask.why === 'template' ? (changes.length ? 'after the mdp template changed: ' + changes.map(c => c.key).join(', ') : 'from the mdp template, which is as it was')
    : donor != null ? 'from window ' + donor + '\'s last frame' : pull ? 'from the pull\'s frame nearest its centre' : 'as it was';

  const all = planSystem(plan, sys, { base, profiles: o.profiles?.() ?? {} });
  const steps = (from: string) => all.flatMap((x, i): [Step, number][] => {
    if (x.stage !== 'us' || x.cwd !== folder) return [];
    const copy = (file: string, to: string): [Step, number][] => [[{ ...x, program: 'copy', argv: [file, to], resolves: undefined, make: undefined }, i]];
    if (isStartFrame(x) && !pull) return copy(donor != null ? sys.dir + '/' + folderOf(donor) + '/' + GRO : from + '/' + START, START);
    if (x.make === 'us-mdp' && ask.why !== 'template') return values ? [[{ ...x, reads: [from + '/' + MDP] }, i]] : copy(from + '/' + MDP, MDP);
    return [[x, i]];
  });
  return { now, next, plan, why, start, windows, notes, steps, temp: refT(then) ?? UMBRELLA_TEMP, mdp: { from: values ? 'its own, with these values' : ask.why === 'template' ? template + ' as it is now' : 'its own', changes, same: keys.length - changes.length } };
}

const over = (s: JobState) => s.letter === 'F' || !!s.failed;
/** The job of a window that waits or runs in a read of qq; one of a state it doesn't know counts too. */
const jobIn = (w: SystemWindows, n: number, jobs: { key: string; state: JobState; inputDir: string | null }[]) => {
  const j = jobs.find(x => !over(x.state) && jobSystem(x.inputDir, [w.sys])?.window === n), { state, job } = windowState({ gro: false, tpr: true, failed: [], jobs: j ? [j] : [] });
  return j && { key: j.key, dir: j.inputDir, word: job ? state : j.state.word };
};

/** What a rerun would do, before the press: nothing is written, and no program is run. */
export function previewRerun(b: Builder, at: At, ask: RerunAsk): RerunPreview {
  const n = at.window, w = b.windowsOf(at.run, at.dir), r = rerunOf(b.o, w, n, ask), folder = folderOf(n), sub = b.o.submit?.() ?? null, read = b.o.jobs?.(), seen = read?.qq.ok ? jobIn(w, n, read.qq.table.jobs) : null;
  const files = readdirSync(join(w.root, folder), { recursive: true, withFileTypes: true }).filter(e => e.isFile());
  return {
    was: r.now, window: r.next, start: r.start, mdp: r.mdp, temp: r.temp,
    moved: { from: folder, to: NAMES.us + '/replaced/' + n + '_<date>_<time>', files: files.length, size: files.reduce((k, e) => k + statSync(join(e.parentPath, e.name)).size, 0) },
    prepared: r.steps('').flatMap(([x]) => x.writes.filter(p => p.startsWith(w.sys.dir + '/')).map(p => basename(p))),
    overlaps: neighbours(r.plan.science.umbrella.windows, n).map(x => ({ n: x.n, at: x.at, now: overlap(r.now, x, r.temp), then: overlap(r.next, x, r.temp) })),
    submit: qqScript('us', w.sys, PROFILES[0], 1, sub?.queue ?? b.o.queue?.() ?? DEFAULT_QUEUE, n)!.submit, submits: !!sub,
    job: seen ? 'qq job ' + seen.key + ' was ' + seen.word + ' at ' + local(read!.at).day + ' ' + local(read!.at).hm + ', in ' + seen.dir : null,
  };
}

/** Refuses, in words, while a job of the window waits or runs: as qq says now, and as qq's own file in its folder says (job_state). */
async function noJob(o: BuilderOptions, w: SystemWindows, n: number, notRunning: boolean) {
  const dir = folderOf(n), no = (why: string) => new Error('window ' + n + ' is not touched: ' + why), qq = (await o.jobsNow?.())?.qq ?? { ok: false as const, error: 'qq isn\'t set up here' };
  // A row it can't read could be this window's: as good as no answer.
  const lost = qq.ok ? qq.table.other.find(l => /^[A-Z]\s+\d{3,}\S*\s/.test(l)) : undefined, unread = qq.ok ? (lost ? 'a line of its answer is not one gmx-cypher knows: ' + lost : null) : qq.error;
  const jobs = qq.ok ? qq.table.jobs : [], here = jobIn(w, n, jobs);
  if (here) throw no('qq job ' + here.key + ' is ' + here.word + ', as qq says now, in ' + here.dir + ' · wait for it, or end it yourself with qq kill ' + here.key + ' · gmx-cypher doesn\'t kill jobs');
  if (unread && !notRunning) throw new Unanswered('qq can\'t be read, so nothing was moved: ' + unread);
  if (unread) return;
  for (const f of readdirSync(join(w.root, dir)).filter(x => x.endsWith('.qqinfo'))) {
    const text = readFileSync(join(w.root, dir, f), 'utf8'), key = /^job_id:\s*(\d+)/m.exec(text)?.[1] ?? '?', state = /^job_state:\s*(\w+)/m.exec(text)?.[1] ?? 'unknown';
    if (['finished', 'failed', 'killed'].includes(state) || jobs.some(j => j.key === key && over(j.state))) continue;
    throw no(dir + '/' + f + ' says its job ' + key + ' is ' + state + ', and qq jobs doesn\'t list it as ended · if it is gone, qq clear in ' + dir + ' takes qq\'s files away');
  }
}

/** Reruns a window: its folder moved to 9.us/replaced/<n>_<stamp>/, then the window prepared by the build's own steps. */
export function rerun(b: Builder, at: At, ask: RerunAsk, notRunning = false): Promise<{ moved: string; submit: string; submitted: string | null }> {
  return b.change(at.run, at.dir, async (w, step) => {
    const n = at.window, S = w.sys.dir + '/';
    // What can't be done is said before qq is asked, and looked at again after: its answer may take a while.
    rerunOf(b.o, w, n, ask);
    await noJob(b.o, w, n, notRunning);
    const r = rerunOf(b.o, w, n, ask), was = structuredClone(w.rec), when = new Date(), to = NAMES.us + '/replaced/' + quarantineName(String(n), when), frame = r.windows.find(x => x.window === n);
    const changed = r.next.at !== r.now.at || r.next.k !== r.now.k;
    Object.assign(w.rec, { plan: r.plan, windows: r.windows, notes: [...was.notes, ...r.notes], values: { ...was.values, ...(frame ? { ['u' + n]: String(frame.time) } : {}) }, ...(changed ? { windowsChanged: when.toISOString() } : {}) });
    try { moveAside(w.base, w.rec, { from: S + folderOf(n), to: S + to, window: n, when: when.toISOString(), why: r.why }); }
    catch (e) { w.rec = was; writeJson(join(w.root, 'build.json'), was); throw e; }
    try { for (const [x, i] of r.steps(S + to)) await step(x, i); }
    catch (e) { throw putBack(w, was, n, to, r.why, e as Error); }
    return { moved: to, submit: w.rec.submit.find(l => l.includes('/' + folderOf(n) + '/'))!, submitted: w.rec.notes.slice(was.notes.length).find(x => x.startsWith('window ' + n + ': qq ')) ?? null };
  });
}

/** A step failed: what was half prepared goes to 9.us/failed/, the window's own folder comes back, and the record is as it was but for that; or, when it can't, where it is. */
function putBack(w: SystemWindows, was: SystemWindows['rec'], n: number, to: string, why: string, e: Error): Error {
  const S = w.sys.dir + '/', dir = folderOf(n), when = new Date(), half = NAMES.us + '/failed/' + quarantineName(String(n), when);
  try {
    if (existsSync(join(w.root, dir))) moveAside(w.base, w.rec, { from: S + dir, to: S + half, window: n, when: when.toISOString(), why: 'rerun, ' + why + ': not prepared' });
    renameSync(join(w.root, to), join(w.root, dir));
  } catch (back) {
    return new Error('window ' + n + ' was not prepared: ' + e.message + '\nand its folder could not be put back (' + (back as Error).message + '): it is whole in ' + to + ' · move what is in ' + dir + ' away, and that folder back there');
  }
  const left = (p: string) => p.startsWith(S + half + '/'), rec = w.rec;
  w.rec = {
    ...was, folders: [...new Set([...was.folders, ...rec.folders])], backups: [...was.backups, ...rec.backups.filter(left)], files: { ...was.files, ...Object.fromEntries(Object.entries(rec.files).filter(([p]) => left(p))) },
    moved: [...(was.moved ?? []), ...rec.moved!.filter(m => m.to === S + half)], notes: [...was.notes, 'window ' + n + ' was not rerun (' + why + '): a step failed, and its folder is back as it was'],
  };
  writeJson(join(w.root, 'build.json'), w.rec);
  return new Error('window ' + n + ' was not prepared, and its folder is back as it was · ' + e.message + ' · what was half prepared is in ' + half);
}
