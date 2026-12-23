// The design contract's checks (docs/design-contract.md §7), each reading its rule from src/core/contract.ts.
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { COLOUR_FILES, DESTRUCTIVE_FILES, INTERNAL_REFERENCE, NEVER_SHOWN, ROLES, STATUS, type Level } from '../src/core/contract';
import { Status } from '../src/ui/status';
import { RUNNER } from './helpers';
import { stringsOf, uiStrings } from './ui-strings';

describe('no internal reference reaches the page (R3a)', () => {
  it('no string in src/ or server/ names a ticket, a question or a request', () => {
    expect(uiStrings().filter(s => INTERNAL_REFERENCE.test(s.text)).map(s => s.file + ':' + s.line + '  ' + s.text)).toEqual([]);
  });

  it('the scan finds each form in strings, templates and JSX text, and never in comments', () => {
    const src = [
      "const a = 'mislabelled (question 28)' // a comment may say (T35)",
      'const b = <p>legacy tool (T122)</p>',
      'const c = `the status (R9c) ${x} and questions 3 and 4`',
      '/* (question 33) */ const d = "T = 300 K, (T in K)"',
    ].join('\n');
    expect(stringsOf('x.tsx', src).filter(s => INTERNAL_REFERENCE.test(s.text)).map(s => s.line)).toEqual([1, 2, 3, 3]);
  });
});

describe('colours come from the tokens (R4b)', () => {
  const walk = (d: string): string[] => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p.slice(RUNNER.length)]; });
  it('no hex colour in src/ outside tokens.json and the role layer (the generated tokens.css aside)', () => {
    const hits = walk(RUNNER + 'src').filter(f => /\.(tsx?|css|json)$/.test(f) && !COLOUR_FILES.includes(f) && f !== 'src/tokens.css')
      .flatMap(f => readFileSync(RUNNER + f, 'utf8').split('\n').flatMap((l, i) => (/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/i.test(l) ? [f + ':' + (i + 1)] : [])));
    expect(hits).toEqual([]);
  });
});

describe('one set of words (R3b)', () => {
  it('no UI string uses a word the contract keeps for something else', () => {
    const hits = uiStrings().flatMap(s => NEVER_SHOWN.filter(n => n.phrase.test(s.text)).map(n => s.file + ':' + s.line + '  ' + s.text.trim().slice(0, 100) + '  → ' + n.instead));
    expect(hits).toEqual([]);
  });

  // SymBuilder's words (T202): a repeat is not a run, a build plan not a recipe, a qq script not a job's.
  it.each([
    ['Repeated runs', true], ['run every system again as a repeated run', true], ['save the build recipe', true], ['qq job scripts', true],
    ['repeats', false], ['repeat 1', false], ['save build plan', false], ['the qq script of every heavy stage', false], ['your cluster jobs', false],
  ])('%s → refused: %s', (text, refused) => {
    expect(NEVER_SHOWN.some(n => n.phrase.test(text))).toBe(refused);
  });
});

describe('one status component (R9c)', () => {
  const walk = (d: string): string[] => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p.slice(RUNNER.length)]; });
  it('every level has a dot and a word in its tone (T218), a token of a role and a rule for when it is used', () => {
    expect(Object.keys(STATUS)).toEqual(['ok', 'info', 'warning', 'error']);
    expect(Object.values(STATUS).map(l => l.token)).toEqual(['mint-strong', 'sky-strong', 'butter-strong', 'destructive']);
    const tokens = new Set(Object.values(ROLES).flat());
    for (const l of Object.values(STATUS)) { expect(l.word && l.when).toBeTruthy(); expect(tokens.has(l.token)).toBe(true); }
    expect(new Set(Object.values(STATUS).map(l => l.word)).size).toBe(4);
  });
  it('draws a dot, never an icon, and the word and text in the level\'s tone', () => {
    for (const [level, l] of Object.entries(STATUS)) {
      const html = renderToStaticMarkup(createElement(Status, { level: level as Level }, 'the inputs agree'));
      expect(html).toContain('data-slot="status-dot"');
      expect(html).toContain('bg-' + l.token);
      expect(html).toContain('text-' + l.token);
      expect(html).toContain('>' + l.word + '<');
      expect(html).not.toContain('<svg');
    }
  });
  it('no status is a ✓, ✗ or ⚠ caption in the page any more', () => {
    expect(uiStrings().filter(s => s.file.startsWith('src/') && /[✓✗⚠]/.test(s.text)).map(s => s.file + ':' + s.line + '  ' + s.text.trim())).toEqual([]);
  });
  it('on charts, `destructive` only for insufficient sampling (T278): the hatch and the words of the stretches the kit draws', () => {
    const hits = walk(RUNNER + 'src').filter(f => /\.tsx?$/.test(f)).flatMap(f => readFileSync(RUNNER + f, 'utf8').split('\n').flatMap(l => (/\b(th|pal|p)\.destructive\b/.test(l) ? [f] : [])));
    expect([...new Set(hits)]).toEqual(['src/core/kit.ts']);
    expect(readFileSync(RUNNER + 'src/core/kit.ts', 'utf8').split('\n').filter(l => /\bth\.destructive\b/.test(l)).every(l => /hatch|quiet/.test(l))).toBe(true);
  });
  it('red text and grounds only in the status component and destructive buttons', () => {
    const hits = walk(RUNNER + 'src').filter(f => /\.tsx?$/.test(f) && !DESTRUCTIVE_FILES.includes(f))
      .flatMap(f => readFileSync(RUNNER + f, 'utf8').split('\n').flatMap((l, i) => (/\b(text|bg)-destructive\b/.test(l) ? [f + ':' + (i + 1)] : [])));
    expect(hits).toEqual([]);
  });
});

