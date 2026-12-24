// What a build reads, checked (R4): each file a system needs, found or not, in the base folder (settings), which must
// be inside the allowed folders. stat(), and reads: each mdp file's dt (T231) and what it sets (R6), the force field's terminus block names
// and water models (T230), and the mdp and topology files a person opens. Nothing is written. Names arrive from the
// page and become paths, so every one is checked first.

import { closeSync, fstatSync, openSync, readdirSync, readFileSync, readSync, realpathSync, statSync } from 'node:fs';
import { extname, isAbsolute, join, normalize } from 'node:path';
import { mergeSettings } from '../../matrix/src/lib/seq';
import type { Store } from '../../matrix/src/lib/types';
import { inputsOf, mdpUses, type Input } from '../src/lib/build/inputs';
import { systemLanding, type PmfLanding } from '../src/lib/build/landing';
import { mdpSummary, type MdpSummary } from '../src/lib/build/mdp';
import { checkAnswers, tdbNames, waterModels, type AnswersCheck, type ForceFieldMenus } from '../src/lib/build/pdb2gmx';
import { refT } from '../src/lib/build/pmf';
import { BASE, mdpFile, NAMES, planProblems, SCIENCE, systemsOf, systemsProblems, upgradePlan, type BuildPlan, type MdpStage, type System, type Systems, VARIANTS } from '../src/lib/build/plan';
import { boxLimit, boxProblems, byLevel, templateChecks, UMBRELLA_TEMP, type Check, type UmbrellaCheck } from '../src/lib/build/windows';
import { ownWindows, readRecord, tooFast, type IfExists } from './build-run';
import { within } from './files';
import { HttpError } from './http';

/** The base folder, real and inside the allowed folders, or why not. */
export function baseFolder(base: string | null, roots: string[]): string {
  if (!base) throw new HttpError(409, 'no base folder: set it in settings → symbuilder');
  let real: string;
  try { real = realpathSync(base); if (!statSync(real).isDirectory()) throw new Error(); } catch { throw new HttpError(400, base + ' is not a folder'); }
  const ok = roots.flatMap(r => { try { return [realpathSync(r)]; } catch { return []; } }).some(r => within(real, r));
  if (!ok) throw new HttpError(403, 'the base folder must be inside an allowed folder: ' + base);
  return real;
}

const exists = (p: string) => { try { return statSync(p).isFile(); } catch { return false; } };

/** A plan and systems from the page, checked: a build plan, and every name one that can be a folder. */
export function checkBuild(plan: unknown, systems: Systems): BuildPlan { return checked(plan, systems); }
function checked(raw: unknown, systems: Systems): BuildPlan {
  const plan = upgradePlan(raw), problems = planProblems(plan);
  if (problems.length) throw new HttpError(400, problems.join('; '));
  const bad = systemsProblems(systems);
  if (bad.length) throw new HttpError(400, bad.join('; '));
  return plan as BuildPlan;
}

/**
 * pdb2gmx's menus from the base folder's force field (T230): the .ff folders in ff/ (pdb2gmx lists them first), the
 * terminus blocks of every .tdb, files in name order as GROMACS reads them, and the water models. Read only; null when
 * ff/ or the force field's folder can't be read, or it has no .n.tdb or .c.tdb blocks.
 */
export function forceFieldMenus(base: string, forcefield: string): ForceFieldMenus | null {
  try {
    const ff = join(base, 'ff'), dir = join(ff, forcefield + '.ff'), names = readdirSync(dir).sort();
    const local = readdirSync(ff, { withFileTypes: true }).filter(d => d.name.endsWith('.ff') && (d.isDirectory() || d.isSymbolicLink())).map(d => d.name).sort();
    const blocks = (end: string) => names.filter(n => n.endsWith('.' + end + '.tdb')).flatMap(n => tdbNames(readFileSync(join(dir, n), 'utf8')));
    const n = blocks('n'), c = blocks('c');
    // No terminus files: nothing to check the answers against (the files check says what is missing).
    if (!n.length || !c.length) return null;
    return { local, n, c, waters: names.includes('watermodels.dat') ? waterModels(readFileSync(join(dir, 'watermodels.dat'), 'utf8')) : [] };
  } catch { return null; }
}

/** The most systems a landing check, and the windows' box check, read (the preview lists 200). */
export const LANDING_MAX = 200;
/** A file's last bytes (a .gro's box line is its last), or null when it can't be read: a solvated system's .gro is megabytes. */
export function tail(path: string, bytes = 512): string | null {
  let fd: number | null = null;
  try {
    fd = openSync(path, 'r');
    const size = fstatSync(fd).size, n = Math.min(size, bytes), buf = Buffer.alloc(n);
    readSync(fd, buf, 0, n, size - n);
    return buf.toString('utf8');
  } catch { return null; } finally { if (fd != null) closeSync(fd); }
}

/**
 * The umbrella windows' checks, when the stage is on: your template's (its comments, k and init, the pull's settings,
 * the run's length) at its ref_t, and each system's box against the centres, read from its 6.eqnpt.gro once npt has
 * run (the first LANDING_MAX systems, each file's last bytes). Read only; a file not there or unread is said, not an
 * error of its own (the files check lists what is missing).
 */
export function umbrellaCheck(base: string, p: BuildPlan, all: System[]): UmbrellaCheck | null {
  if (!p.stages.some(st => st.id === 'us' && st.on)) return null;
  // One for every variant, or some with their own (8d R2).
  const files = [...new Set(all.length ? all.map(s => mdpFile(p.science, 'us', s.variant)) : [p.science.mdp.us])].map(f => ({ file: BASE.inputs + '/' + f, ...readMdp(base, BASE.inputs + '/' + f) })), windows = p.science.umbrella.windows;
  const { file, text } = files.find(f => f.text != null) ?? files[0], t = text == null ? null : refT(text), checks: Check[] = [];
  const some = all.slice(0, LANDING_MAX);
  let none = 0;
  for (const sys of some) {
    // Windows changed on the page are the system's own (T366): said here, and its box is checked against them.
    const rec = readRecord(join(base, sys.dir)), own = rec && ownWindows(rec, p), named = [sys.method, sys.saccharide, sys.sequence].join(' / ');
    if (own) checks.push({ level: 'info', text: named + ', continued: its own ' + own });
    const gro = tail(join(base, sys.dir, NAMES.npt, NAMES.npt + '.gro')), limit = gro == null ? null : boxLimit(gro);
    if (limit == null) none++;
    else checks.push(...boxProblems(own ? rec!.plan.science.umbrella.windows : windows, limit, named).map(text => ({ level: 'error' as const, text })));
  }
  for (const f of files) checks.push(...(f.text == null ? [{ level: 'info' as const, text: (f.why ?? f.file + ' is not in the base folder') + ': its checks wait for it' }] : templateChecks(f.text, f.file, windows.length).map(c => (files.length > 1 && !c.text.includes(f.file) ? { ...c, text: f.file + ': ' + c.text } : c))));
  if (none) checks.push({ level: 'info', text: none + ' of ' + some.length + ' system' + (some.length === 1 ? '' : 's') + (none === 1 ? ' has' : ' have') + ' no ' + NAMES.npt + '.gro yet: the box is checked against the centres once npt has run' });
  if (all.length > some.length) checks.push({ level: 'info', text: 'the first ' + LANDING_MAX + ' systems\' boxes are checked' });
  return { temp: t ?? UMBRELLA_TEMP, tempFrom: t != null ? 'ref_t of ' + file : text == null ? UMBRELLA_TEMP + ' K until ' + file + ' can be read' : UMBRELLA_TEMP + ' K: ' + file + ' sets no ref_t', checks: byLevel(checks) };
}

/** An mdp the build grompps (R6): the stages that use it, and what it sets, read once; null when it is not there or unread, and `unread` says why. */
export interface MdpRow { path: string; stages: string[]; found: boolean; summary: MdpSummary | null; unread?: string }
/**
 * An mdp of the base folder, read as readText reads it (inside the base folder, at most 256 kB, never through a link
 * that leaves it; the review), or why not: no reason when it is not there.
 */
export function readMdp(base: string, rel: string): { text: string | null; why: string | null } {
  try { return { text: readText(realpathSync(base), rel), why: null }; } catch (e) { return { text: null, why: e instanceof HttpError && e.status === 404 ? null : (e as Error).message }; }
}

export function checkInputs(base: string, plan: unknown, systems: Systems, ifExists: IfExists = 'continue'): { base: string; files: (Input & { found: boolean })[]; missing: Record<string, string[]>; pdb2gmx: AnswersCheck | null; timestep: string[]; umbrella: UmbrellaCheck | null; mdps: MdpRow[] } {
  const p = checked(plan, systems), all = systemsOf(systems);
  const files = new Map<string, Input & { found: boolean }>(), missing: Record<string, string[]> = {}, stages = new Map<string, string[]>();
  for (const sys of all) {
    for (const i of inputsOf(p, sys)) {
      if (!files.has(i.path)) files.set(i.path, { ...i, found: exists(join(base, i.path)) });
      if (!files.get(i.path)!.found) (missing[sys.dir] ??= []).push(i.path);
    }
    for (const u of mdpUses(p, sys)) if (!stages.get(u.path)?.includes(u.what)) stages.set(u.path, [...(stages.get(u.path) ?? []), u.what]);
  }
  // The files of the variants no system has either, for the table of stages by variant (8d R2a): used by nothing.
  for (const stage of Object.keys(SCIENCE.mdp) as MdpStage[]) for (const v of VARIANTS) { const path = BASE.inputs + '/' + mdpFile(p.science, stage, v); if (!stages.has(path)) stages.set(path, []); }
  // What each mdp sets (R6): read only, each file once.
  const mdps = [...stages].map(([path, used]): MdpRow => {
    const found = files.get(path)?.found ?? exists(join(base, path)), { text, why } = found ? readMdp(base, path) : { text: null, why: null };
    return { path, stages: used, found, summary: text == null ? null : mdpSummary(text), ...(why ? { unread: why } : {}) };
  });
  // The answers matter only when pdb2gmx is in the build.
  const sc = p.science, on = p.stages.some(st => st.id === 'sb' && st.on && st.tiles.some(t => t.type === 'pdb2gmx' && t.on));
  const menus = on ? forceFieldMenus(base, sc.forcefield) : null;
  return { base, files: [...files.values()], missing, pdb2gmx: menus && checkAnswers(menus, sc.forcefield, sc.answers, sc.answersBySequence, systems.sequences), timestep: tooFast(base, p, all, ifExists, path => readMdp(base, path).text), umbrella: umbrellaCheck(base, p, all), mdps };
}

/**
 * Where each system's PMF would land in the connected project (R8b): the project read, nothing written. `base` is
 * the base folder as set (the folders a header would carry), or none. A system is null when its build has no PMF.
 */
export function checkLanding(read: { store: Store; state: { project: { name: string } } }, plan: unknown, systems: Systems, base: string | null) {
  const p = checked(plan, systems), all = systemsOf(systems), st = mergeSettings({}, read.store.settings);
  const out: Record<string, PmfLanding | null> = {};
  for (const sys of all.slice(0, LANDING_MAX)) out[sys.dir] = systemLanding(read.store, p, sys, base);
  return { project: { name: read.state.project.name, pattern: st.pattern, pathPattern: st.pathPattern }, systems: out, more: Math.max(0, all.length - LANDING_MAX) };
}

const TEXT = ['.mdp', '.itp', '.top'];
/** An mdp or topology file of the base folder, to read: relative, inside it, at most 256 kB. */
export function readText(base: string, rel: string): string {
  const n = normalize(rel);
  if (!rel || isAbsolute(rel) || n.startsWith('..') || !TEXT.includes(extname(n))) throw new HttpError(400, 'not an mdp or topology file of the base folder: ' + rel);
  let real: string;
  try { real = realpathSync(join(base, n)); } catch { throw new HttpError(404, 'no ' + rel + ' in the base folder'); }
  if (!within(real, base)) throw new HttpError(403, rel + ' leads outside the base folder');
  if (statSync(real).size > 256 * 1024) throw new HttpError(413, rel + ' is over 256 kB');
  return readFileSync(real, 'utf8');
}
