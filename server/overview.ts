// The overview's listing (R2a, T271): the folders a path template takes under a root inside the allowed folders,
// each with the names in it, its stage folders, its walkers' and windows' folders, the PMFs set-up's finished jobs
// wrote there, and whether its build.json is gmx-cypher's. Names only: no file is read but build.json and the run
// records, and nothing is written.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parsePath } from '../../matrix/src/lib/seq';
import { lastFrame } from '../src/lib/build/pmf';
import { OVERVIEW_MAX, overviewTemplateProblem, type FoundPmf, type ListedFolder, type OverviewListing } from '../src/lib/build/overview';
import { NAMES } from '../src/lib/build/plan';
import { STEP_FOLDER } from '../src/lib/build/qq';
import { readRecord } from './build-run';
import { inside, real, within } from './files';
import { HttpError } from './http';

/** Folders looked into at most, so a root with a large tree under it answers. */
const MAX_FOLDERS = 50_000;
const STAGE_FOLDERS = Object.values(STEP_FOLDER).filter(Boolean);
const PARTS = [NAMES.walkers, NAMES.us] as string[];

interface Named { name: string; path: string; dir: boolean; file: boolean }

export function listOverview(rootPath: string, template: string, roots: string[]): OverviewListing {
  const problem = overviewTemplateProblem(template);
  if (problem) throw new HttpError(400, problem);
  const root = inside(rootPath, roots), allowed = roots.map(real).filter(r => r !== null);
  const segs = template.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '').split('/'), t = segs.join('/');
  const unread: string[] = [], folders: ListedFolder[] = [], seen = new Set<string>();
  let looked = 0, more = false;
  const at = (p: string) => relative(root, p).split('\\').join('/') || '.';
  // A folder's entries, dot names left out; a link is followed only inside the allowed folders, and what is not is said.
  const names = (d: string, say = true): Named[] => {
    let entries;
    try { entries = readdirSync(d, { withFileTypes: true }); } catch (e) { if (say) unread.push(at(d) + ': ' + ((e as NodeJS.ErrnoException).code === 'EACCES' ? 'not readable' : (e as Error).message)); return []; }
    return entries.filter(e => !e.name.startsWith('.')).flatMap(e => {
      const p = join(d, e.name);
      if (!e.isSymbolicLink()) return [{ name: e.name, path: p, dir: e.isDirectory(), file: e.isFile() }];
      const r = real(p);
      if (!r) { if (say) unread.push(at(p) + ': a link to nothing'); return []; }
      if (!allowed.some(a => within(r, a))) { if (say) unread.push(at(p) + ': a link out of the allowed folders'); return []; }
      const st = statSync(r);
      return [{ name: e.name, path: p, dir: st.isDirectory(), file: st.isFile() }];
    }).sort((a, b) => a.name.localeCompare(b.name));
  };
  const files = (d: string) => names(d, false).filter(e => e.file).map(e => e.name);
  const walk = (d: string, level: number) => {
    if (more) return;
    if (++looked > MAX_FOLDERS) { more = true; return; }
    if (level === segs.length) {
      const rel = at(d), m = parsePath(rel, t), r = real(d);
      if (!m.matched || !m.fields.group || !m.fields.col || !m.fields.seq || !r || seen.has(r)) return;
      if (folders.length >= OVERVIEW_MAX) { more = true; return; }
      seen.add(r);
      folders.push(folderOf(d, rel, m.fields.group, m.fields.col, m.fields.seq));
      return;
    }
    // A literal folder in the template: only that one is walked.
    const seg = segs[level], literal = !seg.includes('{') && !seg.includes('*');
    for (const e of names(d)) if (e.dir && (!literal || e.name === seg)) walk(e.path, level + 1);
  };
  const folderOf = (d: string, rel: string, method: string, saccharide: string, sequence: string): ListedFolder => {
    const here = names(d), stages: ListedFolder['stages'] = {}, parts: ListedFolder['parts'] = {}, pmfs: FoundPmf[] = [];
    for (const e of here) {
      if (!e.dir || !STAGE_FOLDERS.includes(e.name)) continue;
      const listed = names(e.path, false);
      stages[e.name] = listed.filter(x => x.file).map(x => x.name);
      pmfs.push(...pmfsIn(e.path, e.name, e.name));
      if (!PARTS.includes(e.name)) continue;
      parts[e.name] = {};
      for (const n of listed) if (n.dir && /^[1-9]\d*$/.test(n.name)) {
        parts[e.name][n.name] = files(n.path);
        pmfs.push(...pmfsIn(n.path, e.name, e.name + '/' + n.name));
      }
    }
    const rec = readRecord(d);
    return {
      rel, method, saccharide, sequence, plan: rec ? rec.plan.stages.filter(s => s.on).map(s => s.id) : null,
      files: here.filter(e => e.file).map(e => e.name), stages, parts, pmfs: pmfs.sort((a, b) => a.path.localeCompare(b.path)),
    };
  };
  // The PMFs of set-up's finished AWH and WHAM jobs in a folder's awh/ and wham/: the AWH job's last frame, WHAM's profile.
  const pmfsIn = (d: string, stage: string, relDir: string): FoundPmf[] => ['awh', 'wham'].flatMap(sub => {
    const out = join(d, sub);
    return names(out, false).filter(e => e.file && e.name.endsWith('.run.json')).slice(0, 100).flatMap(e => {
      let r;
      try { r = JSON.parse(readFileSync(e.path, 'utf8')); } catch { return []; }
      if (r?.format !== 'gmx-cypher run' || r.status !== 'done' || r.complete === false || !Array.isArray(r.outputs)) return [];
      const name = sub === 'awh' && r.analysis === 'awh' ? lastFrame(r)?.name
        : sub === 'wham' && r.analysis === 'wham' ? String(r.outputs.find((o: { path?: unknown }) => String(o.path).endsWith('_profile.xvg'))?.path ?? '').split('/').pop() : null;
      if (!name) return [];
      const kind: FoundPmf['kind'] = r.analysis === 'wham' ? 'wham' : stage === NAMES.walkers ? 'multiwalker awh' : 'awh';
      return [{ kind, path: relDir + '/' + sub + '/' + name, job: String(r.job), ended: r.ended ? String(r.ended) : null }];
    });
  });
  walk(root, 0);
  folders.sort((a, b) => a.rel.localeCompare(b.rel));
  return { root, template: t, at: root.split('/').pop() || root, folders, unread, more };
}
