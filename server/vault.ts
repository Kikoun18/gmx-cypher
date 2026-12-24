// The vault reader (R6a, T32): the Matrix's own code reads the vault through a backend whose every write
// throws, so gmx-cypher cannot change it. Vault.open and ProjectService.open write (a lock, the index, an
// upgrade), so only their read steps are repeated here, each with the Matrix's functions.

import { realpathSync } from 'node:fs';
import { NodeBackend } from '../../matrix/scripts/node-backend';
import { getKinds, kindText } from '../../matrix/src/lib/methods';
import { addBatch, blankUploadForm, DEFAULT_ANALYSES, DEFAULT_SETTINGS, getAnalyses, getCols, planBatch, seqKey, SLOTS } from '../../matrix/src/lib/seq';
import { formOfSet, openSet, type FreeEnergySet, type OpenSet } from '../../matrix/src/lib/set';
import { StorageError, type StorageBackend } from '../../matrix/src/lib/storage/backend/types';
import { VaultIO } from '../../matrix/src/lib/storage/io';
import { APP_ID, compatibility, readManifest } from '../../matrix/src/lib/storage/manifest';
import { SCHEMA_VERSION } from '../../matrix/src/lib/storage/records';
import { storeFrom, type DerivedData, type ProjectState } from '../../matrix/src/lib/storage/model';
import { join, recordPaths, vaultPaths } from '../../matrix/src/lib/storage/path';
import { ProjectService } from '../../matrix/src/lib/storage/project';
import type { ColumnRecord, PageRecord, ProjectRecord, RowRecord } from '../../matrix/src/lib/storage/records';
import { readSettings } from '../../matrix/src/lib/storage/settings';
import type { AnalysisType, Store } from '../../matrix/src/lib/types';
import { HttpError } from './http';
import type { SetLanding } from '../src/lib/feSet';
import { landed, landing, mismatch, settingsOf, nameFromPattern, type Fields } from '../src/lib/landing';

/** Reads go to the Matrix's NodeBackend; every write throws. */
export class ReadOnlyBackend implements StorageBackend {
  readonly label: string;
  private readonly inner: StorageBackend;
  constructor(inner: StorageBackend) { this.inner = inner; this.label = inner.label; }
  stat(p: string) { return this.inner.stat(p); }
  list(p: string) { return this.inner.list(p); }
  readBytes(p: string) { return this.inner.readBytes(p); }
  readText(p: string) { return this.inner.readText(p); }
  readBlob(p: string) { return this.inner.readBlob(p); }
  private refuse(p: string): Promise<never> { return Promise.reject(new StorageError('read-only', p, 'gmx-cypher never writes to the vault: ' + p)); }
  writeBytes(p: string, _data?: Blob | Uint8Array) { return this.refuse(p); }
  writeText(p: string, _text?: string) { return this.refuse(p); }
  mkdir(p: string) { return this.refuse(p); }
  move(p: string, _to?: string) { return this.refuse(p); }
  remove(p: string, _opts?: { recursive?: boolean }) { return this.refuse(p); }
}

export interface VaultView { path: string; io: VaultIO; schema: number; compat: 'ok' | 'upgrade' }

/** Schemas 1 to the current one, 4 with batch 3 (T32, T142): the Matrix upgrades older ones itself when it opens them. */
export async function openVault(path: string): Promise<VaultView> {
  const root = realpathSync(path), io = new VaultIO(new ReadOnlyBackend(new NodeBackend(root)));
  io.readOnly = true;
  const m = await readManifest(io).catch(() => null);
  if (!m) throw new Error(path + ' is not a Matrix vault (no .matrix/manifest.json)');
  const compat = m.app === APP_ID ? compatibility(m) : 'foreign';
  if (compat === 'foreign') throw new Error(path + ' is not a Matrix vault (its manifest names ' + (m.app || '?') + ' / ' + (m.format || '?') + ')');
  if (compat === 'newer') throw new Error(path + ' was made by a newer version of the Matrix (schema ' + m.schemaVersion + '); gmx-cypher reads schemas 1–' + SCHEMA_VERSION);
  return { path: root, io, schema: m.schemaVersion, compat };
}

/** The projects in workspace order, as Vault.listProjects lists them. */
export async function listProjects(v: VaultView): Promise<ProjectRecord[]> {
  const b = v.io.backend;
  if (!(await b.stat(vaultPaths.records))) return [];
  const all = new Map<string, ProjectRecord>();
  for (const e of await b.list(vaultPaths.records)) {
    if (e.kind !== 'dir') continue;
    const p = await v.io.readJson<ProjectRecord>(join(vaultPaths.records, e.name, 'project.json')).catch(() => null);
    if (p?.id) all.set(p.id, p);
  }
  const order = ((await v.io.readJson<{ projectOrder: string[] }>(vaultPaths.workspace).catch(() => null))?.projectOrder) || [];
  return [...order.filter(id => all.has(id)).map(id => all.get(id)!), ...[...all.values()].filter(p => !order.includes(p.id)).sort((a, c) => a.created.localeCompare(c.created))];
}

const noData = (): DerivedData => ({ pmf: new Map(), curves: new Map(), sd: new Map(), missing: new Set() });
/** As ProjectService's normRow: older rows may lack lists and maps. */
function normRow(r: RowRecord) {
  r.dirs = r.dirs || { row: null, cells: {} };
  r.dirs.cells = r.dirs.cells || {};
  r.notes = r.notes || { cells: {} };
  for (const k of ['runs', 'analyses', 'structures', 'files'] as const) if (!Array.isArray(r[k])) (r as unknown as Record<string, unknown[]>)[k] = [];
  r.literature = r.literature || {};
  r.visibility = r.visibility || {};
}

/** The Matrix's service on a project as read here, for its rules and its readers: not opened, since opening writes. */
export const serviceOf = (v: VaultView, state: ProjectState, pid: string) => Object.create(ProjectService.prototype, Object.fromEntries(Object.entries({ state, io: v.io, pid, data: noData(), report: { warnings: [] } }).map(([k, value]) => [k, { value }]))) as ProjectService;

/** One project's records and settings, and its Store by storeFrom (curves are not read: the landing preview needs none). */
export async function readProject(v: VaultView, pid: string): Promise<{ state: ProjectState; store: Store }> {
  const project = await v.io.readJson<ProjectRecord>(recordPaths.project(pid));
  if (!project) throw new Error('no project ' + pid + ' in ' + v.path);
  const read = async <T extends { id: string }>(dir: string) => {
    const m = new Map<string, T>();
    if (!(await v.io.backend.stat(dir))) return m;
    for (const e of await v.io.backend.list(dir)) if (e.kind === 'file' && e.name.endsWith('.json')) {
      const r = await v.io.readJson<T>(join(dir, e.name)).catch(() => null);
      if (r?.id) m.set(r.id, r);
    }
    return m;
  };
  const rows = await read<RowRecord>(recordPaths.rows(pid));
  rows.forEach(normRow);
  const st = await readSettings(v.io, pid);
  const state: ProjectState = {
    project: { ...project, imports: project.imports || [] }, columns: await read<ColumnRecord>(recordPaths.columns(pid)), pages: await read<PageRecord>(recordPaths.pages(pid)),
    rows, settings: st.settings, ignored: st.ignored, notes: new Map(), unreadable: new Set(),
  };
  return { state, store: storeFrom(state, noData()) };
}

export interface ProjectSummary {
  id: string; name: string; dir: string;
  columns: { k: string; label: string }[];
  rows: { id: string; name: string; seq: string; group: string; runs: Record<string, string[]>; analyses: Record<string, { type: string; slot: string }[]> }[];
  settings: { pattern: string; pathPattern: string; analyses: AnalysisType[] };
}

/** What the GUI shows of a project: columns, rows with their runs and analyses per column, the patterns and analysis types. */
export function projectSummary({ state, store }: { state: ProjectState; store: Store }): ProjectSummary {
  const s = state.settings;
  return {
    id: state.project.id, name: state.project.name, dir: state.project.dir,
    columns: store.cols.map(c => ({ k: c.k, label: c.label })),
    rows: store.seqs.map(q => {
      const runs: Record<string, string[]> = {}, analyses: Record<string, { type: string; slot: string }[]> = {};
      for (const r of q.runs) (runs[r.sacch] ||= []).push(r.run);
      for (const e of q.extras) (analyses[e.sacch] ||= []).push({ type: e.type, slot: e.run });
      for (const k of Object.keys(runs)) runs[k].sort();
      return { id: q.id, name: q.name, seq: q.seq, group: q.group, runs, analyses };
    }),
    settings: { pattern: s.pattern ?? DEFAULT_SETTINGS.pattern, pathPattern: s.pathPattern ?? DEFAULT_SETTINGS.pathPattern, analyses: s.analyses ?? DEFAULT_ANALYSES },
  };
}

/** A project of the vault with its records, its settings, and its folder pattern and columns, which name a system (R3c); refused when it isn't there. */
export async function openProject(v: VaultView, pid: string) {
  if (!(await listProjects(v)).some(p => p.id === pid)) throw new HttpError(404, 'no project ' + pid + ' in the vault');
  const read = await readProject(v, pid), { id, name, dir, columns, settings } = projectSummary(read);
  return { ...read, settings: read.state.settings, project: { id, name, dir }, naming: { project: id, name, pathPattern: settings.pathPattern, columns } };
}

/**
 * The send dialog's preview (R6b): fields as the folder pattern reads them from the result's header (unless
 * typed), the file name from the project's pattern (T34, unless typed), and where planBatch puts that name.
 */
export async function landingFor(v: VaultView, pid: string, xvg: { name: string; text: string; lastTime: number | null }, req: { fields?: Fields; name?: string }) {
  const read = await readProject(v, pid), { pattern, pathPattern } = projectSummary(read).settings;
  const first = landing(read.store, xvg.name, xvg.text);
  const fields: Fields = req.fields ?? { name: first.row, col: first.col.label, group: first.group, run: first.run, time: xvg.lastTime == null ? '' : String(Math.round(xvg.lastTime)) };
  // {analysis} is what the Matrix reads the file as (rdf, energy, pmf…), so the name agrees with the file (review finding 3).
  const made = nameFromPattern(pattern, { ...fields, ana: first.type.k || 'rdf' }), name = req.name?.trim() || made.name;
  const preview = landing(read.store, name, xvg.text);
  return {
    project: { id: read.state.project.id, name: read.state.project.name, dir: read.state.project.dir }, pattern, pathPattern,
    fields, from: first.from, name, missing: req.name?.trim() ? [] : made.missing, preview, reasons: mismatch(preview, fields),
  };
}

/** Where the Matrix puts a set, by its own reader, planner and comparison with what the project has, on the files as they would be written; or why it can't take it, in its words. */
export async function setLanding(v: VaultView, { state, store, project }: Pick<Awaited<ReturnType<typeof openProject>>, 'state' | 'store' | 'project'>, set: FreeEnergySet, files: Map<string, Buffer>): Promise<{ lands: SetLanding | null; refused: string | null }> {
  const st = settingsOf(store), svc = serviceOf(v, state, project.id), has = svc.filesWith();
  let open: OpenSet;
  try { open = await openSet('set', async p => new Blob([new Uint8Array(files.get(p.slice(4))!)]), getKinds(st)); } catch (e) { return { lands: null, refused: (e as Error).message }; }
  const form = blankUploadForm(st, getCols(store), await formOfSet(open, store, await svc.sameContent(), has)), plan = planBatch(store, form, getAnalyses(st), st), [p] = plan, all = plan.map(x => landed(store, x));
  const { row, rowNew, twin, seq, group, col, run } = all[0], mdps = set.files.filter(f => ['mdp', 'mdout', 'other'].includes(f.role)), had = mdps.filter(f => has(f.sha256).length);
  const same = [...form.files, ...(form.set?.error ? [form.set.error.file] : [])].flatMap(f => (f.sameAs ? [f.file + ': ' + f.sameAs[0].toLowerCase() + f.sameAs.slice(1).replace(' (' + f.file + ')', '')] : []));
  const there = (store.seqs.find(s => seqKey(s.name, s.seq, s.group) === seqKey(p.name, p.seq, p.group))?.runs ?? []).filter(r => r.sacch === p.col.k).sort((a, b) => SLOTS.indexOf(a.run) - SLOTS.indexOf(b.run));
  // What the cell gives it and those after it, by the Matrix's own planner on the project as each would leave it; a PMF that is there already counts as if ticked there.
  const runs: number[] = [], each = { ...form, include: Object.fromEntries(form.files.map(f => [f.id, true])) };
  for (let s = store; runs.length < SLOTS.length;) { const next = planBatch(s, each, getAnalyses(st), st); if (!next[0].ok) break; runs.push(SLOTS.indexOf(next[0].run) + 1); s = addBatch(s, each, next).store; }
  return { refused: null, lands: {
    runs, ok: plan.every(x => x.ok), row, rowNew, twin, seq, group, col, run, problems: [...new Set(all.flatMap(l => l.problems))], types: all.map(l => l.type.label),
    same: [...same, ...(had.length ? [had.length + ' of its ' + mdps.length + ' mdp files'] : [])], there: there.map(r => 'run ' + (SLOTS.indexOf(r.run) + 1) + ' ' + kindText(r, st).replace(' · not set', ' (its method is not set)')),
  } };
}
