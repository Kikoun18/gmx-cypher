// Sending a result (R6c, T35, T36): the g(r) file is copied, exclusively, into <project folder>/_inbox/ under a
// name free there (the Matrix's uniqueName); the Matrix lists it under Vault → Untracked files, and attaching it
// opens the upload dialog. The job's record goes beside it in gmx-cypher's own space (R14a), the only other write.

import { constants, copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { safeFileName, uniqueName } from '../../matrix/src/lib/storage/path';
import { recordComplete, type RunRecord } from '../src/lib/record';
import { spacePaths } from '../src/lib/space';
import { HttpError } from './http';
import { copyRecord } from './space';
import type { VaultView } from './vault';

/** No `--` (the Matrix finds `slug--id` folders by ID) and none of its own `_sequences`, `_imports`, `_restored`. */
export const INBOX = '_inbox';

export const cannotWrite = (project: { name: string }, e: unknown) => new HttpError(409, INBOX + ' of ' + project.name + ' can\'t be written: ' + (e as Error).message);
/** The project's inbox, made when it isn't there; one that is a link is refused (T532). */
export function inboxOf(v: VaultView, project: { name: string; dir: string }): string {
  const projectDir = join(v.path, project.dir), inbox = join(projectDir, INBOX);
  if (!existsSync(projectDir)) throw new HttpError(409, 'the folder of ' + project.name + ' is missing: ' + projectDir);
  if (lstatSync(inbox, { throwIfNoEntry: false })?.isSymbolicLink()) throw new HttpError(409, INBOX + ' of ' + project.name + ' is a link: nothing is written through it, since it can lead out of the vault');
  try { mkdirSync(inbox, { recursive: true }); } catch (e) { throw cannotWrite(project, e); }
  return inbox;
}

export function sendToInbox(v: VaultView, project: { id: string; name: string; dir: string }, xvg: string, name: string, pmfUrl: string | null) {
  if (!name || safeFileName(name) !== name) throw new HttpError(400, name + ' is not a plain file name (as the Matrix would save it: ' + safeFileName(name) + ')');
  const inbox = inboxOf(v, project), final = uniqueName(name, readdirSync(inbox));
  copyFileSync(xvg, join(inbox, final), constants.COPYFILE_EXCL);
  return { path: project.dir + '/' + INBOX + '/' + final, name: final, renamed: final !== name, ...inTheMatrix(project, 'attach ' + final + ': the upload dialog shows where it lands', pmfUrl) };
}
/** What to do next, and the project's address there. */
export const inTheMatrix = (project: { id: string; name: string }, attach: string, pmfUrl: string | null) => ({
  next: ['open ' + project.name + ' in the Matrix', 'Vault → Check folder now (or reload the page): the Matrix rescans the folder only then', 'Vault → Untracked files → ' + attach],
  ...(pmfUrl ? { link: pmfUrl.replace(/#.*$/, '') + '#/p/' + project.id + '/all' } : {}),
});

/**
 * A sent result's record, kept in the space under the sent file's SHA-256 (R14a, T158): the output that is the sent file
 * (review: a job's other .xvg files are listed before it), its path in the space, or null with the reason (a record that
 * isn't complete, a space that can't be written). The file is already sent then: a failed copy never undoes that. The
 * same result sent again finds its copy already there.
 */
export function keepRecord(v: VaultView, recordPath: string, sent: string, roots: string[], by: string): { record: string | null; recordError?: string } {
  try {
    const r = JSON.parse(readFileSync(recordPath, 'utf8')) as RunRecord, sha = r.outputs.find(o => basename(o.path) === basename(sent))?.sha256;
    if (!recordComplete(r) || !sha) return { record: null, recordError: 'the record is not complete, or names no SHA-256 of ' + basename(sent) };
    copyRecord(v.path, sha, r, roots, homedir(), by);
    return { record: spacePaths.record(sha) };
  } catch (e) { return { record: null, recordError: (e as Error).message } }
}

