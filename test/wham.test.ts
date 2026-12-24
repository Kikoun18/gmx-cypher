import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseDump, parseHelp, pullCoord } from '../src/lib/gmxText';
import { neighbourOverlaps, LIMITS } from '../../matrix/src/lib/overlap';
import { bhistCaveat, binNotes, commonFolder, listFile, matchesGlob, naturalCompare, overlapNotes, parseBootstrap, parseHistograms, parseRefT, pullFileOf, ownNumbers, poorStretches, poorNote, whamArgv, whamOptionProblems, whamOutputNames, whamWarnings, windowRows, centresUsed } from '../src/lib/wham';
import { whamUnit } from '../src/lib/awh';

const FIX = new URL('./fixtures/', import.meta.url);
const text = (p: string) => readFileSync(new URL(p, FIX), 'utf8');
const help = parseHelp(text('gmx-2025.4/wham-h.txt'));

describe('window lists (R6): built from a folder template over the window folders', () => {
  it.each<[string, string, boolean]>([
    ['*/umbrella.tpr', 'win03/umbrella.tpr', true],
    ['*/umbrella.tpr', 'win03/sub/umbrella.tpr', false],
    ['win*/umbrella.tpr', 'window3/umbrella.tpr', true],
    ['win*/umbrella.tpr', 'run3/umbrella.tpr', false],
    ['*/*/topol.tpr', 'us/w10/topol.tpr', true],
    ['*/umbrella.tpr', 'win03/umbrella.tpr.bak', false],
    ['w?n*/x.tpr', 'win1/x.tpr', false], // only * is a wildcard: a ? is a letter of the name
  ])('%s against %s: %s', (glob, rel, match) => {
    expect(matchesGlob(glob, rel)).toBe(match);
  });

  it('windows in natural order: win2 before win10', () => {
    expect(['win10/a.tpr', 'win2/a.tpr', 'win1/a.tpr'].sort(naturalCompare)).toEqual(['win1/a.tpr', 'win2/a.tpr', 'win10/a.tpr']);
  });

  it.each<[string, 'pullx' | 'pullf', string[], string | null]>([
    ['umbrella.tpr', 'pullx', ['umbrella.tpr', 'umbrella_pullx.xvg', 'umbrella_pullf.xvg'], 'umbrella_pullx.xvg'],
    ['umbrella.tpr', 'pullf', ['umbrella.tpr', 'umbrella_pullx.xvg', 'umbrella_pullf.xvg'], 'umbrella_pullf.xvg'],
    ['topol.tpr', 'pullx', ['topol.tpr', 'pullx.xvg'], 'pullx.xvg'],
    ['umbrella.tpr', 'pullx', ['umbrella.tpr', 'pullx.xvg', 'umbrella_pullx.xvg'], 'umbrella_pullx.xvg'],
    ['umbrella.tpr', 'pullx', ['umbrella.tpr', 'other_pullx.xvg'], null],
  ])('%s, %s, beside %j → %s', (tpr, kind, siblings, pull) => {
    expect(pullFileOf(tpr, kind, siblings)).toBe(pull);
  });

  it('a list file is one path per line, as gmx wham reads it', () => {
    expect(listFile(['/sim/win00/umbrella.tpr', '/sim/win01/umbrella.tpr'])).toBe('/sim/win00/umbrella.tpr\n/sim/win01/umbrella.tpr\n');
  });

  it('the fixture lists are in that shape', () => {
    expect(text('wham/tpr-files.dat').trim().split('\n')).toHaveLength(9);
  });
});

describe('the overlap check (R6): neighbouring windows, sorted by where each histogram peaks', () => {
  // Your 21-window fixture: its columns are not in pull order (Phase 0 §4.1).
  const yours = neighbourOverlaps(parseHistograms(readFileSync(new URL('../../matrix/test/fixtures/gmx/hist_500000.xvg', import.meta.url), 'utf8')));

  it('your fixture: windows sorted by peak, 1, 12, 14 … 11, 13', () => {
    expect(yours.order).toEqual([1, 12, 14, 15, 16, 17, 18, 19, 20, 21, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13]);
    expect(yours.order.map(w => yours.peaks[w - 1].toFixed(2)).slice(0, 3)).toEqual(['1.65', '1.83', '2.01']);
  });

  it('your fixture: 20 neighbour pairs, overlap 0.036 to 0.222, 19 of them below 0.10 (Phase 0 §4.1)', () => {
    const o = yours.pairs.map(p => p.overlap);
    expect(o).toHaveLength(20);
    expect(Math.min(...o)).toBeCloseTo(0.0361, 4);
    expect(Math.max(...o)).toBeCloseTo(0.2221, 4);
    expect(o.filter(x => x < 0.1)).toHaveLength(19);
    expect(yours.pairs[0]).toMatchObject({ a: 1, b: 12 });
    expect(yours.pairs[19]).toMatchObject({ a: 11, b: 13 });
  });

  it('pairs below the threshold (T278) are named, more than two in one line; without any, the lowest is', () => {
    const said = (limit: number) => overlapNotes(yours.pairs, limit).map(n => [n.low, n.text]);
    expect(said(0.03)).toEqual([[false, 'lowest overlap: windows 18 and 19, 0.036']]);
    expect(said(0.037)).toEqual([[true, 'windows 18 and 19 overlap 0.036, below 0.037: a window between them, or a smaller k, widens it']]);
    expect(said(0.1)).toEqual([[true, expect.stringMatching(/^19 of 20 pairs overlap less than 0\.1, marked in the table: windows 1 and 12, 12 and 14, .*: a window between them, or a smaller k, widens it$/)]]);
  });

  it('a gap is named by its windows: WHAM across it is not reliable', () => {
    const h = { x: [1, 2, 3, 4, 5, 6], windows: [[5, 9, 2, 0, 0, 0], [0, 0, 0, 0, 3, 8], [0, 1, 7, 4, 0, 0]] };
    const r = neighbourOverlaps(h);
    expect(r.order).toEqual([1, 3, 2]);
    expect(r.pairs.map(p => [p.a, p.b, +p.overlap.toFixed(3)])).toEqual([[1, 3, 0.208], [3, 2, 0]]);
    expect(overlapNotes(r.pairs, 0.05)).toEqual([{ low: true, text: 'windows 3 and 2 do not overlap at all: WHAM across a gap is not reliable' }]);
    // A built system's windows by their own numbers (8b R5), only when each of them has one.
    const own = ownNumbers([{ n: 4 }, { n: 11 }, { n: 7 }]);
    expect(overlapNotes(r.pairs, 0.05, own)[0].text).toBe('windows 7 and 11 do not overlap at all: WHAM across a gap is not reliable');
    expect([ownNumbers([{ n: 4 }, {}, { n: 7 }]), ownNumbers([{ n: 4 }, { n: 4 }, { n: 7 }]), ownNumbers(undefined)].map(f => [1, 2, 3].map(f))).toEqual([[1, 2, 3], [1, 2, 3], [1, 2, 3]]);
  });

  it('the umbrella set made here: 9 windows in list order, each overlapping its neighbour', () => {
    const r = neighbourOverlaps(parseHistograms(text('wham/out/histo.xvg')));
    expect(r.order).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(r.pairs.every(p => p.overlap > 0)).toBe(true);
  });
});

describe('the bootstrap result (R6): the profile with its standard deviation', () => {
  it('reads the xydy columns of bsres.xvg', () => {
    const b = parseBootstrap(text('wham/out/bsres.xvg'));
    expect(b.length).toBe(200);
    expect(b[1]).toEqual([0.2601025, expect.any(Number), expect.any(Number)]);
    expect(b.every(([, , sd]) => sd >= 0)).toBe(true);
  });
});

describe('the run inputs\' temperature (R6): gmx wham does not read it, so gmx-cypher does', () => {
  it.each<[string, number[]]>([
    ['grpopts:\n   nrdf:        6599\n   ref-t:         300\n   tau-t:         0.1\n', [300]],
    ['   ref-t:         360         360\n', [360, 360]],
    ['no such line\n', []],
  ])('%j', (dump, t) => expect(parseRefT(dump)).toEqual(t));

  it('the nvt dump: two groups at 360 K', () => {
    expect(parseRefT(text('gmx-2025.4/dump-head.txt'))).toEqual([360, 360]);
  });
});

describe('the wham argument list, outputs and refusals (R6)', () => {
  const io = { tpr: 'wham/w_tpr-files.dat', pull: 'wham/w_pull-files.dat', profile: 'wham/w_profile.xvg', hist: 'wham/w_histo.xvg', bsres: 'wham/w_bsres.xvg', bsprof: 'wham/w_bsprof.xvg' };

  it('the lists, the profile and the histograms, then only what differs from the installed defaults', () => {
    expect(whamArgv({ options: { temp: '300', b: '2' }, pull: 'pullx' }, io, help)).toEqual([
      'wham', '-it', 'wham/w_tpr-files.dat', '-ix', 'wham/w_pull-files.dat', '-o', 'wham/w_profile.xvg', '-hist', 'wham/w_histo.xvg', '-temp', '300', '-b', '2',
    ]);
  });

  it('force files go in as -if; bootstrap adds its two files', () => {
    expect(whamArgv({ options: { nBootstrap: '50' }, pull: 'pullf' }, io, help)).toEqual([
      'wham', '-it', 'wham/w_tpr-files.dat', '-if', 'wham/w_pull-files.dat', '-o', 'wham/w_profile.xvg', '-hist', 'wham/w_histo.xvg',
      '-bsres', 'wham/w_bsres.xvg', '-bsprof', 'wham/w_bsprof.xvg', '-nBootstrap', '50',
    ]);
  });

  it('kJ only: -unit is not offered (section 1.4)', () => {
    expect(() => whamArgv({ options: { unit: 'kCal' }, pull: 'pullx' }, io, help)).toThrow('-unit is not an option gmx-cypher sets for wham');
  });

  it('the files of a run: histograms for the vault (question 28), the profile and the lists beside them', () => {
    expect(whamOutputNames('w', false)).toEqual({ xvg: 'w_histo.xvg', record: 'w.run.json', more: ['w_profile.xvg', 'w_tpr-files.dat', 'w_pull-files.dat'] });
    expect(whamOutputNames('w', true).more).toEqual(['w_profile.xvg', 'w_tpr-files.dat', 'w_pull-files.dat', 'w_bsres.xvg', 'w_bsprof.xvg']);
  });

  it('the run is named after the folder that holds all its windows', () => {
    expect(commonFolder(['/sim/us/win00/umbrella.tpr', '/sim/us/win01/umbrella.tpr'])).toBe('/sim/us');
    expect(commonFolder(['/sim/us/a.tpr', '/sim/us/b.tpr'])).toBe('/sim/us');
    expect(commonFolder(['/sim/us/win00/x.tpr', '/sim/usb/win00/x.tpr'])).toBe('/sim');
  });

  it.each<[Record<string, string | boolean>, string[]]>([
    [{ b: '2', temp: '300' }, []],
    [{ temp: '0' }, ['-temp must be above 0 K']],
    [{ nBootstrap: '1.5' }, ['-nBootstrap: a whole number: 1.5']],
    [{ nBootstrap: '-3' }, ['-nBootstrap must be 0 or more']],
    [{ b: '10', e: '5' }, ['-e must be after -b']],
    [{ 'bs-method': 'magic' }, ['-bs-method: one of b-hist, hist, traj, traj-gauss']],
    [{ bins: '0' }, ['-bins must be above 0']],
  ])('%o → %o', (options, problems) => {
    expect(whamOptionProblems(options, help)).toEqual(problems);
  });

  it('-min and -max (T245): with either set, -noauto, which gmx wham needs to use them, else it takes the range from the data; -ac as a switch', () => {
    expect(whamArgv({ options: { min: '0.3', max: '0.7', ac: true }, pull: 'pullf' }, io, help).slice(9)).toEqual(['-min', '0.3', '-max', '0.7', '-noauto', '-ac']);
    expect(whamArgv({ options: { max: '0.7' }, pull: 'pullf' }, io, help).slice(9)).toEqual(['-max', '0.7', '-noauto']);
    expect(whamArgv({ options: { ac: false }, pull: 'pullf' }, io, help)).toHaveLength(9);
  });

  it.each<[Record<string, string | boolean>, string[]]>([
    [{ min: '0.3', max: '0.7' }, []],
    [{ min: 'low' }, ['-min: not a number: low']],
    [{ min: '0.7', max: '0.3' }, ['-max must be above -min']],
    // gmx wham's -max is 0 unless set: -min alone would end the profile before it starts.
    [{ min: '0.3' }, ['-max must be above -min']],
    [{ max: '2.5' }, []],
  ])('the profile\'s range %o → %o', (options, problems) => {
    expect(whamOptionProblems(options, help)).toEqual(problems);
  });

  it('2023.3 has the same options', () => {
    expect(parseHelp(text('gmx-2023.3/wham-h.txt')).map(o => o.flag)).toEqual(help.map(o => o.flag));
  });
});

describe('the windows\' centres and gmx wham\'s own warnings (R5b)', () => {
  it('a window\'s pull coordinate from gmx dump -s: the umbrella fixture\'s window 0, its centre 0.3 nm and k 2000', () => {
    const d = text('wham/dump-head.txt');
    expect(pullCoord(d)).toEqual({ type: 'umbrella', geometry: 'distance', start: false, init: 0.3, rate: 0, k: 2000, dim: [1, 1, 1] });
    // A distance in a plane: its dim is what decides the correction (R5, T324).
    expect(pullCoord(d.replace('dim[2]=1', 'dim[2]=0'))!.dim).toEqual([1, 1, 0]);
    expect(parseDump(d).pull).toEqual(pullCoord(d));
    // An AWH run's coordinate has no umbrella of its own; a run without pulling has none.
    expect(pullCoord(text('awh/dumps/dump-topol-2025.txt'))).toMatchObject({ type: 'external-potential', k: 0 });
    expect(pullCoord(text('gmx-2025.4/dump-head.txt'))).toBeNull();
  });

  it('2025.4\'s empty bins, from the fixture run\'s output', () => {
    const w = whamWarnings(text('wham/out/wham-run.stderr'));
    expect(w.empty.map(b => b.bin)).toEqual([1, 177, 188, 191, 192, 193, 194, 196, 198, 199]);
    expect(w.empty[0]).toEqual({ bin: 1, z: 0.260102 });
    expect(w.poor).toEqual([]);
  });

  it('2022.3\'s poorly sampled bin, as your notebook\'s output prints it (T252); a bin said twice is one', () => {
    const line = 'Warning, poor sampling bin 191 (z=2.2025). Check your histograms!\n';
    expect(whamWarnings(line + line)).toEqual({ empty: [], poor: [{ bin: 191, z: 2.2025 }] });
  });

  it('bins between the first and the last centre are named, as gaps or as poorly sampled; those beyond are counted', () => {
    const w = whamWarnings(text('wham/out/wham-run.stderr'));
    // The fixture's centres are 0.30 to 0.70 nm: every empty bin is beyond them, at the ends of the profile.
    expect(binNotes(w, [0.3, 0.7], 'centres')).toEqual([{ level: 'info', text: '10 bins beyond the windows\' centres (0.300–0.700 nm), at the ends of the profile: 10 with no data (1 below, 9 above)' }]);
    // Had the windows reached 0.785 nm, the bins inside would be gaps, named.
    expect(binNotes(w, [0.3, 0.785], 'centres')).toEqual([
      { level: 'error', text: 'no data between the windows\' centres: bin 177 (0.735 nm), bin 188 (0.765 nm), bins 191–194 (0.773–0.781 nm) · the profile across them is not reliable' },
      { level: 'info', text: '4 bins beyond the windows\' centres (0.300–0.785 nm), at the ends of the profile: 4 with no data (1 below, 3 above)' },
    ]);
    expect(binNotes({ empty: [], poor: [{ bin: 40, z: 0.4 }, { bin: 41, z: 0.403 }] }, [0.3, 0.7], 'histogram peaks')).toEqual([
      { level: 'warning', text: 'poorly sampled between the histogram peaks: bins 40–41 (0.400–0.403 nm)' },
    ]);
    expect(binNotes({ empty: [], poor: [] }, [0.3, 0.7], 'centres')).toEqual([]);
    // Over an angle, in degrees (review).
    expect(binNotes({ empty: [{ bin: 4, z: 90 }], poor: [{ bin: 9, z: 170 }] }, [60, 120], 'centres', 'deg').map(n => n.text)).toEqual(['no data between the windows\' centres: bin 4 (90.000 deg) · the profile across them is not reliable', '1 bins beyond the windows\' centres (60.000–120.000 deg), at the ends of the profile: 1 poorly sampled (0 below, 1 above)']);
    expect([whamUnit([{ geometry: 'dihedral' }]), whamUnit([null, { geometry: 'distance' }]), whamUnit([]), whamUnit([{ geometry: 'transformation' }], 'nm')]).toEqual(['deg', 'nm', 'nm', 'nm']);
  });

  it('b-hist with fewer than 10 histograms over a point (T245): said, with how many cover each point', () => {
    const h = parseHistograms(text('wham/out/histo.xvg'));
    expect(bhistCaveat(h, 10, 'b-hist')).toBe('b-hist bootstrap: gmx wham\'s help asks for each point to be covered by several independent histograms (e.g. 10); here 1 to 4 of the 9 cover each point, so the error band is likely too narrow');
    expect(bhistCaveat(h, 0, 'b-hist')).toBeNull();
    expect(bhistCaveat(h, 10, 'hist')).toBeNull();
  });

  it('each window beside its histogram\'s peak, in order along ξ: its centre and k from its run input, and how far the peak sits from the centre', () => {
    const h = parseHistograms(text('wham/out/histo.xvg'));
    const coords = [0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7].map(init => ({ type: 'umbrella', geometry: 'distance', start: false, init, rate: 0, k: 2000 }));
    const rows = windowRows(h, coords);
    expect(rows.map(r => r.window)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(rows[0]).toMatchObject({ window: 1, centre: 0.3, k: 2000, moving: false });
    expect(rows[0].peak).toBeCloseTo(0.2763, 4);
    expect(rows[0].off).toBeCloseTo(-0.0237, 4);
    // A record from before R5b has no centres: the peaks alone.
    expect(windowRows(h, [])[0]).toMatchObject({ window: 1, centre: null, k: null, off: null });
    expect(windowRows(h, [{ ...coords[0], rate: 0.001 }])[0].moving).toBe(true);
    // The review: lists in another order than along ξ. Window n is still the n-th of the lists, with its own centre.
    const back = windowRows({ ...h, windows: [...h.windows].reverse() }, [...coords].reverse());
    expect(back.map(r => r.window)).toEqual([9, 8, 7, 6, 5, 4, 3, 2, 1]);
    expect(back[0]).toMatchObject({ window: 9, centre: 0.3 });
    expect(back[0].off).toBeCloseTo(-0.0237, 4);
    expect(back[8]).toMatchObject({ window: 1, centre: 0.7 });
  });

  it('where the windows stand for the bin notes, and the caption (the review): a centre not read is named, not blamed on an old record', () => {
    const h = parseHistograms(text('wham/out/histo.xvg'));
    const coords = [0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7].map(init => ({ type: 'umbrella', geometry: 'distance', start: false, init, rate: 0, k: 2000 }));
    const all = centresUsed(windowRows(h, coords), coords);
    expect(all).toMatchObject({ by: 'centres', caption: "centre and k from each run input (gmx dump -s, pull-coord 0), in order along ξ · a peak off its centre shows the profile's slope there" });
    expect([Math.min(...all.at), Math.max(...all.at)]).toEqual([0.3, 0.7]);
    // Window 1's dump failed in a new record: its peak stands in, and it is named.
    const one = [null, ...coords.slice(1)], some = centresUsed(windowRows(h, one), one);
    expect(some.by).toBe('centres');
    expect(some.at[0]).toBeCloseTo(0.2763, 4);
    expect(some.at[8]).toBe(0.7);
    expect(some.caption).toMatch(/ · window 1's centre was not read from its run input \(gmx dump -s failed, or printed no pull-coord 0\): its histogram's peak stands in$/);
    expect(centresUsed(windowRows(h, [null, null, ...coords.slice(2)]), [null, null, ...coords.slice(2)]).caption).toContain("windows 1, 2' centres were not read from their run inputs");
    expect(centresUsed(windowRows(h, coords.map(() => null)), coords.map(() => null))).toMatchObject({ by: 'histogram peaks', caption: "no window's centre could be read from its run input (gmx dump -s failed, or printed no pull-coord 0): the histograms' peaks stand in for them" });
    // A record from before R5b: no coord at all.
    expect(centresUsed(windowRows(h, []), [])).toMatchObject({ by: 'histogram peaks', caption: 'no centres in this record: it is from before gmx-cypher kept them in it' });
  });
});

describe('where the sampling is poor (R4a, T278, T300, T301): the stretches the charts mark', () => {
  const h = parseHistograms(text('wham/out/histo.xvg')), centres = [0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7], w = h.x[1] - h.x[0];
  const without = { x: h.x, windows: h.windows.filter((_, i) => i !== 1 && i !== 2) }, left = centres.filter((_, i) => i !== 1 && i !== 2);
  const span = (l: { from: number; to: number }[]) => l.map(s => [+s.from.toFixed(4), +s.to.toFixed(4)]);

  it('the fixture as it is: nothing red between its centres, quiet grey beyond them; its 10 empty bins found from the histograms', () => {
    const p = poorStretches(h, centres, [], LIMITS);
    expect(p.intervals.map(i => [i.word, i.quiet])).toEqual([['beyond the windows', true], ['beyond the windows', true]]);
    expect(p.intervals.map(i => [i.from <= h.x[0], i.to, i.from, i.to >= h.x[199]])).toEqual([[true, 0.3, expect.any(Number), false], [false, expect.any(Number), 0.7, true]]);
    expect(p.low).toEqual([]);
    expect(p.empty.map(b => +b.z.toFixed(4))).toEqual([0.2601, 0.7352, 0.7649, 0.773, 0.7757, 0.7784, 0.7811, 0.7865, 0.7919, 0.7946]);
    // As gmx wham numbers and says them.
    expect(p.empty.map(b => b.bin)).toEqual(whamWarnings(text('wham/out/wham-run.stderr')).empty.map(b => b.bin));
    expect(p.poor).toEqual([]);
  });

  it('windows 2 and 3 left out: the pair across the hole and the nine empty bins between the centres, each with its word', () => {
    const p = poorStretches(without, left, [], LIMITS), red = p.intervals.filter(i => !i.quiet);
    expect(p.low.map(o => [o.a, o.b, +o.overlap.toFixed(3)])).toEqual([[1, 2, 0.006]]);
    // The middle half of the stretch between 0.30 and 0.45 nm (T303).
    expect(red[0]).toMatchObject({ word: 'low overlap 0.006', more: 'windows 1 and 2' });
    expect(span(red.slice(0, 1))).toEqual([[0.3375, 0.4125]]);
    expect(red.slice(1).map(i => [i.word, i.bins])).toEqual([1, 1, 1, 3, 1, 2].map(n => ['no samples', n]));
    expect(h.x.filter(x => red.slice(1).some(i => x > i.from && x < i.to)).map(x => +x.toFixed(4))).toEqual([0.3384, 0.3465, 0.3519, 0.36, 0.3627, 0.3654, 0.3762, 0.3843, 0.387]);
    expect(red.slice(1).map(i => +((i.to - i.from) / w).toFixed(3))).toEqual([1, 1, 1, 3, 1, 2]);
  });

  it("GROMACS's own rule on every bin: under 0.5 % of the mean count, summed over the windows; neighbours of a kind are one stretch", () => {
    const x = [0, 1, 2, 3, 4, 5, 6, 7], one = { x, windows: [[900, 900, 2, 1, 0, 0, 0, 0], [0, 0, 0, 0, 0, 900, 900, 1]] }, at = [0, 6];
    const red = (share: number) => poorStretches(one, at, [], { overlap: 0, share }).intervals.filter(i => i.bins).map(i => [i.word, i.from, i.to, i.bins]);
    expect(red(0.005)).toEqual([['under 0.5 % of the mean', 1.5, 3.5, 2], ['no samples', 3.5, 4.5, 1]]);
    expect(red(0)).toEqual([['no samples', 3.5, 4.5, 1]]);
    expect(red(0.003)).toEqual([['under 0.3 % of the mean', 2.5, 3.5, 1], ['no samples', 3.5, 4.5, 1]]);
  });

  it("the thresholds are the ones given; an empty bin only gmx names counts; without centres the peaks stand in", () => {
    expect(poorStretches(h, centres, [], { ...LIMITS, overlap: 0.37 }).low).toHaveLength(1);
    expect(poorStretches(h, centres, [], { ...LIMITS, overlap: 0.37 }, 'nm', n => n + 20).intervals.filter(i => i.more?.startsWith('windows'))).toMatchObject([{ more: 'windows 21 and 22' }]);
    expect(poorStretches(h, centres, [], { ...LIMITS, overlap: 0.35 }).low).toEqual([]);
    expect(poorStretches(h, centres, [{ bin: 74, z: h.x[74] }], LIMITS).intervals.filter(i => !i.quiet).map(i => i.word)).toEqual(['no samples']);
    const peaks = centresUsed(windowRows(h, []), []).at, p = poorStretches(h, peaks, [], LIMITS);
    expect(p.intervals.map(i => [i.word, i.quiet])).toEqual([['beyond the windows', true], ['beyond the windows', true]]);
    expect(p.intervals[0].to).toBeCloseTo(0.2763, 4);
    // Two windows at one centre have no stretch between them: their band is a bin wide, not nothing.
    expect(poorStretches(without, left.map(() => 0.5), [], LIMITS).intervals.find(i => i.more)!).toMatchObject({ from: expect.closeTo(0.5 - w / 2, 6), to: expect.closeTo(0.5 + w / 2, 6) });
  });

  it("in words, for the files that can't draw it (T291): pairs, bins, and the ends", () => {
    const at = (p: ReturnType<typeof poorStretches>) => poorNote(p.intervals);
    expect(at(poorStretches(without, left, [], LIMITS))).toBe('marked on the page: low overlap between windows 1 and 2; no samples in 9 bins; beyond the windows, below 0.300 nm and above 0.700 nm');
    expect(at(poorStretches(h, centres, [], LIMITS))).toBe('marked on the page: beyond the windows, below 0.300 nm and above 0.700 nm');
    expect(at(poorStretches(h, centres, [], { ...LIMITS, overlap: 0.9 }))).toContain('low overlap between 8 pairs of windows');
    expect(poorNote([])).toBeUndefined();
  });

  it('no number changed: overlaps, peaks and the profile are as they were before R4a', () => {
    const o = neighbourOverlaps(h);
    expect(o.pairs.map(p => +p.overlap.toFixed(6))).toEqual([0.359761, 0.375691, 0.486188, 0.425414, 0.530387, 0.375691, 0.453039, 0.426427]);
    expect(o.peaks.map(p => +p.toFixed(6))).toEqual([0.2763, 0.373488, 0.384286, 0.43558, 0.505771, 0.532767, 0.627255, 0.643453, 0.689347]);
  });
});
