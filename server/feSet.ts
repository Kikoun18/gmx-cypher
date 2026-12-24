// A free-energy result sent as one set (8a R3a; matrix/docs/set-format.md): the PMF, its error and histograms, the mdp
// files it was run with and what is known of each window or walker, read from where the build left them and written as a
// new folder in the project's _inbox: `<name>.part` until every file and then set.json is there. Every file is made
// exclusively; nothing in the vault is changed or removed. `gmx dump -s` reads the run inputs, four at a time.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { hostname, userInfo } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { kindName } from '../../matrix/src/lib/methods';
import { limitsOf } from '../../matrix/src/lib/overlap';
import type { SetFile } from '../../matrix/src/lib/set';
import { gromppHeader } from '../../matrix/src/lib/setup';
import { nameKey, safeFileName, SET_FILE, uniqueName } from '../../matrix/src/lib/storage/path';
import { BASE, NAMES } from '../src/lib/build/plan';
import { placeOf } from '../src/lib/displayName';
import { isMdout, membersOf, namesSomeone, otherThanRun, resultNotes, SET_KIND, withoutNames, type Member, type Offer, type SetFields, type SetJson, type SetView } from '../src/lib/feSet';
import { pmfOf, type Pmf } from '../src/lib/freeEnergy';
import { parseDump, type Dump } from '../src/lib/gmxText';
import type { FileInfo, RunRecord } from '../src/lib/record';
import type { Stale } from '../src/lib/stale';
import { ownNumbers, parseHistograms } from '../src/lib/wham';
import { numbersOf } from './build-report';
import { pullOf, type BuildRecord } from './build-run';
import { dumpText } from './check';
import { keptAt, shaOf } from './compare-plan';
import { bytesIn, inside, sha256File } from './files';
import type { GmxState } from './gmx';
import { HttpError } from './http';
import { outputOf, readPmf } from './pmf';
import { mapLimit } from './runs';
import { cannotWrite, INBOX, inboxOf } from './send';
import { staleOf, systemOf, type Looks } from './stale';
import { setLanding, type openProject, type VaultView } from './vault';

/** Which result, by its record's path; the limits its page marks low overlaps by; and, for a system gmx-cypher didn't build, the .mdp files you ticked (T502); the fields you typed; `known`: those the overview read from its folder, where neither the project's pattern nor a build says them; `quick`: for the table of several, without reading the run inputs, so without the lengths (R4). */
export interface SetAsk { record: string; limits?: unknown; mdp?: string[]; fields?: SetFields; known?: SetFields; quick?: boolean }
export interface MadeSet { name: string; set: SetJson; files: Map<string, Buffer>; pmf: Pmf; stale: Stale; offers: Offer[] | null; fields: SetFields; from: string | null }

/** Why a file could not be read, without its folder: set.json names none (T500). */
const nameless = (why: string, folder: string) => { const said = why.replace(' from ' + folder, ''); return said.includes('/') ? 'it could not be read' : said; };
const names = (dir: string) => { try { return readdirSync(dir); } catch { return []; } };
const nums = (ns: number[]) => ns.slice(0, -1).join(', ') + (ns.length > 1 ? ' and ' : '') + ns.at(-1);
/** What is said of several members, once for those it is the same of. */
const grouped = (word: string, said: { n: number; why: string }[], one: string, many: string) => [...new Set(said.map(s => s.why))].map(why => { const ns = said.filter(s => s.why === why).map(s => s.n); return word + (ns.length > 1 ? 's ' : ' ') + nums(ns) + (ns.length > 1 ? many : one) + why; });

type System = { base: string; rec: BuildRecord };
/** Where a system's file may be since its folders were moved (8b, 8c): its own place first. */
const places = (path: string, moved: { from: string; to: string }[]): string[] => [path, ...moved.flatMap((m, i) => (path.startsWith(m.from + '/') ? places(m.to + path.slice(m.from.length), moved.slice(i + 1)) : []))];
/** A run input as its job read it, by its SHA-256, wherever a rerun has put it; null when it is gone or another file. */
async function runInputNow(f: FileInfo, sys: System | null, roots: string[]): Promise<string | null> {
  for (const p of sys ? places(relative(sys.base, f.path), sys.rec.moved ?? []).map(p => join(sys.base, p)) : [f.path]) {
    try { const at = inside(p, roots); if (await sha256File(at) === f.sha256) return at; } catch { /* not there, or outside the allowed folders */ }
  }
  return null;
}

/** A run input as gmx reads it, kept while the file is the same: a field typed in the dialog asks for the whole set again. */
const dumps = new Map<string, Promise<Dump | null>>();
function dumpOf(gmx: GmxState, tpr: string): Promise<Dump | null> {
  const { size, mtimeMs, ino } = statSync(tpr), key = [gmx.path, tpr, size, mtimeMs, ino].join(' ');
  if (dumps.size > 500) dumps.clear();
  if (!dumps.has(key)) dumps.set(key, dumpText(gmx, tpr, dirname(tpr)).then(parseDump, () => { dumps.delete(key); return null; }));
  return dumps.get(key)!;
}
interface Part extends Member { /** Its run input as it is now, and whether it is where its job read it. */ tpr: string | null; own: boolean }
/** The PMF's windows, its walkers, or its one run, each with its run input read by gmx. */
async function partsOf(gmx: GmxState, r: RunRecord, p: Pmf, sys: System | null, roots: string[]): Promise<Part[]> {
  let parts: Part[];
  if (p.kind === 'wham') {
    const own = ownNumbers(r.windows), at = sys ? numbersOf({ r }, sys.rec.system.dir) : [], started = new Map((sys?.rec.windows ?? []).map(w => [w.window, w.start ?? w.pullx]));
    parts = await mapLimit(r.windows ?? [], 4, async w => { const i = r.windows!.indexOf(w), n = own(i + 1), tpr = await runInputNow(w.tpr, sys, roots), here = tpr === w.tpr.path; return { n, tpr, own: here, dump: null, coord: w.coord, ...(here ? { start: started.get(at[i]) } : {}) }; });
  } else {
    const f = r.inputs.runInput!, tpr = await runInputNow(f, sys, roots), here = tpr === f.path, all = tpr && dirname(dirname(tpr)), file = basename(f.path);
    const found = p.kind === 'multiwalker awh' && all ? names(all).filter(n => /^[1-9]\d*$/.test(n) && existsSync(join(all, n, file))).map(Number).sort((a, b) => a - b) : [], ns = found.length ? found : [1];
    // Each walker's start frame is the pull's at the time the build chose; its distance is that row's.
    const pull = sys && ns.length > 1 && here ? pullOf(join(sys.base, sys.rec.system.dir)) : '', at = (n: number) => (typeof pull === 'string' ? undefined : pull.dists[pull.times.indexOf(Number(sys!.rec.values?.['t' + n]))]);
    parts = ns.map(n => ({ n, tpr: ns.length > 1 ? join(all!, String(n), file) : tpr, own: here, dump: null, ...(p.kind === 'multiwalker awh' && sys && here ? { target: sys.rec.plan.science.walkers[n - 1], start: at(n) } : {}) }));
  }
  return mapLimit(parts, 4, async x => {
    const dump = x.tpr && gmx.ok ? await dumpOf(gmx, x.tpr) : null;
    return { ...x, dump, ...(p.kind === 'wham' ? { coord: x.coord ?? dump?.pull } : {}) };
  });
}

/** An mdp for the set: its name and bytes, and whose it is; `role` mdout: what grompp made of it. */
interface Mdp { name: string; bytes: Buffer; role: 'mdp' | 'mdout' | 'other'; member?: number }
/** A file beside the run inputs or the plan's; null when it isn't there, or not in the allowed folders. */
type Read = (path: string) => Buffer | null;
const stem = (tpr: string) => basename(tpr).replace(/\.tpr$/, '');
const besideOf = (read: Read, tpr: string) => read(join(dirname(tpr), stem(tpr) + '_mdout.mdp'))?.toString() ?? null;

/** Each window's own mdp, beside the run input its PMF was made from. */
function windowMdps(read: Read, parts: Part[], who: string[]): { mdps: Mdp[]; notes: string[] } {
  const mdps: Mdp[] = [], out: { n: number; why: string }[] = [];
  for (const { n, tpr } of parts) {
    const name = NAMES.us + '.mdp', has = tpr ? read(join(dirname(tpr), name)) : null, mdout = tpr && besideOf(read, tpr), off = has && mdout ? otherThanRun(String(has), mdout) : [];
    const why = !tpr ? null : has == null ? 'it has no ' + name + ' now' : namesSomeone(String(has), who)?.replace(/ names/, ' of ' + name + ' names') ?? (off.length ? name + ' isn\'t the one that ran, ' + withoutNames(off.slice(0, 3), who).join(' · ') : null);
    if (why) out.push({ n, why }); else if (has) mdps.push({ name: n + '.mdp', bytes: has, role: 'mdp', member: n });
  }
  return { mdps, notes: grouped('window', out, ' is without its mdp: ', ' are without their mdp files: ') };
}

/** The mdp of a system's walkers, or of its AWH run: the text the build recorded; else the plan's file, where it agrees with the run; else what grompp made of it. */
function stageMdp(read: Read, { base, rec }: System, part: Part, who: string[]): { mdps: Mdp[]; notes: string[] } {
  if (!part.tpr) return { mdps: [], notes: [] };
  // A stage set aside since (8c R3) has its steps in the record as it was then, beside it, by the folders of then.
  const aside = rec.moved?.findLast(m => m.stage && part.tpr!.startsWith(join(base, m.to) + '/')), kept = aside && read(join(base, dirname(aside.to), 'build' + basename(aside.to).slice(basename(aside.from).length) + '.json'));
  const { steps } = kept ? JSON.parse(String(kept)) as BuildRecord : rec, then = aside ? join(base, aside.from) + part.tpr.slice(join(base, aside.to).length) : part.tpr;
  const step = steps.findLast(s => s.status === 'done' && s.argv[0] === 'grompp' && s.argv.includes(basename(then)) && then.startsWith(join(base, s.cwd) + '/')), asked = step?.argv[step.argv.indexOf('-f') + 1];
  const [path, sha] = Object.entries(step?.reads ?? {}).find(([p]) => p.endsWith('.mdp')) ?? [], mdout = besideOf(read, part.tpr), out = stem(part.tpr) + '_mdout.mdp';
  const member = part.target == null && part.n === 1 && !/\/\d+$/.test(dirname(part.tpr)) ? { member: 1 } : {}, one = (at: string, role: Mdp['role'], has: Buffer, notes: string[]) => {
    const why = namesSomeone(String(has), who);
    return why ? { mdps: [], notes: ['no mdp: ' + why.replace(' names', ' of ' + basename(at) + ' names')] } : { mdps: [{ name: basename(at), bytes: has, role, ...member }], notes };
  };
  if (path && sha) {
    const at = shaOf(join(base, path)) === sha ? path : keptAt(base, rec, path, sha), has = at ? read(join(base, at)) : null;
    if (has) return one(path, 'mdp', has, []);
  }
  const plans = asked && (asked.startsWith('/') ? join(BASE.inputs, basename(asked)) : relative(base, resolve(base, step!.cwd, asked))), now = plans ? read(join(base, plans)) : null;
  if (now && mdout != null && !otherThanRun(String(now), mdout).length) return one(plans!, 'mdp', now, ['the mdp is ' + plans + ': each of its settings is as in the run input']);
  if (mdout != null) return one(out, 'mdout', Buffer.from(mdout.slice(gromppHeader(mdout).length)), ['the mdp is what grompp made of it, ' + out + ', without the lines with the user, host, date, folders and command']);
  return { mdps: [], notes: ['no mdp: neither the file the build read nor ' + out + ' is there now'] };
}

/** The .mdp files beside the run inputs of a system gmx-cypher didn't build, and in the folder above its windows or walkers (T502): one whose every setting has the value the run had is ticked. */
function offersOf(read: Read, parts: Part[], who: string[]): Offer[] {
  const dirs = [...new Set(parts.flatMap(p => (p.tpr ? [dirname(p.tpr)] : [])))], up = dirs.length > 1 ? dirname(dirs[0]) : dirs[0];
  const mdpsIn = (dir: string) => names(dir).filter(n => /\.mdp$/i.test(n)).sort().map(name => ({ name, has: String(read(join(dir, name)) ?? '') })), found = new Map([...new Set(dirs.concat(up ?? []))].map(d => [d, mdpsIn(d)]));
  /** What the run had, by what grompp wrote beside its run input, and by the run input itself. */
  const off = (p: Part, has: string) => {
    const made = found.get(dirname(p.tpr!))!.filter(f => isMdout(f.name, f.has)), by = made.find(f => f.name === stem(p.tpr!) + '_mdout.mdp') ?? made.find(f => f.name === 'mdout.mdp') ?? (made.length === 1 ? made[0] : null);
    return by && otherThanRun(has, by.has, p.coord ? { ...p.dump, pull: p.coord } : p.dump);
  };
  return [...found].flatMap(([dir, files]) => files.filter(f => !isMdout(f.name, f.has)).map(({ name, has }): Offer => {
    // Beside one run input it is that one's; beside several, or above them, the one's it fits alone, or everyone's.
    const here = parts.filter(p => p.tpr && dirname(p.tpr) === dir), of = here.length ? here : parts.filter(p => p.tpr), said = of.map(p => ({ n: p.n, off: off(p, has) })), fits = said.filter(s => s.off && !s.off.length);
    const n = of.length === 1 ? of[0].n : here.length && fits.length === 1 ? fits[0].n : undefined, fit = fits.length === of.length || (n != null && !!fits.length), line = namesSomeone(has, who), why = said.find(s => s.off?.length)?.off;
    return {
      path: join(dir, name), name: relative(up, join(dir, name)), ...(n != null ? { member: n } : {}), ticked: !line && fit, ...(line ? { out: true as const } : {}),
      why: line ?? (fit ? 'each of its settings is as in the run input' : why ? why.slice(0, 3).join(' · ') + (why.length > 3 ? ' and ' + (why.length - 3) + ' more' : '') : 'no mdout.mdp beside it says what the run input was made from'),
    };
  }));
}
function offered(read: Read, offers: Offer[], ask: string[] | undefined): Mdp[] {
  const wrong = ask?.find(p => !offers.some(o => o.path === p && !o.out)), had = new Set<number>();
  if (wrong) throw new HttpError(400, basename(wrong) + ' is not one of the files beside its run inputs that can go along');
  return offers.filter(o => (ask ? ask.includes(o.path) : o.ticked)).map(o => {
    // A window has one mdp: a second one goes along as another file.
    const { member: n } = o, second = n != null && had.has(n), name = basename(o.path); if (n != null) had.add(n);
    return { name: n == null ? name : second ? n + '_' + name : n + '.mdp', bytes: read(o.path)!, role: second ? 'other' : 'mdp', ...(n != null && !second ? { member: n } : {}) };
  });
}

/** A result's set, as it would be sent now: nothing is written. `project`: where it goes, whose folder pattern and names of methods it takes. */
export async function makeSet({ gmx, version }: { gmx: GmxState; version: string }, ask: SetAsk, project: Pick<Awaited<ReturnType<typeof openProject>>, 'naming' | 'settings'>, roots: string[], looks: Looks): Promise<MadeSet> {
  const f = await readPmf(gmx, ask.record, roots), r = f.record, limits = limitsOf(ask.limits), input = r.windows?.[0]?.tpr ?? r.inputs?.runInput, sys = input ? await systemOf(input.path, roots, looks, true) : null;
  // A system's windows have their folders' numbers, also in a record from before it said them (8b R5).
  if (sys && !r.windows?.some(w => w.n)) numbersOf({ r }, sys.rec.system.dir).forEach((n, i) => { if (n) r.windows![i].n = n; });
  const p = pmfOf(f, limits);
  if (f.xvg == null) throw new HttpError(409, f.problem!);
  if (p.temp == null) throw new HttpError(409, 'its temperature isn\'t known, and a set needs one: ' + p.tempFrom);
  if (!input) throw new HttpError(409, 'its record names no run input');
  const stale = await staleOf(r, roots, looks, true), parts = await partsOf(ask.quick ? { ...gmx, ok: false } : gmx, r, p, sys, roots), wham = p.kind === 'wham', word = wham ? 'window' : p.kind === 'awh' ? 'run' : 'walker';
  const read: Read = at => { try { return bytesIn(at, roots); } catch { return null; } };
  const who = [userInfo().username, hostname().split('.')[0], ...parts.flatMap(x => { const h = x.tpr ? gromppHeader(besideOf(read, x.tpr) ?? '') : ''; return [/By user:\s*(\S+)/, /On host:\s*([^\s.]+)/].flatMap(re => re.exec(h)?.[1] ?? []); })];
  const offers = sys ? null : offersOf(read, parts, who), setup = offers ? { mdps: offered(read, offers, ask.mdp), notes: [] } : wham ? windowMdps(read, parts, who) : stageMdp(read, sys!, parts[0], who);

  const files = new Map<string, Buffer>(), said: SetFile[] = [], notes: string[] = [];
  const put = (path: string, bytes: Buffer, more: Pick<SetFile, 'role'> & Partial<SetFile>) => { files.set(path, bytes); said.push({ path, ...more, sha256: createHash('sha256').update(bytes).digest('hex') }); };
  put(f.name, bytesIn(join(f.folder, f.name), roots), { role: 'pmf' });
  const error = wham && r.outputs.map(o => basename(o.path)).find(n => n.endsWith('_bsres.xvg')), bs = error ? outputOf(r, f.folder, error, roots) : null;
  if (bs?.text != null) put(error as string, bytesIn(join(f.folder, error as string), roots), { role: 'error', errCol: 3 }); else if (bs) notes.push('without its error: ' + nameless(bs.problem!, f.folder));
  // The Matrix reads one histogram per window: a file with another number of them is left out, and said.
  const histo = r.outputs.map(o => basename(o.path)).find(n => n.endsWith('_histo.xvg'))!, columns = f.histo == null ? parts.length : parseHistograms(f.histo).windows.length;
  const h = columns === parts.length ? f : { ...f, histo: null, histoProblem: histo + ' has ' + columns + ' for ' + parts.length + ' windows' };
  if (h.histo != null) put(histo, bytesIn(join(f.folder, histo), roots), { role: 'histograms', members: parts.map(x => x.n) });
  for (const m of setup.mdps) put('mdp/' + uniqueName(safeFileName(m.name), [...files.keys()].map(x => basename(x))), m.bytes, { role: m.role, ...(m.member != null ? { member: m.member } : {}) });

  const planned = wham && sys ? sys.rec.plan.science.umbrella.windows.filter(w => !parts.some(x => x.n === w.n)).map(w => ({ n: w.n, why: sys.rec.whamWithout?.some(x => x.window === w.n) ? ': left out by you' : '' })) : [];
  const temps = wham ? [...new Set(parts.flatMap(x => x.dump?.refT?.[0] ?? []))].filter(t => t !== p.temp) : [];
  notes.unshift(...(stale.word ? [stale.word + ' when it was sent: ' + withoutNames(stale.why, who).join(' · ').replace(/; to go without, .*/, '')] : []), ...resultNotes({ ...h, histoProblem: h.histoProblem && nameless(h.histoProblem, f.folder) }, p, limits), ...(temps.length ? ['gmx wham was given ' + p.temp + ' K, and its run inputs have ' + temps.join(' and ') + ' K'] : []));
  if (p.kind === 'multiwalker awh' && parts[0].tpr && !/\/[1-9]\d*$/.test(dirname(parts[0].tpr))) notes.push('only the walker with this run input is in it: its folder is not a number, so the others are not found');
  notes.push(...grouped('window', planned, ' of the build plan isn\'t in it', ' of the build plan aren\'t in it'), ...setup.notes);
  // The set has one mdp for all walkers: those prepared with another are named.
  const one = sys && !wham ? setup.mdps[0]?.bytes.toString() : null, odd = one ? parts.flatMap(x => { const by = x.tpr && besideOf(read, x.tpr), off = by ? otherThanRun(one, by) : []; return off.length ? [{ n: x.n, why: withoutNames(off.slice(0, 3), who).join(' · ') }] : []; }) : [];
  notes.push(...grouped(word, odd, ' was run with other settings than this mdp: ', ' were run with other settings than this mdp: '));
  // What could not be read, by member: a run input that is gone takes the window's mdp with it.
  const lost = (why: string, which: (x: Part) => boolean) => parts.filter(which).map(x => ({ n: x.n, why }));
  notes.push(...grouped(word, lost('the run input the PMF was made from is gone', x => !x.tpr), ' has no mdp here, and its length isn\'t known: ', ' have no mdp here, and their lengths aren\'t known: '),
    ...grouped(word, lost(gmx.ok ? 'gmx dump -s could not read its run input' : 'there was no working gmx to read its run input', x => !!x.tpr && !x.dump), ': its length isn\'t known, ', ': their lengths aren\'t known, '));

  // Its row and column: as you typed them, by the project's folder pattern, as its build has them, or as the overview does.
  const at = placeOf({ kind: r.analysis ?? '', cwd: r.command.cwd }, project.naming), own = sys?.rec.system, k = SET_KIND[p.kind as keyof typeof SET_KIND];
  // A system built here is named by its sequence in one-letter codes: in capitals, as the Matrix writes one, and not as its folder does.
  const Q = own?.sequence.toUpperCase(), seq = Q === at.sequence.toUpperCase() ? Q : at.sequence;
  const by: SetFields = ask.fields ?? (seq ? { group: at.method, column: at.column, sequence: seq } : own ? { group: own.method, column: own.saccharide, sequence: Q! } : ask.known ?? { group: '', column: '', sequence: '' });
  const fields = Object.entries({ ...by, time: p.time != null ? Number((p.time / 1000).toPrecision(6)) + ' ns' : '' }).map(([key, v]) => [key, String(v).trim()]).filter(([, v]) => v);
  const name = [...(fields.some(([key]) => key === 'sequence') ? fields.filter(([key]) => key !== 'time').map(([, v]) => v) : [basename(ask.record).replace(/\.run\.json$/, '')]), kindName(k, project.settings, 'short').toLowerCase()].join('_');
  return {
    name: safeFileName(name).replace(/-{2,}/g, '-'), files, pmf: p, stale, offers, fields: by, from: ask.fields ? null : at.sequence ? 'the folder pattern' : own ? 'its build' : ask.known ? 'the overview' : null,
    set: { format: 'matrix free-energy set', version: 1, by: 'gmx-cypher ' + version, made: new Date().toISOString(), kind: k, temperature: p.temp, gmx: r.gmx.version, fields: Object.fromEntries(fields), files: said, members: membersOf(parts, p.unit), notes },
  };
}

const setText = (set: SetJson) => Buffer.from(JSON.stringify(set, null, 2) + '\n');
/** The first name free in an inbox: neither a folder or file of it nor one not finished, `<name>.part`, is there. */
function freeName(inbox: string, name: string): string {
  const taken = new Set(names(inbox).map(n => nameKey(n).replace(/\.part$/, '')));
  let final = name; for (let i = 2; taken.has(nameKey(final)); i++) final = name + ' (' + i + ')';
  return final;
}

/** What the send dialog shows of a set (R3b): what it holds, and where the Matrix puts it. */
export async function viewOf(v: VaultView, p: Awaited<ReturnType<typeof openProject>>, id: string, { name, set, files, pmf, stale, offers, fields, from }: MadeSet): Promise<SetView> {
  const json = setText(set), free = freeName(join(v.path, p.project.dir, INBOX), name);
  return {
    id, project: p.project, name: free, taken: free !== name, kind: set.kind, method: kindName(set.kind, p.settings), temperature: set.temperature, tempFrom: pmf.tempFrom, gmx: set.gmx,
    files: set.files.map(f => ({ path: f.path, role: f.role, size: files.get(f.path)!.length, ...(f.member != null ? { member: f.member } : {}) })), size: json.length, members: set.members, notes: set.notes, stale: stale.word, offers, fields, from,
    ...await setLanding(v, p, set, new Map([...files, [SET_FILE, json]])),
  };
}

/** Writes a set as a new folder of the project's inbox: `<name>.part` until all of it is there, a name taken in either form left alone. */
export function writeSet(v: VaultView, project: { name: string; dir: string }, { name, set, files }: Pick<MadeSet, 'name' | 'set' | 'files'>): { path: string; name: string; renamed: boolean } {
  const inbox = inboxOf(v, project), final = freeName(inbox, name), part = join(inbox, final + '.part'), rel = project.dir + '/' + basename(inbox) + '/' + final;
  try { mkdirSync(part); } catch (e) { throw cannotWrite(project, e); }
  try {
    for (const [path, bytes] of [...files, [SET_FILE, setText(set)] as const]) { mkdirSync(dirname(join(part, path)), { recursive: true }); writeFileSync(join(part, path), bytes, { flag: 'wx' }); }
    if (existsSync(join(inbox, final))) throw new Error(final + ' is there now');
    renameSync(part, join(inbox, final));
  } catch (e) { throw new HttpError(500, 'the set was not finished: ' + rel + '.part stays as it is, and the Matrix shows it as not finished · ' + (e as Error).message); }
  return { path: rel, name: final, renamed: final !== name };
}
