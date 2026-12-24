// How a system was built, from its record alone (8c R4): a text to read, for a methods section or a colleague, and the
// inputs its steps read, for the check before it is built again. It is no script (T404), and says what isn't recorded.

import { shellQuote } from '../command'
import type { ComparedRecord } from './compare'
import { at, newest, repartitioned, said, same, text, uses, VALUES, type MadeStep } from './made'
import { NAMES, variantName, variantOf } from './plan'

type Ran = MadeStep & { cwd: string; stdin?: string; changes?: string[]; started: string; ended?: string; error?: string; version?: string }
/** What of a build.json the text says. */
export interface BuiltRecord extends Omit<ComparedRecord, 'steps'> {
  runner: string; started: string; status: string; steps: Ran[]; notes: string[]; submit: string[]; files: Record<string, { sha256: string; step: number }>
  moved?: { from: string; to: string; when?: string; why?: string; donor?: number; walker?: number; window?: number }[]
  windows?: { window: number; centre: number; k: number; time?: number; pullx?: number; start?: number; reference?: number; donor?: number; last?: boolean }[]
}
/** An input then and now; `copy`: where the text it had is kept, below the base folder. */
export interface InputThen { path: string; state: 'same' | 'changed' | 'gone' | 'by name only' | 'two texts' | 'not recorded' | 'not read yet'; copy: string | null }
/** The check before a system is built again exactly: the new one's method, its inputs, what one build can't do as it was done, what only how it is run differs in, and the versions then and now. */
export interface AgainCheck { method: string; inputs: InputThen[]; unlike: string[]; nothing: string[]; made: string[]; gmx: string | null }

/** Each input the newest finished steps read, by its path below the base folder, with every SHA-256 it had; null: known by its name only. The system's own copy counts as the input it is of. */
export function inputsRead(rec: Pick<ComparedRecord, 'steps' | 'system'>): Map<string, (string | null)[]> {
  const own = rec.system.dir + '/', out = new Map<string, (string | null)[]>()
  for (const s of newest(rec.steps).values()) for (const [p, sha] of Object.entries(s.reads ?? {})) {
    const path = p.startsWith(own + NAMES.inputs + '/') ? p.slice(own.length) : p, had = out.get(path) ?? []
    if (!/^(solutions|scripts)\//.test(path) && !had.includes(sha)) out.set(path, [...had, sha])
  }
  return out
}

/** The system's own files that a later step read with another text than the one written: edited by hand in between, which no command says. */
export function edited(rec: Pick<BuiltRecord, 'steps' | 'system' | 'files'>): string[] {
  const own = rec.system.dir + '/', out = new Map<string, string>()
  for (const s of newest(rec.steps).values()) for (const [p, sha] of Object.entries(s.reads ?? {})) if (p.startsWith(own) && sha && rec.files[p]?.step < s.i! && rec.files[p].sha256 !== sha && !out.has(p)) out.set(p, p.slice(own.length) + ' was edited after gmx-cypher wrote it, before ' + s.label + ' read it')
  return [...out.values()]
}

/** The walkers prepared from another's start frame once their own failed: from which. */
export const walkerDonors = (rec: Pick<BuiltRecord, 'moved' | 'files' | 'system'>): Map<number, number> =>
  new Map((rec.moved ?? []).flatMap(m => (m.walker != null && m.donor != null && rec.files[m.from + '/start.gro']?.step === -1 ? [[m.walker, m.donor] as const] : [])))

const time = (iso?: string) => (iso ?? '').slice(0, 16).replace('T', ' ')
const DOES: Record<string, (a: string[]) => string> = {
  copy: a => 'copied ' + a[0] + ' to ' + a[1], rename: a => 'renamed ' + a[0] + ' to ' + a[1], write: a => 'wrote ' + a[0], read: a => 'read ' + a[0], wait: a => 'waited for ' + a[0],
}

/** The text. `runner`: the gmx-cypher that writes it; `base`: the base folder now, which the record may have under another path. */
export function howBuilt(rec: BuiltRecord, runner: string, base = '', now = new Date()): string {
  const { dir, method, saccharide, sequence } = rec.system, is = variantOf(rec.system), v = rec.values ?? {}, sc = rec.plan.science, done = rec.steps.filter(s => s.status === 'done'), used = new Set(done.flatMap(s => uses(s)))
  const donors = walkerDonors(rec), old = done.filter(s => !s.reads).length, inputs = inputsRead(rec), ran = rec.steps.filter(s => s.program === 'gmx' || s.program === 'python'), versions = new Map<string, number>()
  for (const s of ran) { const name = s.version ? (s.program === 'gmx' ? 'GROMACS ' : '') + s.version : s.program + ': not recorded'; versions.set(name, (versions.get(name) ?? 0) + 1) }
  const nm = (x: number) => Number(x.toFixed(3)) + ' nm', out: string[] = [], part = (title: string, lines: string[]) => out.push('', title.toUpperCase(), ...(lines.length ? lines : ['nothing']).map(l => '  ' + l))
  out.push('How ' + [method, saccharide, sequence].join(' / ') + ' was built', '', 'Written by gmx-cypher ' + runner + ' on ' + time(now.toISOString()) + ' from the system\'s record, build.json, and nothing else. Times are UTC.', 'BASE is the base folder; every other path is below it.')
  part('the system', ['folder: ' + dir, 'build plan: ' + rec.plan.name, 'variant: ' + variantName(is) + ' · ' + (is.fast ? 'TIP3PF' : 'TIP3P') + ' water, hydrogen masses ' + (repartitioned(rec.steps) ? 'repartitioned by gromologist' : is.hmr ? 'not repartitioned: that step isn\'t done' : 'as the force field has them'), 'steps: ' + done.length + ' done' + (rec.steps.length > done.length ? ', ' + (rec.steps.length - done.length) + ' not' : '') + ', from ' + time(rec.steps[0]?.started) + ' to ' + time(rec.steps.at(-1)?.ended ?? rec.steps.at(-1)?.started), 'state: ' + (rec.status === 'cluster' ? 'waits for the cluster' : rec.status)])
  part('versions', [...[...versions].map(([name, n]) => name + ' · ' + n + ' step' + (n > 1 ? 's' : '')), 'gmx-cypher ' + rec.runner + ', the last to build it; build_peptide.py and hmr.py are its own'])
  part('inputs, by the SHA-256 each had when its steps read it', [...[...inputs].sort().flatMap(([p, sums]) => [p, ...sums.map(h => '  ' + (h ? 'SHA-256 ' + h : 'known by its name only: a file edited in it doesn\'t show here'))]), 'other files that the topology includes, such as ff/' + saccharide + '-ADD.itp, are not listed', ...(old ? ['what these steps read was not recorded: ' + old + ', from a gmx-cypher before it did'] : [])])
  part('values of the build plan', [...(old ? ['the values below are what its build.json has, and may not be what ran'] : []), ...VALUES.filter(k => used.has(k)).map(k => said(k) + ': ' + text(at(sc, k, rec.system), k)), ...(done.some(s => s.stage === 'walkers') ? ['walkers: ' + sc.walkers.join(', ') + ' nm'] : []),
    ...done.flatMap(s => Object.entries(s.under ?? {}).map(([k, x]) => 'but ' + s.stage + ', ' + s.label + ' ran with ' + said(k) + ' ' + text(x, k)))])
  part('worked out on the way', [...(v.net != null ? ['net charge before the salt: ' + v.net + ' e'] : []), ...(v.np != null ? ['ions added: ' + v.np + ' ' + sc.positive + ' and ' + v.nn + ' ' + sc.negative] : []),
    ...sc.walkers.flatMap((x, i) => (donors.has(i + 1) ? ['walker ' + (i + 1) + ': ' + x + ' nm, from walker ' + donors.get(i + 1) + '\'s start'] : v['t' + (i + 1)] != null ? ['walker ' + (i + 1) + ': ' + x + ' nm, the pull\'s frame at ' + v['t' + (i + 1)] + ' ps'] : [])),
    ...(rec.windows ?? []).map(w => 'window ' + w.window + ': centre ' + w.centre + ' nm, k ' + w.k + ' kJ mol⁻¹ nm⁻²' + (w.donor != null ? ', from window ' + w.donor + '\'s ' + (w.last ? 'last frame' : 'start') : w.time != null ? ', the pull\'s frame at ' + w.time + ' ps' : '') + (w.pullx != null ? ' (' + nm(w.pullx) + ' in pullx.xvg)' : '') + (w.start != null ? ', at ' + nm(w.start) + ' by grompp' : ''))])
  // The windows' files are made from one, so its changes are said once.
  const told = (s: Ran) => rec.steps.findIndex(x => same(x.changes, s.changes))
  part('every step, in the order they ran', rec.steps.flatMap((s, i) => {
    const mdp = (a: string) => (a.startsWith('/') && a.includes('/' + NAMES.inputs + '/') ? 'BASE' + (a.includes('/' + dir + '/') ? '/' + dir : '') + '/' + NAMES.inputs + '/' + a.split('/').pop() : a), cmd = s.program === 'gmx' || s.program === 'python'
    return [String(i + 1).padStart(3) + '. ' + s.label, ...[s.stage + ', in ' + s.cwd + ' · ' + time(s.started), cmd ? '$ ' + [s.program, ...s.argv].map(a => shellQuote(mdp(a))).join(' ') : 'gmx-cypher ' + DOES[s.program](s.argv), ...(s.changes ? (told(s) === i ? s.changes : ['changed as in step ' + (told(s) + 1)]) : []), ...(s.stdin ? ['answers: ' + s.stdin.trim().split('\n').join(' ⏎ ')] : []), ...(s.status !== 'done' ? [s.status + (s.error ? ': ' + s.error.replace(/\n/g, ' · ') : '')] : [])].map(l => '   ' + l)]
  }))
  part('for the cluster', [...rec.submit, 'what ran there is not in this record: each folder\'s .log says it'])
  part('changed since', [...edited(rec), ...(rec.moved ?? []).map(m => time(m.when) + '  ' + (m.why ?? (m.walker != null ? 'walker ' + m.walker : 'window ' + m.window) + ' failed, prepared again from ' + m.donor + '\'s start') + ': ' + (m.from === dir ? 'the solution builder\'s files' : m.from.replace(dir + '/', '') + '/') + ' → ' + m.to.replace(dir + '/', '') + '/')])
  part('notes', rec.notes.flatMap(n => n.split('\n')))
  out.push('', 'The same commands on the same files give a system built the same way, not the same trajectory: genion draws a new random seed, so does grompp where an mdp leaves the seed to it, and mdrun does not repeat itself bit for bit.')
  // An error or a note may name the base folder, which holds the name of its owner.
  const bases = new Set([...(base ? [base] : []), ...rec.steps.flatMap(s => s.argv.flatMap(a => (a.startsWith('/') && a.endsWith('.mdp') && a.includes('/' + NAMES.inputs + '/') ? [a.split('/' + (a.includes('/' + dir + '/') ? dir + '/' : '') + NAMES.inputs + '/')[0]] : [])))])
  // So may the system's folder on the cluster's storage, which a note about a job names.
  return [...bases].reduce((t, b) => t.replaceAll(b, 'BASE'), out.map(l => l.trimEnd()).join('\n') + '\n').replace(new RegExp('/\\S+/(?=' + dir.replace(/[^\w/]/g, '\\$&') + ')', 'g'), 'BASE/')
}
