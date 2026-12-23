// The *check* (R2b, T272): the chosen systems' run inputs read by `gmx dump -s` (stopped at natoms, as set-up reads
// them), four at a time, and the report written once to <base>/logs/check_<YYYYMMDD_HHMM>.log; a name taken gets _2,
// _3. How far each run got comes from the end of its .log (L1), with no program. Nothing else is written, and nothing in a system's folder. Where the report goes is checked before any run input
// is read, and one check takes at most CHECK_MAX run inputs.

import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { overviewRows, type OverviewListing } from '../src/lib/build/overview';
import { checkFindings, checkReport, inputsOf, LOG_TAIL, logEnd, type CheckedInput, type CheckedSystem, type Reached } from '../src/lib/build/syscheck';
import { parseDump } from '../src/lib/gmxText';
import { tail } from './build-check';
import { linkIn } from './build-run';
import { dumpText } from './check';
import { inside } from './files';
import type { GmxState } from './gmx';
import { HttpError } from './http';

/** Run inputs one check reads at most: about 100 systems of 20 stages, walkers and windows. */
export const CHECK_MAX = 2000;

/** The end of a run's .log, at most its last LOG_TAIL bytes. */
function endOf(path: string, roots: string[]): Reached {
  try {
    const text = tail(inside(path, roots), LOG_TAIL);
    return text == null ? { error: 'not readable' } : logEnd(text);
  } catch (e) { return { error: (e as Error).message }; }
}

const two = (n: number) => String(n).padStart(2, '0');

export async function checkSystems(gmx: GmxState, base: string, listing: OverviewListing, rels: string[], roots: string[], now = new Date(), max = CHECK_MAX): Promise<{ log: string; systems: CheckedSystem[] }> {
  const chosen = new Set(rels), rows = overviewRows(listing).rows.filter(r => chosen.has(r.rel));
  const todo = rows.map(r => ({ row: r, inputs: inputsOf(listing.folders.find(f => f.rel === r.rel)!, r).map(i => ({ ...i, dump: null }) as CheckedInput) }));
  const all = todo.flatMap(t => t.inputs.filter(i => i.tpr).map(i => ({ i, path: join(listing.root, t.row.rel, i.tpr!) })));
  if (all.length > max) throw new HttpError(400, all.length + ' run inputs in one check: at most ' + max + '; untick some systems in the grid');
  // Where the report goes, before any run input is read.
  const dir = join(base, 'logs'), link = linkIn(base, dir);
  if (link) throw new HttpError(409, link + ' is a link: nothing is written through it');
  let kind = null;
  try { kind = statSync(dir); } catch { /* not there yet: made below */ }
  if (kind && !kind.isDirectory()) throw new HttpError(409, 'logs in the base folder is not a folder: the report has nowhere to go');
  for (let k = 0; k < all.length; k += 4) {
    await Promise.all(all.slice(k, k + 4).map(async ({ i, path }) => {
      try {
        const real = inside(path, roots), d = parseDump(await dumpText(gmx, real, dirname(real)));
        if (d.natoms == null) i.error = 'nothing read'; else i.dump = d;
      } catch (e) { i.error = (e as Error).message; }
    }));
  }
  // How far each run got (L1): the end of its .log, inside the allowed folders as the listing found it.
  for (const t of todo) for (const i of t.inputs) if (i.log) i.reached = endOf(join(listing.root, t.row.rel, i.log), roots);
  const systems = todo.map(t => ({ rel: t.row.rel, origin: t.row.origin, inputs: t.inputs, findings: checkFindings(t.row, t.inputs) }));
  const d = now, day = d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()), hm = two(d.getHours()) + ':' + two(d.getMinutes());
  const text = checkReport({ day, hm, gmx: gmx.version ?? 'unknown', root: listing.root, template: listing.template, systems });
  mkdirSync(dir, { recursive: true });
  const stamp = day.replaceAll('-', '') + '_' + hm.replace(':', '');
  for (let k = 1; ; k++) {
    const name = 'check_' + stamp + (k > 1 ? '_' + k : '') + '.log';
    try { writeFileSync(join(dir, name), text, { flag: 'wx' }); return { log: 'logs/' + name, systems }; } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e; }
  }
}
