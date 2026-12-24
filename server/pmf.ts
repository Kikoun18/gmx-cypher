// A free energy's files for the overview's card and compare (R5a): its record, the profile and WHAM's histograms, each
// checked against the record's SHA-256, and what a record from before batch 7c lacks (its temperature, its pull
// coordinate's dim) from its own run input by `gmx dump -s` (T324): fixed arguments, no shell, and only while that is
// still the file the job read. Everything inside the allowed folders; nothing is written.

import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { mainXvg } from '../src/core/cards';
import { awhUnits } from '../src/lib/awh';
import { lastFrame } from '../src/lib/build/pmf';
import type { PmfFiles } from '../src/lib/freeEnergy';
import { parseRefT, pullCoord } from '../src/lib/gmxText';
import type { FileInfo, RunRecord } from '../src/lib/record';
import { dumpText } from './check';
import { readRun } from './decypher';
import { bytesIn, fileIn, inside, sha256File } from './files';
import type { GmxState } from './gmx';
import { HttpError } from './http';

const base = (p: string) => p.split('/').pop() ?? p;
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
/** Why a file a record names could not be read: gone, unless something else is there. */
const whyNot = (e: unknown, name: string, folder: string) => (e instanceof HttpError && e.status !== 404 ? e.message : name + ' is gone from ' + folder);

/** Which part of a record hasn't the shape its reading takes for granted (review): it is a file anyone may have written. */
function oddPart(r: RunRecord): string | null {
  const obj = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v), list = (v: unknown, ok: (x: unknown) => boolean) => Array.isArray(v) && v.every(ok), or = (v: unknown, ok: boolean) => v == null || ok;
  const bad = Object.entries({
    outputs: list(r.outputs, o => obj(o) && typeof (o as { path?: unknown }).path === 'string'), options: list(r.options, obj), inputs: or(r.inputs, obj(r.inputs)),
    windows: or(r.windows, list(r.windows, w => obj(w) && or((w as { coord?: unknown }).coord, obj((w as { coord?: unknown }).coord)))), awhUnits: or(r.awhUnits, list(r.awhUnits, obj)), refT: or(r.refT, list(r.refT, Number.isFinite)),
  }).find(([, ok]) => !ok);
  return bad ? 'its ' + bad[0] + (bad[0] === 'refT' ? ' is' : ' are') + ' not as gmx-cypher writes them' : null;
}

/** An output beside its record, as its job wrote it: a folder moved as a whole still opens. */
export function outputOf(r: RunRecord, folder: string, name: string, roots: string[]): { text: string | null; problem: string | null } {
  try {
    const b = bytesIn(join(folder, name), roots);
    return sha(b) === r.outputs.find(o => base(o.path) === name)?.sha256 ? { text: b.toString('utf8'), problem: null } : { text: null, problem: name + ' changed since its job wrote it' };
  } catch (e) { return { text: null, problem: whyNot(e, name, folder) }; }
}

export async function readPmf(gmx: GmxState, path: string, roots: string[]): Promise<PmfFiles> {
  const { record: r } = readRun(path, roots, true), odd = oddPart(r);
  if (odd) throw new HttpError(400, path + ' is not a gmx-cypher run record: ' + odd);
  const at = inside(path, roots), folder = dirname(at), wham = r.analysis === 'wham';
  const main = r.status !== 'done' ? null : wham ? mainXvg(r.outputs, base(at).replace(/\.run\.json$/, '')) : lastFrame(r)?.name;
  if (!main) throw new HttpError(400, path + ' is not the record of a PMF');
  const own = (name: string) => outputOf(r, folder, name, roots), p = own(base(main)), histoName = wham ? r.outputs.map(o => base(o.path)).find(n => n.endsWith('_histo.xvg')) : undefined, h = histoName ? own(histoName) : null;
  const first = r.windows?.find(w => w.coord), lacks = wham ? !first?.coord?.dim : !r.refT?.length || !!r.awhUnits?.some(u => u.unit !== 'lambda state' && !u.dim) || !r.awhUnits;
  return {
    record: r, folder, name: base(main), xvg: p.text, problem: p.problem, histo: h?.text ?? null, ...(h?.problem ? { histoProblem: h.problem } : {}),
    ...(lacks ? { read: await runInput(gmx, wham ? (first ?? r.windows?.[0])?.tpr : r.inputs?.runInput, roots, wham) } : {}),
  };
}

/** The temperature and pull coordinate of the run input a record names; why not when it isn't the file its job read. */
async function runInput(gmx: GmxState, f: FileInfo | undefined, roots: string[], wham: boolean): Promise<NonNullable<PmfFiles['read']>> {
  if (typeof f?.path !== 'string') return { why: 'its record names no run input' };
  let at: { path: string; size: number };
  try { at = fileIn(f.path, roots); } catch (e) { return { why: whyNot(e, base(f.path), dirname(f.path)) }; }
  if (!f.sha256) return { why: 'its record has no SHA-256 of ' + base(f.path) + ", so it can't be told whether that is the file the job read" };
  if (!at.path.endsWith('.tpr') || at.size !== f.size || await sha256File(at.path) !== f.sha256) return { why: base(f.path) + ' changed since the job read it' };
  if (!gmx.ok) return { why: 'no working gmx to read ' + base(f.path) + ': set it in settings → gmx' };
  try {
    const d = await dumpText(gmx, at.path, dirname(at.path)), refT = parseRefT(d);
    return { refT, ...(wham ? { coord: pullCoord(d) } : { units: awhUnits(d) }) };
  } catch (e) { return { why: 'gmx dump -s ' + base(f.path) + ' failed: ' + (e as Error).message }; }
}
