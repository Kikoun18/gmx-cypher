// What became of a finished result's inputs since it read them (8c R5): each file its record names, looked at by its size
// and time, and read only where the time alone is another and the record has its SHA-256. A built system's own build.json
// says what was set aside, and batch 8b's words say what a WHAM lacks. And a result's command again, by its record.

import { existsSync } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { whamOffer } from '../src/lib/build/analyse';
import { parseEnergyMenu, type EnergyTerm } from '../src/lib/energy';
import { recipeFromRecord, type FileInfo, type RunRecord } from '../src/lib/record';
import { STALE, type Stale, type StaleWord } from '../src/lib/stale';
import { sizeText } from '../src/lib/utils';
import { ticked } from '../src/lib/wham';
import { asideSince, changedSince, stamp } from './build-report';
import { readRecord, sumOf, type BuildRecord } from './build-run';
import { real, within } from './files';
import type { RunRequest } from './runs';
import { findWindows } from './wham';

const CALLED: Record<string, string> = { trajectory: 'trajectory', runInput: 'run input', structure: 'structure', index: 'index', edr: 'energy file', electrons: 'electrons file' };
/** A file as it is now, or why it can't be said. */
type Look = { path: string; size: number; mtime: string } | 'no longer there' | 'outside the allowed folders' | 'not readable';

/** Looks at files, at most `perSecond` of them, so that a long list never holds up a shared disk; one looked at in the last half minute isn't again, unless asked `fresh`. */
export class Looks {
  /** How many files were looked at. */
  done = 0;
  private next = 0;
  private readonly seen = new Map<string, { at: number; look: Promise<Look> }>();
  private readonly perSecond: number;
  constructor(perSecond = 300) { this.perSecond = perSecond; }

  async turn() {
    const now = Date.now();
    this.next = Math.max(now, this.next) + 1000 / this.perSecond;
    await new Promise(r => setTimeout(r, this.next - now));
    this.done++;
  }
  file(path: string, roots: string[], fresh = false): Promise<Look> {
    const had = this.seen.get(path);
    if (had && !fresh && Date.now() - had.at < 30_000) return had.look;
    const got = { at: Infinity, look: this.turn().then(async (): Promise<Look> => {
      try {
        const p = await realpath(path);
        if (!roots.some(r => within(p, r))) return 'outside the allowed folders';
        const st = await stat(p);
        return { path: p, size: st.size, mtime: st.mtime.toISOString() };
      } catch (e) { return ['ENOENT', 'ENOTDIR'].includes((e as NodeJS.ErrnoException).code!) ? 'no longer there' : 'not readable'; } finally { got.at = Date.now(); }
    }) };
    this.seen.set(path, got);
    return got.look;
  }
}

/** The built system a path is in, by the build.json above it in the allowed folders. */
export async function systemOf(path: string, roots: string[], looks: Looks, fresh: boolean): Promise<{ base: string; rec: BuildRecord } | null> {
  for (let d = dirname(path), i = 0; i < 4; d = dirname(d), i++) {
    if (typeof await looks.file(join(d, 'build.json'), roots, fresh) === 'string') continue;
    const rec = readRecord(d);
    if (rec && d.endsWith('/' + rec.system.dir)) return { base: d.slice(0, -rec.system.dir.length - 1), rec };
  }
  return null;
}
/** The system whose own windows, 9.us/<n>/, a WHAM read. */
async function whamSystem(r: RunRecord, roots: string[], looks: Looks, fresh: boolean) {
  const us = /^(.*\/9\.us\/)[1-9]\d*\/[^/]+$/.exec(r.windows?.[0]?.tpr.path ?? '')?.[1];
  return us && r.windows!.every(w => w.tpr.path.startsWith(us)) ? systemOf(us + 'x', roots, looks, fresh) : null;
}
/** The system's windows as set-up finds them now: those it ticks, and those of the plan that haven't finished. */
function windowsNow(r: RunRecord, s: { base: string; rec: BuildRecord }, roots: string[]) {
  const o = whamOffer(s.base, s.rec.system.dir), all = existsSync(o.root) ? findWindows(o.root, o.glob, r.recipe.pull ?? o.pull, roots) : [];
  return { use: ticked(all), wait: all.filter(w => w.unfinished && !w.notInPlan && !w.leftOut).map(w => w.n) };
}

/** A file larger than this is read for its SHA-256 only when its result is opened or rerun, not for the list. */
const READ_MAX = 100 << 20;
const FEW = 6, few = (why: string[]) => (why.length > FEW + 1 ? [...why.slice(0, FEW), 'and ' + (why.length - FEW) + ' more'] : why);
/** Each input of a result against its file now. `fresh`: looked at now, whatever was seen before. */
export async function staleOf(r: RunRecord, allowed: string[], looks: Looks, fresh = false): Promise<Stale> {
  const roots = allowed.map(real).filter(x => x !== null), sys = await whamSystem(r, roots, looks, fresh);
  if (sys) {
    for (let i = 0; i < 2 * r.windows!.length; i++) await looks.turn();
    const now = windowsNow(r, sys, roots), since = changedSince(sys.base, sys.rec, r), byHand = since.length ? r.windows!.flatMap(({ n }) => (n && sys.rec.whamWithout?.some(x => x.window === n) && !since.some(s => s.startsWith('window ' + n + ' ')) ? [n] : [])) : [];
    // Ticked in set-up against what the system says: a batch follows the system.
    const why = [...few(since), ...(byHand.length ? ['a rerun is without window ' + byHand.join(', ') + ', which you left out'] : [])];
    if (!why.length) return { word: null, why, rerun: true };
    // Rerun without a window that is still to come, the PMF would have a gap no one chose.
    return { word: 'out of date', why: now.wait.length ? [...why, 'not finished yet: window ' + now.wait.join(', ') + '; to go without, open it in set-up'] : why, rerun: !now.wait.length && now.use.length > 1 };
  }
  const files: [string, FileInfo][] = [...Object.entries(r.inputs ?? {}).map(([slot, f]): [string, FileInfo] => ['its ' + (CALLED[slot] ?? slot), f!]),
    ...(r.windows ?? []).flatMap((w, i): [string, FileInfo][] => [['window ' + (i + 1) + '\'s run input', w.tpr], ['window ' + (i + 1) + '\'s pull file', w.pull]])];
  const said = (await Promise.all(files.map(async ([name, was]): Promise<{ word: StaleWord; why: string; here: boolean } | null> => {
    const now = await looks.file(was.path, roots, fresh), here = typeof now !== 'string';
    if (here && now.size === was.size && now.mtime === was.mtime) return null;
    const s = !here && now !== 'no longer there' ? null : await systemOf(was.path, roots, looks, fresh), aside = s && asideSince(s.rec, was.path.slice(s.base.length + 1), r.started ?? '');
    if (aside) return { word: 'out of date', why: name + ' was ' + aside + (here ? '' : ', and the new one isn\'t there yet'), here };
    if (!here) return { word: now === 'no longer there' ? 'input gone' : 'not checked', why: name + ' is ' + now, here };
    if (now.size !== was.size) {
      const [a, b] = [was.size, now.size].map(sizeText);
      return { word: 'out of date', here, why: name + ' is ' + (now.mtime > was.mtime ? 'newer' : 'another file') + ', ' + (a === b ? was.size + ' → ' + now.size + ' bytes' : a + ' → ' + b) };
    }
    const later = was.sha256 && !fresh && now.size > READ_MAX;
    if (!was.sha256 || later) return { word: 'touched since', here, why: name + ' has the size it had, ' + sizeText(now.size) + ', and another time, ' + stamp(now.mtime) + (later ? ': opening this result compares its SHA-256' : ': a copy, or a rerun of the same length') };
    return await sumOf(now.path) === was.sha256 ? null : { word: 'out of date', here, why: name + ' is another file of the same size, of ' + stamp(now.mtime) };
  }))).filter(x => x !== null);
  const word = STALE.find(w => said.some(x => x.word === w)) ?? null;
  // A number names an atom or residue only in the structure it was picked in; the batch shows no groups.
  const s = r.inputs?.structure, now = s && await looks.file(s.path, roots), picked = s && typeof now === 'object' && now.size !== s.size ? (r.groups ?? []).filter(g => g.steps.some(x => x.rule.kind === 'atoms' || x.rule.kind === 'resnr')) : [];
  return {
    word, rerun: !picked.length && said.every(x => x.here),
    why: [...few(said.sort((a, b) => STALE.indexOf(a.word) - STALE.indexOf(b.word)).map(x => x.why)), ...(picked.length ? ['its group ' + picked.map(g => g.name).join(', ') + ' is picked by number, and the structure may have other atoms there: open it in set-up'] : [])],
  };
}

/** What a result's record asks for, on the inputs as they are now: a system's WHAM with its windows of now, an energy's terms by their names in the new file. */
export async function requestAgain(r: RunRecord, roots: string[], looks: Looks, menu: (edr: string) => Promise<EnergyTerm[]>, temps: (tprs: string[]) => Promise<number[]> = async () => []): Promise<RunRequest> {
  const d = recipeFromRecord(r), sys = await whamSystem(r, roots, looks, true), inputs = Object.fromEntries(Object.entries(d.inputs).map(([slot, f]) => [slot, f.path]));
  // The record doesn't say whether its temperature was read from the run inputs or typed: with another there now, someone has to look.
  const windows = d.wham && (sys ? windowsNow(r, sys, roots).use : d.wham.windows), temp = windows && d.options.temp, now = temp ? await temps(windows.map(w => w.tpr)) : [];
  if (now.some(t => t !== Number(temp))) throw new Error('it was made at ' + temp + ' K, and its run inputs have ' + now.join(' and ') + ' K now: open it in set-up');
  let terms = d.terms;
  if (r.analysis === 'energy' && terms) {
    const then = parseEnergyMenu(r.log ?? ''), now = await menu(inputs.edr);
    if (!then.length) throw new Error('its log has no list of terms, so theirs in the file now can\'t be found: open it in set-up');
    terms = terms.map(n => { const name = then.find(t => t.number === n)?.name, t = now.find(x => x.name === name); if (!t) throw new Error(name + ' is not a term of the energy file now'); return t.number; });
  }
  return {
    tool: d.analysis, inputs, groups: d.groups ?? [], options: d.options, outDir: d.outDir, terms, retryNames: true,
    // A name with a batch's path fields had them from that batch: the rerun is called as the old result, with the next free number.
    template: /\{(?!analysis\}|trajectory\})/.test(d.template) && r.record ? r.record.replace(/( \(\d+\))?\.run\.json$/, '') : d.template,
    ...(d.wham && windows ? { pull: d.wham.pull, windows } : {}),
  };
}
