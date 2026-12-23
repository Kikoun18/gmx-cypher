import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseHelp } from '../src/lib/gmxText';
import { awhArgv, awhAxis, awhConvergence, awhFrames, awhUnits, awhNames, awhOptionProblems, awhTargetError, framesWritten, frameOptions, type AwhFrame } from '../src/lib/awh';
import { DEFAULT_PATTERN, detectAna, getAnalyses, parseName, parseTable } from '../../matrix/src/lib/seq';
import { parseGmxHeader } from '../../matrix/src/lib/gmxHeader';

// A real AWH run (GROMACS 2025.4, test/fixtures/awh/): one bias, AWH data every 2 ps from 0 to 20 ps, and the
// 11 files `gmx awh -o awh/awh.xvg` wrote for it.
const FIX = new URL('./fixtures/', import.meta.url);
const OUT = readdirSync(new URL('awh/out/', FIX));
const frames = awhFrames('awh', OUT);
const times = (f: AwhFrame[]) => f.map(x => x.time);
const help = parseHelp(readFileSync(new URL('gmx-2025.4/awh-h.txt', FIX), 'utf8'));

describe('the frames gmx awh writes (R5): read back from its file names', () => {
  it('the real run: 11 frames, 0 to 20 ps, one bias, in time order', () => {
    expect(times(frames)).toEqual([0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20]);
    expect(frames.every(f => f.bias === null)).toBe(true);
    expect(frames[10]).toEqual({ suffix: '_t20.xvg', bias: null, time: 20 });
  });

  it('two biases (2025.4 appends the bias number to the stem, with no separator), and times with decimals', () => {
    expect(awhFrames('x', ['x1_t0.xvg', 'x2_t0.xvg', 'x1_t2.5.xvg', 'notes.txt'])).toEqual([
      { suffix: '1_t0.xvg', bias: 1, time: 0 }, { suffix: '2_t0.xvg', bias: 2, time: 0 }, { suffix: '1_t2.5.xvg', bias: 1, time: 2.5 },
    ]);
  });

  it("only this stem's files: another run's files beside them are not read as frames", () => {
    expect(awhFrames('awh', ['awh_t0.xvg', 'awh (2)_t0.xvg', 'awhx_t0.xvg', 'awh_t0.xvg.bak', 'awh.xvg'])).toEqual([{ suffix: '_t0.xvg', bias: null, time: 0 }]);
  });
});

describe('the frame choice (R5): last, every N-th, or all, and how many files each writes', () => {
  it.each<[string, Parameters<typeof frameOptions>[1], Record<string, string>, number[]]>([
    ['the last time only', { kind: 'last' }, { b: '20' }, [20]],
    ['every 4th, for convergence', { kind: 'every', n: 4 }, { skip: '4' }, [0, 8, 16]],
    ['every 2nd', { kind: 'every', n: 2 }, { skip: '2' }, [0, 4, 8, 12, 16, 20]],
    ['all', { kind: 'all' }, {}, [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20]],
  ])('%s', (_, choice, options, written) => {
    expect(frameOptions(frames, choice)).toEqual(options);
    expect(times(framesWritten(frames, options))).toEqual(written);
  });

  // Each checked with gmx awh 2025.4 on the same file: -b and -e narrow the frames first, then -skip counts from the first left.
  it.each<[Record<string, string>, number[]]>([
    [{ b: '4', skip: '3' }, [4, 10, 16]],
    [{ e: '9', skip: '2' }, [0, 4, 8]],
    [{ b: '5', e: '15' }, [6, 8, 10, 12, 14]],
    [{ skip: '1' }, [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20]],
    [{ b: '20.5' }, []],
  ])('as gmx does it: %o → %o', (options, written) => {
    expect(times(framesWritten(frames, options))).toEqual(written);
  });

  it('with two biases, the last time gives a file per bias', () => {
    const two = awhFrames('x', ['x1_t0.xvg', 'x2_t0.xvg', 'x1_t2.xvg', 'x2_t2.xvg']);
    expect(frameOptions(two, { kind: 'last' })).toEqual({ b: '2' });
    expect(framesWritten(two, { b: '2' }).map(f => f.suffix)).toEqual(['1_t2.xvg', '2_t2.xvg']);
  });
});

describe('names (R5): the output stem gives the Matrix\'s own pattern', () => {
  it('a stem like hmrfast6_ha_WRWYCR gives hmrfast6_ha_WRWYCR_t20.xvg, which the Matrix reads back field by field', () => {
    const [name] = awhNames('hmrfast6_ha_WRWYCR', framesWritten(frames, { b: '20' }));
    expect(name).toBe('hmrfast6_ha_WRWYCR_t20.xvg');
    expect(parseName(name, DEFAULT_PATTERN)).toEqual({ matched: true, fields: { group: 'hmrfast6', col: 'ha', seq: 'WRWYCR', time: '20' } });
  });

  it('every frame of a run gets its own name, in time order', () => {
    expect(awhNames('awh_run', framesWritten(frames, { skip: '4' }))).toEqual(['awh_run_t0.xvg', 'awh_run_t8.xvg', 'awh_run_t16.xvg']);
  });
});

describe('the AWH output in the Matrix (R5): a PMF, and its target error', () => {
  const text = readFileSync(new URL('awh/out/awh_t20.xvg', FIX), 'utf8');

  it('is typed PMF from its header, whatever its name', () => {
    const h = parseGmxHeader(text)!, t = parseTable(text);
    expect(h.tool).toBe('gmx awh');
    expect(detectAna(getAnalyses(null), 'anything.xvg', t.head, h.tool)).toEqual({ k: 'pmf', from: 'header' });
    expect(t.head.yLabel).toBe('(kJ/mol)');
  });

  it('its target error, from the AWH metadata line', () => {
    expect(awhTargetError(text)).toEqual({ kT: 3.98, kJ: 9.94 });
    expect(awhTargetError('@ title "AWH"\n0 0\n')).toBeNull();
  });
});

describe('the awh argument list and refusals (R5)', () => {
  const io = { edr: 'awh.edr', tpr: 'topol.tpr', output: 'awh/awh_run.xvg' };

  it('the files, then only the options that differ from the installed defaults', () => {
    expect(awhArgv({ options: {} }, io, help)).toEqual(['awh', '-f', 'awh.edr', '-s', 'topol.tpr', '-o', 'awh/awh_run.xvg']);
    expect(awhArgv({ options: { b: '20', more: true } }, io, help)).toEqual(['awh', '-f', 'awh.edr', '-s', 'topol.tpr', '-o', 'awh/awh_run.xvg', '-b', '20', '-more']);
    expect(awhArgv({ options: { skip: '4' } }, io, help)).toEqual(['awh', '-f', 'awh.edr', '-s', 'topol.tpr', '-o', 'awh/awh_run.xvg', '-skip', '4']);
  });

  it('kT is not offered: vault outputs are kJ/mol (section 1.4)', () => {
    expect(() => awhArgv({ options: { kt: true } }, io, help)).toThrow('-kt is not an option gmx-cypher sets for awh');
  });

  it.each<[Record<string, string | boolean>, string[]]>([
    [{ skip: '-1' }, ['-skip must be 0 or more']],
    [{ skip: '1.5' }, ['-skip: a whole number: 1.5']],
    [{ b: 'x' }, ['-b: not a number: x']],
    [{ b: '10', e: '5' }, ['-e must be after -b']],
    [{ skip: '4', more: true }, []],
  ])('%o → %o', (options, problems) => {
    expect(awhOptionProblems(options, help)).toEqual(problems);
  });

  it('2023.3 has the same options', () => {
    const old = parseHelp(readFileSync(new URL('gmx-2023.3/awh-h.txt', FIX), 'utf8')).map(o => o.flag);
    expect(old).toEqual(help.map(o => o.flag));
  });
});

describe('AWH convergence (R7b): every frame against the one before and the final one, after aligning', () => {
  const frame = (time: number, y: number[], x = y.map((_, i) => 0.3 + 0.1 * i)) => ({ time, x, y });

  it('two frames, by hand: aligned by their mean, the largest |ΔPMF| and the RMS over the shared grid', () => {
    // Means 1 and 1: aligned [-1, 0, 1] and [0, 0, 0]; differences 1, 0, 1 → largest 1, RMS √(2/3).
    const c = awhConvergence([frame(0, [0, 1, 2]), frame(2, [1, 1, 1])]);
    if ('error' in c) throw new Error(c.error);
    expect(c.align).toBe('aligned by their mean over the shared grid');
    expect(c.unit).toBe('kJ/mol');
    expect(c.steps.map(s => s.time)).toEqual([0, 2]);
    expect(c.steps[0].prev).toBeNull();
    expect(c.steps[0].final!.max).toBe(1);
    expect(c.steps[0].final!.rms).toBeCloseTo(Math.sqrt(2 / 3), 12);
    expect(c.steps[1].prev).toEqual(c.steps[0].final);
    // The final frame against itself says nothing: none.
    expect(c.steps[1].final).toBeNull();
  });

  it('frames that differ only by a constant have not changed', () => {
    const c = awhConvergence([frame(0, [5, 6.5, 9]), frame(2, [0, 1.5, 4]), frame(4, [-3, -1.5, 1])]);
    if ('error' in c) throw new Error(c.error);
    for (const s of c.steps) for (const d of [s.prev, s.final]) if (d) { expect(d.max).toBeCloseTo(0, 12); expect(d.rms).toBeCloseTo(0, 12); }
  });

  it('frames on another grid are refused, in words', () => {
    expect(awhConvergence([frame(0, [0, 1, 2]), frame(2, [0, 1])])).toEqual({ error: 'the frame at t = 2 ps has 2 points from 0.3 to 0.4, the one at t = 0 ps 3 points from 0.3 to 0.5: frames on different grids can\'t be compared point by point' });
    expect(awhConvergence([frame(0, [0, 1]), frame(2, [0, 1], [0.3, 0.45])])).toMatchObject({ error: expect.stringContaining('different grids') });
    expect(awhConvergence([frame(0, [0, 1])])).toEqual({ error: 'one frame: nothing to compare it with' });
  });

  it('in time order, whatever order they come in; the real run: 11 frames, the changes shrink toward the end', () => {
    const real = frames.map(f => { const t = parseTable(readFileSync(new URL('awh/out/awh' + f.suffix, FIX), 'utf8')); return { time: f.time, x: t.cols[0], y: t.cols[1] } });
    const c = awhConvergence([...real].reverse());
    if ('error' in c) throw new Error(c.error);
    expect(c.steps.map(s => s.time)).toEqual([0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20]);
    // Each against the one before, by hand for the last step.
    const al = (y: number[]) => { const m = y.reduce((a, v) => a + v, 0) / y.length; return y.map(v => v - m) };
    const a = al(real[10].y), b = al(real[9].y), d = a.map((v, i) => v - b[i]);
    expect(c.steps[10].prev!.max).toBeCloseTo(Math.max(...d.map(Math.abs)), 12);
    expect(c.steps[10].prev!.rms).toBeCloseTo(Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length), 12);
    expect(c.steps[0].final!.rms).toBeGreaterThan(c.steps[9].final!.rms);
  });
});

describe("the AWH axis unit (R7c): from the run input's dump, where gmx awh's own label says \"nm, deg or lambda state\"", () => {
  // Real `gmx dump -s` output: tiny AWH run inputs made with GROMACS 2023.3 and 2025.4 (test/fixtures/awh/dumps, their
  // .mdp beside them), and the test run's own topol.tpr (2025.4).
  const dump = (n: string) => readFileSync(new URL('awh/dumps/' + n, FIX), 'utf8');
  it.each([
    ['dump-topol-2025.txt', { unit: 'nm', what: 'pull coordinate 1, distance' }],
    ...(['2023', '2025'] as const).flatMap(v => [
      ['dump-distance-' + v + '.txt', { unit: 'nm', what: 'pull coordinate 1, distance' }],
      ['dump-angle-' + v + '.txt', { unit: 'deg', what: 'pull coordinate 1, angle' }],
      ['dump-dihedral-' + v + '.txt', { unit: 'deg', what: 'pull coordinate 1, dihedral' }],
      ['dump-lambda-' + v + '.txt', { unit: 'lambda state', what: 'the free-energy lambda state' }],
    ]),
  ] as [string, { unit: string; what: string }][])('%s', (file, want) => {
    // Each pull coordinate with its dim, which decides a distance's correction (R5, T324); a lambda state has none.
    expect(awhUnits(dump(file))).toEqual([{ bias: 1, ...want, ...(want.unit === 'lambda state' ? {} : { dim: [1, 1, 1] }) }]);
  });

  it('the label shown: ξ with its unit and what it is; gmx\'s own when the unit is unknown, with the reason', () => {
    expect(awhAxis([{ bias: 1, unit: 'nm', what: 'pull coordinate 1, distance' }], 1, '(nm, deg or lambda state)')).toEqual({ label: 'ξ (nm) · pull coordinate 1, distance' });
    const unknown = awhUnits(dump('dump-distance-2025.txt').replace(/(geometry\s*=\s*)distance/, '$1transformation'));
    expect(unknown).toEqual([{ bias: 1, unit: null, what: 'pull coordinate 1, transformation', why: "pull coordinate 1's geometry is transformation, whose unit gmx-cypher doesn't know", dim: [1, 1, 1] }]);
    expect(awhAxis(unknown, 1, '(nm, deg or lambda state)')).toEqual({ label: '(nm, deg or lambda state)', why: "pull coordinate 1's geometry is transformation, whose unit gmx-cypher doesn't know" });
    expect(awhAxis(undefined, 1, '(nm, deg or lambda state)')).toEqual({ label: '(nm, deg or lambda state)', why: "this job's record has no unit: it was run before gmx-cypher read it from the run input" });
  });

  it('a run input without AWH, or a pull coordinate it does not have: said, not guessed', () => {
    expect(awhUnits(readFileSync(new URL('gmx-2025.4/dump-head.txt', FIX), 'utf8'))).toEqual([]);
    const missing = awhUnits(dump('dump-distance-2025.txt').replace(/coord-index(\s*=\s*)1/, 'coord-index$12'));
    expect(missing).toEqual([{ bias: 1, unit: null, what: 'pull coordinate 2', why: 'the run input has no pull coordinate 2' }]);
  });
});
