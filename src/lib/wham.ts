// `gmx wham` (R6): the window lists it reads, built from a folder template; the overlap of neighbouring windows'
// histograms; its bootstrap result; and its argument list. Each behaviour was checked with GROMACS 2025.4 on a real
// umbrella set made for the fixtures (test/fixtures/wham/) and on your 21-window histogram fixture.
import type { HelpOption, PullCoord } from './gmxText';
import { isDefault, type Options } from './rdf';

const escape = (s: string) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');

/** A path relative to the root against a template where `*` stands for any part of one folder or file name. */
export function matchesGlob(glob: string, rel: string): boolean {
  return new RegExp('^' + glob.split('/').map(seg => escape(seg).replace(/\*/g, '[^/]*')).join('/') + '$').test(rel);
}

/** win2 before win10: numbers inside names compared as numbers. */
export const naturalCompare = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true });

/**
 * The pull file beside a window's run input: `<stem>_pullx.xvg` as mdrun -deffnm names it, else `pullx.xvg`, mdrun's
 * own default name; null when there is neither (likewise for pullf).
 */
export function pullFileOf(tpr: string, kind: 'pullx' | 'pullf', siblings: string[]): string | null {
  const own = tpr.replace(/\.tpr$/i, '') + '_' + kind + '.xvg';
  return siblings.includes(own) ? own : siblings.includes(kind + '.xvg') ? kind + '.xvg' : null;
}

/** A window found under a folder: its run input, the pull file beside it, and whether its system's build plan lacks it (T356). */
export interface FoundWindow {
  rel: string; tpr: string; pull: string | null; notInPlan?: boolean; /** A system's window you left out of WHAM (8b R4). */ leftOut?: boolean
  /** A system's window: its number, whether it has no 9.us.gro yet (T368), and, when it started anew on the page, what was done and when (T362). */
  n?: number; unfinished?: boolean; anew?: string
}
/** The windows WHAM uses until you change it: each with its pull file, but one the build plan doesn't have, one you left out, and one that hasn't finished (T368). */
export const ticked = (found: FoundWindow[]) => found.flatMap(w => (w.pull && !w.notInPlan && !w.leftOut && !w.unfinished ? [{ tpr: w.tpr, pull: w.pull }] : []));
/** What the result calls the window at each place of the lists (8b R5): its own number when every window of the record has one, else its place. */
export function ownNumbers(windows: { n?: number }[] | undefined): (place: number) => number {
  const own = (windows ?? []).flatMap(w => w.n ?? []);
  return new Set(own).size === windows?.length ? place => own[place - 1] : place => place;
}

/** A window list as gmx wham reads it: one path per line. */
export const listFile = (paths: string[]) => paths.map(p => p + '\n').join('');

export interface Histograms { x: number[]; windows: number[][] }

/** gmx wham's -hist file: x, then one count column per window, in the order of the lists. */
export function parseHistograms(xvg: string): Histograms {
  const rows = xvg.split('\n').filter(l => l.trim() && !'#@&'.includes(l.trim()[0])).map(l => l.trim().split(/\s+/).map(Number));
  const n = rows.length ? rows[0].length - 1 : 0;
  return { x: rows.map(r => r[0]), windows: Array.from({ length: n }, (_, j) => rows.map(r => r[j + 1] || 0)) };
}

export interface Overlap { a: number; b: number; overlap: number }

/**
 * Each window's peak, and the overlap of each pair of neighbours once sorted by peak: the sum, bin by bin, of the
 * smaller of their two normalised histograms (0 = no shared bin, 1 = the same histogram). Windows are numbered from 1
 * in the order of the lists, as the file's columns are; that order need not be the pull order (Phase 0 §4.1).
 */
export function neighbourOverlaps(h: Histograms): { order: number[]; peaks: number[]; pairs: Overlap[] } {
  const peaks = h.windows.map(c => h.x[c.reduce((best, v, i) => (v > c[best] ? i : best), 0)]);
  const order = h.windows.map((_, j) => j + 1).sort((a, b) => peaks[a - 1] - peaks[b - 1]);
  const norm = h.windows.map(c => { const sum = c.reduce((s, v) => s + v, 0) || 1; return c.map(v => v / sum); });
  const pairs = order.slice(1).map((b, k) => {
    const a = order[k], p = norm[a - 1], q = norm[b - 1];
    return { a, b, overlap: p.reduce((s, v, i) => s + Math.min(v, q[i]), 0) };
  });
  return { order, peaks, pairs };
}

/** Where sampling is called poor (T278, T300): a neighbouring pair's overlap below `overlap`; a bin's count below `share` of the mean count. */
export interface Limits { overlap: number; share: number }
export const LIMITS: Limits = { overlap: 0.05, share: 0.005 };
/** Whether a pair is low: below the threshold, or a gap, whatever the threshold. */
export const isLow = (overlap: number, limit: number) => overlap === 0 || overlap < limit;

/** What the overlaps say in words: a gap by its windows; the pairs below the threshold (T278), more than two in one line; without any, the lowest. */
export function overlapNotes(measured: Overlap[], limit: number, name = (place: number) => place): { low: boolean; text: string }[] {
  const pairs = measured.map(p => ({ ...p, a: name(p.a), b: name(p.b) }));
  const widen = ': a window between them, or a smaller k, widens it', low = pairs.filter(p => p.overlap > 0 && isLow(p.overlap, limit));
  const notes = [
    ...pairs.filter(p => p.overlap === 0).map(p => 'windows ' + p.a + ' and ' + p.b + ' do not overlap at all: WHAM across a gap is not reliable'),
    ...(low.length > 2 ? [low.length + ' of ' + pairs.length + ' pairs overlap less than ' + limit + ', marked in the table: windows ' + low.map(p => p.a + ' and ' + p.b).join(', ') + widen]
      : low.map(p => 'windows ' + p.a + ' and ' + p.b + ' overlap ' + p.overlap.toFixed(3) + ', below ' + limit + widen)),
  ].map(text => ({ low: true, text }));
  if (notes.length || !pairs.length) return notes;
  const least = pairs.reduce((m, p) => (p.overlap < m.overlap ? p : m));
  return [{ low: false, text: 'lowest overlap: windows ' + least.a + ' and ' + least.b + ', ' + least.overlap.toFixed(3) }];
}

/** A stretch of x a chart marks, with its word: red where the sampling is poor, or `quiet`, grey. `more`: which windows; `bins`: how many it holds. */
export interface Interval { from: number; to: number; word: string; more?: string; bins?: number; quiet?: boolean }
/** The stretch that marks a low pair, measured or predicted: the middle half between where its two windows stand (T303), at least `least` wide. */
export const pairBand = (a: number, b: number, least = 0) => { const half = Math.max(Math.abs(b - a) / 4, least / 2); return { from: (a + b) / 2 - half, to: (a + b) / 2 + half }; };

/**
 * Where a WHAM is poorly sampled (T278, T300, T301), for its charts, table, notes and exports alike: each low pair of
 * neighbours over the middle half between its two windows; each run of bins between the first and the last window with
 * no sample (in the histograms, or as gmx wham says), or under a share of the mean count, summed over all windows
 * (GROMACS's rule, which gmx wham applies to the last 5 % of the bins alone); and, quiet, what lies beyond the windows.
 * `at`: where each window stands, in order along ξ (its centre, else its histogram's peak: `centresUsed`).
 */
export function poorIntervals(h: Histograms, at: number[], gmxEmpty: BinWarning[], limits: Limits, unit = 'nm', name = (place: number) => place): { intervals: Interval[]; low: Overlap[]; empty: BinWarning[]; poor: BinWarning[] } {
  const n = h.x.length, w = n > 1 ? (h.x[n - 1] - h.x[0]) / (n - 1) : 0, lo = Math.min(...at), hi = Math.max(...at);
  const count = h.x.map((_, i) => h.windows.reduce((s, c) => s + c[i], 0)), mean = count.reduce((s, v) => s + v, 0) / (n || 1), said = new Set(gmxEmpty.map(b => b.bin));
  const bins = (is: (i: number) => boolean) => h.x.flatMap((z, bin) => (is(bin) ? [{ bin, z }] : []));
  const none = (i: number) => count[i] === 0 || said.has(i), empty = bins(none), poor = bins(i => !none(i) && count[i] < limits.share * mean);
  const { pairs } = neighbourOverlaps(h), low = pairs.filter(p => isLow(p.overlap, limits.overlap));
  const between = low.map((p): Interval => {
    const k = pairs.indexOf(p);
    return { ...pairBand(at[k], at[k + 1], w), word: 'low overlap ' + p.overlap.toFixed(3), more: 'windows ' + name(p.a) + ' and ' + name(p.b) };
  });
  const runs = (list: BinWarning[], word: string) => list.filter(b => b.z >= lo && b.z <= hi).reduce<(Interval & { bins: number })[]>((l, { bin, z }, i, all) => {
    const run = l[l.length - 1];
    if (run && all[i - 1].bin === bin - 1) Object.assign(run, { to: z + w / 2, bins: run.bins + 1 }); else l.push({ from: z - w / 2, to: z + w / 2, word, bins: 1 });
    return l;
  }, []);
  const beyond = [{ from: h.x[0] - w / 2, to: lo, more: 'below ' + lo.toFixed(3) + ' ' + unit }, { from: hi, to: h.x[n - 1] + w / 2, more: 'above ' + hi.toFixed(3) + ' ' + unit }].filter(b => b.to > b.from).map(b => ({ ...b, word: 'beyond the windows', quiet: true }));
  return { intervals: [...between, ...[...runs(empty, 'no samples'), ...runs(poor, 'under ' + +(limits.share * 100).toPrecision(3) + ' % of the mean')].sort((a, b) => a.from - b.from), ...beyond], low, empty, poor };
}

/** The marked stretches in words, for a figure that can't draw them (T291). Undefined for none. */
export function poorNote(intervals: Interval[]): string | undefined {
  const pairs = intervals.filter(i => !i.quiet && i.more), beyond = intervals.filter(i => i.quiet), counted = intervals.filter(i => i.bins);
  const bins = (word: string) => { const n = counted.reduce((s, i) => s + (i.word === word ? i.bins! : 0), 0); return word + ' in ' + n + (n === 1 ? ' bin' : ' bins'); };
  const said = [
    ...(pairs.length ? ['low overlap between ' + (pairs.length > 2 ? pairs.length + ' pairs of windows' : pairs.map(i => i.more).join(', '))] : []),
    ...[...new Set(counted.map(i => i.word))].map(bins), ...(beyond.length ? [beyond[0].word + ', ' + beyond.map(i => i.more).join(' and ')] : []),
  ];
  return said.length ? 'marked on the page: ' + said.join('; ') : undefined;
}

/** The kinds of mark on a chart in a word each, for a figure too narrow for the sentence: "low overlap", "no samples". */
export const poorWords = (intervals: Interval[]) => [...new Set(intervals.map(i => i.word.replace(/ [\d.]+$/, '')))];

/** gmx wham's -bsres file (xydy): each point of the profile with its standard deviation over the bootstraps. */
export function parseBootstrap(xvg: string): [number, number, number][] {
  return xvg.split('\n').filter(l => l.trim() && !'#@&'.includes(l.trim()[0])).map(l => l.trim().split(/\s+/).map(Number))
    .filter(r => r.length >= 3 && r.slice(0, 3).every(Number.isFinite)).map(r => [r[0], r[1], r[2]]);
}

/** The run inputs' temperatures: gmx wham doesn't read them, so gmx-cypher does (with gmx dump). */
export { parseRefT } from './gmxText';

/**
 * The options offered for gmx wham. Not -unit: vault outputs are kJ (section 1.4), gmx's default. -b is shown as each
 * window's equilibration (2025.4's default is 50 ps, question 31); -temp comes from the run inputs unless set.
 */
export const WHAM_FORM: { flag: string; group: string; label: string; unit?: string; what: string }[] = [
  { flag: 'b', group: 'frames', label: 'first', unit: 'ps', what: 'each window\'s equilibration: its frames before this time are left out' },
  { flag: 'e', group: 'frames', label: 'last', unit: 'ps', what: 'frames after this time are left out' },
  { flag: 'temp', group: 'system', label: 'temperature', unit: 'K', what: 'gmx wham does not read it from the run inputs: gmx-cypher does, unless you set it' },
  { flag: 'nBootstrap', group: 'errors', label: 'bootstraps', what: 'profiles to estimate the error from, e.g. 200; 0 = no error estimate' },
  { flag: 'bs-method', group: 'errors', label: 'bootstrap method', what: 'b-hist: whole histograms, the default' },
  { flag: 'bins', group: 'profile', label: 'bins', what: 'points of the profile' },
  { flag: 'zprof0', group: 'profile', label: 'zero at', unit: 'nm', what: 'the profile is 0 at this position' },
  { flag: 'min', group: 'profile', label: 'profile from', unit: 'nm', what: 'with this or the end set, gmx-cypher passes -noauto, which gmx wham needs to use them; else it takes the range from the data' },
  { flag: 'max', group: 'profile', label: 'profile to', unit: 'nm', what: 'the profile\'s end; gmx wham\'s own is 0, so set it with the start' },
  { flag: 'cycl', group: 'profile', label: 'periodic profile', what: 'for a cyclic coordinate, such as a dihedral' },
  { flag: 'ac', group: 'errors', label: 'autocorrelation times', what: 'gmx wham estimates each window\'s integrated autocorrelation time and uses it in WHAM' },
];
const FORM_FLAGS = new Set(WHAM_FORM.map(f => f.flag));
const NUMERIC = new Set(['b', 'e', 'temp', 'nBootstrap', 'bins', 'zprof0', 'min', 'max']);
const set = (v: unknown) => v !== undefined && v !== '';

/** What gmx wham would refuse among the options, in words. */
export function whamOptionProblems(options: Options, help: HelpOption[]): string[] {
  const p: string[] = [], by = new Map(help.map(o => [o.flag, o]));
  for (const f of NUMERIC) {
    const v = options[f];
    if (v === undefined || v === '') continue;
    const n = Number(v);
    if (typeof v !== 'string' || !v.trim() || !Number.isFinite(n)) { p.push('-' + f + ': not a number: ' + v); continue; }
    if ((f === 'nBootstrap' || f === 'bins') && !Number.isInteger(n)) p.push('-' + f + ': a whole number: ' + v);
    else if (f === 'temp' && n <= 0) p.push('-temp must be above 0 K');
    else if (f === 'bins' && n <= 0) p.push('-bins must be above 0');
    else if ((f === 'nBootstrap' || f === 'b') && n < 0) p.push('-' + f + ' must be 0 or more');
  }
  const method = options['bs-method'], values = by.get('bs-method')?.values;
  if (method !== undefined && method !== '' && values && !values.includes(String(method))) p.push('-bs-method: one of ' + values.join(', '));
  const b = Number(options.b ?? by.get('b')?.default ?? 0), e = options.e === undefined || options.e === '' ? Infinity : Number(options.e);
  if (!p.length && e <= b) p.push('-e must be after -b');
  // With either set, -noauto: the other is gmx wham's default, 0 (T245).
  if (!p.length && (set(options.min) || set(options.max)) && Number(set(options.max) ? options.max : 0) <= Number(set(options.min) ? options.min : 0)) p.push('-max must be above -min');
  return p;
}

/** Every file name a WHAM run can have, after its stem: for the check that none exists yet (T30). */
export const WHAM_SUFFIXES = ['_histo.xvg', '_profile.xvg', '_tpr-files.dat', '_pull-files.dat', '_bsres.xvg', '_bsprof.xvg'];

/** The files of a WHAM run: the histograms (for the vault, question 28), the profile, the lists, and the bootstrap's. */
export function whamOutputNames(stem: string, bootstrap: boolean) {
  return {
    xvg: stem + '_histo.xvg', record: stem + '.run.json',
    more: [stem + '_profile.xvg', stem + '_tpr-files.dat', stem + '_pull-files.dat', ...(bootstrap ? [stem + '_bsres.xvg', stem + '_bsprof.xvg'] : [])],
  };
}

/** The deepest folder that holds every one of these files. */
export function commonFolder(paths: string[]): string {
  const parts = paths.map(p => p.split('/').slice(0, -1));
  const first = parts[0] ?? [];
  let n = first.length;
  for (const q of parts) { let i = 0; while (i < n && i < q.length && q[i] === first[i]) i++; n = i; }
  return first.slice(0, n).join('/') || '/';
}

export type WhamIo = { tpr: string; pull: string; profile: string; hist: string; bsres: string; bsprof: string };

/** gmx wham's argument list: the lists, the profile and histograms (and the bootstrap's files), then the options that differ. */
export function whamArgv(r: { options: Options; pull: 'pullx' | 'pullf' }, io: WhamIo, help: HelpOption[]): string[] {
  const has = new Set(help.map(o => o.flag));
  for (const k of Object.keys(r.options)) {
    if (!FORM_FLAGS.has(k)) throw new Error('-' + k + ' is not an option gmx-cypher sets for wham');
    if (!has.has(k)) throw new Error('this gmx wham has no -' + k);
  }
  const args = ['wham', '-it', io.tpr, r.pull === 'pullf' ? '-if' : '-ix', io.pull, '-o', io.profile, '-hist', io.hist];
  if (Number(r.options.nBootstrap) > 0) args.push('-bsres', io.bsres, '-bsprof', io.bsprof);
  for (const o of help) {
    // gmx wham uses -min and -max only with -noauto (its -auto: determine min and max automatically).
    if (o.flag === 'auto' && (set(r.options.min) || set(r.options.max))) { args.push('-noauto'); continue; }
    if (!FORM_FLAGS.has(o.flag)) continue;
    const v = r.options[o.flag];
    if (isDefault(o, v)) continue;
    args.push(...(o.type === 'bool' ? [(v ? '-' : '-no') + o.flag] : ['-' + o.flag, String(v)]));
  }
  return args;
}

/** The windows in their order along ξ (R7a): sorted by where each histogram peaks, as the overlap table sorts them. */
export function windowsInOrder(h: Histograms): { window: number; x: number[]; y: number[] }[] {
  return neighbourOverlaps(h).order.map(w => ({ window: w, x: h.x, y: h.windows[w - 1] }));
}

/** A bin of the histograms: its number, from 0 as gmx wham counts, and where it is, in ξ's unit. */
export interface BinWarning { bin: number; z: number }

/**
 * gmx wham's own warnings about its bins (R5b): 2025.4's `WARNING, no data point in bin 1 (z=0.260102) !` and
 * 2022.3's `Warning, poor sampling bin 191 (z=2.2025). Check your histograms!` (your notebook's output, T252). A bin
 * said twice counts once.
 */
export function whamWarnings(log: string): { empty: BinWarning[]; poor: BinWarning[] } {
  const read = (re: RegExp) => [...new Map([...log.matchAll(re)].map(m => [Number(m[1]), { bin: Number(m[1]), z: Number(m[2]) }])).values()].sort((a, b) => a.bin - b.bin);
  return { empty: read(/WARNING, no data point in bin (\d+) \(z=([-\d.eE+]+)\)/g), poor: read(/Warning, poor sampling bin (\d+) \(z=([-\d.eE+]+)\)/g) };
}

/** Bins in runs of consecutive numbers, in words: "bin 177 (0.735 nm), bins 191–194 (0.773–0.781 nm)". */
function binRuns(bins: BinWarning[], unit: string): string {
  const runs: BinWarning[][] = [];
  for (const b of bins) { const last = runs[runs.length - 1]; if (last && b.bin === last[last.length - 1].bin + 1) last.push(b); else runs.push([b]); }
  return runs.map(r => (r.length === 1 ? 'bin ' + r[0].bin + ' (' + r[0].z.toFixed(3) + ' ' + unit + ')' : 'bins ' + r[0].bin + '–' + r[r.length - 1].bin + ' (' + r[0].z.toFixed(3) + '–' + r[r.length - 1].z.toFixed(3) + ' ' + unit + ')')).join(', ');
}

/**
 * What the poorly sampled bins say, in words (R5b, R4a): between the windows' first and last centre (or, without them, the
 * histograms' peaks), an empty bin is a gap and a poorly sampled one is named; beyond them, at the ends of the
 * profile, they are counted.
 */
export function binNotes(w: { empty: BinWarning[]; poor: BinWarning[] }, [lo, hi]: [number, number], by: 'centres' | 'histogram peaks', unit = 'nm'): { level: 'error' | 'warning' | 'info'; text: string }[] {
  const inside = (b: BinWarning) => b.z >= lo && b.z <= hi, notes: { level: 'error' | 'warning' | 'info'; text: string }[] = [];
  const of = by === 'centres' ? 'the windows\' centres' : 'the histogram peaks';
  const gaps = w.empty.filter(inside), poor = w.poor.filter(inside), ends = [...w.empty, ...w.poor].filter(b => !inside(b));
  if (gaps.length) notes.push({ level: 'error', text: 'no data between ' + of + ': ' + binRuns(gaps, unit) + ' · the profile across them is not reliable' });
  if (poor.length) notes.push({ level: 'warning', text: 'poorly sampled between ' + of + ': ' + binRuns(poor, unit) });
  if (ends.length) {
    const said = (list: BinWarning[], what: string) => { const out = list.filter(b => !inside(b)); return out.length ? [out.length + ' ' + what + ' (' + out.filter(b => b.z < lo).length + ' below, ' + out.filter(b => b.z > hi).length + ' above)'] : []; };
    notes.push({ level: 'info', text: ends.length + ' bins beyond ' + of + ' (' + lo.toFixed(3) + '–' + hi.toFixed(3) + ' ' + unit + '), at the ends of the profile: ' + [...said(w.empty, 'with no data'), ...said(w.poor, 'poorly sampled')].join(', ') });
  }
  return notes;
}

/**
 * b-hist's limit (T245): gmx wham's help asks for each point to be covered by several independent histograms (e.g.
 * 10), else the bootstrap underestimates the error. Said when a b-hist bootstrap ran with fewer over some point.
 */
export function bhistCaveat(h: Histograms, nBootstrap: number, method: string): string | null {
  if (!(nBootstrap > 0) || method !== 'b-hist') return null;
  const cover = h.x.map((_, i) => h.windows.filter(c => c[i] > 0).length).filter(n => n > 0);
  if (!cover.length || Math.min(...cover) >= 10) return null;
  return 'b-hist bootstrap: gmx wham\'s help asks for each point to be covered by several independent histograms (e.g. 10); here ' + Math.min(...cover) + ' to ' + Math.max(...cover) + ' of the ' + h.windows.length + ' cover each point, so the error band is likely too narrow';
}

/** Each window beside its histogram's peak (R5b), in order along ξ: its centre and k from its run input (window n is the n-th of the lists), and the peak's distance from the centre. */
export function windowRows(h: Histograms, coords: (PullCoord | null | undefined)[]): { window: number; peak: number; centre: number | null; k: number | null; off: number | null; moving: boolean }[] {
  const { order, peaks } = neighbourOverlaps(h);
  return order.map(window => {
    const c = coords[window - 1], peak = peaks[window - 1];
    return { window, peak, centre: c ? c.init : null, k: c ? c.k : null, off: c ? peak - c.init : null, moving: !!c && c.rate !== 0 };
  });
}

/**
 * Where the windows stand for the bin notes, and the centres table's caption (R5b; the review): each window's centre
 * from its run input. A window whose centre was not read (gmx dump failed, or printed no pull-coord 0) stands at its
 * histogram's peak, and is named; a record from before R5b, or a vault's copy from before
 * L3, has no centres, and every window stands at its peak.
 */
export function centresUsed(rows: ReturnType<typeof windowRows>, coords: (PullCoord | null | undefined)[], name = (place: number) => place): { at: number[]; by: 'centres' | 'histogram peaks'; caption: string } {
  const peaks = { at: rows.map(r => r.peak), by: 'histogram peaks' as const };
  if (!coords.some(c => c !== undefined)) return { ...peaks, caption: 'no centres in this record: it is from before gmx-cypher kept them in it' };
  const unread = rows.filter(r => r.centre == null).map(r => name(r.window)).sort((a, b) => a - b);
  const not = 'not read from ' + (unread.length === 1 ? 'its run input' : 'their run inputs') + ' (gmx dump -s failed, or printed no pull-coord 0)';
  if (unread.length === rows.length) return { ...peaks, caption: 'no window\'s centre could be read from its run input (gmx dump -s failed, or printed no pull-coord 0): the histograms\' peaks stand in for them' };
  return {
    at: rows.map(r => r.centre ?? r.peak), by: 'centres',
    caption: "centre and k from each run input (gmx dump -s, pull-coord 0), in order along ξ · a peak off its centre shows the profile's slope there"
      + (unread.length ? ' · ' + (unread.length === 1 ? 'window ' + unread[0] + "'s centre was " : 'windows ' + unread.join(', ') + "' centres were ") + not + ': ' + (unread.length === 1 ? 'its histogram\'s peak stands' : 'their histograms\' peaks stand') + ' in' : ''),
  };
}
