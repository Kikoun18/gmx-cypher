// A test vault that sets are sent to, and the Matrix's own code reading and attaching them, step by step as its upload
// dialog does (matrix/test/set.test.ts): the project reads its folder, the set is opened, planned, saved, and read again.
import { NodeBackend } from '../../matrix/scripts/node-backend';
import { getKinds } from '../../matrix/src/lib/methods';
import { addBatch, addColumn, blankUploadForm, getAnalyses, getCols, planBatch, SLOTS, updateRun } from '../../matrix/src/lib/seq';
import { formOfSet, openSet, originalsOf } from '../../matrix/src/lib/set';
import { addSetup, setupRuns, setupTarget } from '../../matrix/src/lib/setup';
import { setFolders } from '../../matrix/src/lib/storage/path';
import type { FeMethod, Settings } from '../../matrix/src/lib/types';
import { fixture, newVault, reopen, withPmf } from '../../matrix/test/helpers';
import { openVault, openProject } from '../server/vault';
import { tmp } from './helpers';

export const PATHS = '{method}/{column}/{name}/{*}/{*}';
/** A vault whose project has the row HHHHHHHH of hmr+fast+6 with one PMF without a method, run 1 on O111. */
export async function setVault({ pathPattern = PATHS, kinds }: { pathPattern?: string; kinds?: FeMethod[] } = {}) {
  const dir = tmp('vault'), { svc, vault } = await newVault(new NodeBackend(dir)), c = addColumn(svc.store, 'o111', 'O111 core');
  const a = withPmf(c.store, { name: 'HHHHHHHH', col: c.col.k, file: 'pmf.xvg', bytes: fixture('hmrfast6_ha_a_t200000.xvg'), group: 'hmr+fast+6' });
  svc.commit({ ...a.store, settings: { ...a.store.settings, pathPattern, ...(kinds ? { kinds } : {}) } }, a.uploads);
  // The project first: its look at the folder 1.5 s after a change would else write .matrix/cache/ later on.
  await svc.close(); await vault.close();
  return { dir, v: await openVault(dir), project: async () => { const v = await openVault(dir); return openProject(v, svc.state.project.id); } };
}

/** The sets the Matrix finds in the inbox, and `one` attached: its plan, the run it became, and each of its files by SHA-256. */
export async function attached(dir: string, one: string) {
  const r = await reopen(new NodeBackend(dir)), s = r.svc, sets = setFolders(s.report.untracked).map(f => f.dir.split('/').pop());
  const st = s.state.settings as Settings, set = await openSet(s.state.project.dir + '/_inbox/' + one, async p => (await s.adoptUntracked(p)).upload.blob, getKinds(st));
  const form = blankUploadForm(st, getCols(s.store), await formOfSet(set, s.store, await s.sameContent(), s.filesWith())), plan = planBatch(s.store, form, getAnalyses(st), st);
  const said = plan.map(p => ({ ok: p.ok, row: p.name, group: p.group, col: p.col.label, colNew: p.colNew, run: SLOTS.indexOf(p.run) + 1, type: p.ana.k, sameAs: p.sameAs }));
  if (!said[0].ok) { await r.vault.close(); return { sets, plan: said } as never; }
  const batch = addBatch(s.store, form, plan), t = setupTarget(setupRuns(batch.store, form, plan), form)!, added = addSetup(t.run, form.setup!, false);
  s.commit(updateRun(batch.store, t.row.id, t.run.id, { setup: added.setup, set: added.set }), new Map([...added.uploads, ...originalsOf(form, plan)]));
  await s.close(); await r.vault.close();
  const again = await reopen(new NodeBackend(dir)), row = again.svc.store.seqs.find(q => q.runs.some(x => x.id === t.run.id))!, run = row.runs.find(x => x.id === t.run.id)!;
  const files = [...again.svc.state.rows.values()].flatMap(q => q.files), name = new Map(files.map(f => [f.id, f])), hist = row.extras.filter(e => e.type === 'hist' && e.sacch === run.sacch && e.run === run.run);
  await again.vault.close();
  return {
    sets, plan: said, run, sampling: hist.map(e => e.sampling),
    files: new Map([run.src!.fileId, run.err?.file, ...hist.flatMap(e => e.curves.map(c => c.src?.fileId)), ...(run.setup ?? []).map(f => f.file)].flatMap(id => (id && name.get(id) ? [[name.get(id)!.name, name.get(id)!.sha256] as const] : []))),
  };
}
