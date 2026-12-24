// The overview (R2a, T271): any systems in one table, built here or found. The server lists the folders a template
// takes, names only, inside the allowed folders, and writes nothing; the rows say which stages are done, what is
// missing in words, the system's cluster jobs (by the input folder qq printed) and the PMFs gmx-cypher made in it.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { stateOf } from '../src/lib/cluster';
import { DEFAULT_PLAN } from '../src/lib/build/plan';
import { OVERVIEW_TEMPLATE, overviewRows, overviewTemplateProblem, repeatOf, stagesText, type ListedFolder, type OverviewListing, type OverviewRow } from '../src/lib/build/overview';
import { checkFindings, checkReport, inputsOf, LENGTHS, logEnd, plannedText, runs, type CheckedInput } from '../src/lib/build/syscheck';
import { parseDump } from '../src/lib/gmxText';
import { listOverview } from '../server/overview';
import { checkSystems } from '../server/syscheck';
import type { GmxState } from '../server/gmx';
import { apiServer, cleanTmp, RUNNER, tmp } from './helpers';

afterEach(cleanTmp);

const folder = (rel: string, o: Partial<ListedFolder> = {}): ListedFolder => {
  const [method, saccharide, sequence] = rel.split('/');
  return { rel, method, saccharide, sequence, plan: null, windows: null, files: [], stages: {}, parts: {}, pmfs: [], ...o };
};
const listing = (folders: ListedFolder[]): OverviewListing => ({ root: '/data/base/solutions', template: OVERVIEW_TEMPLATE, at: 'solutions', folders, unread: [], more: false });
// A row's stages as one word each: d done, s started (with the walkers' or windows' count), - none, . not in its plan.
const marks = (r: OverviewRow) => r.stages.map(s => (s.state === 'done' ? 'd' : s.state === 'started' ? 's' + (s.of != null ? s.done + '/' + s.of : '') : s.planned ? '-' : '.')).join(' ');
const table = (rows: OverviewRow[]) => rows.map(r => [r.rel, r.base, r.repeat, r.origin, marks(r), stagesText(r), r.findings.join('; ') || '—', r.jobs.map(j => j.id + ' ' + j.state.letter + ' ' + j.stage + (j.window ? '/' + j.window : '')).join(', ') || '—', r.pmfs.map(p => p.kind).join(', ') || '—'].join(' | '));

describe('overviewRows (R2a, T271)', () => {
  it('the listing as rows: built here, found, a repeat, a folder that is not a system; jobs by their input folder; PMFs found', () => {
    const l = listing([
      folder('hmr+fast+6/ha/WRWYCR', {
        plan: ['sb', 'min', 'nvt', 'npt', 'pull', 'walkers'], files: ['01.conf.gro', '2.solvated.gro', '3.salted.gro', 'build.json'],
        stages: { '4.minim': ['4.minim.gro', '4.minim.tpr'], '5.eqnvt': ['5.eqnvt.gro'], '6.eqnpt': ['6.eqnpt.gro'], '8.pull': ['8.pull.gro'], '9.multiwalker': [] },
        parts: { '9.multiwalker': { 1: ['9.multiwalker.gro'], 2: ['9.multiwalker.tpr'], failed: [] } },
        pmfs: [{ kind: 'multiwalker awh', path: '9.multiwalker/1/awh/awh_t5000.xvg', record: '9.multiwalker/1/awh/awh.run.json', job: 'j1', ended: '2026-12-01T10:00:00Z' }],
      }),
      folder('hmr+fast+6r/ha/WRWYCR', { files: ['3.salted.gro'], stages: { '4.minim': ['4.minim.gro'], '5.eqnvt': ['5.eqnvt.tpr'] } }),
      folder('charmm+4/o111/MMMMMMMM', {
        files: ['3.salted.gro'], stages: { '4.minim': ['4.minim.gro'], '5.eqnvt': ['5.eqnvt.gro'], '6.eqnpt': ['6.eqnpt.tpr'], '9.us': [] },
        parts: { '9.us': { 1: ['9.us.gro'], 2: ['9.us.tpr'], 3: ['9.us.tpr'] } },
      }),
      folder('notes/ha/old', { files: ['readme.txt'] }),
      folder('m/ha/aa', { files: ['01.conf.gro'] }),
    ]);
    const jobs = [
      { id: '1374603', state: stateOf('R'), inputDir: '/storage/home/x/solutions/hmr+fast+6/ha/WRWYCR/9.multiwalker' },
      { id: '1374604', state: stateOf('Q'), inputDir: '/storage/home/x/solutions/charmm+4/o111/MMMMMMMM/9.us/2' },
      // Another tree's folder of the same name: not this root's system.
      { id: '1374605', state: stateOf('R'), inputDir: '/storage/home/x/elsewhere/charmm+4/o111/MMMMMMMM/6.eqnpt' },
      { id: '1374606', state: stateOf('Q'), inputDir: null },
    ];
    const { rows, skipped } = overviewRows(l, jobs);
    expect(table(rows)).toEqual([
      'm/ha/aa | m | 0 | found | s - - - - - - - | 0 stages done | no 3.salted.gro | — | —',
      'hmr+fast+6/ha/WRWYCR | hmr+fast+6 | 0 | built here | d d d d . d s1/2 . | 5 of 6 stages done | 9.multiwalker: 1 of 2 walkers done | 1374603 R walkers | multiwalker awh',
      'hmr+fast+6r/ha/WRWYCR | hmr+fast+6 | 1 | found | d d s - - - - - | 2 stages done | 5.eqnvt: no .gro | — | —',
      'charmm+4/o111/MMMMMMMM | charmm+4 | 0 | found | d d d s - - - s1/3 | 3 stages done | 6.eqnpt: no .gro; 9.us: 1 of 3 windows done | 1374604 Q us/2 | —',
    ]);
    expect(skipped).toEqual([{ rel: 'notes/ha/old', why: 'not a system: no build.json, no 3.salted.gro, no stage folder' }]);
  });

  it('windows built here: those of the system\'s plan count, a folder it doesn\'t have is named beside them; with no plan, every folder counts (8b R1)', () => {
    const parts = { '9.us': { 1: ['9.us.gro'], 2: ['9.us.tpr'], 4: ['9.us.gro'], 9: ['9.us.gro'], 12: [] } }, o = { files: ['3.salted.gro'], stages: { '9.us': [] }, parts };
    const row = (more: Partial<ListedFolder>) => overviewRows(listing([folder('m/ha/aa', { ...o, ...more })])).rows[0], said = (r: OverviewRow) => [marks(r).split(' ').pop(), r.findings, r.notInPlan];
    expect(said(row({ plan: ['sb', 'us'], windows: [1, 2, 3, 9] }))).toEqual(['s2/3', ['9.us: 2 of 3 windows done'], ['9.us/4', '9.us/12']]);
    expect(said(row({ plan: ['sb', 'us'], windows: [1, 9] }))).toEqual(['d', [], ['9.us/2', '9.us/4', '9.us/12']]);
    expect(said(row({}))).toEqual(['s3/5', ['9.us: 3 of 5 windows done'], []]);
  });

  it('a repeat is the method folder with r, r1, r2 … when the method itself is there (repeatName)', () => {
    const ms = new Set(['m', 'hmr+fast+6']);
    expect(repeatOf('m', ms)).toEqual({ base: 'm', repeat: 0 });
    expect(repeatOf('mr', ms)).toEqual({ base: 'm', repeat: 1 });
    expect(repeatOf('mr1', ms)).toEqual({ base: 'm', repeat: 2 });
    expect(repeatOf('hmr+fast+6r4', ms)).toEqual({ base: 'hmr+fast+6', repeat: 5 });
    // Not a repeat: no such method, or a number repeatName never writes.
    expect(repeatOf('qr', ms)).toEqual({ base: 'qr', repeat: 0 });
    expect(repeatOf('mr0', ms)).toEqual({ base: 'mr0', repeat: 0 });
  });

  it('a template the overview walks: a fixed depth with {method}, {column} and {seq}', () => {
    expect(overviewTemplateProblem(OVERVIEW_TEMPLATE)).toBeNull();
    expect(overviewTemplateProblem('runs/{*}/{method}/{column}/{seq}')).toBeNull();
    expect(overviewTemplateProblem('**/{method}/{column}/{seq}')).toBe('the template has **: the overview walks a fixed number of folders down');
    expect(overviewTemplateProblem('{column}/{seq}')).toBe('the template needs {method}: a row is a method, a saccharide and a sequence');
    expect(overviewTemplateProblem(' ')).toBe('the template is empty');
  });
});

/** Every path under d with its size and time: the same before and after means nothing was written. */
const snapshot = (d: string): string[] => readdirSync(d, { recursive: true, withFileTypes: true }).map(e => { const p = join(e.parentPath, e.name), s = statSync(p); return p + ' ' + s.size + ' ' + s.mtimeMs; }).sort();
const file = (p: string, text = '') => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); };

/** A base folder with a system built here, one found, a folder that is not a system, a dot folder and a link out. */
function tree() {
  const top = tmp('overview'), base = join(top, 'base'), sol = join(base, 'solutions'), out = join(top, 'outside');
  const built = join(sol, 'm/ha/aa');
  file(join(built, '3.salted.gro'));
  file(join(built, '4.minim/4.minim.gro'));
  file(join(built, '9.multiwalker/1/9.multiwalker.gro'));
  file(join(built, '9.multiwalker/2/9.multiwalker.tpr'));
  file(join(built, 'build.json'), JSON.stringify({
    format: 'gmx-cypher build', version: 1, runner: '0', build: 'b1', system: { dir: 'solutions/m/ha/aa', method: 'm', saccharide: 'ha', sequence: 'aa' },
    plan: DEFAULT_PLAN, started: '2026-12-01T09:00:00Z', status: 'cluster', steps: [], files: {}, backups: [], folders: [], notes: [], submit: [],
  }));
  // Walker 1's AWH job of set-up's, finished, and one still running (not a PMF yet).
  file(join(built, '9.multiwalker/1/awh/awh.run.json'), JSON.stringify({ format: 'gmx-cypher run', version: 3, analysis: 'awh', record: 'awh.run.json', job: 'j1', status: 'done', ended: '2026-12-02T10:00:00Z', outputs: [{ kind: 'xvg', path: '/x/awh_t1000.xvg', sha256: 'a' }, { kind: 'xvg', path: '/x/awh_t5000.xvg', sha256: 'b' }] }));
  file(join(built, '9.multiwalker/1/awh/awh2.run.json'), JSON.stringify({ format: 'gmx-cypher run', version: 3, analysis: 'awh', record: 'awh2.run.json', job: 'j2', status: 'running', complete: false, outputs: [] }));
  file(join(sol, 'mr/ha/aa/3.salted.gro'));
  file(join(sol, 'mr/ha/aa/9.us/1/9.us.gro'));
  file(join(sol, 'mr/ha/aa/9.us/wham/wham.run.json'), JSON.stringify({ format: 'gmx-cypher run', version: 3, analysis: 'wham', record: 'wham.run.json', job: 'j3', status: 'done', ended: '2026-12-03T10:00:00Z', outputs: [{ kind: 'xvg', path: '/x/wham_profile.xvg', sha256: 'c' }] }));
  file(join(sol, 'm/ha/bb/notes.txt'));
  file(join(sol, '.trash/ha/aa/3.salted.gro'));
  file(join(out, 'ha/aa/3.salted.gro'));
  symlinkSync(out, join(sol, 'out'));
  return { top, base, sol, out };
}

describe('listOverview (R2a): names only, inside the allowed folders, nothing written', () => {
  it('lists each folder the template takes with its files, stage folders, walkers, windows and PMFs', () => {
    const { base, sol } = tree(), before = snapshot(base);
    const l = listOverview(sol, OVERVIEW_TEMPLATE, [base]);
    expect(snapshot(base)).toEqual(before);
    expect(l).toMatchObject({ template: OVERVIEW_TEMPLATE, at: 'solutions', more: false, unread: ['out: a link out of the allowed folders'] });
    expect(l.folders.map(f => f.rel)).toEqual(['m/ha/aa', 'm/ha/bb', 'mr/ha/aa']);
    const [built, notes, found] = l.folders;
    expect(built).toMatchObject({ method: 'm', saccharide: 'ha', sequence: 'aa', plan: DEFAULT_PLAN.stages.filter(s => s.on).map(s => s.id), files: ['3.salted.gro', 'build.json'] });
    expect(built.stages).toEqual({ '4.minim': ['4.minim.gro'], '9.multiwalker': [] });
    expect(built.parts).toEqual({ '9.multiwalker': { 1: ['9.multiwalker.gro'], 2: ['9.multiwalker.tpr'] } });
    // The windows' numbers of a plan that has the stage on; this one, the default, has it off.
    expect([built.windows, notes.windows, found.windows]).toEqual([null, null, null]);
    const rec = JSON.parse(readFileSync(join(sol, 'm/ha/aa/build.json'), 'utf8'));
    rec.plan.stages.at(-1).on = true; writeFileSync(join(sol, 'm/ha/aa/build.json'), JSON.stringify(rec));
    expect(listOverview(sol, OVERVIEW_TEMPLATE, [base]).folders[0].windows).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    writeFileSync(join(sol, 'm/ha/aa/build.json'), JSON.stringify({ ...rec, plan: DEFAULT_PLAN }));
    expect(built.pmfs).toEqual([{ kind: 'multiwalker awh', path: '9.multiwalker/1/awh/awh_t5000.xvg', record: '9.multiwalker/1/awh/awh.run.json', job: 'j1', ended: '2026-12-02T10:00:00Z' }]);
    expect(notes).toMatchObject({ plan: null, files: ['notes.txt'], stages: {} });
    expect(found).toMatchObject({ plan: null, pmfs: [{ kind: 'wham', path: '9.us/wham/wham_profile.xvg', job: 'j3' }], parts: { '9.us': { 1: ['9.us.gro'] } } });
  });

  it('a link inside the allowed folders is followed; outside them the root is refused; a template with ** is refused', () => {
    const { top, base, sol, out } = tree();
    // Allowing the outside folder too: the link is followed, and its folder listed under the link's name.
    expect(listOverview(sol, OVERVIEW_TEMPLATE, [base, out])).toMatchObject({ unread: [] });
    expect(listOverview(sol, OVERVIEW_TEMPLATE, [base, out]).folders.map(f => f.rel)).toEqual(['m/ha/aa', 'm/ha/bb', 'mr/ha/aa', 'out/ha/aa']);
    // A literal folder in the template: only that folder is walked.
    expect(listOverview(sol, 'zz/{method}/{column}/{seq}', [base]).folders).toEqual([]);
    expect(listOverview(base, 'solutions/{method}/{column}/{seq}', [base]).folders.map(f => f.rel)).toEqual(['solutions/m/ha/aa', 'solutions/m/ha/bb', 'solutions/mr/ha/aa']);
    expect(() => listOverview(out, OVERVIEW_TEMPLATE, [base])).toThrow(/outside the allowed folders/);
    expect(() => listOverview(top, '**/{method}/{column}/{seq}', [top])).toThrow('the template has **: the overview walks a fixed number of folders down');
  });
});

describe('POST /api/build/overview (R2a)', () => {
  it('the base folder\'s solutions/ by default, another root with a template, no jobs before the cluster tab has read any', async () => {
    const { base, sol, out } = tree(), s = await apiServer();
    expect(await s.call('/api/build/overview', {})).toMatchObject({ status: 409, json: { error: 'no base folder: set it in settings → symbuilder' } });
    await s.call('/api/config', { allow: [base], base });
    const r = await s.call('/api/build/overview', {});
    expect(r).toMatchObject({ status: 200, json: { root: sol, template: OVERVIEW_TEMPLATE, at: 'solutions', read: null, jobs: [] } });
    expect(r.json.folders.map((f: ListedFolder) => f.rel)).toEqual(['m/ha/aa', 'm/ha/bb', 'mr/ha/aa']);
    expect(await s.call('/api/build/overview', { root: out, template: '{method}/{column}/{seq}' })).toMatchObject({ status: 403 });
    expect(await s.call('/api/build/overview', { root: sol, template: '{seq}' })).toMatchObject({ status: 400, json: { error: 'the template needs {method}, {column}: a row is a method, a saccharide and a sequence' } });
    await s.close();
  });
});

// Real gmx dump -s heads: 2025.4's (ref-t 360 K, no pull coordinate, 20000 steps of 0.001 ps) and an umbrella window's
// (300 K, a distance pull at 0.3 nm with k 2000, 10000 steps of 0.002 ps).
const HEAD = parseDump(readFileSync(RUNNER + 'test/fixtures/gmx-2025.4/dump-head.txt', 'utf8'));
const WINDOW = parseDump(readFileSync(RUNNER + 'test/fixtures/wham/dump-head.txt', 'utf8'));

describe('the check (R2b, T272, T294)', () => {
  const f = folder('m/ha/aa', {
    plan: ['sb', 'min', 'nvt', 'npt', 'pull', 'us'], files: ['3.salted.gro', 'build.json'],
    stages: { '4.minim': ['4.minim.tpr', '4.minim.gro'], '5.eqnvt': ['5.eqnvt.tpr', '5.eqnvt.gro'], '6.eqnpt': ['6.eqnpt.gro'], '8.pull': ['8.pull.tpr', '8.pull.gro'], '9.us': [] },
    parts: { '9.us': { 1: ['9.us.tpr', '9.us.gro'], 2: ['9.us.tpr'], 3: [], 4: [] } },
  });
  const [row] = overviewRows(listing([f])).rows;
  it('the run inputs a system holds: each stage folder\'s <folder>.tpr, each window\'s; none where it is not there', () => {
    expect(inputsOf(f, row).map(i => i.folder + (i.part ? '/' + i.part : '') + ' ' + (i.tpr ?? '–'))).toEqual([
      '4.minim 4.minim/4.minim.tpr', '5.eqnvt 5.eqnvt/5.eqnvt.tpr', '6.eqnpt –', '8.pull 8.pull/8.pull.tpr', '9.us/1 9.us/1/9.us.tpr', '9.us/2 9.us/2/9.us.tpr', '9.us/3 –', '9.us/4 –',
    ]);
  });
  it('walkers or windows sharing a message: consecutive ones as a range', () => {
    expect([[1], [1, 2], [1, 2, 3], [1, 2, 3, 5, 7, 8, 9, 10]].map(runs)).toEqual(['1', '1, 2', '1–3', '1–3, 5, 7–10']);
  });
  it('findings from real gmx dump heads: what is missing, no pull coordinate where the stage pulls, a dump that failed, ref-t that differs', () => {
    const dumps: Record<string, Partial<CheckedInput>> = {
      '4.minim': { dump: HEAD }, '5.eqnvt': { dump: HEAD }, '8.pull': { dump: HEAD }, '9.us/1': { dump: WINDOW }, '9.us/2': { dump: null, error: 'File input/output error' },
    };
    const inputs = inputsOf(f, row).map(i => ({ ...i, dump: null, ...dumps[i.folder + (i.part ? '/' + i.part : '')] }) as CheckedInput);
    expect(checkFindings(row, inputs)).toEqual([
      '9.us: 1 of 4 windows done',
      '6.eqnpt: no 6.eqnpt.tpr',
      '8.pull: its run input has no pull coordinate',
      '9.us/2: gmx dump -s 9.us.tpr: File input/output error',
      // Two windows with one message: one line.
      '9.us/3, 4: no 9.us.tpr',
      // The minimisation's 360 K is left out: it has no temperature to keep.
      'ref-t differs: 360 K in 5.eqnvt, 8.pull; 300 K in 9.us/1',
    ]);
    expect(plannedText(inputs[0])).toBe('20000 steps');
    expect(plannedText(inputs[1])).toBe('0.02 ns');
    const text = checkReport({ day: '2026-12-11', hm: '09:41', gmx: '2025.4', root: '/data/base/solutions', template: OVERVIEW_TEMPLATE, systems: [{ rel: 'm/ha/aa', origin: 'built here', inputs, findings: checkFindings(row, inputs) }] });
    expect(text.split('\n').slice(0, 13)).toEqual([
      '='.repeat(96),
      'CHECK  2026-12-11 09:41  ·  gmx 2025.4  ·  1 system',
      'root: /data/base/solutions  ·  template: {method}/{column}/{seq}',
      LENGTHS,
      '='.repeat(96),
      '',
      'm/ha/aa  (built here)',
      '  RUN INPUT                 REF-T (K)   PLANNED       REACHED         PULL',
      '  ' + '-'.repeat(94),
      '  4.minim/4.minim.tpr       360         20000 steps   –               –',
      '  5.eqnvt/5.eqnvt.tpr       360         0.02 ns       no .log         –',
      '  6.eqnpt (none)            –           –             no .log         –',
      '  8.pull/8.pull.tpr         360         0.02 ns       no .log         –',
    ]);
    expect(text).toContain('  9.us/1/9.us.tpr           300         0.02 ns       no .log         distance, init 0.3 nm, rate 0 nm/ps, k 2000\n');
    expect(text).toContain('  findings:\n    9.us: 1 of 4 windows done\n');
  });
});

describe('how far each trajectory got (L1, T294)', () => {
  // The last lines of a finished run's .log as your sample has them (sample 7's finished half), with other numbers.
  const END = (steps: number) => `
\tStatistics over ${steps} steps using ${Math.ceil(steps / 100)} frames

               Core t (s)   Wall t (s)        (%)
       Time:   250453.227    31306.655      800.0
Performance:      788.338        0.030
Finished mdrun on rank 0 Thu Dec 10 19:54:46 2026
`.replace('\t', '        ');
  it('a finished run\'s steps, step 0 not counted; no end when the .log goes on after it', () => {
    expect(logEnd(END(250000001))).toEqual({ steps: 250000000 });
    expect(logEnd(END(250000001) + '\n\n')).toEqual({ steps: 250000000 });
    // Continued from its checkpoint, mdrun writes on in the same file: the end before is not its end.
    expect(logEnd(END(1001) + '\nanother part begins\n')).toEqual({ no: 'end' });
    expect(logEnd(END(1001) + '\nanother part\n' + END(5001))).toEqual({ steps: 5000 });
    expect(logEnd(END(1001) + '\nanother part, without statistics\nFinished mdrun on rank 0 Fri Dec 11 09:00:00 2026\n')).toEqual({ no: 'steps' });
    expect(logEnd('')).toEqual({ no: 'end' });
  });
  const names = (n: string, ...ext: string[]) => ext.map(e => n + '.' + e);
  const f = folder('m/ha/aa', { plan: ['sb', 'min', 'nvt', 'npt', 'awh', 'walkers'], files: ['3.salted.gro'],
    stages: { '4.minim': names('4.minim', 'tpr', 'gro', 'log'), '5.eqnvt': names('5.eqnvt', 'tpr', 'gro', 'log'), '6.eqnpt': names('6.eqnpt', 'tpr', 'gro', 'xtc'), '7.awh': [...names('7.awh', 'tpr', 'xtc', 'log'), '7.awh.part0002.log'], '9.multiwalker': [] },
    parts: { '9.multiwalker': Object.fromEntries([1, 2, 3, 4].map(n => [n, names('9.multiwalker', 'tpr', 'xtc', 'log')])) } });
  const [row] = overviewRows(listing([f])).rows;
  it('reads each run\'s own .log, the newest part when mdrun wrote parts; none for the minimisation', () => {
    expect(inputsOf(f, row).map(i => i.folder + (i.part ? '/' + i.part : '') + ' ' + i.log)).toEqual(['4.minim null', '5.eqnvt 5.eqnvt/5.eqnvt.log', '6.eqnpt null', '7.awh 7.awh/7.awh.part0002.log',
      ...[1, 2, 3, 4].map(n => '9.multiwalker/' + n + ' 9.multiwalker/' + n + '/9.multiwalker.log')]);
  });
  it('a run shorter than its run input asks is named with both lengths; one without an end, and a trajectory without a .log, in words', () => {
    const dump = { ...HEAD, nsteps: 62500000, dt: 0.004, refT: [300] }, reached: Record<string, CheckedInput['reached']> = {
      '5.eqnvt': { steps: 62499999 }, '7.awh': { steps: 62500000 }, '9.multiwalker/1': { steps: 62500000 }, '9.multiwalker/2': { no: 'end' }, '9.multiwalker/3': { steps: 53000000 }, '9.multiwalker/4': { no: 'end' },
    };
    const inputs = inputsOf(f, row).map(i => ({ ...i, dump: i.folder === '9.multiwalker' || i.folder === '7.awh' ? { ...dump, pull: WINDOW.pull } : dump, ...(i.log ? { reached: reached[i.folder + (i.part ? '/' + i.part : '')] } : {}) }) as CheckedInput);
    expect(checkFindings(row, inputs).filter(x => !/done$|no \.gro/.test(x))).toEqual([
      // In steps where both lengths would read the same.
      '5.eqnvt: 62499999 of 62500000 steps',
      '6.eqnpt: no 6.eqnpt.log: how far it got is not known',
      '9.multiwalker/2, 4: 9.multiwalker.log does not end as a finished mdrun\'s does: still running, or cut short; how far it got is not read',
      '9.multiwalker/3: 212 of 250 ns',
    ]);
    const text = checkReport({ day: '2026-12-11', hm: '09:41', gmx: '2025.4', root: '/r', template: OVERVIEW_TEMPLATE, systems: [{ rel: 'm/ha/aa', origin: 'built here', inputs, findings: [] }] }).split('\n');
    expect(text.slice(9, 17).map(l => l.slice(48, 78).trimEnd())).toEqual(['62500000 steps –', '250 ns        250 ns', '250 ns        no .log', '250 ns        250 ns, part 2', '250 ns        250 ns', '250 ns        no end in .log', '250 ns        212 ns', '250 ns        no end in .log']);
    // A run input that asks for no end (-1 steps), or could not be read, compares with nothing.
    expect(checkFindings(row, inputs.map(i => ({ ...i, dump: { ...dump, pull: WINDOW.pull, nsteps: -1 } }) as CheckedInput)).filter(x => / of \d+ (ns|steps)/.test(x))).toEqual([]);
  });
  it('a later part of a run (mdrun -noappend) counts its own steps: too few of them say nothing of the whole run (review)', () => {
    const dump = { ...HEAD, nsteps: 62500000, dt: 0.004, refT: [300], pull: WINDOW.pull }, awh = inputsOf(f, row).find(i => i.folder === '7.awh')!;
    const said = (steps: number, log = awh.log) => { const i = { ...awh, log, dump, reached: { steps } } as CheckedInput; return [checkFindings(row, [i]).filter(x => x.startsWith('7.awh:') && !/no \.gro/.test(x)), checkReport({ day: '', hm: '', gmx: '', root: '', template: '', systems: [{ rel: 'm', origin: 'found', inputs: [i], findings: [] }] }).split('\n').find(l => l.includes('7.awh.tpr'))!.slice(54, 70).trim()]; };
    expect(said(12500000)).toEqual([['7.awh: 7.awh.part0002.log counts only the 50 ns of its own part: how far it got in all is not known'], '50 ns, part 2']);
    // Its own part alone as long as the run input asks: long enough.
    expect(said(62500000)).toEqual([[], '250 ns, part 2']);
    // The first part is the whole of its run so far.
    expect(said(12500000, '7.awh/7.awh.part0001.log')).toEqual([['7.awh: 50 of 250 ns'], '50 ns']);
    // The trajectory of such a run is in parts too.
    const parts = folder('m/ha/aa', { files: ['3.salted.gro'], stages: { '7.awh': ['7.awh.tpr', '7.awh.part0002.xtc'], '8.pull': ['8.pull.tpr', '8.pull.part0001.trr'], '6.eqnpt': ['6.eqnpt.tpr', '6.eqnpt.part0001.edr'] } });
    expect(inputsOf(parts, overviewRows(listing([parts])).rows[0]).map(i => [i.folder, i.trajectory])).toEqual([['6.eqnpt', false], ['7.awh', true], ['8.pull', true]]);
  });
  it('a .log become a link out of the allowed folders since they were listed is not read (review)', async () => {
    const { base, sol } = tree(), out = tmp('out'), log = join(sol, 'm/ha/aa/9.multiwalker/1/9.multiwalker.log'), s = await apiServer();
    file(join(sol, 'm/ha/aa/9.multiwalker/1/9.multiwalker.tpr')); file(log, END(10001));
    const l = listOverview(sol, '{method}/{column}/{seq}', [base]);
    rmSync(log); file(join(out, 'x.log'), END(10001)); symlinkSync(join(out, 'x.log'), log);
    const r = await checkSystems(s.ctx.gmx, base, l, ['m/ha/aa'], [base]);
    expect(r.systems[0].inputs.find(i => i.part === '1')!.reached).toEqual({ error: expect.stringContaining('outside the allowed folders') });
    await s.close();
  });
  it('reads the end of each .log on disk, at most its last 64 kB, and nothing else', async () => {
    const { base, sol } = tree(), s = await apiServer(), at = join(sol, 'm/ha/aa/9.multiwalker');
    file(join(at, '1/9.multiwalker.tpr'));
    // The fake gmx prints 20000 steps of 1 fs for any run input.
    file(join(at, '1/9.multiwalker.log'), 'x\n'.repeat(200_000) + END(10001));
    // Its statistics lie further from the end than what is read.
    file(join(at, '2/9.multiwalker.log'), END(5001).replace('Finished', 'x\n'.repeat(40_000) + 'Finished'));
    await s.call('/api/config', { allow: [base], base });
    const r = await s.call('/api/build/overview/check', { rels: ['m/ha/aa'] });
    expect(r.json.systems[0].findings).toContain('9.multiwalker/1: 0.01 of 0.02 ns');
    expect(r.json.systems[0].findings).toContain('9.multiwalker/2: the end of 9.multiwalker.log gives no number of steps: how far it got is not known');
    expect(readFileSync(join(base, r.json.log), 'utf8')).toContain('0.01 ns');
    await s.close();
  });
});

describe('POST /api/build/overview/check (R2b, T272)', () => {
  it('dumps the chosen systems\' run inputs and writes only its report, logs/check_<stamp>.log, never replacing one', async () => {
    const { base, sol } = tree(), s = await apiServer();
    file(join(sol, 'm/ha/aa/4.minim/4.minim.tpr'));
    file(join(sol, 'm/ha/aa/9.multiwalker/1/9.multiwalker.tpr'));
    await s.call('/api/config', { allow: [base], base });
    const before = snapshot(base);
    expect(await s.call('/api/build/overview/check', { rels: [] })).toMatchObject({ status: 400, json: { error: 'choose at least one system to check' } });
    const r = await s.call('/api/build/overview/check', { rels: ['m/ha/aa', 'm/ha/bb'] });
    expect(r.status).toBe(200);
    expect(r.json.log).toMatch(/^logs\/check_\d{8}_\d{4}\.log$/);
    // m/ha/bb is not a system: nothing to check there.
    expect(r.json.systems.map((x: { rel: string }) => x.rel)).toEqual(['m/ha/aa']);
    expect(r.json.systems[0].findings).toEqual([
      // The fake gmx prints 2025.4's head for any run input: no pull coordinate in either walker's.
      '9.multiwalker: 1 of 2 walkers done', '9.multiwalker, all 2 walkers: its run input has no pull coordinate',
    ]);
    const after = snapshot(base), made = after.filter(l => !before.includes(l)).map(l => l.split(' ')[0].slice(base.length + 1));
    expect(made).toEqual(['logs', r.json.log]);
    expect(readFileSync(join(base, r.json.log), 'utf8')).toContain('m/ha/aa  (built here)');
    // A second check in the same minute: a name of its own.
    const again = await s.call('/api/build/overview/check', { rels: ['m/ha/aa'] });
    expect(again.json.log).not.toBe(r.json.log);
    await s.close();
  });
});

// The fresh-context review of 7a: each finding with the test that shows it.
describe('the review of 7a: the overview and the check', () => {
  it('build.json is read only when it is a file inside the allowed folders, and not over 4 MB', () => {
    const { top, base, sol } = tree(), elsewhere = join(top, 'elsewhere');
    // A found system whose build.json links to a record outside the allowed folders: still found, and the link named.
    file(join(elsewhere, 'build.json'), readFileSync(join(sol, 'm/ha/aa/build.json'), 'utf8').replace('solutions/m/ha/aa', 'solutions/m/ha/cc').replace('"sequence":"aa"', '"sequence":"cc"'));
    file(join(sol, 'm/ha/cc/3.salted.gro'));
    symlinkSync(join(elsewhere, 'build.json'), join(sol, 'm/ha/cc/build.json'));
    // A named pipe would block a read for ever; a file over 4 MB is left unread.
    file(join(sol, 'm/ha/dd/3.salted.gro'));
    execFileSync('mkfifo', [join(sol, 'm/ha/dd/build.json')]);
    file(join(sol, 'm/ha/ee/3.salted.gro'));
    file(join(sol, 'm/ha/ee/build.json'), ' '.repeat(4 * 1024 * 1024 + 1));
    const l = listOverview(sol, OVERVIEW_TEMPLATE, [base]);
    const byRel = Object.fromEntries(l.folders.map(f => [f.rel, f]));
    expect([byRel['m/ha/cc'].plan, byRel['m/ha/dd'].plan, byRel['m/ha/ee'].plan]).toEqual([null, null, null]);
    expect(byRel['m/ha/aa'].plan).not.toBeNull();
    expect(l.unread).toEqual(expect.arrayContaining(['m/ha/cc/build.json: a link out of the allowed folders', 'm/ha/ee/build.json: over 4 MB, not read']));
  });

  it('a record gmx-cypher cannot read is named, and the rest of the overview is listed', () => {
    const { base, sol } = tree();
    file(join(sol, 'm/ha/aa/9.multiwalker/2/awh/bad.run.json'), JSON.stringify({ format: 'gmx-cypher run', version: 3, analysis: 'awh', record: 7, job: 'j9', status: 'done', outputs: [null] }));
    file(join(sol, 'm/ha/aa/9.multiwalker/2/awh/big.run.json'), ' '.repeat(4 * 1024 * 1024 + 1));
    const l = listOverview(sol, OVERVIEW_TEMPLATE, [base]);
    expect(l.folders.map(f => f.rel)).toEqual(['m/ha/aa', 'm/ha/bb', 'mr/ha/aa']);
    expect(l.folders[0].pmfs.map(p => p.job)).toEqual(['j1']);
    expect(l.unread).toEqual(expect.arrayContaining(['m/ha/aa/9.multiwalker/2/awh/bad.run.json: not a record gmx-cypher can read', 'm/ha/aa/9.multiwalker/2/awh/big.run.json: over 4 MB, not read']));
  });

  it('every folder read counts toward the limit, a walker\'s and window\'s too; a system cut short is left out, and the page told', () => {
    const { base, sol } = tree();
    for (let n = 1; n <= 30; n++) file(join(sol, 'mr/ha/aa/9.us/' + n + '/9.us.tpr'));
    const all = listOverview(sol, OVERVIEW_TEMPLATE, [base]);
    expect(all.more).toBe(false);
    // Enough for the walk and the first two systems, not for the 30 windows of the third.
    const cut = listOverview(sol, OVERVIEW_TEMPLATE, [base], { folders: 30 });
    expect(cut.more).toBe(true);
    expect(cut.folders.map(f => f.rel)).toEqual(['m/ha/aa', 'm/ha/bb']);
    // At most so many systems.
    expect(listOverview(sol, OVERVIEW_TEMPLATE, [base], { systems: 1 })).toMatchObject({ more: true, folders: [{ rel: 'm/ha/aa' }] });
  });

  it('a template with tokens that touch, or more than 3 in one folder name, is refused; spaces around it are trimmed', () => {
    expect(overviewTemplateProblem('{method}{column}/{seq}')).toBe('two tokens touch in {method}{column}: put a character between them');
    expect(overviewTemplateProblem('{method}_{column}_{seq}_{*}')).toBe('a folder name in the template has 4 tokens: at most 3');
    expect(overviewTemplateProblem('{method}_{column}_{seq}')).toBeNull();
    const { base, sol } = tree();
    expect(listOverview(sol, ' ' + OVERVIEW_TEMPLATE + ' ', [base]).folders.map(f => f.rel)).toEqual(['m/ha/aa', 'm/ha/bb', 'mr/ha/aa']);
  });

  it('ref-t that differs names the walkers or windows that share a temperature as one stage', () => {
    const f8 = folder('m/ha/aa', { plan: ['sb', 'nvt', 'walkers'], files: ['3.salted.gro'], stages: { '5.eqnvt': ['5.eqnvt.tpr', '5.eqnvt.gro'], '9.multiwalker': [] },
      parts: { '9.multiwalker': Object.fromEntries([1, 2, 3, 4].map(n => [n, ['9.multiwalker.tpr', '9.multiwalker.gro']])) } });
    const [r8] = overviewRows(listing([f8])).rows;
    const inputs = inputsOf(f8, r8).map(i => ({ ...i, dump: i.part === '3' ? HEAD : i.part ? WINDOW : HEAD }) as CheckedInput);
    expect(checkFindings(r8, inputs).filter(x => x.startsWith('ref-t'))).toEqual(['ref-t differs: 360 K in 5.eqnvt, 9.multiwalker/3; 300 K in 9.multiwalker/1, 2, 4']);
    const same = inputsOf(f8, r8).map(i => ({ ...i, dump: i.part ? WINDOW : HEAD }) as CheckedInput);
    expect(checkFindings(r8, same).filter(x => x.startsWith('ref-t'))).toEqual(['ref-t differs: 360 K in 5.eqnvt; 300 K in 9.multiwalker, all 4 walkers']);
  });
});

describe('the review of 7a: POST /api/build/overview/check', () => {
  it('refuses a logs/ that is a link or a file before any run input is read, more run inputs than one check takes, and a second check at once', async () => {
    const { base, sol } = tree(), s = await apiServer();
    file(join(sol, 'm/ha/aa/4.minim/4.minim.tpr'));
    await s.call('/api/config', { allow: [base], base });
    mkdirSync(join(base, 'kept'));
    symlinkSync(join(base, 'kept'), join(base, 'logs'));
    expect(await s.call('/api/build/overview/check', { rels: ['m/ha/aa'] })).toMatchObject({ status: 409, json: { error: 'logs is a link: nothing is written through it' } });
    rmSync(join(base, 'logs'));
    file(join(base, 'logs'), 'a file');
    expect(await s.call('/api/build/overview/check', { rels: ['m/ha/aa'] })).toMatchObject({ status: 409, json: { error: 'logs in the base folder is not a folder: the report has nowhere to go' } });
    rmSync(join(base, 'logs'));
    // Two checks at once: one runs, the other is refused.
    const both = await Promise.all([s.call('/api/build/overview/check', { rels: ['m/ha/aa'] }), s.call('/api/build/overview/check', { rels: ['m/ha/aa'] })]);
    expect(both.map(r => r.status).sort()).toEqual([200, 409]);
    expect(both.find(r => r.status === 409)!.json.error).toBe('a check is running: its report comes first');
    await s.close();
  });

  it('more run inputs than one check takes: refused before any is read', async () => {
    const { base, sol } = tree();
    file(join(sol, 'm/ha/aa/4.minim/4.minim.tpr'));
    const l = listOverview(sol, OVERVIEW_TEMPLATE, [base]);
    // 4.minim's and walker 2's run inputs: two for gmx dump.
    const gmx: GmxState = { ok: true, name: 'gmx', path: 'gmx', version: '2025.4' };
    await expect(checkSystems(gmx, base, l, ['m/ha/aa'], [base], new Date(), 1)).rejects.toThrow('2 run inputs in one check: at most 1; untick some systems in the grid');
    expect(existsSync(join(base, 'logs'))).toBe(false);
  });
});
