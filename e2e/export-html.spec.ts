// The HTML export's charts, read back from the file on disk (R3b): it draws with the kit's own source text, so a name
// left outside the kit would be missing here and nowhere else.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { kit } from '../src/core/index'
import { exportData, exportHtml } from '../src/decypher/export'
import { resultAnalysis } from '../src/core/export'
import { fromFiles } from '../src/decypher/parse'
import { themeTokens } from '../src/core/tokens'
import type { Place } from '../src/core/kit'
import { RUNNER, tmp } from '../test/helpers'

const F = RUNNER + 'test/fixtures/decypher/', read = (p: string) => readFileSync(p, 'utf8')
const tokens = themeTokens(read(RUNNER + 'src/tokens.json'), read(RUNNER + 'src/roles.json'))

test('an exported chart has its title, turned y name, minor lines and shortest legend names, opened from disk', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()))
  const place = (sequence: string): Place => ({ analysis: 'RDF', by: '', project: 'p', method: 'hmr', column: 'o111', sequence, run: 'a' })
  const { analyses: [h, s] } = fromFiles(['rdf_o111_Methionine_H.xvg', 'rdf_o111_Methionine_S.xvg'].map(n => ({ path: n, text: read(F + n) })))
  const analyses = [{ ...h, place: place('MMMMMMMM') }, { ...s, place: place('PPPPPPPP') }], one = [h.sels[0].name]
  const data = exportData({ analyses, structs: {}, selected: a => (a.id === h.id ? h.sels.slice(0, 2).map(g => g.name) : one), tones: {}, compare: { ids: [h.id, s.id], focus: h.id, selected: one, colorBy: 'group' }, view: { rep: 'ball & stick', rest: 'grey', labels: true, hydrogens: true, arrange: 'side by side' }, theme: 'light', tokens, structures: false, by: 'gmx-cypher', steps: { nm: 0.25 } })
  const file = join(tmp('e2e-export-html'), 'export.html')
  writeFileSync(file, exportHtml(data))
  await page.goto('file://' + file)
  const charts = page.locator('.dc-chart > svg')
  await expect(charts).toHaveCount(3)
  // Each chart's names: the one graph's title has only what its results share (T303).
  const names = await charts.evaluateAll(l => l.map(svg => { const t = [...svg.querySelectorAll('text')], y = t.find(e => e.getAttribute('transform')); return [t[0].textContent, y?.textContent, /^rotate\(-90 /.test(y?.getAttribute('transform') ?? ''), t.some(e => e.textContent === '0.25'), svg.querySelectorAll('line[stroke-opacity]').length > 4] }))
  expect(names).toEqual(['RDF – o111', 'RDF – o111/MMMMMMMM', 'RDF – o111/PPPPPPPP'].map(t => [t, 'g(r)', true, true, true]))
  await expect(page.locator('.dc-compare .dc-curve b')).toHaveText(['MMMMMMMM', 'PPPPPPPP'])
  await expect(page.locator('.dc-card:not(.dc-compare)').first().locator('.dc-trow b')).toHaveText(h.sels.slice(0, 2).map(g => g.name))
  expect(errors).toEqual([])
})

test('an exported WHAM profile keeps its error band, shaded, and says what it is; its legend names no σ', async ({ page }) => {
  const w = resultAnalysis({ id: 'w', title: 'wham', sub: 'the band: ± σ from 10 bootstraps', xlabel: 'ξ (nm)', ylabel: 'E (kJ/mol)', y: 'data', rule: 0, bands: [{ from: 0.4, to: 0.6, word: 'low overlap 0.031', more: 'windows 5 and 6' }], series: [{ label: 'profile', points: [[0.3, 0], [0.5, -4], [0.7, 2]], tone: 'coral', err: [0.5, 1, 0.5] }] })!
  const file = join(tmp('e2e-export-html'), 'wham.html')
  writeFileSync(file, exportHtml(exportData({ analyses: [w], structs: {}, selected: () => ['profile'], tones: {}, compare: null, view: { rep: 'ball & stick', rest: 'grey', labels: true, hydrogens: true, arrange: 'side by side' }, theme: 'light', tokens, structures: false, by: 'gmx-cypher', steps: { nm: 5 } })))
  await page.goto('file://' + file)
  await expect(page.locator('.dc-chart > svg path[fill-opacity="0.18"]')).toHaveCount(1)
  await expect(page.getByText('the band: ± σ from 10 bootstraps')).toBeVisible()
  await expect(page.locator('body')).not.toContainText('+ σ')
  // A step set in the app that doesn't suit it: said, as in the app. Its y range is the app's too, with no room kept for peak labels it doesn't have.
  await expect(page.getByText('settings → charts: a step of 5 nm leaves fewer than two ticks here, so this axis is on auto')).toBeVisible()
  const [W, H] = await page.locator('.dc-chart').evaluate(e => [e.clientWidth, e.clientHeight]), s = w.sels[0]
  const drawn = kit.chart({ W, H, curves: kit.buildCurves({ focus: w, plotted: [w], selected: ['profile'], colorBy: 'group', pal: kit.palette(false, tokens.light), tones: {} }), grid: w.x, xlabel: w.xlabel, ylabel: w.ylabel, hover: null, marks: 'none', pal: kit.palette(false, tokens.light), y: 'data', rule: 0 }).geom
  const y = (v: number) => (drawn.m.t + drawn.ih - ((v - drawn.y0) / (drawn.y1 - drawn.y0)) * drawn.ih).toFixed(1)
  expect(await page.locator('.dc-chart > svg path[fill="none"]').evaluateAll(l => l.map(p => p.getAttribute('d') ?? ''))).toContainEqual(expect.stringMatching(new RegExp('^M[\\d.]+,' + y(s.y[0]) + 'L[\\d.]+,' + y(s.y[1]) + 'L[\\d.]+,' + y(s.y[2]) + '$')))
  // A stretch marked on the page (R4a) is in it too: hatched, with its word, and in the readout under the pointer.
  const hatch = page.locator('.dc-chart > svg rect[fill^="url("]')
  await expect(hatch).toHaveCount(1)
  expect(await page.locator('.dc-chart > svg pattern').evaluate(p => [p.getAttribute('patternUnits'), p.getAttribute('patternTransform')])).toEqual(['userSpaceOnUse', 'rotate(45)'])
  await expect(page.locator('.dc-chart > svg text', { hasText: 'low overlap 0.031' })).toBeVisible()
  await hatch.hover()
  await expect(page.locator('.dc-hover')).toContainText('low overlap 0.031, windows 5 and 6')
})
