// What would change (8c R2): a built system's folder read for the comparison with a build plan (compare.ts): its
// build.json, its input files as they are now, the size of what would be set aside, and how long its cluster stages ran.
// Only reads: nothing is written, and no program runs.

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { besidesText, comparePlans, everyStep, planLine, setAside, stageName, type Besides, type FilesNow, type StageRow, type SystemComparison } from '../src/lib/build/compare';
import { keptMdp, newest } from '../src/lib/build/made';
import { mdpSummary } from '../src/lib/build/mdp';
import { alone, FOR_2FS, MADE, madeFor2fs, mdpAsked, systemsOf, variantOf, withMdp, type BuildPlan, type MdpStage, type StageId } from '../src/lib/build/plan';
import { PROFILES, qqScript, STEP_FOLDER, walkersScript, type Profile } from '../src/lib/build/qq';
import { LOG_TAIL, logEnd } from '../src/lib/build/syscheck';
import { tail } from './build-check';
import { readRecord, type BuildRecord } from './build-run';
import { inside } from './files';
import { HttpError } from './http';
import { ofStage, resultsIn, weigh } from './set-aside';

type Profiles = Partial<Record<StageId, Profile>>;

const text = (path: string) => { try { return readFileSync(path, 'utf8'); } catch { return null; } };
export const shaOf = (path: string) => { try { return createHash('sha256').update(readFileSync(path)).digest('hex'); } catch { return null; } };
/** The base folder a system is in: its record names its folder below it. Its inputs are read, so it has to be in the allowed folders too. */
export const baseOf = (root: string, rec: BuildRecord, allowed?: string[]) => { const base = root.replace(/\/+$/, '').slice(0, -rec.system.dir.length - 1); return allowed ? inside(base, allowed) : base; };
/** Where a system keeps the text an input had (T402), below the base folder; null: no copy of it. */
export function keptAt(base: string, rec: BuildRecord, p: string, sha: string): string | null {
  for (let n = 1; ; n++) {
    const at = keptMdp(rec.system.dir, basename(p), n);
    if (!existsSync(join(base, at))) return null;
    if (shaOf(join(base, at)) === sha) return at;
  }
}
/** The files as they are now; `sums` keeps the inputs' SHA-256 between the systems of one overview. */
function filesOf(root: string, rec: BuildRecord, sums: Map<string, string | null>, allowed?: string[]): FilesNow {
  const base = baseOf(root, rec, allowed);
  return {
    sha: p => { const at = join(base, p); if (!sums.has(at)) sums.set(at, shaOf(at)); return sums.get(at)!; },
    text: p => text(join(base, p)),
    kept: (p, sha) => { const at = keptAt(base, rec, p, sha); return at && text(join(base, at)); },
    top: text(join(root, rec.system.sequence + '.top')),
  };
}

const hours = (s: number) => (s >= 3600 ? Math.floor(s / 3600) + ' h ' + Math.floor((s % 3600) / 60) + ' min' : s >= 60 ? Math.floor(s / 60) + ' min' : Math.round(s) + ' s');
/** How long a cluster stage ran, from the end of mdrun's .log in each folder it ran in: its length, and its last job's time. */
function ranFor(root: string, stage: StageId): string | null {
  const dir = STEP_FOLDER[stage], names = (d: string) => { try { return readdirSync(d); } catch { return []; } };
  const at = stage === 'awh' || stage === 'pull' ? [join(root, dir)] : names(join(root, dir)).filter(n => /^[1-9]\d*$/.test(n)).map(n => join(root, dir, n));
  const ends = at.flatMap(d => {
    const end = tail(join(d, dir + '.log'), LOG_TAIL), r = end == null ? null : logEnd(end), dt = mdpSummary(text(join(d, dir + '_mdout.mdp')) ?? '').dt;
    if (!r || !('steps' in r) || dt == null) return [];
    return [{ ns: Number((r.steps * dt / 1000).toPrecision(6)), wall: Number([...end!.matchAll(/^\s+Time:\s+[\d.]+\s+([\d.]+)\s/gm)].at(-1)?.[1] ?? NaN) }];
  });
  if (!ends.length) return null;
  const ns = ends.every(e => e.ns === ends[0].ns) ? (ends.length > 1 ? ends.length + ' × ' : '') + ends[0].ns + ' ns' : ends.length + ' × up to ' + Math.max(...ends.map(e => e.ns)) + ' ns', wall = Math.max(...ends.map(e => e.wall));
  return ns + (Number.isFinite(wall) ? ' · last job ' + hours(wall) : '');
}

/** One system against a plan, with what the page says of each stage; `from`: that stage again, whatever differs. */
export function comparePlan(root: string, plan: BuildPlan, profiles: Profiles = {}, allowed?: string[], from?: StageId): Omit<SystemComparison, 'beside' | 'job' | 'submits' | 'seen'> {
  const rec = readRecord(root);
  if (!rec) throw new HttpError(404, 'no build.json of gmx-cypher\'s in ' + root);
  const c = comparePlans(rec, plan, filesOf(root, rec, new Map(), allowed), from), [sys] = systemsOf(alone(rec.system));
  // The qq script of a stage against the one its profile would give now: only how it is run differs. One prepared again takes the script in scripts/, which is kept when it is there.
  for (const s of c.stages.filter(x => x.stage !== 'us' && !['aside', 'todo'].includes(x.fate))) {
    const n = (setAside(s) ? plan : rec.plan).science.walkers.length, now = qqScript(s.stage, sys, profiles[s.stage] ?? PROFILES[0], n), kept = (f: string) => text(join(baseOf(root, rec), f));
    const file = now && setAside(s) && (s.stage === 'walkers' ? walkersScript(now.file, kept(now.file), n) : now.file), was = now && (file ? kept(file) : text(join(root, STEP_FOLDER[s.stage], basename(now.file))));
    if (now && was != null && was !== now.text) c.nothing.push('the qq script of ' + stageName(s.stage) + (file ? ', kept and used: ' + file : ''));
  }
  const steps = everyStep(rec, sys);
  const stages = c.stages.map((s): StageRow => {
    const folder = STEP_FOLDER[s.stage] || null, moves = setAside(s), at = moves && folder && existsSync(join(root, folder)) ? join(root, folder) : null;
    return { ...s, folder, ...weigh(root, moves ? ofStage(root, rec.system.dir, steps, s).map(([p]) => p) : []), results: at ? resultsIn(at) : 0, ran: ['awh', 'pull', 'walkers', 'us'].includes(s.stage) ? ranFor(root, s.stage) : null };
  });
  return { ...c, stages };
}

/** The overview's word for a system, or null for a folder without a build.json of gmx-cypher's. */
export function planWord(root: string, plan: BuildPlan, sums = new Map<string, string | null>(), allowed?: string[]) {
  const rec = readRecord(root);
  return rec && planLine(comparePlans(rec, plan, filesOf(root, rec, sums, allowed)));
}

/**
 * What differs between two systems apart from their variant (8d R4): the first against the plan the other was built
 * with and the files it read. Where only the first is without hydrogen masses, a stage's file of the other's counts as
 * made for 2 fs. Null where one of them has no build.json of gmx-cypher's.
 */
export function besides(first: string, second: string, sums = new Map<string, string | null>(), allowed?: string[]): Besides | null {
  const rec = readRecord(first), other = readRecord(second);
  if (!rec || !other) return null;
  const v = variantOf(rec.system), w = variantOf(other.system), done = [...newest(other.steps).values()], now = filesOf(second, other, sums, allowed);
  const science = (Object.keys(other.plan.science.mdp) as MdpStage[]).reduce((sc, stage) => {
    const had = mdpAsked(rec.plan.science, stage, v), has = mdpAsked(other.plan.science, stage, w);
    return withMdp(sc, stage, v, w.hmr && !v.hmr && MADE.includes(stage) && had !== has && !madeFor2fs(has) ? has + FOR_2FS : has);
  }, other.plan.science);
  // What the other read; a file it hasn't read yet, as it is now.
  const read: Record<string, string | null> = Object.assign({}, ...done.map(s => s.reads)), sha = (p: string) => read[p] ?? read[other.system.dir + '/' + p] ?? now.sha(p);
  const c = comparePlans({ ...rec, windowsChanged: undefined }, { ...other.plan, science }, { ...filesOf(first, rec, sums, allowed), sha, text: p => { const is = sha(p); return is == null || is === now.sha(p) ? now.text(p) : now.kept(p, is); } });
  // What one comparison can't say: a file the other's steps read in more than one text, and a window's own mdp (T397).
  const texts = (p: string) => new Set(done.flatMap(s => s.reads?.[p] ?? [])).size, had = [...newest(rec.steps).values()];
  const twice = Object.keys(read).filter(p => /^(inputs|molecules)\//.test(p) && texts(p) > 1).map(p => p + ', which its steps read in ' + texts(p) + ' texts');
  const own = [rec, other].flatMap((r, i) => { const n = [had, done][i].flatMap(s => { const w = /^window (\d+): 9\.us\.mdp/.exec(s.label); return w && (s.program === 'copy' || s.argv.length === 2) ? [w[1]] : []; }); return n.length ? ['window' + (n.length > 1 ? 's ' : ' ') + n.join(', ') + ' of ' + r.system.method + ', by ' + (n.length > 1 ? 'their' : 'its') + ' own mdp'] : []; });
  return {
    from: rec.system.method, differs: besidesText(c), unknown: [...new Set([...c.unknown, ...(done.some(s => !s.reads) ? ['what its steps read'] : []), ...twice, ...own])],
    todo: c.stages.some(s => s.fate === 'todo') || had.some(s => !done.some(d => d.stage === s.stage)),
  };
}
