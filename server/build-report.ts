// SymBuilder's reports (R9), from what a build left on disk: each system's build.json (its charge before the salt,
// its ions, its time, its warnings per stage), the pull's pullx.xvg, the walkers' folders, the topology's Protein
// moleculetype, its multiwalker PMF (R8c, R8d), and its umbrella windows' states (R4b). Read only, except the build
// summary, written once per build into <base>/logs/ (dated, never replaced).

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { DEFAULT_TEMP } from '../../matrix/src/lib/seq';
import { whamOffer } from '../src/lib/build/analyse';
import { jobSystem } from '../src/lib/build/jobs';
import { afterPull, NAMES } from '../src/lib/build/plan';
import { lastFrame, pmfNumbers, PMF_FROM, refT } from '../src/lib/build/pmf';
import { GEOMETRY, type AwhUnit } from '../src/lib/awh';
import { PMF_RANGE, umbrellaRange, type PmfNumbers, type PmfRange } from '../../matrix/src/lib/correct';
import { molSections, pullReport, summaryText, TERMINI_HEAD, terminiFooter, terminiRow, termini, walkerMark, walkerReport, type SummaryRow, type WalkerMark } from '../src/lib/build/report';
import { awhCorrection, startsWith, suggested } from '../src/lib/freeEnergy';
import { pullx } from '../src/lib/build/text';
import type { FileInfo, RunRecord } from '../src/lib/record';
import { parseHistograms } from '../src/lib/wham';
import { UMBRELLA_TEMP, windowsInOrder, windowState, type Sampled, type UmbrellaPmf, type UmbrellaRow } from '../src/lib/build/windows';
import { linkIn, readRecord, removedTo, type BuildRecord, type BuildRun, type Moved, type SystemRun } from './build-run';
import type { ClusterRead } from './cluster';
import { inside } from './files';

const two = (n: number) => String(n).padStart(2, '0');
export const local = (iso: string) => { const d = new Date(iso); return { d, day: d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()), hm: two(d.getHours()) + ':' + two(d.getMinutes()) }; };
export const stamp = (iso: string) => local(iso).day + ' ' + local(iso).hm;
/** What was done to a window on the page (8b), the oldest first: added, rerun (and why; with all of them too, 8c R3), taken out, put back. */
export const windowChanges = (rec: BuildRecord, n: number): { what: string; when: string; why?: string }[] => {
  const added = rec.windows?.find(x => x.window === n)?.added;
  return [...(added ? [{ what: 'added', when: added }] : []), ...(rec.moved ?? []).flatMap(m => (!isOf(rec, m, n) || !m.when || m.to.includes('/failed/') ? [] : [m.to.includes('/replaced/') ? { what: 'rerun', when: m.when, why: m.why } : { what: m.why!, when: m.when }]))];
};
/** Whether a folder moved is window n's: its own, or all the windows' with it. */
const isOf = (rec: BuildRecord, m: Moved, n: number) => m.window === n || (m.stage === 'us' && m.to + '/' + n + '/' + NAMES.us + '.tpr' in rec.files);
/** A system's file set aside since `from`, when and why (8b's reruns, 8c's changes); not the solution builder's, whose files share the system's folder. */
export function asideSince(rec: BuildRecord, path: string, from: string): string | null {
  const m = (rec.moved ?? []).filter(m => m.to.includes('/replaced/') && m.from !== rec.system.dir && path.startsWith(m.from + '/') && m.when && m.when >= from).at(-1);
  return m ? 'set aside ' + stamp(m.when!) + (m.why ? ', ' + m.why : '') : null;
}
const changeText = (c: ReturnType<typeof windowChanges>[number]) => c.what + ' ' + stamp(c.when) + (c.why ? ', ' + c.why : '');

/** A system's line of the summary: OK for built or waiting for the cluster, RETRIED once a later build took it again. */
function summaryRow(run: BuildRun, i: number): SummaryRow {
  const s = run.systems[i], rec = readRecord(join(run.base, s.dir)), v = rec?.values ?? {};
  const range = pullRange(join(run.base, s.dir));
  const status = s.retried ? 'RETRIED' : s.status === 'built' || s.status === 'cluster' ? 'OK' : s.status === 'failed' ? 'FAILED' : 'SKIPPED';
  const t = (x?: string) => (x ? Date.parse(x) : NaN), elapsed = Math.max(0, Math.round((t(s.ended) - t(s.started)) / 1000)) || 0;
  return {
    name: s.method + '/' + s.saccharide + '/' + s.sequence, charge: v.net != null ? Number(v.net) : null, ions: v.np != null && v.nn != null ? [Number(v.np), Number(v.nn)] : null,
    min: range?.min ?? null, elapsed, status, warn: Object.entries(rec?.warnings ?? {}), note: s.error ?? (s.status === 'skipped' || s.status === 'cancelled' ? s.notes.at(-1) ?? s.status : ''),
  };
}

function pullRange(root: string): { min: number; max: number } | null {
  try { const d = pullx(readFileSync(join(root, NAMES.pull, 'pullx.xvg'), 'utf8')).dists; return d.length ? { min: Math.min(...d), max: Math.max(...d) } : null; } catch { return null; }
}

/** A system's multiwalker PMF (R8c, R8d): walker 1's files set-up takes, and the newest PMF set-up made from them. */
export interface PmfRow {
  name: string; dir: string
  /** Walker 1's energy file and run input, whole paths, when both are there (the walkers ran). */
  edr: string | null; tpr: string | null
  /** Why set-up is not offered on them, in words. */
  refused: string | null
  /** The last frame of the newest AWH job of set-up's in 9.multiwalker/1/awh/, with the Matrix's numbers. */
  pmf: { file: string; time: number; job: string; temp: number; tempFrom: string; /** The correction its numbers have, and why (T330). */ correction: string; /** Its coordinate's. */ unit: string; numbers: PmfNumbers | null; problem: string | null; /** What it is older than (8c R5). */ since: string | null } | null
}

/** Why a PMF is older than walker 1's energy file: set aside since, gone, or of another size or time than its job read. */
function older(edr: string, was: FileInfo | undefined, aside: string | null): string | null {
  const st = statSync(edr, { throwIfNoEntry: false }), it = 'walker 1\'s energy file ';
  if (aside) return it + 'was ' + aside;
  if (!st) return it + 'is no longer there';
  return !was || (st.size === was.size && st.mtime.toISOString() === was.mtime) ? null : it + (st.size === was.size ? 'has another time, ' + stamp(st.mtime.toISOString()) + ': a copy, or a rerun of the same length' : 'is newer, of ' + stamp(st.mtime.toISOString()));
}

function newestPmf(base: string, w1: string, rec: BuildRecord | null): PmfRow['pmf'] {
  const out = join(w1, PMF_FROM.out);
  if (!existsSync(out) || linkIn(base, out)) return null;
  const jobs = readdirSync(out).filter(n => n.endsWith('.run.json')).flatMap(n => {
    try { const r = JSON.parse(readFileSync(join(out, n), 'utf8')), f = lastFrame(r); return f ? [{ r, f }] : []; } catch { return []; }
  }).sort((a, b) => String(b.r.ended).localeCompare(String(a.r.ended)));
  if (!jobs.length) return null;
  const { r, f } = jobs[0], file = join(out, f.name);
  let temp = DEFAULT_TEMP, tempFrom = 'the Matrix\'s default (no ' + PMF_FROM.mdout + ')';
  if (r.refT?.[0] > 0) { temp = r.refT[0]; tempFrom = 'the run input'; }
  else try { const t = refT(readFileSync(join(w1, PMF_FROM.mdout), 'utf8')); if (t) { temp = t; tempFrom = 'ref_t of ' + PMF_FROM.mdout; } } catch { /* the default */ }
  const u = (Array.isArray(r.awhUnits) ? r.awhUnits as AwhUnit[] : []).find(u => u.bias === (f.frame.bias ?? 1)), how = startsWith(awhCorrection(u, 'its record has none')), unit = u?.unit ?? 'nm';
  const at = { file: relative(base, file), time: f.frame.time, job: String(r.job), temp, tempFrom, correction: how.said, unit, since: older(join(w1, PMF_FROM.edr), r.inputs?.edr, rec && asideSince(rec, relative(base, join(w1, PMF_FROM.edr)), begun({ r }))) };
  if (!existsSync(file) || linkIn(base, file)) return { ...at, numbers: null, problem: f.name + ' is gone from ' + relative(base, out) };
  const bytes = readFileSync(file);
  if (createHash('sha256').update(bytes).digest('hex') !== f.sha256) return { ...at, numbers: null, problem: f.name + ' changed since its job wrote it' };
  const n = pmfNumbers(bytes.toString('utf8'), temp, undefined, how.how, unit);
  return 'error' in n ? { ...at, numbers: null, problem: f.name + ': ' + n.error } : { ...at, numbers: n, problem: null };
}

/** The finished WHAM jobs of set-up's in `<system>/9.us/wham/`, the newest first: each one's record, its name, its profile's entry, and that folder. */
function whamJobs(base: string, dir: string) {
  const out = join(base, dir, NAMES.us, 'wham');
  if (!existsSync(out) || linkIn(base, out)) return [];
  return readdirSync(out).filter(n => n.endsWith('.run.json')).flatMap(n => {
    try {
      const r = JSON.parse(readFileSync(join(out, n), 'utf8')), o = Array.isArray(r.outputs) ? r.outputs.find((x: { path?: unknown }) => String(x.path).endsWith('_profile.xvg')) : null;
      return r.format === 'gmx-cypher run' && r.analysis === 'wham' && r.status === 'done' && r.complete !== false && o ? [{ r, o, out, record: join(out, n) }] : [];
    } catch { return []; }
  }).sort((a, b) => String(b.r.ended).localeCompare(String(a.r.ended)));
}
type WhamJob = ReturnType<typeof whamJobs>[number];
const begun = (job: Pick<WhamJob, 'r'>) => String(job.r.started ?? job.r.ended);
/** Which of the system's windows each of that job's is, by its folder 9.us/<n> as its record names it; NaN for another's. */
export const numbersOf = (job: Pick<WhamJob, 'r'>, dir: string): number[] => (Array.isArray(job.r.windows) ? job.r.windows : []).map((w: { tpr?: { path?: string } }) => {
  const p = String(w?.tpr?.path), us = '/' + dir + '/' + NAMES.us + '/';
  return p.includes(us) ? Number(/^(\d+)\/[^/]+$/.exec(p.slice(p.lastIndexOf(us) + us.length))?.[1]) : NaN;
});

/**
 * How the system's windows differ from those that job read (8b R5), by centre, each with when: rerun or added
 * on the page, its run input another one (by SHA-256, read only when its size or time is not the record's), its pull file
 * longer, finished since, left out, or never in it; then those taken out. One that hasn't finished and wasn't in it is no
 * change, nor is a folder put back as it was.
 */
export function changedSince(base: string, rec: BuildRecord, r: RunRecord): string[] {
  const job = { r };
  const planned = rec.plan.science.umbrella.windows, from = begun(job), read = new Map<number, { tpr: FileInfo; pull?: FileInfo }>(numbersOf(job, rec.system.dir).map((n, i) => [n, r.windows![i]]));
  const last = (n: number, what: string[]) => { const c = windowChanges(rec, n).filter(x => x.when >= from && what.includes(x.what)).at(-1); return c && changeText(c); };
  // A record without its windows says nothing of them.
  if (!read.size) return [];
  const gone = [...read.keys()].filter(n => n && !planned.some(w => w.n === n)).sort((a, b) => a - b);
  const says = ({ n }: { n: number }): string | null => {
    const was = read.get(n), file = (f: string) => join(base, rec.system.dir, NAMES.us, String(n), f), at = (f: string) => statSync(file(f)).mtime.toISOString(), tpr = NAMES.us + '.tpr', gro = NAMES.us + '.gro';
    const out = rec.whamWithout?.find(x => x.window === n);
    // Left out before that job, and read by it all the same: ticked by your hand.
    if (out && (!was || out.when >= from)) return was ? 'left out by you ' + stamp(out.when) : null;
    // One made anew is another run, whatever its files' bytes: with a fixed seed its run input can be the same.
    const made = last(n, ['added', 'rerun']);
    if (made) return made;
    if (!was) return last(n, ['put back']) ?? (!existsSync(file(gro)) ? null : at(gro) > from ? 'finished ' + stamp(at(gro)) : 'is not in it');
    if (!existsSync(file(tpr))) return 'has no run input now';
    if ((statSync(file(tpr)).size !== was.tpr.size || at(tpr) !== was.tpr.mtime) && was.tpr.sha256 && createHash('sha256').update(readFileSync(file(tpr))).digest('hex') !== was.tpr.sha256) return 'has another run input, of ' + stamp(at(tpr));
    const pull = String(was.pull?.path).split('/').pop()!;
    return was.pull?.size == null || (existsSync(file(pull)) && statSync(file(pull)).size === was.pull.size) ? null : existsSync(file(pull)) ? 'ran on, to ' + stamp(at(pull)) : 'has no ' + pull + ' now';
  };
  return [...windowsInOrder(planned).map(w => ({ n: w.n, said: says(w) })), ...gone.map(n => ({ n, said: last(n, ['taken out']) ?? null }))].flatMap(x => (x.said ? ['window ' + x.n + ' ' + x.said] : []));
}

/**
 * A system's umbrella PMF (R5b): the newest finished WHAM job of set-up's in `<system>/9.us/wham/`, its profile checked
 * against the hash its record holds and read by the Matrix's code (pmfNumbers, T244) at the job's -temp, which
 * gmx-cypher takes from the windows' run inputs unless you set it; over the points that count (T320), by the centres
 * its record holds.
 */
function newestWham(base: string, rec: BuildRecord, [job, before]: WhamJob[], set: PmfRange): UmbrellaPmf | null {
  if (!job) return null;
  const { r, o, out } = job, name = String(o.path).split('/').pop()!, file = join(out, name);
  const t = Number(Array.isArray(r.options) ? r.options.find((x: { flag?: string }) => x.flag === 'temp')?.value : NaN);
  const coords = (Array.isArray(r.windows) ? r.windows : []).flatMap((w: { coord?: { init?: unknown; geometry?: string } | null }) => (Number.isFinite(w?.coord?.init) ? [w.coord!] : [])) as { init: number; geometry: string; dim?: number[] }[];
  const unit = coords.length ? GEOMETRY[coords[0].geometry] ?? 'nm' : 'nm', range = umbrellaRange(coords.map(c => c.init), unit, set), first = Math.min(...coords.map(c => c.init));
  const how = startsWith(suggested(coords[0]?.geometry ?? '', coords[0]?.dim, 'its record has none'));
  const at = { file: relative(base, file), job: String(r.job), record: job.record, before: before?.record ?? null, when: stamp(begun(job)), since: changedSince(base, rec, r), how: how.how, correction: how.said, range: range.said, below: null, unit, temp: t > 0 ? t : DEFAULT_TEMP, tempFrom: t > 0 ? 'the WHAM job\'s -temp' : 'the Matrix\'s default (no -temp in its record)' };
  if (!existsSync(file) || linkIn(base, file)) return { ...at, numbers: null, problem: name + ' is gone from ' + relative(base, out) };
  const bytes = readFileSync(file);
  if (createHash('sha256').update(bytes).digest('hex') !== o.sha256) return { ...at, numbers: null, problem: name + ' changed since its job wrote it' };
  const n = pmfNumbers(bytes.toString('utf8'), at.temp, range, how.how, unit);
  return 'error' in n ? { ...at, numbers: null, problem: name + ': ' + n.error } : { ...at, below: n.at < first && Number.isFinite(first) ? first : null, numbers: n, problem: null };
}

/**
 * What that job sampled (8b R4), by window: its histograms as shares of 1, nm. A window's only while its folder is the
 * one the job read, none moved since it started, and when that run input had the window's centre and k; null when the
 * file is gone or changed, or not in nm.
 */
function sampledBy(base: string, rec: BuildRecord, job: WhamJob | undefined): Sampled | null {
  const o = job?.r.outputs.find((x: { path?: unknown }) => String(x.path).endsWith('_histo.xvg'));
  if (!job || !o || !Array.isArray(job.r.windows)) return null;
  const file = join(job.out, String(o.path).split('/').pop()!), units = job.r.windows.map((w: { coord?: { geometry?: string } | null }) => GEOMETRY[w?.coord?.geometry ?? ''] ?? 'nm');
  if (!existsSync(file) || linkIn(base, file) || units.some((u: string) => u !== 'nm')) return null;
  const bytes = readFileSync(file), from = begun(job), numbers = numbersOf(job, rec.system.dir);
  if (createHash('sha256').update(bytes).digest('hex') !== o.sha256) return null;
  const h = parseHistograms(bytes.toString('utf8')), of: Sampled['of'] = {};
  job.r.windows.forEach((w: { coord?: { init?: number; k?: number } | null }, i: number) => {
    const n = numbers[i], sum = (h.windows[i] ?? []).reduce((a, v) => a + v, 0);
    const x = rec.plan.science.umbrella.windows.find(y => y.n === n), near = (a: number | undefined, b: number) => a == null || Math.abs(a - b) <= 1e-3 * b;
    if (x && near(w?.coord?.init, x.at) && near(w?.coord?.k, x.k) && sum > 0 && !(rec.moved ?? []).some(m => isOf(rec, m, n) && m.when && m.when >= from)) of[n] = h.windows[i].map(v => v / sum);
  });
  return Object.keys(of).length ? { job: String(job.r.job), x: h.x, of } : null;
}

/** What 9.us/replaced/ and 9.us/removed/ hold (T364): their folders, and the size of these. */
function aside(us: string): UmbrellaRow['aside'] {
  const dirs = ['replaced', 'removed'].map(d => join(us, d)).filter(d => existsSync(d)), all = dirs.flatMap(d => readdirSync(d, { recursive: true, withFileTypes: true }));
  return { folders: dirs.flatMap(d => readdirSync(d)).length, size: all.reduce((n, e) => n + (e.isFile() ? statSync(join(e.parentPath, e.name)).size : 0), 0) };
}

function pmfRow(run: BuildRun, s: SystemRun, roots: string[] | null): PmfRow {
  const w1 = join(run.base, s.dir, PMF_FROM.folder), edr = join(w1, PMF_FROM.edr), tpr = join(w1, PMF_FROM.tpr);
  const has = existsSync(edr) && existsSync(tpr) && !linkIn(run.base, edr) && !linkIn(run.base, tpr);
  let refused: string | null = null;
  if (has && roots) try { inside(edr, roots); inside(tpr, roots); } catch (e) { refused = 'not offered: ' + (e as Error).message + ' · add the base folder\'s folder in settings'; }
  return { name: s.method + '/' + s.saccharide + '/' + s.sequence, dir: s.dir, edr: has ? edr : null, tpr: has ? tpr : null, refused, pmf: newestPmf(run.base, w1, readRecord(join(run.base, s.dir))) };
}

/**
 * Each system's umbrella windows, for the systems whose plan has them: done by its 9.us.gro, else by its jobs in `read`
 * (the cluster tab's last answered qq jobs -e, the read that prints each job's folder; null when there has been none
 * since gmx-cypher started), else prepared
 * by its 9.us.tpr. A job is a window's by the input folder qq printed for it, 9.us/<n> (jobSystem), and not by one that ended there before a rerun moved the folder. With each, set-up's
 * WHAM over its 9.us folder (R5a), not offered when that folder is outside `roots`, the allowed folders.
 */
export function umbrellaRows(run: BuildRun, read: ClusterRead | null, roots: string[] | null = null, set: PmfRange = PMF_RANGE): UmbrellaRow[] {
  const jobs = read?.qq.ok ? read.qq.table.jobs : [], ended = read?.ended ?? [];
  return run.systems.flatMap(s => {
    const rec = readRecord(join(run.base, s.dir));
    if (!rec || !afterPull(rec.plan).includes('us')) return [];
    const of = (dir: string | null) => jobSystem(dir, [s])?.window, wham = whamOffer(run.base, s.dir);
    let refused: string | null = null;
    if (roots && existsSync(wham.root)) try { inside(wham.root, roots); } catch (e) { refused = 'not offered: ' + (e as Error).message + ' · add the base folder\'s folder in settings'; }
    const us = join(run.base, s.dir, NAMES.us), first = join(us, String(rec.plan.science.umbrella.windows[0].n), NAMES.us + '.mdp'), temp = (existsSync(first) && refT(readFileSync(first, 'utf8'))) || UMBRELLA_TEMP;
    const said = (n: number) => windowChanges(rec, n).map(changeText), whams = whamJobs(run.base, s.dir);
    const removed = windowsInOrder((rec.windows ?? []).filter(w => removedTo(rec, w.window) && existsSync(join(run.base, removedTo(rec, w.window)!))).map(w => ({ n: w.window, at: w.centre, k: w.k }))).map(w => ({ ...w, said: said(w.n).at(-1)! }));
    return [{ name: s.method + '/' + s.saccharide + '/' + s.sequence, dir: s.dir, wham, refused, pmf: newestWham(run.base, rec, whams, set), temp, aside: aside(us), removed, sampled: sampledBy(run.base, rec, whams[0]), windows: windowsInOrder(rec.plan.science.umbrella.windows).map(w => {
      const n = w.n, d = join(run.base, s.dir, NAMES.us, String(n)), tpr = existsSync(join(d, NAMES.us + '.tpr')), b = rec.windows?.find(x => x.window === n);
      return { n, at: w.at, k: w.k, said: said(n), ...(rec.whamWithout?.some(x => x.window === n) ? { leftOut: true } : {}), tpr, pullf: existsSync(join(d, NAMES.us + '_pullf.xvg')), built: b ? { k: b.k, time: b.time ?? null, pullx: b.pullx ?? null, start: b.start ?? null, donor: b.donor ?? null, ...(b.last ? { last: true } : {}) } : null, ...windowState({ gro: existsSync(join(d, NAMES.us + '.gro')), tpr, jobs: jobs.filter(j => of(j.inputDir) === n), failed: ended.filter(e => e.word === 'failed' && of(e.inputDir) === n && !windowChanges(rec, n).some(c => c.what === 'rerun' && c.when > e.at)).map(e => e.key) }) };
    }) }];
  });
}

/**
 * Every report of one build: the summary (text and rows), the pull report, the walker report, the termini check, each
 * system's PMF, and its umbrella windows by `read`, the cluster's last read. `roots` are the allowed folders set-up
 * reads from: the PMF is offered only inside them. `set`: which points of an umbrella PMF count (settings → charts).
 */
export function reportOf(run: BuildRun, gmxVersion: string, roots: string[] | null = null, read: ClusterRead | null = null, set: PmfRange = PMF_RANGE) {
  const at = local(run.created), rows = run.systems.map((_, i) => summaryRow(run, i)), walkers = run.systems.length ? (readRecord(join(run.base, run.systems[0].dir))?.plan.science.walkers.length ?? 8) : 8;
  const pull = run.systems.map(s => {
    const root = join(run.base, s.dir), rec = readRecord(root), r = pullRange(root);
    const charge = rec?.notes.map(n => /^net charge after npt: (-?[\d.]+) e$/.exec(n)).find(Boolean)?.[1];
    return { name: s.method + '/' + s.saccharide + '/' + s.sequence, charge: charge != null ? Number(charge) : null, min: r?.min ?? null, max: r?.max ?? null };
  });
  const marks = run.systems.map(s => {
    const w = join(run.base, s.dir, NAMES.walkers);
    return { name: s.method + '/' + s.saccharide + '/' + s.sequence, marks: Array.from({ length: walkers }, (_, k): WalkerMark => {
      const d = join(w, String(k + 1));
      return walkerMark(existsSync(d) && readdirSync(d).some(f => f.endsWith('.xvg')), existsSync(join(d, NAMES.walkers + '.tpr')));
    }) };
  });
  const odd: string[] = [], terminiLines: { name: string; line: string; odd: boolean; missing?: boolean }[] = [];
  for (const s of run.systems) {
    const root = join(run.base, s.dir), top = join(root, s.sequence + '.top'), name = s.method + '/' + s.saccharide + '/' + s.sequence;
    if (!existsSync(top)) continue;
    const { atoms, bonds } = molSections(readFileSync(top, 'utf8'), inc => { try { return readFileSync(join(dirname(top), inc), 'utf8'); } catch { return null; } });
    // As the notebook: said on its line, not counted as a mismatch.
    if (!atoms.length) { terminiLines.push({ name, line: name.padEnd(34) + '  no Protein moleculetype', odd: false, missing: true }); continue; }
    const t = termini(atoms, bonds), r = terminiRow(name, atoms[0].resname, atoms[atoms.length - 1].resname, t, atoms.reduce((q, a) => q + a.q, 0));
    terminiLines.push({ name, ...r });
    if (r.odd) odd.push(name);
  }
  return {
    summary: summaryText(rows, at.day + ' ' + at.hm, gmxVersion), rows, log: run.log ?? null,
    pull: pullReport(pull), pullRows: pull, walkers: walkerReport(marks, walkers), walkerRows: marks,
    termini: [TERMINI_HEAD, ...terminiLines.map(l => l.line), '', terminiFooter(odd)].join('\n') + '\n', terminiRows: terminiLines,
    pmfRows: run.systems.map(s => pmfRow(run, s, roots)),
    umbrellaRows: umbrellaRows(run, read, roots, set), clusterRead: read?.at ?? null,
  };
}

/** The build summary of a build that ended, written to <base>/logs/build_summary_<YYYYMMDD_HHMM>.log; a name taken gets _2, _3. */
export function writeSummary(run: BuildRun, gmxVersion: string): string {
  const at = local(run.ended ?? run.created), stamp = at.day.replaceAll('-', '') + '_' + at.hm.replace(':', ''), dir = join(run.base, 'logs');
  const link = linkIn(run.base, dir);
  if (link) throw new Error(link + ' is a link: nothing is written through it');
  mkdirSync(dir, { recursive: true });
  const text = reportOf(run, gmxVersion).summary;
  for (let k = 1; ; k++) {
    const name = 'build_summary_' + stamp + (k > 1 ? '_' + k : '') + '.log';
    try { writeFileSync(join(dir, name), text, { flag: 'wx' }); return 'logs/' + name; } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e; }
  }
}
