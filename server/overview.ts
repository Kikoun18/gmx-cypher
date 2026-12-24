// The overview's listing (R2a, T271): the folders a path template takes under a root inside the allowed folders,
// each with the names in it, its stage folders, its walkers' and windows' folders, the PMFs set-up's finished jobs
// wrote there, and whether its build.json is gmx-cypher's. Names only: no file is read but build.json, the run
// records and, of a system without hydrogen masses, the mdp text grompp wrote beside each run input (each a file inside the allowed folders, at most 4 MB), and nothing is written. Every folder read counts
// toward the limit, so a large tree answers.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parsePath } from '../../matrix/src/lib/seq';
import { longRuns } from '../src/lib/build/mdp';
import { lastFrame } from '../src/lib/build/pmf';
import { OVERVIEW_MAX, overviewTemplateProblem, type FoundPmf, type ListedFolder, type OverviewListing } from '../src/lib/build/overview';
import { NAMES, plannedWindows, variantKey, variantOf } from '../src/lib/build/plan';
import { methodKind } from '../src/lib/displayName';
import { STEP_FOLDER } from '../src/lib/build/qq';
import { recordOf } from './build-run';
import { inside, real, within } from './files';
import { HttpError } from './http';

/** Folders read at most, and the largest build.json or run record read, so a root with a large tree under it answers. */
const MAX_FOLDERS = 50_000, MAX_READ = 4 * 1024 * 1024;
const STAGE_FOLDERS = Object.values(STEP_FOLDER).filter(Boolean);
const PARTS = [NAMES.walkers, NAMES.us] as string[];

interface Named { name: string; path: string; dir: boolean; file: boolean }

export function listOverview(rootPath: string, template: string, roots: string[], limits: { folders?: number; systems?: number } = {}): OverviewListing {
  const problem = overviewTemplateProblem(template);
  if (problem) throw new HttpError(400, problem);
  const maxFolders = limits.folders ?? MAX_FOLDERS, maxSystems = limits.systems ?? OVERVIEW_MAX;
  const root = inside(rootPath, roots), allowed = roots.map(real).filter(r => r !== null);
  const segs = template.trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '').split('/'), t = segs.join('/');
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
  // One more folder read; false once the limit is passed, and the listing then stops.
  const look = () => { if (++looked > maxFolders) more = true; return !more; };
  // A file's text when it is a file of at most MAX_READ (a link already checked by names); null, said, when not.
  const text = (e: Named): string | null => {
    try {
      const st = statSync(e.path);
      if (!st.isFile()) return null;
      if (st.size > MAX_READ) { unread.push(at(e.path) + ': over 4 MB, not read'); return null; }
      return readFileSync(e.path, 'utf8');
    } catch { return null; }
  };
  const walk = (d: string, level: number) => {
    if (more || !look()) return;
    if (level === segs.length) {
      const rel = at(d), m = parsePath(rel, t), r = real(d);
      if (!m.matched || !m.fields.group || !m.fields.col || !m.fields.seq || !r || seen.has(r)) return;
      if (folders.length >= maxSystems) { more = true; return; }
      seen.add(r);
      const f = folderOf(d, rel, m.fields.group, m.fields.col, m.fields.seq);
      // A system cut short by the limit is left out rather than shown with stages it was not read for.
      if (f && !more) folders.push(f);
      return;
    }
    // A literal folder in the template: only that one is walked.
    const seg = segs[level], literal = !seg.includes('{') && !seg.includes('*');
    for (const e of names(d)) if (e.dir && (!literal || e.name === seg)) walk(e.path, level + 1);
  };
  const folderOf = (d: string, rel: string, method: string, saccharide: string, sequence: string): ListedFolder | null => {
    const here = names(d), stages: ListedFolder['stages'] = {}, parts: ListedFolder['parts'] = {}, pmfs: FoundPmf[] = [];
    for (const e of here) {
      if (!e.dir || !STAGE_FOLDERS.includes(e.name)) continue;
      if (!look()) return null;
      const listed = names(e.path, false);
      stages[e.name] = listed.filter(x => x.file).map(x => x.name);
      pmfs.push(...pmfsIn(listed, e.name));
      if (!PARTS.includes(e.name)) continue;
      parts[e.name] = {};
      for (const n of listed) if (n.dir && /^[1-9]\d*$/.test(n.name)) {
        if (!look()) return null;
        const inPart = names(n.path, false);
        parts[e.name][n.name] = inPart.filter(x => x.file).map(x => x.name);
        pmfs.push(...pmfsIn(inPart, e.name + '/' + n.name));
      }
    }
    // build.json only as names listed it: a file, through no link out of the allowed folders, and not too large.
    const own = here.find(e => e.name === 'build.json' && e.file), body = own ? text(own) : null, rec = body != null ? recordOf(body, d) : null;
    const written = [...Object.entries(stages), ...Object.entries(parts).flatMap(([p, of]) => Object.entries(of).map(([n, f]) => [p + '/' + n, f] as const))].flatMap(([at, f]) => f.map(n => at + '/' + n));
    return {
      rel, method, saccharide, sequence, long: rec ? longRuns(rec.steps, written, f => text({ name: '', path: join(d, f), dir: false, file: true })) : [], plan: rec ? rec.plan.stages.filter(s => s.on).map(s => s.id) : null, windows: rec ? plannedWindows(rec.plan) : null, variant: rec && variantKey(variantOf(rec.system)),
      files: here.filter(e => e.file).map(e => e.name), stages, parts, pmfs: pmfs.sort((a, b) => a.path.localeCompare(b.path)),
    };
  };
  // The PMFs of set-up's finished AWH and WHAM jobs in a folder's awh/ and wham/ (those listed in it): the AWH job's
  // last frame, WHAM's profile. A record that cannot be read as one is named, and the others still count.
  const pmfsIn = (listed: Named[], relDir: string): FoundPmf[] => listed.filter(x => x.dir && (x.name === 'awh' || x.name === 'wham')).flatMap(sub => {
    if (!look()) return [];
    return names(sub.path, false).filter(e => e.file && e.name.endsWith('.run.json')).slice(0, 100).flatMap(e => {
      const body = text(e);
      if (body == null) return [];
      try {
        const r = JSON.parse(body);
        if (r?.format !== 'gmx-cypher run' || r.status !== 'done' || r.complete === false || !Array.isArray(r.outputs)) return [];
        const name = sub.name === 'awh' && r.analysis === 'awh' ? lastFrame(r)?.name
          : sub.name === 'wham' && r.analysis === 'wham' ? String(r.outputs.find((o: { path?: unknown } | null) => String(o?.path).endsWith('_profile.xvg'))?.path ?? '').split('/').pop() : null;
        if (!name) return [];
        const dir = relDir + '/' + sub.name + '/';
        return [{ kind: methodKind(r.analysis, dir), path: dir + name, record: dir + e.name, job: String(r.job), ended: r.ended ? String(r.ended) : null }];
      } catch {
        unread.push(at(e.path) + ': not a record gmx-cypher can read');
        return [];
      }
    });
  });
  walk(root, 0);
  folders.sort((a, b) => a.rel.localeCompare(b.rel));
  return { root, template: t, at: root.split('/').pop() || root, folders, unread, more };
}
