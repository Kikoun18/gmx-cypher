// (de)Cypher's link to the Matrix: the vault's PMFs, its RDF analyses with their rows' structures, read only, and for
// each RDF file the gmx-cypher run that wrote it, found by its SHA-256 among the runs' records: the record holds
// the atoms of each group, so the structure view can show them. Only those files are ever sent to the page.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { errorOf, errorWords, inUnits, kindName, kindOf, kindText } from '../../matrix/src/lib/methods';
import { parseTable, pickXY } from '../../matrix/src/lib/seq';
import { storeFrom, type ProjectState } from '../../matrix/src/lib/storage/model';
import type { RowRecord } from '../../matrix/src/lib/storage/records';
import { settingsOf } from '../src/lib/landing';
import { framesAsked, recordComplete, type FileInfo, type RunRecord } from '../src/lib/record';
import { spacePaths } from '../src/lib/space';
import { mainXvg } from '../src/core/cards';
import type { VaultPmf, VaultRdf, VaultRdfs, VaultRow, VaultRun } from '../src/decypher/vaultTypes';
import { bytesIn, fileIn, inside, real, sha256File, within } from './files';
import { HttpError } from './http';
import type { Jobs } from './jobs';
import { listProjects, projectSummary, readProject, serviceOf, type VaultView } from './vault';

const cache = new Map<string, { mtime: number; rec: RunRecord | null }>();
/** A run's record; a job's is kept and read again only when its file changed. null when it can't be read. */
export function recordAt(path: string, keep = true): RunRecord | null {
  const st = statSync(path, { throwIfNoEntry: false }), mtime = st?.mtimeMs;
  if (mtime == null || !st!.isFile()) return null;
  const hit = cache.get(path);
  if (hit && hit.mtime === mtime) return hit.rec;
  let rec: RunRecord | null = null;
  try { const t = readFileSync(path, 'utf8'); rec = t.trim() ? JSON.parse(t) as RunRecord : null; } catch { rec = null; }
  if (keep) cache.set(path, { mtime, rec });
  return rec;
}

/** Every finished RDF run's .xvg outputs by SHA-256: the vault keeps each file byte for byte, so its hash names the run. */
export function runsBySha(jobs: Jobs): Map<string, VaultRun> {
  const out = new Map<string, VaultRun>();
  for (const j of jobs.list()) {
    if (j.kind !== 'rdf' || j.status !== 'done' || typeof j.meta?.record !== 'string') continue;
    const rec = recordAt(j.meta.record);
    if (!rec) continue;
    const bin = rec.options?.find(o => o.flag === 'bin')?.value;
    const run: VaultRun = { job: j.id, title: j.title, groups: rec.groups, frames: rec.frames, bin: bin == null || bin === '' ? null : Number(bin), structure: rec.inputs?.structure?.path ?? null, trajectory: rec.inputs?.trajectory?.path ?? null, asked: framesAsked(rec.options) };
    for (const o of rec.outputs || []) if (o.kind === 'xvg' && o.sha256 && !out.has(o.sha256)) out.set(o.sha256, run);
  }
  return out;
}

/**
 * A sent file's run from the record copy in the vault's space (R14c, T158): whichever gmx-cypher sent it kept it there,
 * its paths relative to its allowed folder; the structure is looked for under this runner's. null without a copy.
 */
async function spaceRun(v: VaultView, sha: string, roots: string[]): Promise<VaultRun | null> {
  let rec: RunRecord;
  try { rec = JSON.parse(await v.io.backend.readText(spacePaths.record(sha))) as RunRecord; } catch { return null; }
  if (rec?.format !== 'gmx-cypher run' || !Array.isArray(rec.groups)) return null;
  const bin = rec.options?.find(o => o.flag === 'bin')?.value;
  // A file the copy names, found again only in the allowed folders and if it is the same one: its size, and a structure's SHA-256 when recorded; a trajectory's would read many GB (review).
  const found = async (f: FileInfo | undefined, hash = true) => {
    for (const p of typeof f?.path !== 'string' ? [] : f.path.startsWith('/') ? [f.path] : roots.map(r => join(r, f.path))) {
      try { const at = fileIn(p, roots); if (at.size === f!.size && (!hash || !f!.sha256 || await sha256File(at.path) === f!.sha256)) return p; } catch { /* not this one */ }
    }
    return null;
  };
  const title = (rec.outputs ?? []).find(o => o.kind === 'xvg' && o.sha256 === sha)?.path.split('/').pop()?.replace(/\.xvg$/, '') ?? 'a gmx-cypher job';
  return { job: String(rec.job ?? ''), title, groups: rec.groups, frames: rec.frames, bin: bin == null || bin === '' ? null : Number(bin), structure: await found(rec.inputs?.structure), trajectory: await found(rec.inputs?.trajectory, false), asked: framesAsked(rec.options), from: 'space' };
}

/** Whether a project's analysis type is an RDF: the Matrix's own `rdf`, or a type of the project's named so. */
const rdfTypes = (types: { k: string; label: string; name: string; match: string }[]) =>
  new Set(['rdf', ...types.filter(t => /\b(rdf|radial)\b/i.test(t.label + ' ' + t.name + ' ' + t.match)).map(t => t.k)]);

/** The vault's RDF analyses and PMFs, by project and row (in the project's order), each RDF with its curves, its row's structures and its run. */
export async function vaultRdfs(v: VaultView, jobs: Jobs, roots: string[] = []): Promise<VaultRdfs> {
  const runs = runsBySha(jobs), projects: VaultRdfs['projects'] = [], copies = new Map<string, VaultRun | null>();
  const copy = async (sha: string) => { if (!copies.has(sha)) copies.set(sha, /^[0-9a-f]{64}$/.test(sha) ? await spaceRun(v, sha, roots) : null); return copies.get(sha)!; };
  for (const p of await listProjects(v)) {
    const read = await readProject(v, p.id), types = rdfTypes(projectSummary(read).settings.analyses), st = read.state;
    const label = (k: string) => st.columns.get(k)?.label || k;
    const order = st.project.rowOrder || [], rows = [...order.filter(id => st.rows.has(id)).map(id => st.rows.get(id)!), ...[...st.rows.values()].filter(r => !order.includes(r.id))];
    const out: VaultRow[] = [];
    for (const r of rows as RowRecord[]) {
      // Curves and structures name their file by its ID; the row's file list has its path, name and hash.
      const meta = (id: string) => r.files.find(f => f.id === id);
      const rdfs: VaultRdf[] = [];
      for (const a of r.analyses.filter(a => types.has(a.type) && a.curves.some(c => meta(c.file)))) {
        const shas = a.curves.map(c => meta(c.file)?.sha256 || '');
        // One of this runner's jobs wrote it, else the record copy in the space says which run did (R14c).
        let run = shas.map(s => runs.get(s)).find(Boolean) ?? null;
        for (const s of shas) if (!run) run = await copy(s);
        rdfs.push({
          id: a.id, column: label(a.column), slot: a.slot, time: a.time,
          curves: a.curves.flatMap(c => { const f = meta(c.file); return f ? [{ label: c.label, file: f.path, name: f.name, xCol: c.parse.xCol, yCol: c.parse.yCol, xScale: c.parse.xScale || 1 }] : []; }),
          run,
        });
      }
      for (const q of read.store.seqs.find(s => s.id === r.id)?.runs ?? []) rdfs.push({ id: q.id, column: label(q.sacch), slot: q.run, time: q.time, curves: [], run: null, pmf: { method: q.kind ? kindName(q.kind, settingsOf(read.store)) : null, temp: q.temp, band: !!q.err } });
      const structures = r.structures.flatMap(x => { const f = meta(x.file); return f ? [{ file: f.path, name: f.name, format: x.format, atoms: x.atoms, title: x.title }] : []; });
      if (rdfs.length) out.push({ id: r.id, name: r.name, seq: r.seq, structures, rdfs });
    }
    if (out.length) projects.push({ id: p.id, name: p.name, rows: out });
  }
  return { path: v.path, projects };
}

/** One PMF of the vault by the Matrix's own reader, in its units, but each point as the file has it: with the four decimals the Matrix keeps, one at the end of a shared range can fall out, and the tail at 0 moves. */
export async function vaultPmf(v: VaultView, project: string, row: string, id: string): Promise<VaultPmf> {
  const read = (await listProjects(v)).some(p => p.id === project) ? await readProject(v, project) : null, r = read?.state.rows.get(row), rec = r?.runs.find(x => x.id === id);
  if (!rec) throw new HttpError(404, 'no longer in the vault');
  const state: ProjectState = { ...read!.state, rows: new Map([[row, { ...r!, runs: [rec] }]]) }, svc = serviceOf(v, state, project);
  await svc['loadPmf']();
  const text = await v.io.backend.readText(r!.files.find(f => f.id === rec.file)?.path ?? '').catch(() => null), q = storeFrom(state, svc.data).seqs[0].runs[0], st = settingsOf(read!.store), e = errorOf(q), range = q.range;
  if (text == null || !q.x.length) throw new HttpError(404, q.file + " can't be read in the vault");
  // From the smallest x to the largest, as a graph reads them, whichever way the file goes.
  const { x, y } = inUnits(pickXY(parseTable(text), rec.parse.xCol, rec.parse.yCol), q), up = x.map((_, i) => i).sort((i, k) => x[i] - x[k]), sorted = (v: number[]) => up.map(i => v[i]);
  return {
    x: sorted(x), y: sorted(y),
    kind: kindOf(q), method: q.kind ? kindName(q.kind, st) : kindText(q, st), temp: q.temp, file: q.file, centres: (q.set?.members ?? []).flatMap(m => m.centre ?? []).sort((a, b) => a - b),
    ...(e && 'sd' in e ? { sd: sorted(e.sd), band: errorWords(q.err!) } : { sd: null, band: null }),
    notes: [...(e && 'error' in e ? ['its error is not drawn: ' + e.error] : []), ...(range ? ['the Matrix takes its numbers over ' + range.from + ' to ' + range.to + ' nm'] : [])],
  };
}

// The last list, so that reading an RDF's files does not read the whole vault again for each.
let lastList: { path: string; at: number; list: VaultRdfs } | null = null;

/** The list as GET /api/decypher/vault gives it, kept for the files asked for just after. */
export async function listVault(v: VaultView, jobs: Jobs, roots: string[] = []): Promise<VaultRdfs> {
  const list = await vaultRdfs(v, jobs, roots);
  lastList = { path: v.path, at: Date.now(), list };
  return list;
}

/** One file of the vault, if an RDF analysis or the structure of a row with one refers to it; anything else is refused. */
export async function vaultFile(v: VaultView, jobs: Jobs, path: string, roots: string[] = []): Promise<string> {
  const all = lastList && lastList.path === v.path && Date.now() - lastList.at < 60_000 ? lastList.list : await listVault(v, jobs, roots);
  const known = all.projects.some(p => p.rows.some(r => r.structures.some(s => s.file === path) || r.rdfs.some(a => a.curves.some(c => c.file === path))));
  if (!known) throw new HttpError(404, path + ' is not an RDF or a structure of the vault');
  return v.io.backend.readText(path);
}

// ---------- runs already on disk ----------
// RDF runs gmx-cypher wrote before, wherever they are in the allowed folders: each has its record beside its
// outputs, so a run this runner's job list doesn't know (another home, another machine) still opens with its groups.

export interface FoundRun { path: string; stem: string; analysis: string; frames: number | null; groups: number; reference: string | null; structure: string | null; ended: string | null }

const isRecord = (r: Partial<RunRecord> | null): r is RunRecord => !!r && r.format === 'gmx-cypher run' && Array.isArray(r.groups) && Array.isArray(r.outputs);
const stemOf = (p: string) => (p.split('/').pop() ?? '').replace(/\.run\.json$/, '');

/**
 * Every record of a finished job under `root` (any command since R10a; in the allowed folders, links not followed out of them), newest first; at most
 * `limit` records, and the walk stops after `budget` entries: `more` says a folder further down would find the rest.
 */
export function findRuns(root: string, roots: string[], limit = 400, budget = 50_000): { runs: FoundRun[]; more: boolean; unread: string[] } {
  const start = inside(root, roots), runs: FoundRun[] = [], unread: string[] = [];
  let more = false, seen = 0;
  const walk = (dir: string, depth: number) => {
    if (depth > 10 || more) return;
    let names: string[];
    try { names = readdirSync(dir).sort((a, b) => a.localeCompare(b)); } catch { unread.push(dir); return; }
    for (const name of names) {
      if (++seen > budget) { more = true; return; }
      if (name.startsWith('.')) continue;
      const p = join(dir, name), r = real(p);
      if (!r || !roots.map(real).some(x => x && within(r, x))) continue;
      const st = statSync(r, { throwIfNoEntry: false });
      if (st?.isDirectory()) { walk(p, depth + 1); continue; }
      if (!st?.isFile() || !name.endsWith('.run.json') || st.size > 4 << 20) continue;
      const rec = recordAt(r, false);
      if (!isRecord(rec) || !recordComplete(rec) || !mainXvg(rec.outputs, stemOf(r))) continue;
      if (runs.length >= limit) { more = true; return; }
      const ref = rec.groups.find(g => g.role === 'reference');
      runs.push({ path: r, stem: name.slice(0, -'.run.json'.length), analysis: rec.analysis ?? 'rdf', frames: rec.frames?.analysed ?? null, groups: rec.groups.length, reference: ref?.name ?? null, structure: rec.inputs?.structure?.path ?? null, ended: rec.ended ?? null });
    }
  };
  walk(start, 0);
  runs.sort((a, b) => (b.ended ?? '').localeCompare(a.ended ?? '') || a.path.localeCompare(b.path));
  return { runs, more, unread };
}

/** A found record and its main file (R10a): the record in the allowed folders, its main .xvg too. */
export function readRun(path: string, roots: string[]): { record: RunRecord; xvg: string; pairs?: string; cn?: string };
/** `recordOnly`: the record alone (a run diff, R13), read even when its files have moved. */
export function readRun(path: string, roots: string[], recordOnly: true): { record: RunRecord };
export function readRun(path: string, roots: string[], recordOnly = false): { record: RunRecord; xvg?: string; pairs?: string; cn?: string } {
  const { path: p } = fileIn(path, roots);
  if (!p.endsWith('.run.json')) throw new HttpError(400, path + ' is not a gmx-cypher run record (.run.json)');
  const rec = recordAt(p, false);
  if (!isRecord(rec)) throw new HttpError(400, path + ' is not a gmx-cypher run record');
  if (!recordComplete(rec)) throw new HttpError(409, path + " is incomplete: its job didn't finish (the record was written when it started)");
  if (recordOnly) return { record: rec };
  const main = mainXvg(rec.outputs, stemOf(p));
  if (!main) throw new HttpError(404, path + ' names no .xvg of its own');
  // What else the record lists and is still there: the selection tool's H-bond pairs (R10c), gmx rdf's -cn (T344); one that is gone is left out.
  const also = (o: RunRecord['outputs'][number] | undefined) => { try { return o && bytesIn(o.path, roots).toString('utf8'); } catch { return undefined; } };
  const pairs = also(rec.analysis === 'hbond' ? rec.outputs.find(o => /_hbonds\.ndx$/.test(o.path)) : undefined), cn = also(rec.outputs.find(o => o.kind === 'cn'));
  return { record: rec, xvg: bytesIn(main, roots).toString('utf8'), ...(pairs != null ? { pairs } : {}), ...(cn != null ? { cn } : {}) };
}
