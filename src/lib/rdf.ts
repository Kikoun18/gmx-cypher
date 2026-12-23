// The RDF recipe (R4a): the form's options, checked against the installed `gmx rdf -h`, and the argv that
// runs it. Only what differs from the installed defaults is passed (T23); groups go by number (T17).

import type { HelpOption } from './gmxText';
import { outputNames } from './names';
import { parseTable } from '../../../matrix/src/lib/seq';

export type Options = Record<string, string | boolean>;
export interface Recipe { options: Options; selections: number }
/** Paths as gmx gets them, relative to its working directory (T29). */
export type RdfIo = { trajectory: string; runInput: string; index: string; output: string; cn: string };

/**
 * Section 10.1 plus -pbc and -rmpbc, which also change g(r) (T22): each with its label, unit, and what it
 * changes in one line. -cn is a switch here: gmx-cypher names the file. -selrpos is offered because gmx has
 * it, but with index groups it changes nothing (checked with 2025.4: identical data), and the line says so.
 */
export const FORM: { flag: string; group: string; label: string; unit?: string; what: string; switch?: string }[] = [
  { flag: 'b', group: 'frames', label: 'first', unit: 'ps', what: 'frames before this time are skipped' },
  { flag: 'e', group: 'frames', label: 'last', unit: 'ps', what: '0 = to the end of the trajectory' },
  { flag: 'dt', group: 'frames', label: 'every', unit: 'ps', what: 'one frame per this many ps; 0 = every frame' },
  { flag: 'bin', group: 'bins', label: 'bin width', unit: 'nm', what: 'smaller bins resolve peaks better and are noisier' },
  { flag: 'rmax', group: 'bins', label: 'largest r', unit: 'nm', what: '0 = half the box; shorter is faster' },
  { flag: 'norm', group: 'normalisation', label: 'normalise by', what: 'rdf: a normal g(r) · number_density: no density factor · none: pair counts per bin width' },
  { flag: 'seltype', group: 'positions and exclusions', label: 'positions', what: 'atom: every atom · res_com, mol_com…: one point per residue or molecule' },
  { flag: 'cut', group: 'positions and exclusions', label: 'shortest r', unit: 'nm', what: 'g(r) is cleared below this distance' },
  { flag: 'excl', group: 'positions and exclusions', label: 'use exclusions from the run input', what: 'leaves out bonded pairs; needs atom positions; normalisation is unchanged' },
  { flag: 'xy', group: 'positions and exclusions', label: 'x and y only', what: 'distances in the x–y plane' },
  { flag: 'pbc', group: 'periodic boundaries · surface', label: 'periodic boundaries', what: 'distances across the box edges' },
  { flag: 'rmpbc', group: 'periodic boundaries · surface', label: 'make molecules whole', what: 'from the run input, in every frame' },
  { flag: 'surf', group: 'periodic boundaries · surface', label: 'surface', what: 'r from the nearest reference atom of each molecule or residue; not normalised' },
  { flag: 'selrpos', group: 'periodic boundaries · surface', label: 'selection reference positions', what: 'used inside selection expressions; with index groups, as here, it changes nothing' },
  { flag: 'cn', group: 'output', label: 'cumulative number too', what: 'a second file: the average number of atoms within r', switch: 'cn' },
];

/** Set by gmx-cypher whatever the form says: the Matrix reads ps and the xmgrace @ lines (T22). */
const FIXED: Record<string, string> = { tu: 'ps', xvg: 'xmgrace' };
const NUMERIC = new Set(['time', 'real', 'int']);
const unset = (v: string | boolean | undefined) => v === undefined || v === '';
/** Whether a value is the installed default (numbers compared as numbers: 0.0020 is 0.002). */
export const isDefault = (o: HelpOption, v: string | boolean | undefined) =>
  unset(v) || (o.type === 'bool' ? v === o.default : NUMERIC.has(o.type) ? Number(v) === Number(o.default) : v === o.default);

export function rdfArgs(r: Recipe, io: RdfIo, help: HelpOption[]): string[] {
  const has = new Set(help.map(o => o.flag));
  for (const k of Object.keys(r.options)) {
    if (!FORM.some(f => f.flag === k)) throw new Error('-' + k + ' is not an option gmx-cypher sets');
    if (!has.has(k)) throw new Error('this gmx rdf has no -' + k);
  }
  const args = ['rdf', '-f', io.trajectory, '-s', io.runInput, '-n', io.index, '-o', io.output];
  if (r.options.cn === true) args.push('-cn', io.cn);
  for (const o of help) {
    const v = FIXED[o.flag] ?? (o.flag === 'cn' ? undefined : r.options[o.flag]);
    if (isDefault(o, v)) continue;
    args.push(...(o.type === 'bool' ? [(v ? '-' : '-no') + o.flag] : ['-' + o.flag, String(v)]));
  }
  return [...args, '-ref', 'group 0', '-sel', ...Array.from({ length: r.selections }, (_, i) => 'group ' + (i + 1))];
}

/** What gmx would refuse, in words, before anything runs (each rule checked with 2025.4). */
export function recipeProblems(opt: Options, help: HelpOption[]): string[] {
  const p: string[] = [], by = new Map(help.map(o => [o.flag, o]));
  const value = (f: string) => (unset(opt[f]) ? by.get(f)?.default : opt[f]);
  for (const { flag } of FORM) {
    const o = by.get(flag), v = opt[flag];
    if (!o || unset(v)) continue;
    if (NUMERIC.has(o.type)) {
      const n = Number(v);
      if (typeof v !== 'string' || !Number.isFinite(n) || !v.trim()) p.push('-' + flag + ': not a number: ' + v);
      else if (flag === 'bin' && n <= 0) p.push('-bin must be above 0');
      else if (n < 0 && flag !== 'b' && flag !== 'e') p.push('-' + flag + ' must be 0 or more');
    }
    if (o.type === 'enum' && !o.values!.includes(String(v))) p.push('-' + flag + ': one of ' + o.values!.join(', '));
  }
  const b = Number(value('b')), e = Number(value('e'));
  if (e > 0 && e <= b) p.push('-e must be after -b');
  const atoms = value('seltype') === 'atom', surf = value('surf') !== 'no';
  if (value('excl') === true && !atoms) p.push('-excl needs atom positions: set -seltype to atom');
  if (surf && !atoms) p.push('-surf needs atom positions: set -seltype to atom');
  if (surf && !unset(opt.norm) && opt.norm !== by.get('norm')?.default) p.push("-surf can't be combined with -norm: gmx normalises nothing with -surf");
  return p;
}

/** `to` as seen from the folder `from` (absolute POSIX paths). */
export function relPath(from: string, to: string): string {
  const a = from.split('/').filter(Boolean), b = to.split('/').filter(Boolean);
  let i = 0;
  while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++;
  return [...a.slice(i).map(() => '..'), ...b.slice(i)].join('/');
}

/** gmx runs in the trajectory folder (T29); the outputs are the stem's files in `outDir`, all as paths relative to it. */
export function rdfIo(inputs: { trajectory: string; runInput: string }, outDir: string, stem: string): { cwd: string; io: RdfIo } {
  const cwd = inputs.trajectory.slice(0, inputs.trajectory.lastIndexOf('/')) || '/', n = outputNames(stem), out = (f: string) => relPath(cwd, outDir + '/' + f);
  return { cwd, io: { trajectory: relPath(cwd, inputs.trajectory), runInput: relPath(cwd, inputs.runInput), index: out(n.ndx), output: out(n.xvg), cn: out(n.cn) } };
}

export interface Estimate { frames: number; start: number; end: number }

/** The frames a run will read (≈): the trajectory's estimate narrowed by -b, -e and -dt; null if -b is past its end. */
export function runEstimate(est: Estimate | null, opt: Options): Estimate | null {
  if (!est) return null;
  const num = (f: string) => Number(opt[f]) || 0, b = num('b'), e = num('e');
  const start = Math.max(est.start, b), end = e > 0 ? Math.min(est.end, e) : est.end;
  if (start > end) return null;
  const every = Math.max(est.frames > 1 ? (est.end - est.start) / (est.frames - 1) : 0, num('dt'));
  return { frames: every ? Math.floor((end - start) / every + 1e-9) + 1 : 1, start, end };
}

/** One curve per y column of an .xvg, named by its legend, read with the Matrix's own parseTable. */
export function resultSeries(xvg: string): { label: string; points: [number, number][] }[] {
  const t = parseTable(xvg), x = t.cols[0] || [];
  return t.cols.slice(1).map((y, j) => ({
    label: t.head.legends[j] || 'column ' + (j + 2),
    points: x.flatMap((v, i) => (Number.isFinite(v) && Number.isFinite(y[i]) ? [[v, y[i]] as [number, number]] : [])),
  }));
}

export interface Peak { r: number; g: number; rule: 'first shell' | 'maximum' }

/** Where the first shell is sought, in nm (T343): from a distance to another, null for the curve's end. */
export interface ShellRange { from: number; to: number | null }
export const SHELL_RANGE: ShellRange = { from: 0, to: null };
/** A stored range made valid: a start of 0 nm or more, and an end only after it. */
export function cleanShell(raw: unknown): ShellRange {
  const o = (raw ?? {}) as { from?: unknown; to?: unknown }, ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  const from = ok(o.from) && o.from >= 0 ? o.from : 0;
  return { from, to: ok(o.to) && o.to > from ? o.to : null };
}
/** That range as it is written beside "first shell"; '' for the whole curve. */
export const shellIn = ({ from, to }: ShellRange) => (to != null ? from + '–' + to + ' nm' : from ? 'from ' + from + ' nm' : '');

/**
 * Both peak rules (R3d, T163), always named: the first shell (T27's rule; none when g(r) never rises above 1 in the
 * range it is sought in, where T27 fell back to the maximum) and the maximum (T152: the highest point of the whole
 * curve, wherever it is; none for a zero curve).
 */
export function peaks(points: [number, number][], { from, to } = SHELL_RANGE): { firstShell: Peak | null; maximum: Peak | null } {
  const p = firstPeak(points.filter(([r]) => r >= from && (to == null || r <= to))), top = points.reduce<[number, number] | null>((a, q) => (!a || q[1] > a[1] ? q : a), null);
  return { firstShell: p?.rule === 'first shell' ? p : null, maximum: top && top[1] > 0 ? { r: top[0], g: top[1], rule: 'maximum' } : null };
}

/**
 * The first peak (T27): the highest point of the first stretch where g(r) > 1, with dips below 1 narrower
 * than `bridge` nm bridged (sparse data leaves single empty bins inside a shell); points next to each other are one
 * stretch however wide the bins are (T343). If g(r) never exceeds 1, the global maximum; null for a curve that is zero
 * everywhere.
 */
export function firstPeak(points: [number, number][], bridge = 0.01): Peak | null {
  const start = points.findIndex(p => p[1] > 1);
  if (start < 0) {
    const top = points.reduce<[number, number] | null>((a, p) => (!a || p[1] > a[1] ? p : a), null);
    return top && top[1] > 0 ? { r: top[0], g: top[1], rule: 'maximum' } : null;
  }
  let best = points[start], last = start;
  for (let i = start + 1; i < points.length; i++) {
    if (i - last > 1 && points[i][0] - points[last][0] > bridge + 1e-9) break;
    if (points[i][1] > 1) { last = i; if (points[i][1] > best[1]) best = points[i]; }
  }
  return { r: best[0], g: best[1], rule: 'first shell' };
}
