// gmx wham's windows (R6): found under a folder by a template such as `*/umbrella.tpr`, each run input with its pull
// file beside it. Only the allowed folders are read; a folder that can't be read is named, never a reason to stop.
import { readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { NAMES, plannedWindows } from '../src/lib/build/plan';
import { matchesGlob, naturalCompare, pullFileOf, type FoundWindow } from '../src/lib/wham';
import { readRecord } from './build-run';
import { inside } from './files';
import { HttpError } from './http';

/**
 * What a built system says of a run input of its own (9.us/<n>/ beside a build.json of gmx-cypher's inside the allowed
 * folders): its build plan has no window n (T356), or you left it out of WHAM (8b R4). `plans` holds the systems read already.
 */
function saidOf(tpr: string, roots: string[], plans: Map<string, { has: number[] | null; out: number[] } | null>): { notInPlan?: true; leftOut?: true } {
  const m = /^(.*)\/([^/]+)\/([1-9]\d*)\/[^/]+$/.exec(tpr);
  if (!m || m[2] !== NAMES.us) return {};
  if (!plans.has(m[1])) {
    let rec = null;
    try { rec = readRecord(dirname(inside(join(m[1], 'build.json'), roots))); } catch { /* none, or outside the allowed folders */ }
    plans.set(m[1], rec && { has: plannedWindows(rec.plan), out: rec.whamWithout ?? [] });
  }
  const p = plans.get(m[1]), n = Number(m[3]);
  return { ...(p?.has?.includes(n) === false ? { notInPlan: true } : {}), ...(p?.out.includes(n) ? { leftOut: true } : {}) };
}

/** The windows under `root` whose run inputs match `glob` (a `*` matches within one name), in natural order. */
export function findWindows(root: string, glob: string, pull: 'pullx' | 'pullf', roots: string[], unread: string[] = []): FoundWindow[] {
  const base = inside(root, roots);
  if (!statSync(base).isDirectory()) throw new HttpError(400, root + ' is not a folder');
  const segments = glob.split('/').filter(Boolean);
  if (!segments.length || !/\.tpr$/i.test(segments[segments.length - 1])) throw new HttpError(400, 'the template must end in a .tpr name, e.g. */umbrella.tpr');
  const found: FoundWindow[] = [], plans: Parameters<typeof saidOf>[2] = new Map();
  const walk = (dir: string, rel: string, depth: number) => {
    let names: string[];
    try { names = readdirSync(dir); } catch { unread.push(rel || '.'); return; }
    for (const name of names) {
      if (name.startsWith('.')) continue;
      const r = rel ? rel + '/' + name : name;
      if (!matchesGlob(segments.slice(0, depth + 1).join('/'), r)) continue;
      let path: string;
      // A linked folder or file is followed only inside the allowed folders.
      try { path = inside(join(dir, name), roots); } catch { unread.push(r); continue; }
      const st = statSync(path);
      if (depth < segments.length - 1) { if (st.isDirectory()) walk(path, r, depth + 1); continue; }
      if (!st.isFile()) continue;
      const siblings = (() => { try { return readdirSync(dir); } catch { return []; } })();
      const p = pullFileOf(name, pull, siblings);
      found.push({ rel: r, tpr: path, pull: p ? join(dir, p) : null, ...saidOf(path, roots, plans) });
    }
  };
  walk(base, '', 0);
  return found.sort((a, b) => naturalCompare(a.rel, b.rel));
}
