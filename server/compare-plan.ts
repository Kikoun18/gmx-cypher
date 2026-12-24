// What would change (8c R2): a built system's folder read for the comparison with a build plan (compare.ts): its
// build.json, its input files as they are now, the size of what would be set aside, and how long its cluster stages ran.
// Only reads: nothing is written, and no program runs.

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { comparePlans, planLine, setAside, stageName, type FilesNow, type StageRow, type SystemComparison } from '../src/lib/build/compare';
import { keptMdp } from '../src/lib/build/made';
import { mdpSummary } from '../src/lib/build/mdp';
import { STAGES, systemsOf, type BuildPlan, type StageId, type System } from '../src/lib/build/plan';
import { PROFILES, qqScript, STEP_FOLDER, walkersScript, type Profile } from '../src/lib/build/qq';
import { planSystem } from '../src/lib/build/steps';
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

/** Every step the planner knows for a system, whatever its plan has off: what a stage's steps write. */
export const allSteps = (plan: BuildPlan, sys: System) => planSystem({ ...plan, stages: STAGES.map(s => ({ ...(plan.stages.find(x => x.id === s.id) ?? { id: s.id, tiles: [] }), on: true })) }, sys);

/** One system against a plan, with what the page says of each stage; `from`: that stage again, whatever differs. */
export function comparePlan(root: string, plan: BuildPlan, profiles: Profiles = {}, allowed?: string[], from?: StageId): Omit<SystemComparison, 'beside' | 'job' | 'submits'> {
  const rec = readRecord(root);
  if (!rec) throw new HttpError(404, 'no build.json of gmx-cypher\'s in ' + root);
  const c = comparePlans(rec, plan, filesOf(root, rec, new Map(), allowed), from), { method, saccharide, sequence } = rec.system, [sys] = systemsOf({ methods: [method], saccharides: [saccharide], sequences: [sequence], repeats: 0 });
  // The qq script of a stage against the one its profile would give now: only how it is run differs. One prepared again takes the script in scripts/, which is kept when it is there.
  for (const s of c.stages.filter(x => x.stage !== 'us' && !['aside', 'todo'].includes(x.fate))) {
    const n = (setAside(s) ? plan : rec.plan).science.walkers.length, now = qqScript(s.stage, sys, profiles[s.stage] ?? PROFILES[0], n), kept = (f: string) => text(join(baseOf(root, rec), f));
    const file = now && setAside(s) && (s.stage === 'walkers' ? walkersScript(now.file, kept(now.file), n) : now.file), was = now && (file ? kept(file) : text(join(root, STEP_FOLDER[s.stage], basename(now.file))));
    if (now && was != null && was !== now.text) c.nothing.push('the qq script of ' + stageName(s.stage) + (file ? ', kept and used: ' + file : ''));
  }
  const steps = allSteps(rec.plan, sys);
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
