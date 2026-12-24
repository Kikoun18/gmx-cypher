// A built system changed (8c R3): built beside it under another name, or in its own folder, where what the change replaces
// moves to replaced/ first, never deleted; a stage done again without a change is the same. In the order of batch 8b: what
// can't be done is said, qq is read now, it is looked at again, the record is written, then the moves; then the ordinary
// build goes on from the first step that isn't done. The results in a folder set aside stay where they are (T409).

import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { asideText, besideName, differText, everyStep, offNeeded, setAside, stageName, type ChangeAsk, type StageRow, type SystemComparison } from '../src/lib/build/compare';
import { jobSystem } from '../src/lib/build/jobs';
import { edited, inputsRead, walkerDonors, type AgainCheck, type InputThen } from '../src/lib/build/howBuilt';
import { changed, newest, work } from '../src/lib/build/made';
import { repeatOf } from '../src/lib/build/overview';
import { BASE, nameProblem, switches, systemsOf, type BuildPlan, type StageId } from '../src/lib/build/plan';
import { STEP_FOLDER } from '../src/lib/build/qq';
import { freeRepeat, stamp } from '../src/lib/build/retry';
import { planSystem } from '../src/lib/build/steps';
import { local } from './build-report';
import { planThen, readRecord, TAG, undoReplacing, writeJson, type Builder, type BuildRecord, type BuildRun, type SystemWindows } from './build-run';
import { baseOf, comparePlan, keptAt, shaOf } from './compare-plan';
import { HttpError } from './http';
import { sizeText } from '../src/lib/utils';
import { ofStage, renameAll } from './set-aside';
import { jobIn, linked, noJob, noLinkOut, wasIn, type Untouched } from './window-actions';

type Started = { run: BuildRun; done: Promise<BuildRun> };
const one = (sys: { method: string; saccharide: string; sequence: string }) => ({ methods: [sys.method], saccharides: [sys.saccharide], sequences: [sys.sequence], repeats: 0 });
const recordIn = (folder: string) => { const rec = readRecord(folder); if (!rec) throw new HttpError(404, 'no build.json of gmx-cypher\'s in ' + folder); return rec; };
const folderOf = (rec: BuildRecord, method: string) => [BASE.solutions, method, rec.system.saccharide, rec.system.sequence].join('/');
/** The plan a change follows: the one asked, or for a stage again the system's own, with that stage on. */
const planOf = (rec: BuildRecord, { plan, from }: ChangeAsk): BuildPlan => { const own = planThen(rec); return from ? { ...own, stages: own.stages.map(s => (s.id === from ? { ...s, on: true } : s)) } : plan; };
/** What a change was worked out from: the build that wrote the record last, and the files that would be set aside. */
const seenOf = (rec: BuildRecord, stages: StageRow[]) => [rec.build, ...stages.filter(setAside).map(s => [s.stage, s.from ?? 1, s.files, s.size].join(':'))].join(' ');
/** Stages as noJob looks for them: their folders that are there, and each window's. */
function untouched(sys: { dir: string }, root: string, stages: StageId[]): Untouched {
  const there = (d: string) => existsSync(join(root, d)), dirs = stages.map(s => STEP_FOLDER[s]).filter(d => d && there(d));
  const windows = dirs.includes(STEP_FOLDER.us) ? readdirSync(join(root, STEP_FOLDER.us)).filter(n => /^\d+$/.test(n)).map(n => STEP_FOLDER.us + '/' + n) : [];
  return { sys, root, what: sys.dir, dirs: [...dirs, ...windows], is: j => stages.includes(j.stage) };
}
/** Whether a job could be there: the script of a stage that runs on the cluster is. */
const submitted = (u: Untouched) => u.dirs.some(d => /^[789]\./.test(d) && readdirSync(join(u.root, d)).some(f => f.endsWith('.sh')));

/** A system against a plan, or one of its stages done again, by its own; what a system beside it would be called; and its job in the last read of qq. */
export function previewChange(b: Builder, ask: ChangeAsk, allowed?: string[]): SystemComparison {
  const { folder, from } = ask, rec = recordIn(folder), c = comparePlan(folder, planOf(rec, ask), b.o.profiles?.() ?? {}, allowed, from), base = baseOf(folder, rec), read = b.o.jobs?.();
  const seen = read?.qq.ok ? jobIn(untouched(rec.system, folder, c.stages.filter(setAside).map(s => s.stage)), read.qq.table.jobs) : null;
  return { ...c, beside: besideName(rec.system.method, c.differs, m => existsSync(join(base, folderOf(rec, m)))), job: seen ? wasIn(seen, read!.at) : null, submits: !!b.o.submit?.(), seen: seenOf(rec, c.stages) };
}

/** Builds a system beside one, with the plan's values and its own windows if they were changed on the page (T366), as `method`. */
export function buildBeside(b: Builder, { folder, plan, method = '' }: ChangeAsk): Started {
  const rec = recordIn(folder), base = baseOf(folder, rec), was = rec.system.method, [now, then] = [was, method].map(switches), problem = nameProblem('method', method);
  if (problem) throw new Error(problem);
  for (const k of ['hmr', 'fast'] as const) if (now[k] !== then[k]) throw new Error('the name ' + method + ' turns ' + k + (then[k] ? ' on' : ' off') + ': gmx-cypher reads the hydrogen masses and the water from it, so keep ' + (then[k] ? 'it without ' : '') + k);
  if (repeatOf(method, new Set([was])).repeat) throw new Error(method + ' is the name of an exact repeat of ' + was + ': choose one that says what changed');
  const off = offNeeded(plan);
  if (off) throw new Error(off);
  if (existsSync(join(base, folderOf(rec, method)))) throw new Error(folderOf(rec, method) + ' exists already: choose another name');
  return b.start(rec.windowsChanged ? { ...plan, science: { ...plan.science, umbrella: rec.plan.science.umbrella } } : plan, one({ ...rec.system, method }), { base, ifExists: 'skip', onFailure: 'next' });
}

/** What a change here sets aside, the plan the build goes on with, and why; what can't be done is refused in words, with nothing moved. */
function worked(b: Builder, w: SystemWindows, ask: ChangeAsk): { stages: StageRow[]; plan: BuildPlan; why: string } {
  const { from, seen } = ask, plan = planOf(w.rec, ask), c = comparePlan(w.root, plan, b.o.profiles?.() ?? {}, undefined, from), stages = c.stages.filter(setAside), us = c.stages.find(s => s.stage === 'us');
  if (from && !stages.some(s => s.stage === from)) throw new Error(stageName(from) + ' was never done in ' + w.sys.dir + ': continue the system');
  if (!stages.length) throw new Error('nothing of ' + w.sys.dir + ' would be done again' + (us?.fate === 'windows' ? ': its windows are changed from their own card' : c.word === 'not known' ? ': what differs isn\'t known · choose the stage to do again' : ''));
  if (seen != null && seen !== seenOf(w.rec, stages)) throw new Error('what would be set aside is no longer what was shown (now ' + asideText(stages) + ', ' + stages.reduce((n, s) => n + s.files, 0) + ' files, ' + sizeText(stages.reduce((n, s) => n + s.size, 0)) + '): open the panel again');
  if (c.stuck) throw new Error(c.stuck);
  linked(w.base, join(w.root, 'replaced'), ...stages.flatMap(s => ofStage(w.root, w.sys.dir, everyStep(w.rec, w.sys), s).map(([p]) => dirname(join(w.root, p)))));
  for (const d of stages.map(s => STEP_FOLDER[s.stage]).filter(d => d && existsSync(join(w.root, d)))) {
    linked(w.base, join(w.root, d));
    if (!w.rec.folders.includes(w.sys.dir + '/' + d)) throw new Error(d + ' was not made by gmx-cypher: it is left as it is');
    noLinkOut(w.root, d);
  }
  // Windows that stay are changed from their own card (T418).
  const mine = !from && us && !setAside(us) && us.fate !== 'todo' ? { ...plan, science: { ...plan.science, umbrella: w.rec.plan.science.umbrella } } : plan;
  return { stages, plan: mine, why: from ? stageName(from) + ' again' : c.differs.filter(d => !(d.what === 'umbrella windows' && us?.fate === 'windows')).map(differText).join(' · ') };
}

/** Moves the stages to replaced/, with the record as it was beside them; in the record, their steps, windows and submit lines are gone, and their files are where they are now. */
function replace(w: SystemWindows, stages: StageRow[], why: string, when: Date) {
  const was = structuredClone(w.rec), S = w.sys.dir + '/', at = stamp(when), steps = everyStep(was, w.sys), here = (s: StageRow) => STEP_FOLDER[s.stage], to = (s: StageRow) => S + 'replaced/' + (here(s) || s.stage) + '_' + at, copy = S + 'replaced/build_' + at + '.json';
  const each = stages.map(s => ({ s, pairs: ofStage(w.root, w.sys.dir, steps, s).map(([p, x]): [string, string] => [S + p, x ? to(s) + '/' + x : to(s)]) })), pairs = each.flatMap(x => x.pairs);
  // Those of which something is there to move.
  const there = each.filter(x => x.pairs.length).map(x => x.s);
  const named = (p: string) => { const m = pairs.find(([f]) => p === f || p.startsWith(f + '/')); return m ? m[1] + p.slice(m[0].length) : p; };
  const of = (id: string | undefined) => stages.find(s => s.stage === id), kept = (key: string) => !(of('sb') && /^(net|np|nn)$/.test(key)) && !(of('walkers') && /^t\d+$/.test(key)) && !(of('us') && /^u\d+$/.test(key));
  const rec: BuildRecord = {
    ...was, replacing: { why, was, pairs },
    steps: was.steps.filter(s => { const x = of(s.stage); return !x || (s.stage === 'sb' && s.i < (x.from ?? 1) - 1); }),
    files: Object.fromEntries(Object.entries(was.files).map(([p, f]) => [named(p), f])), backups: was.backups.map(named), folders: [...new Set([...was.folders.map(named), S + 'replaced', ...there.map(to)])],
    submit: was.submit.filter(l => !of(jobSystem(dirname(l.split(' ').pop()!), [w.sys])?.stage)), values: Object.fromEntries(Object.entries(was.values ?? {}).filter(([k]) => kept(k))),
    ...(was.from ? { from: Object.fromEntries(Object.entries(was.from).filter(([p]) => !steps.some(x => of(x.stage) && x.reads.includes(p)))) } : {}),
    warnings: Object.fromEntries(Object.entries(was.warnings ?? {}).filter(([tag]) => !stages.some(s => TAG[s.stage] === tag && !(s.from! > 1)))), ...(of('us') ? { windows: undefined, whamWithout: undefined } : {}),
    moved: [...(was.moved ?? []), ...there.map(s => ({ from: (S + here(s)).replace(/\/$/, ''), to: to(s), stage: s.stage, when: when.toISOString(), why }))],
    notes: [...was.notes, 'changed ' + local(when.toISOString()).day + ' ' + local(when.toISOString()).hm + ' (' + why + '): what it replaces is in replaced/, and the notes above are from before'],
  };
  writeJson(join(w.root, 'build.json'), rec);
  try { renameAll(pairs.map(([a, z]) => [join(w.base, a), join(w.base, z)])); writeFileSync(join(w.base, copy), JSON.stringify(was, null, 2) + '\n', { flag: 'wx' }); }
  catch (e) { w.rec = undoReplacing(w.base, rec, (e as Error).message); throw new Error(w.sys.dir + ' was not changed, and every file is back as it was · ' + (e as Error).message); }
  delete rec.replacing;
  // A folder it once had in one of these, such as a window's since taken out, didn't move.
  const near = ['replaced', ...there.map(here).filter(Boolean)].map(d => S + d + '/');
  rec.folders = rec.folders.filter(f => !near.some(d => f.startsWith(d)) || existsSync(join(w.base, f)));
  writeJson(join(w.root, 'build.json'), rec);
  w.rec = rec;
}

/** Changes a system in its own folder, or does a stage of it again, then lets the build go on. */
export async function changeHere(b: Builder, ask: ChangeAsk, notRunning = false): Promise<Started> {
  const { build, system } = recordIn(ask.folder), { dir } = system, old = b.get(build), s = old?.systems.find(x => x.dir === dir);
  if (!old || !s || join(old.base, dir) !== ask.folder) throw new Error('this gmx-cypher didn\'t build ' + ask.folder + ': continue the system first (systems, if a folder already exists: continue), then it can be changed here');
  const { plan, base, looked } = await b.change(build, dir, async w => {
    // What can't be done is said before qq is asked, and looked at again after: its answer may take a while.
    const u = untouched(w.sys, w.root, worked(b, w, ask).stages.map(x => x.stage));
    await noJob(b.o, u, notRunning, submitted(u));
    const now = worked(b, w, ask);
    replace(w, now.stages, now.why, new Date());
    return { plan: now.plan, base: w.base, looked: now.stages.map(x => x.stage) };
  }, true);
  return b.taken(old, s, s.status === 'failed' || s.status === 'cancelled' ? 'retried' : 'wentOn', b.start(plan, one(system), { base, ifExists: 'continue', onFailure: 'next', looked }));
}

/** A failed or cancelled system built anew: its folder moves to failed/ whole, so not while a job of it waits or runs. */
export async function rebuild(b: Builder, run: string, dir: string, notRunning = false): Promise<Started> {
  const old = b.get(run), root = old ? join(old.base, dir) : '', rec = old && readRecord(root);
  if (rec) { const u = untouched(rec.system, root, ['min', 'nvt', 'npt', 'awh', 'pull', 'walkers', 'us']); await noJob(b.o, u, notRunning, submitted(u)); }
  return b.retry(run, dir, 'rebuild');
}

/** The check before a system is built again exactly (8c R4): what became of each input its steps read, and what one build can't do as it was done. */
export function previewAgain(b: Builder, folder: string, allowed?: string[]): AgainCheck {
  const rec = recordIn(folder), base = baseOf(folder, rec, allowed), plan = planThen(rec), was = rec.system.method, done = newest(rec.steps), read = inputsRead(rec);
  const c = comparePlan(folder, plan, b.o.profiles?.() ?? {}, allowed), steps = planSystem(plan, systemsOf(one(rec.system))[0]), short = (a: string) => a.replace(/^.*\/inputs\//, 'inputs/').replace(rec.system.dir + '/', '');
  const planned = new Map(steps.flatMap(s => s.reads.filter(p => !/^(solutions|scripts)\//.test(p)).map(p => [p, done.has(work(s))])));
  const inputs = [...new Set([...planned.keys(), ...read.keys()])].sort().map((path): InputThen => {
    const then = read.get(path), sha = then?.[0], now = sha ? shaOf(join(base, path)) : null;
    if (!then) return { path, state: planned.get(path) ? 'not recorded' : 'not read yet', copy: null };
    if (!sha) return { path, state: existsSync(join(base, path)) ? 'by name only' : 'gone', copy: null };
    const state = then.length > 1 ? 'two texts' : now === sha ? 'same' : now ? 'changed' : 'gone';
    return { path, state, copy: state === 'changed' || state === 'gone' ? keptAt(base, rec, path, sha) : null };
  });
  // A walker's or window's step that another build would do another way: its frame from a neighbour or from the one before it, its mdp from its own.
  const other = steps.filter(s => (s.stage === 'walkers' || s.stage === 'us') && s.program !== 'copy').flatMap(s => { const r = done.get(work(s)); return r && (r.argv.length !== s.argv.length || r.argv.some((a, i) => !s.argv[i].includes('{') && s.argv[i - 1] !== '-maxwarn' && short(a) !== short(s.argv[i]))) ? [r.label.split(', ')[0] + ': done another way then: ' + [r.program, ...r.argv.map(short)].join(' ')] : []; });
  const donors = [...walkerDonors(rec)].map(([n, from]) => 'walker ' + n + ': its start frame was walker ' + from + '\'s, after its own failed'), warns = [...new Set([...done.values()].flatMap(s => (s.under && 'maxwarn' in s.under ? [changed('maxwarn', s.under.maxwarn, plan.science.maxwarn)] : [])))];
  const taken = (m: string) => existsSync(join(base, folderOf(rec, m)));
  return {
    method: freeRepeat(repeatOf(was, new Set(readdirSync(join(base, BASE.solutions)))).base, taken), inputs, unlike: [...c.differs.filter(d => !inputs.some(x => x.path === d.what)).map(differText), ...other, ...donors, ...edited(rec)], nothing: [...c.nothing, ...warns],
    made: [...new Set(rec.steps.flatMap(s => (s.program === 'gmx' && s.version ? [s.version] : [])))], gmx: b.o.gmxVersion?.() ?? null,
  };
}

/** Builds a system again from its own record, as its next repeat; `copies`: an input that changed or is gone is read from the text the system kept. */
export function buildAgain(b: Builder, { folder, copies = false }: { folder: string; copies?: boolean }): Started {
  const rec = recordIn(folder), c = previewAgain(b, folder), of = (...states: InputThen['state'][]) => c.inputs.filter(x => states.includes(x.state)), off = of('changed', 'gone'), none = off.filter(x => !x.copy), beside = 'build it beside with the files as they are now';
  const say = (list: InputThen[]) => list.map(x => x.path + (x.state === 'gone' ? ' is gone' : ' changed since')).join(', and ');
  if (of('two texts').length) throw new Error(of('two texts').map(x => x.path).join(', ') + ' was read with two texts, which one build can\'t do · ' + beside);
  if (none.length) throw new Error(say(none) + ', and no copy of it was kept: it can\'t be built again exactly · ' + beside);
  if (off.length && !copies) throw new Error(say(off) + ': take them from the copies this system kept, or ' + beside);
  const started = b.start(planThen(rec), one({ ...rec.system, method: c.method }), { base: baseOf(folder, rec), ifExists: 'skip', onFailure: 'next', copies: Object.fromEntries(off.map(x => [x.path, x.copy!])) });
  const old = of('not recorded').map(x => x.path);
  started.run.systems[0].notes.push('built again' + (old.length ? '' : ' exactly') + ', from the record of ' + rec.system.dir, ...(old.length ? ['taken as they are now, since what they were then was not recorded: ' + old.join(', ')] : []), ...c.unlike.map(x => 'not as it was: ' + x));
  return started;
}
