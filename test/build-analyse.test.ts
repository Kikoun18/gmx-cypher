// From built systems to analysis (R10): the offer's root and path template, and the template matching the built tree
// by the batch's own matchTrajectory: the method, the column, the sequence and, for the walkers, the run; and a
// system's umbrella windows for set-up's WHAM (R5a).
import { describe, expect, it } from 'vitest';
import { analyseOffer, overviewOffer, whamOffer } from '../src/lib/build/analyse';
import { matchTrajectory, presetTicks } from '../src/lib/batch';

describe('the offer', () => {
  it('the base folder\'s solutions/ as the root, a template by the notebook\'s names', () => {
    expect(analyseOffer('/storage/brno/you/02_evomd/innit_tests/', 'walkers')).toEqual({ root: '/storage/brno/you/02_evomd/innit_tests/solutions', template: '{method}/{column}/{seq}/9.multiwalker/{run}/9.multiwalker.xtc' });
    expect(analyseOffer('/b', 'awh').template).toBe('{method}/{column}/{seq}/7.awh/7.awh.xtc');
  });
  it.each([
    ['hmr+fast+6/o111/hhhhhhhh/9.multiwalker/3/9.multiwalker.xtc', 'walkers', { group: 'hmr+fast+6', col: 'o111', seq: 'hhhhhhhh', run: 'c' }, 3],
    ['hmr+fast+6r/pg/mmmmmmmm/9.multiwalker/8/9.multiwalker.xtc', 'walkers', { group: 'hmr+fast+6r', col: 'pg', seq: 'mmmmmmmm', run: 'h' }, 8],
    ['hmr+fast+6/o111/hhhhhhhh/7.awh/7.awh.xtc', 'awh', { group: 'hmr+fast+6', col: 'o111', seq: 'hhhhhhhh' }, null],
    // The umbrella windows (R2c): each window's folder as the run.
    ['hmr+fast+6/o111/hhhhhhhh/9.us/7/9.us.xtc', 'windows', { group: 'hmr+fast+6', col: 'o111', seq: 'hhhhhhhh', run: 'g' }, 7],
  ] as const)('%s', (rel, what, fields, run) => {
    expect(matchTrajectory(rel, analyseOffer('/b', what).template)).toEqual({ fields, run, problems: [] });
  });
  it('a walker\'s folder that failed and was moved aside is not matched', () => {
    expect(matchTrajectory('hmr+fast+6/o111/hhhhhhhh/9.multiwalker/failed/8_20261106_101500/9.multiwalker.xtc', analyseOffer('/b', 'walkers').template)).toBeNull();
  });
});

describe('from the overview to batch (R2c)', () => {
  it('the overview\'s root, its template with the analysis\'s path below a system\'s folder', () => {
    expect(overviewOffer('/b/solutions', '{method}/{column}/{seq}', 'windows')).toEqual({ root: '/b/solutions', template: '{method}/{column}/{seq}/9.us/{run}/9.us.xtc' });
    expect(overviewOffer('/b/solutions', '{method}/{column}/{seq}', 'walkers')).toEqual(analyseOffer('/b', 'walkers'));
    expect(overviewOffer('/data', 'runs/{method}/{column}/{seq}/', 'awh')).toEqual({ root: '/data', template: 'runs/{method}/{column}/{seq}/7.awh/7.awh.xtc' });
  });
  it('batch ticks only the matches in the systems chosen, of those without a problem; with no systems given, every match without one', () => {
    const items = [
      { rel: 'm/ha/aa/9.us/1/9.us.xtc', problems: [] }, { rel: 'm/ha/aa/9.us/11/9.us.xtc', problems: ['run: 11 is not a run number 1–10'] },
      { rel: 'm/ha/aab/9.us/1/9.us.xtc', problems: [] }, { rel: 'mr/ha/aa/9.us/1/9.us.xtc', problems: [] },
    ];
    const t = '{method}/{column}/{seq}/9.us/{run}/9.us.xtc';
    expect([...presetTicks(items, ['m/ha/aa', 'mr/ha/aa/'], t)]).toEqual(['m/ha/aa/9.us/1/9.us.xtc', 'mr/ha/aa/9.us/1/9.us.xtc']);
    expect([...presetTicks(items, null)]).toEqual(['m/ha/aa/9.us/1/9.us.xtc', 'm/ha/aab/9.us/1/9.us.xtc', 'mr/ha/aa/9.us/1/9.us.xtc']);
  });
  it('a match deeper in a chosen system\'s folder, which the template reads as another system, is not ticked (the review of 7a)', () => {
    // Batch finds matches at any depth: here old/x/y/... reads as method x, saccharide y.
    const items = [{ rel: 'm/ha/aa/9.us/1/9.us.xtc', problems: [] }, { rel: 'm/ha/aa/old/x/y/z/9.us/1/9.us.xtc', problems: [] }];
    expect([...presetTicks(items, ['m/ha/aa'], '{method}/{column}/{seq}/9.us/{run}/9.us.xtc')]).toEqual(['m/ha/aa/9.us/1/9.us.xtc']);
  });
});

describe('a system\'s windows for set-up\'s WHAM (R5a, T252)', () => {
  it('its 9.us folder, each window\'s run input one folder down, the pull forces as the notebook reads them', () => {
    expect(whamOffer('/storage/brno/you/02_evomd/innit_tests/', 'solutions/hmr+fast+6/o111/hhhhhhhh')).toEqual({ root: '/storage/brno/you/02_evomd/innit_tests/solutions/hmr+fast+6/o111/hhhhhhhh/9.us', glob: '*/9.us.tpr', pull: 'pullf' });
  });
});
