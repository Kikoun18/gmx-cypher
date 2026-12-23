// Files by path, only inside the allowed folders (T10), and uploads written once (T11).

import { createHash, randomBytes } from 'node:crypto';
import { createReadStream, createWriteStream, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, sep } from 'node:path';
import type { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { safeFileName } from '../../matrix/src/lib/storage/path';
import { inputRole } from '../src/lib/inputs';
import { HttpError } from './http';

export const within = (p: string, root: string) => p === root || p.startsWith(root + sep);
export const real = (p: string) => { try { return realpathSync(p); } catch { return null; } };

/** The real path of `path`, if it exists and lies inside one of `roots` once every link is followed. */
export function inside(path: string, roots: string[]): string {
  const r = real(path);
  if (!r) throw new HttpError(404, 'no such file or folder: ' + path);
  if (!roots.map(real).some(root => root && within(r, root))) throw new HttpError(403, path + ' is outside the allowed folders');
  return r;
}

/** A file inside the allowed folders with its size, for a path a record names: a folder, or a named pipe, whose reading would never end, is refused (review). */
export function fileIn(path: string, roots: string[]): { path: string; size: number } {
  const p = inside(path, roots), st = statSync(p);
  if (!st.isFile()) throw new HttpError(400, path + ' is not a file');
  return { path: p, size: st.size };
}
const WHOLE_MAX = 256 << 20;
/** That file's bytes, one of at most 256 MB: no text gmx writes for a page is near it. */
export function bytesIn(path: string, roots: string[]): Buffer {
  const f = fileIn(path, roots);
  if (f.size > WHOLE_MAX) throw new HttpError(413, path + ' is over 256 MB');
  return readFileSync(f.path);
}

export interface Entry { name: string; kind: 'dir' | 'file'; size: number; mtime: number; role: ReturnType<typeof inputRole> }
export interface Listing { path: string; parent: string | null; entries: Entry[]; hidden: number }

/** Folders and GROMACS files of one allowed folder; dot-files and other files are only counted, links out are left out. */
export function listFolder(path: string, roots: string[]): Listing {
  const dir = inside(path, roots), entries: Entry[] = [];
  let hidden = 0;
  for (const name of readdirSync(dir).sort((a, b) => a.localeCompare(b))) {
    const r = real(join(dir, name));
    if (!r || !roots.map(real).some(root => root && within(r, root))) continue;
    const st = statSync(r);
    const role = inputRole(name);
    if (name.startsWith('.') || (!st.isDirectory() && !role)) { hidden++; continue; }
    entries.push({ name, kind: st.isDirectory() ? 'dir' : 'file', size: st.isDirectory() ? 0 : st.size, mtime: Math.round(st.mtimeMs), role: st.isDirectory() ? null : role });
  }
  entries.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'dir' ? -1 : 1));
  const up = dirname(dir);
  return { path: dir, parent: up !== dir && roots.map(real).some(root => root && within(up, root)) ? up : null, entries, hidden };
}

/** Names in a folder (for suggestions); empty if it isn't an allowed folder. */
export function namesIn(dir: string, roots: string[]): string[] {
  try { return readdirSync(inside(dir, roots)); } catch { return []; }
}

/** A new folder <home>/<kind>/<time>-<random>; it fails rather than reuse one. */
export function newFolder(home: string, kind: string): string {
  const dir = join(home, kind, new Date().toISOString().replace(/\D/g, '').slice(0, 14) + '-' + randomBytes(4).toString('hex'));
  mkdirSync(dirname(dir), { recursive: true });
  mkdirSync(dir);
  return dir;
}

/** Streams an upload to <home>/uploads/<new id>/<safe name>, created exclusively: never overwrites, never held in memory. */
export async function saveUpload(body: Readable, home: string, name: string): Promise<{ path: string; size: number; sha256: string }> {
  const dir = newFolder(home, 'uploads');
  const path = join(dir, safeFileName(name));
  const hash = createHash('sha256');
  let size = 0;
  body.on('data', (c: Buffer) => { size += c.length; hash.update(c); });
  await pipeline(body, createWriteStream(path, { flags: 'wx' }));
  return { path, size, sha256: hash.digest('hex') };
}

/** A file's SHA-256, streamed: a trajectory of many GB is never held in memory. */
export async function sha256File(path: string): Promise<string> {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk as Buffer);
  return hash.digest('hex');
}

/**
 * Replaces a file this job made with new text, whole or not at all (R2b): written to `<path>.tmp-<tag>`, created
 * exclusively, then renamed into place. A reader sees the old file or the new one, never half of one.
 */
export function replaceOwn(path: string, text: string, tag: string) {
  const tmp = path + '.tmp-' + tag;
  writeFileSync(tmp, text, { flag: 'wx' });
  try { renameSync(tmp, path); } catch (e) { rmSync(tmp, { force: true }); throw e; }
}
