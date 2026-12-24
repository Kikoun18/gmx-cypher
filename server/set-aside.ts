// What goes along when a folder is set aside, and the renames that do it (8b, 8c). Nothing is copied or deleted: a
// folder that is empty after its files moved is the only thing taken away.

import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmdirSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import type { StageId } from '../src/lib/build/plan';
import { STEP_FOLDER } from '../src/lib/build/qq';
import type { Step } from '../src/lib/build/steps';

/** The files in a folder that are an analysis's: its record (*.run.json) and what that names; while it runs, the plots called like it. */
export function resultFiles(dir: string): Set<string> {
  const names = readdirSync(dir);
  return new Set(names.filter(n => n.endsWith('.run.json')).flatMap(n => {
    let of: string[] = [];
    try { of = JSON.parse(readFileSync(join(dir, n), 'utf8')).outputs.map((o: { path: string }) => basename(o.path)); } catch { /* not a record that can be read */ }
    return [n, ...(of.length ? of : names.filter(x => x.startsWith(n.slice(0, -'.run.json'.length)) && /\.(xvg|ndx|dat)$/.test(x)))];
  }));
}

/**
 * What goes along with a folder, as paths below it ('' for all of it): everything but the results in it (T409). A
 * result's folder, one with an analysis's record and no run input, stays whole; beside a run only the result's files do.
 */
export function goes(dir: string, run = true): string[] {
  const list = readdirSync(dir, { withFileTypes: true }), stay = resultFiles(dir);
  if (stay.size && !run && !list.some(e => e.name.endsWith('.tpr'))) return [];
  const go = list.map(e => (stay.has(e.name) ? [] : e.isDirectory() ? goes(join(dir, e.name), false).map(p => join(e.name, p)) : [e.name]));
  return go.every((g, i) => g.length === 1 && g[0] === list[i].name) ? [''] : go.flat();
}
/** The files at some of a folder's paths, and their bytes; and how many results there are in the folder. */
export function weigh(dir: string, paths: string[]): { files: number; size: number } {
  const all = paths.flatMap(p => { const at = join(dir, p); return statSync(at).isDirectory() ? readdirSync(at, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => join(e.parentPath, e.name)) : [at]; });
  return { files: all.length, size: all.reduce((n, f) => n + statSync(f).size, 0) };
}
export const resultsIn = (dir: string) => readdirSync(dir, { recursive: true }).filter(f => String(f).endsWith('.run.json')).length;

/** Renames, one after the other; a folder goes into one that is there entry by entry. When one fails, those done are taken back. */
export function renameAll(pairs: [from: string, to: string][]) {
  const back: (() => void)[] = [];
  const move = (from: string, to: string) => {
    if (existsSync(to)) {
      if (!lstatSync(from).isDirectory() || !lstatSync(to).isDirectory()) throw new Error(to + ' exists already');
      for (const n of readdirSync(from)) move(join(from, n), join(to, n));
      rmdirSync(from); back.push(() => mkdirSync(from));
      return;
    }
    const made = mkdirSync(dirname(to), { recursive: true });
    if (made) back.push(() => { for (let d = dirname(to); d.length >= made.length; d = dirname(d)) rmdirSync(d); });
    renameSync(from, to); back.push(() => renameSync(to, from));
  };
  try { for (const [from, to] of pairs) move(from, to); }
  catch (e) { for (const undo of back.reverse()) undo(); throw e; }
}
/**
 * What of a stage is set aside, as [where it is in the system's folder, where it is in the stage's own in replaced/]:
 * its folder without its results, and what else its steps wrote; the solution builder's, what its steps from `from` on
 * write. `steps`: the planner's, of every stage.
 */
export function ofStage(root: string, dir: string, steps: Step[], s: { stage: StageId; from?: number }): [string, string][] {
  const folder = STEP_FOLDER[s.stage], wrote = new Set(steps.filter(x => x.stage === s.stage).slice((s.from ?? 1) - 1).flatMap(x => [...x.writes, ...x.replaces]).filter(p => p.startsWith(dir + '/')).map(p => p.slice(dir.length + 1)));
  return [...(folder && existsSync(join(root, folder)) ? goes(join(root, folder)).map((p): [string, string] => [join(folder, p), p]) : []),
    ...[...wrote].filter(p => !(folder && p.startsWith(folder + '/')) && existsSync(join(root, p))).map((p): [string, string] => [p, p])];
}
/** The renames that move a folder, its results left where they are. */
export const moving = (from: string, to: string) => goes(from).map((p): [string, string] => [join(from, p), join(to, p)]);
