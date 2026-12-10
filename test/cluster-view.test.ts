// The cluster tab's ended jobs, server-rendered (T179): a build system's pull that ended offers go on, which names what
// its plan has after the pull (T259); a run saved before batch 6 doesn't say; a plan with neither has no button.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { jobSystemText } from '../src/lib/build/jobs';
import { EndedJob, type SystemOfJob } from '../src/views/Cluster';

const ended = (word: 'finished' | 'failed') => ({ key: '123456', name: 'hmr+fast+6_pull_hhhhhhhh', word, inputDir: '/scratch/x/hhhhhhhh/8.pull', at: '2026-12-09T10:00:00Z', offer: null, refused: 'not a pull folder of a batch' });
const system = (afterPull?: string[]): SystemOfJob => ({ run: 'b1', dir: 'solutions/hmr+fast+6/o111/hhhhhhhh', stage: 'pull', status: 'cluster', ...(afterPull ? { afterPull } : {}) });
const html = (afterPull: string[] | undefined, word: 'finished' | 'failed' = 'finished') =>
  renderToStaticMarkup(createElement(EndedJob, { e: ended(word), recipes: [], onOffer: () => {}, system: system(afterPull), onGoOn: async () => {} }));

describe('cluster · an ended pull of a build system: go on (batch 6 review, finding 3)', () => {
  it.each([
    [['walkers'], 'go on: prepare the walkers'],
    [['us'], 'go on: prepare the umbrella windows'],
    [['walkers', 'us'], 'go on: prepare the walkers and the umbrella windows'],
    [undefined, 'go on: prepare what its plan has after the pull'],
  ] as const)('after the pull %j: the button reads "%s"', (after, label) => {
    const h = html(after as string[] | undefined);
    expect(h).toContain('>' + label + '</button>');
    expect(h).not.toContain('no stage after the pull');
  });
  it('a plan with neither: no button, only why', () => {
    const h = html([]);
    expect(h).not.toContain('go on');
    expect(h).toContain('its build plan has no stage after the pull');
  });
  it('a pull that failed: no go on', () => {
    expect(html(['us'], 'failed')).not.toContain('go on');
  });
});

describe('cluster · an umbrella window\'s job (R4b)', () => {
  const win = (word: 'finished' | 'failed') => renderToStaticMarkup(createElement(EndedJob, {
    e: { ...ended(word), name: 'hmr+fast+6_us_hhhhhhhh_3', inputDir: '/storage/brno/you/x/solutions/hmr+fast+6/o111/hhhhhhhh/9.us/3' }, recipes: [], onOffer: () => {},
    system: { run: 'b1', dir: 'solutions/hmr+fast+6/o111/hhhhhhhh', stage: 'us', window: 3, status: 'cluster', afterPull: ['us'] }, onGoOn: async () => {} }));
  it('names its system and window; no go on', () => {
    const h = win('finished');
    expect(h).toContain('o111 / hhhhhhhh · umbrella window 3');
    expect(h).not.toContain('go on');
    expect(h).not.toContain('qq clear');
  });
  it('failed: what to do in its folder, which gmx-cypher does not', () => {
    expect(win('failed')).toContain('run qq clear in solutions/hmr+fast+6/o111/hhhhhhhh/9.us/3, then submit its script there again · gmx-cypher runs neither');
  });
  it('a job of another stage keeps the stage', () => {
    expect(jobSystemText({ dir: 'solutions/hmr+fast+6/o111/hhhhhhhh', stage: 'pull' })).toBe('hmr+fast+6 / o111 / hhhhhhhh · pull');
  });
});
