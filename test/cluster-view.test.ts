// The cluster tab's ended jobs, server-rendered (T179): a build system's pull that ended offers go on, which names what
// its plan has after the pull (T259); a run saved before batch 6 doesn't say; a plan with neither has no button.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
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
