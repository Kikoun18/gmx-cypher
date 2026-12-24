// A system's free energies side by side (R5a): three systems found on disk, with one, two and three methods; their PMFs
// made by set-up's own jobs on the real fixture pair (one water box, one distance, by AWH and by nine umbrella windows);
// the card in the overview.
import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { copyFileSync, cpSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { tmp } from '../test/helpers'

const RUNNER = new URL('..', import.meta.url).pathname, FIX = join(RUNNER, 'test/fixtures')
let runner: ChildProcess, url: string, sol: string
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).disableRules(['region']).analyze())
  .violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => v.id + ' ' + v.nodes[0].target.join(' '))

test.beforeAll(async () => {
  const base = tmp('e2e-fe'), home = tmp('e2e-fe-home')
  sol = join(base, 'solutions')
  const awhAt = (dir: string, stem: string) => { mkdirSync(join(sol, dir), { recursive: true }); copyFileSync(join(FIX, 'awh/awh.edr'), join(sol, dir, stem + '.edr')); copyFileSync(join(FIX, 'awh/topol.tpr'), join(sol, dir, stem + '.tpr')) }
  const windowsAt = (dir: string) => cpSync(join(FIX, 'wham'), join(sol, dir), { recursive: true, filter: s => !s.includes('/out') && !s.endsWith('.txt') })
  for (const s of ['m/o111/aa', 'm/o111/bb', 'm/o111/cc']) awhAt(s + '/7.awh', '7.awh')
  for (const s of ['m/o111/bb', 'm/o111/cc']) windowsAt(s + '/9.us')
  awhAt('m/o111/cc/9.multiwalker/1', '9.multiwalker')
  for (const s of ['aa', 'bb', 'cc']) writeFileSync(join(sol, 'm/o111', s, '3.salted.gro'), '')
  writeFileSync(join(home, 'config.json'), JSON.stringify({ allow: [base], base }))
  runner = spawn(process.execPath, ['--import', './server/register.mjs', 'server/main.ts', '--port', '0', '--gmx', join(RUNNER, 'test/fake-gmx.mjs')], { cwd: RUNNER, env: { ...process.env, GMX_CYPHER_HOME: home } })
  url = await new Promise<string>((resolve, reject) => {
    let log = ''
    runner.stdout!.on('data', d => { log += d; const m = /(http:\/\/127\.0\.0\.1:\d+\/\?token=[\w-]+)/.exec(log); if (m) resolve(m[1]) })
    runner.stderr!.on('data', d => (log += d))
    runner.on('exit', code => reject(new Error('runner exited ' + code + ': ' + log)))
  })
})
test.afterAll(() => { runner?.kill() })

/** A job by the API, as set-up's run button sends it; its id once it is done. */
async function job(page: Page, body: object): Promise<string> {
  const post = (path: string, b?: object) => page.evaluate(async ([p, d]) => (await fetch(p as string, d ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) } : {})).json(), [path, b ?? null] as const)
  const { id } = await post('/api/runs', body) as { id: string }
  await expect.poll(async () => (await post('/api/jobs') as { id: string; status: string }[]).find(j => j.id === id)?.status).toBe('done')
  return id
}
const awh = (dir: string, stem: string, options = {}) => ({ tool: 'awh', inputs: { edr: join(sol, dir, stem + '.edr'), runInput: join(sol, dir, stem + '.tpr') }, groups: [], options: { b: '20', ...options } })
const wham = async (page: Page, dir: string) => {
  const w = await page.evaluate(async ([root]) => (await fetch('/api/wham/windows', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ root, glob: '*/umbrella.tpr', pull: 'pullx' }) })).json(), [join(sol, dir)])
  return { tool: 'wham', inputs: {}, groups: [], options: { b: '2', nBootstrap: '10' }, pull: 'pullx', windows: w.windows.map((x: { tpr: string; pull: string }) => ({ tpr: x.tpr, pull: x.pull })) }
}

test('the card in the overview: the newest PMF of each method, each with its range, temperature, numbers and band; older ones a press away', async ({ page }) => {
  const errors: string[] = []
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(url)
  for (const s of ['aa', 'bb', 'cc']) await job(page, awh('m/o111/' + s + '/7.awh', '7.awh'))
  for (const s of ['bb', 'cc']) await job(page, await wham(page, 'm/o111/' + s + '/9.us'))
  await job(page, awh('m/o111/cc/9.multiwalker/1', '9.multiwalker'))
  await job(page, awh('m/o111/cc/7.awh', '7.awh'))
  await page.goto(new URL('#symbuilder/overview', url).href)
  const systems = page.getByRole('table', { name: 'systems' })
  await expect(systems.getByText('AWH 2')).toBeVisible()
  await expect(systems.getByText('umbrella', { exact: true })).toHaveCount(2)
  await systems.getByRole('button', { name: 'free energy of m/o111/cc' }).click()
  const card = page.getByRole('region', { name: 'free energy of m/o111/cc' }), rows = card.getByRole('table', { name: 'free energies' }).locator('tbody tr')
  await expect(rows).toHaveCount(6)
  const said = async () => (await rows.allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim())
  expect(await said()).toEqual([
    expect.stringMatching(/^AWH awh_7\.awh \(2\)_t20\.xvg .* 300 K the run input 0\.300–0\.800 nm -5\.65 0\.300 nm -0\.967 none: one run$/), 'the whole PMF · its minimum is at the edge of the range',
    expect.stringMatching(/^multiwalker AWH awh_9\.multiwalker_t20\.xvg .* 300 K the run input 0\.300–0\.800 nm -5\.65 0\.300 nm -0\.967 none: one run$/), 'the whole PMF · its minimum is at the edge of the range',
    expect.stringMatching(/^umbrella wham_9\.us_profile\.xvg .* 300 K the WHAM job's -temp 0\.257–0\.697 nm -4\.32 0\.276 nm -0\.180 ± one standard deviation over 10 bootstraps$/),
    "from 0.25 nm to the last window's centre, 0.7 nm · its minimum lies below the first window's centre, 0.3 nm, where few or no samples may be",
  ])
  await expect(card.getByText('it starts with +2kT ln r: a distance in space (dim 1 1 1)')).toBeVisible()
  await expect(card.getByText('corrected: +2kT ln r, each at its own temperature · the mean of the last tenth of the points at zero, each over its own range')).toBeVisible()
  // All on the range they share, then the correction off: every row's range and what it rests on follow.
  await card.getByRole('radio', { name: 'the range they share' }).click()
  await expect(rows.nth(0)).toContainText('0.300–0.695 nm-4.970.300 nm-0.679')
  await expect(rows.nth(4)).toContainText('0.301–0.697 nm-2.140.301 nm-0.094')
  await expect(card.getByText('the range they share, 0.300–0.697 nm')).toHaveCount(3)
  await card.getByRole('radio', { name: 'none' }).click()
  await expect(rows.nth(0)).toContainText('0.300–0.695 nm-0.910.300 nm-0.023')
  await expect(card.getByText('no correction · the mean of the last tenth of the points at zero, of the range they share')).toBeVisible()
  // The older AWH, not chosen until ticked.
  await card.getByRole('radio', { name: 'its own range' }).click()
  await card.getByRole('button', { name: 'show 1 older AWH' }).click()
  await expect(rows).toHaveCount(8)
  await expect(card.getByRole('checkbox', { name: 'choose AWH, awh_7.awh_t20.xvg' })).not.toBeChecked()
  expect(await serious(page)).toEqual([])
  // One and two methods; one card open at a time.
  await systems.getByRole('button', { name: 'free energy of m/o111/aa' }).click()
  await expect(page.getByRole('table', { name: 'free energies' }).locator('tbody tr')).toHaveCount(2)
  await systems.getByRole('button', { name: 'free energy of m/o111/bb' }).click()
  await expect(page.getByRole('table', { name: 'free energies' }).locator('tbody tr')).toHaveCount(4)
  expect(errors).toEqual([])
})

test('a job from before 7c whose run input is gone: said, and its temperature typed; two temperatures are said', async ({ page }) => {
  await page.goto(url)
  const dir = join(sol, 'm/o111/bb/7.awh'), at = join(dir, 'awh/awh_7.awh.run.json'), { refT: _, ...older } = JSON.parse(readFileSync(at, 'utf8'))
  writeFileSync(at, JSON.stringify(older))
  renameSync(join(dir, '7.awh.tpr'), join(dir, 'moved.tpr'))
  await page.goto(new URL('#symbuilder/overview', url).href)
  await page.getByRole('button', { name: 'free energy of m/o111/bb' }).click()
  const card = page.getByRole('region', { name: 'free energy of m/o111/bb' })
  await expect(card.getByText('needs its temperature: 7.awh.tpr is gone from ' + dir)).toBeVisible()
  await card.getByLabel('temperature of AWH, awh_7.awh_t20.xvg, K').fill('310')
  await expect(card.getByRole('table').locator('tbody tr').first()).toContainText('typed0.300–0.800 nm-5.81')
  await expect(card.getByText('these PMFs are at different temperatures: AWH 310 K, umbrella 300 K')).toBeVisible()
  // The same system under another root, its card left open: that one's files are read, not these shown on (review).
  const other = join(sol, '../other'), root = page.getByLabel('root', { exact: true }), field = card.getByLabel('temperature of AWH, awh_7.awh_t20.xvg, K')
  cpSync(join(sol, 'm/o111/bb'), join(other, 'm/o111/bb'), { recursive: true })
  await page.getByRole('radio', { name: 'a root and template' }).click()
  await root.fill(sol)
  await page.getByRole('button', { name: 'list', exact: true }).click()
  await page.getByRole('button', { name: 'free energy of m/o111/bb' }).click()
  await field.fill('310')
  await expect(card.getByRole('table').locator('tbody tr').first()).toContainText('typed')
  await root.fill(other)
  await page.getByRole('button', { name: 'list again' }).click()
  await expect(field).toHaveValue('')
  rmSync(other, { recursive: true })
})

test('compare\'s one graph from the card: the zeros, a difference, a dropped PMF of another method; the exports say the correction, the zero and the range', async ({ page }) => {
  const errors: string[] = []
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(url)
  await page.goto(new URL('#symbuilder/overview', url).href)
  await page.getByRole('button', { name: 'free energy of m/o111/cc' }).click()
  const card = page.getByRole('region', { name: 'free energy of m/o111/cc' })
  await card.getByRole('checkbox', { name: /^choose multiwalker AWH/ }).click()
  await card.getByRole('button', { name: 'one graph in compare' }).click()
  const one = page.getByRole('region', { name: 'one graph', exact: true }), rows = one.getByRole('table', { name: 'free energies' }).locator('tbody tr'), choose = (name: string) => one.getByRole('radio', { name, exact: true }).click()
  // As the card had it: AWH and umbrella, corrected, the tail at 0 over the range they share.
  await expect(rows).toHaveCount(4)
  await expect(one.getByText('+2kT ln r at 300 K · tail at 0 over 0.300–0.697 nm · each over its own range')).toBeVisible()
  await expect(rows.nth(0)).toContainText('0.300–0.800 nm-4.970.300 nm-0.679')
  await expect(rows.nth(2)).toContainText('0.257–0.697 nm-4.330.276 nm-0.181')
  expect(await serious(page)).toEqual([])
  await choose('as written')
  await expect(rows.nth(2)).toContainText('-12.040.276 nm-3.443')
  await choose('minimum at 0')
  await expect(rows.nth(2)).toContainText('0.000.276 nm0.000')
  // Equal where a line is placed: until one is, the zero it starts with.
  await choose('equal at a line')
  await expect(one.getByText('-click the graph where they are to be equal')).toBeVisible()
  const plot = (await one.locator('svg').filter({ hasText: 'ξ (nm)' }).first().boundingBox())!
  await page.keyboard.down('Control'); await page.mouse.click(plot.x + plot.width / 2, plot.y + plot.height / 2); await page.keyboard.up('Control')
  await expect(one.getByText(/\+2kT ln r at 300 K · equal at 0\.\d+ nm · each over its own range/)).toBeVisible()
  await choose('tail at 0')
  // Two lines: the integral between them, of what is drawn, in the figure and the CSV too (R5c).
  await expect(one.getByText('-click the graph at two places for ∫ between them')).toBeVisible()
  await page.keyboard.down('Control'); await page.mouse.click(plot.x + plot.width / 3, plot.y + plot.height / 2); await page.keyboard.up('Control')
  const between = await one.getByText(/^∫ from 0\.\d+ to 0\.\d+ nm, in kJ\/mol·nm: AWH -?\d\.\d{3}, umbrella -?\d\.\d{3}$/).innerText()
  // The figure and the CSV say what the page says.
  const brief = '+2kT ln r at 300 K · tail at 0 over 0.300–0.697 nm · each over its own range'
  const save = async (option: RegExp) => { await one.getByRole('combobox', { name: /^export / }).click(); const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('option', { name: option }).click()]); const at = join(tmp('e2e-fe-out'), d.suggestedFilename()); await d.saveAs(at); return readFileSync(at, 'utf8') }
  const svg = await save(/^svg/)
  for (const said of [brief, between.replace('∫', 'integral')]) expect(svg).toContain(said)
  const csv = await save(/^csv · the points as drawn/)
  for (const said of [brief, between]) expect(csv).toContain('# ' + said)
  expect(csv.split('\n').find(l => l[0] !== '#')).toBe('ξ (nm) · AWH,AWH (kJ/mol),ξ (nm) · umbrella,umbrella (kJ/mol)')
  expect(csv).toContain('# umbrella: 300 K (the WHAM job\'s -temp) · 0.257–0.697 nm, 164 points')
  expect((await save(/^pdf/)).slice(0, 5)).toBe('%PDF-')
  // The others minus AWH, on its points.
  await one.getByRole('combobox', { name: 'differences' }).click()
  await page.getByRole('option', { name: 'minus AWH' }).click()
  await expect(one.getByText("umbrella − AWH: on AWH's 91 points, 0.300–0.695 nm · RMS 1.564 kJ/mol, largest 3.703 at 0.361 nm")).toBeVisible()
  await one.getByRole('combobox', { name: 'differences' }).click()
  await page.getByRole('option', { name: 'none' }).click()
  // Another method's file: read, not a PMF until called one; then its temperature is asked for, never made up.
  await page.evaluate(() => { const d = new DataTransfer(); d.items.add(new File(['#! FIELDS d1 file.free\n0.30 0.0\n0.45 1.0\n0.60 3.0\n0.70 3.5\n0.75 3.5\n'], 'fes.dat')); for (const t of ['dragenter', 'dragover', 'drop']) window.dispatchEvent(new DragEvent(t, { dataTransfer: d, bubbles: true, cancelable: true })) })
  await expect(one.getByText("fes's x is x")).toBeVisible()
  await page.getByRole('checkbox', { name: 'a PMF, in nm and kJ/mol' }).check()
  await page.getByLabel('the method of fes.dat').fill('metadynamics')
  await expect(one.getByText('metadynamics: needs its temperature: a file has none')).toBeVisible()
  await one.getByLabel('temperature of metadynamics, fes.dat, K').fill('300')
  await expect(rows.nth(4)).toContainText('metadynamics')
  await expect(rows.nth(4)).toContainText('0.300–0.750 nm')
  // The HTML page draws the same curves and says the same.
  await page.getByRole('button', { name: 'export', exact: true }).click()
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '+ Export html' }).click()]), at = join(tmp('e2e-fe-out'), 'one.html')
  await d.saveAs(at)
  const html = await page.context().newPage()
  html.on('pageerror', e => errors.push(e.message))
  await html.goto('file://' + at)
  await expect(html.locator('.dc-compare')).toContainText('+2kT ln r at 300 K · tail at 0 over 0.300–0.697 nm · each over its own range')
  await expect(html.locator('.dc-compare')).toContainText('metadynamics: 300 K (typed)')
  await expect(html.locator('.dc-compare')).toContainText(between.replace(/ nm, in.*/, ' nm, in kJ/mol·nm: AWH'))
  // Its curves alone: no groups to pick, and no peak marked.
  await expect(html.locator('.dc-compare .dc-chip')).toHaveText(['AWH', 'umbrella', 'metadynamics'])
  await expect(html.locator('.dc-compare svg circle')).toHaveCount(0)
  // Another file of the same name, dropped once this one is cleared, isn't called a PMF by it (review).
  const drop = () => page.evaluate(() => { const d = new DataTransfer(); d.items.add(new File(['#! FIELDS d1 file.free\n0.30 0.0\n0.45 1.0\n0.60 3.0\n0.70 3.5\n0.75 3.5\n'], 'fes.dat')); for (const t of ['dragenter', 'dragover', 'drop']) window.dispatchEvent(new DragEvent(t, { dataTransfer: d, bubbles: true, cancelable: true })) })
  await page.bringToFront()
  await page.keyboard.press('Escape')
  await page.getByRole('radio', { name: 'files', exact: true }).click()
  await page.getByRole('button', { name: 'clear files' }).click()
  await expect(rows).toHaveCount(4)
  await drop()
  await expect(page.getByRole('checkbox', { name: 'a PMF, in nm and kJ/mol' })).not.toBeChecked()
  expect(errors).toEqual([])
})

test('your formula in compare, and the correction on a result page: off until asked, named with its numbers, and in the exports', async ({ page }) => {
  const errors: string[] = []
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(url)
  await page.goto(new URL('#symbuilder/overview', url).href)
  await page.getByRole('button', { name: 'free energy of m/o111/cc' }).click()
  await page.getByRole('region', { name: 'free energy of m/o111/cc' }).getByRole('button', { name: 'one graph in compare' }).click()
  const one = page.getByRole('region', { name: 'one graph', exact: true }), rows = one.getByRole('table', { name: 'free energies' }).locator('tbody tr')
  await expect(one.getByText('suggested: +2kT ln r, a distance in space (dim 1 1 1)')).toBeVisible()
  await one.getByRole('radio', { name: 'your formula', exact: true }).click()
  const field = one.getByLabel('your formula · y′ =')
  await field.fill('y - 2.5')
  await expect(one.getByText('your formula: y - 2.5, at 300 K · the zero it gives · each over its own range')).toBeVisible()
  await expect(rows.nth(0)).toContainText('-2.500.300 nm-0.809')
  // What it can't read is said, and the graph keeps the last one it could.
  await field.fill('alert(1)')
  await expect(one.getByText('not read yet: "alert" is not known: x, y, kT, T, ln, log10, exp, sqrt, abs, min, max · drawn with y - 2.5')).toBeVisible()
  await expect(rows.nth(0)).toContainText('-2.500.300 nm-0.809')
  expect(await serious(page)).toEqual([])

  // The umbrella job's own page.
  const id = await page.evaluate(async () => ((await (await fetch('/api/jobs')).json()) as { id: string; kind: string }[]).find(j => j.kind === 'wham')!.id)
  await page.goto(new URL('#results/' + id, url).href)
  await expect(page.getByText('suggested: +2kT ln r, a distance in space (dim 1 1 1)')).toBeVisible()
  await expect(page.getByText(/ at 300 K · tail at 0/)).toHaveCount(0)
  await page.getByRole('radio', { name: '+2kT ln r', exact: true }).click()
  const brief = '+2kT ln r at 300 K · tail at 0 over 0.257–0.697 nm · the whole curve, its numbers over its own range'
  await expect(page.getByText(brief)).toContainText('minimum -4.32 kJ/mol at 0.276 nm, area -0.180')
  const save = async (option: RegExp) => { await page.locator('figure').first().getByRole('combobox', { name: /^export / }).click(); const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('option', { name: option }).click()]); const at = join(tmp('e2e-fe-result'), d.suggestedFilename()); await d.saveAs(at); return readFileSync(at, 'latin1') }
  const utf = (s: string) => Buffer.from(s, 'latin1').toString('utf8')
  // One figure as the page shows it (8a R2): the profile with its band, the histograms under it, both marked, one x axis.
  const svg = utf(await save(/^svg/)), has = (word: string) => svg.split('>' + word + '</text>').length - 1
  expect(svg).toContain(brief)
  expect([has('ξ (nm)'), has('count'), has('Sampling · histograms · 9 windows'), has('beyond the windows')]).toEqual([1, 1, 1, 4])
  expect([svg.split('fill-opacity="0.18"').length - 1, /not drawn|marked on the page/.test(svg)]).toEqual([1, false])
  const csv = utf(await save(/^csv · the points as drawn/))
  expect(csv).toContain('# ' + brief)
  expect(csv.split('\n').find(l => l[0] !== '#')).toBe('ξ (nm),profile (kJ/mol),σ (bootstrap) (kJ/mol)')
  // The HTML page opened from disk with no network: what draws it there is the text of the kit and of the Matrix's functions, as the build wrote them (8a R1).
  const opened = async (said: string, band: number) => {
    const at = join(tmp('e2e-fe-html'), 'result.html'), html = await page.context().newPage()
    writeFileSync(at, await save(/^html/), 'latin1')
    html.on('pageerror', e => errors.push(e.message)); html.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
    await page.context().setOffline(true)
    await html.goto('file://' + at)
    await expect(html.locator('body')).toContainText(said)
    const svg = html.locator('.dc-chart > svg')
    await expect(svg.locator('path[fill-opacity="0.18"]')).toHaveCount(band)
    await expect(svg.locator('text', { hasText: 'beyond the windows' })).not.toHaveCount(0)
    for (const tick of ['0.3', '0.4', '0.5', '0.6', '0.7']) await expect(svg.locator('text', { hasText: new RegExp('^' + tick + '0*$') })).toHaveCount(1)
    await html.close()
    await page.context().setOffline(false)
  }
  await opened(brief, 1)
  await page.getByRole('radio', { name: 'your formula', exact: true }).click()
  await page.getByLabel('your formula · y′ =').fill('y + 2*kT*ln(x) - 1')
  await expect(page.getByText(/your formula: y \+ 2\*kT\*ln\(x\) - 1 at 300 K/)).toBeVisible()
  await opened('your formula: y + 2*kT*ln(x) - 1 at 300 K', 0)
  await page.getByLabel('your formula · y′ =').fill('sqrt(y)')
  await expect(page.getByText(/points left out: the formula gives no number there/)).toBeVisible()
  await expect(page.getByText('the bootstrap band is of the PMF as written, so your formula has none')).toBeVisible()
  await page.getByRole('radio', { name: 'none', exact: true }).click()
  await expect(page.getByText('the band: ± one standard deviation over 10 bootstraps')).toBeVisible()
  expect(await serious(page)).toEqual([])
  expect(errors).toEqual([])
})

test('another system\'s graph starts without the lines of the last one; an older record says when its run input is read; a result whose file is gone keeps its page', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(url)
  const open = async (s: string) => { await page.goto(new URL('#symbuilder/overview', url).href); await page.getByRole('button', { name: 'free energy of m/o111/' + s }).click(); await page.getByRole('region', { name: 'free energy of m/o111/' + s }).getByRole('button', { name: 'one graph in compare' }).click() }
  const one = page.getByRole('region', { name: 'one graph', exact: true })
  await open('cc')
  const plot = (await one.locator('svg').filter({ hasText: 'ξ (nm)' }).first().boundingBox())!
  await page.keyboard.down('Control'); for (const at of [2, 3]) await page.mouse.click(plot.x + plot.width / at, plot.y + plot.height / 2); await page.keyboard.up('Control')
  await expect(one.getByText(/^∫ from 0\.\d+ to 0\.\d+ nm/)).toBeVisible()
  await open('aa')
  await expect(one.getByText('+2kT ln r at 300 K · tail at 0 over 0.300–0.800 nm')).toBeVisible()
  await expect(one.getByText('-click the graph at two places for ∫ between them')).toBeVisible()

  const dir = join(sol, 'm/o111/aa/7.awh/awh'), at = join(dir, 'awh_7.awh.run.json'), { refT: _, ...older } = JSON.parse(readFileSync(at, 'utf8'))
  writeFileSync(at, JSON.stringify({ ...older, awhUnits: older.awhUnits.map(({ dim: __, ...u }: { dim: number[] }) => u) }))
  const id = older.job as string
  await page.goto(new URL('#results/' + id, url).href)
  await page.reload()
  await expect(page.getByText('suggested: +2kT ln r, a distance; whether in space or in a plane isn\'t known: its run input is read once a correction is chosen')).toBeVisible()
  await page.getByRole('radio', { name: '+2kT ln r', exact: true }).click()
  await expect(page.getByText('suggested: +2kT ln r, a distance in space (dim 1 1 1)')).toBeVisible()

  rmSync(join(dir, 'awh_7.awh_t20.xvg'))
  await page.reload()
  await expect(page.getByText('not drawn: awh_7.awh_t20.xvg holds no points: it is empty, or could not be read')).toBeVisible()
  await expect(page.getByText('frames written')).toBeVisible()
  await page.getByRole('radio', { name: '+2kT ln r', exact: true }).click()
  await expect(page.getByText(/awh_7\.awh_t20\.xvg holds no points/).first()).toBeVisible()
  expect(errors).toEqual([])
})

test('send PMFs (8a R4): the newest of each method in one table, a system without one too; two are sent, each into its own folder, and what is there is said next time', async ({ page }) => {
  const errors: string[] = []
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  const vault = tmp('e2e-fe-vault'), inbox = () => readdirSync(vault, { recursive: true }).map(String).filter(p => /\/_inbox\/[^/]+$/.test(p)).map(p => p.split('/').pop()!).sort()
  execFileSync(process.execPath, ['--import', './server/register.mjs', 'e2e/make-vault.ts', vault], { cwd: RUNNER })
  // A fourth system without a PMF, and the first one's file gone; the second's run input is back, which another test takes away.
  copyFileSync(join(FIX, 'awh/topol.tpr'), join(sol, 'm/o111/bb/7.awh/7.awh.tpr'))
  rmSync(join(sol, 'm/o111/aa/7.awh/awh/awh_7.awh_t20.xvg'), { force: true })
  mkdirSync(join(sol, 'm/o111/dd')); writeFileSync(join(sol, 'm/o111/dd/3.salted.gro'), '')
  await page.setViewportSize({ width: 1024, height: 900 })
  await page.goto(url)
  await expect(page.getByRole('button', { name: 'send PMFs…' })).toHaveCount(0)
  await page.evaluate(async v => { await fetch('/api/config', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ vault: v }) }) }, vault)
  await page.goto(new URL('#symbuilder/overview', url).href)
  await page.reload()
  const dialog = page.getByRole('dialog', { name: 'send PMFs' }), rows = dialog.getByRole('table', { name: 'PMFs to send' }).locator('tbody tr'), ticked = () => rows.getByRole('checkbox').evaluateAll(l => l.map(e => e.getAttribute('aria-checked')))
  const said = async () => (await rows.allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim())
  for (const colorScheme of ['dark', 'light'] as const) {
    await page.emulateMedia({ colorScheme })
    await page.getByRole('button', { name: 'send PMFs…' }).click()
    await expect(dialog.getByRole('button', { name: 'send 5 sets' })).toBeEnabled()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    expect(await serious(page)).toEqual([])
    if (colorScheme === 'dark') { await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0); await expect(page.getByRole('button', { name: 'send PMFs…' })).toBeFocused() }
  }
  expect(await said()).toEqual([
    expect.stringMatching(/^o111 · aa m AWH – – can't be sent awh_7\.awh_t20\.xvg is gone/),
    'o111 · bb m AWH PMF · no mdp bb × O111 · run 1 · new row · new column new',
    'o111 · bb m umbrella PMF · error · histograms · no mdp bb × O111 · run 2 new',
    'o111 · cc m AWH PMF · no mdp cc × O111 · run 1 · new row new',
    'o111 · cc m multiwalker AWH PMF · no mdp cc × O111 · run 2 new',
    'o111 · cc m umbrella PMF · error · histograms · no mdp cc × O111 · run 3 new',
    'o111 · dd m – – – no PMF yet',
  ])
  await expect(rows.last().getByRole('checkbox')).toBeDisabled()
  // Without the first of a cell the next one gets its run; and only the ticked ones go.
  for (const i of [1, 4, 5]) await rows.nth(i).getByRole('checkbox').click()
  await expect(rows.nth(2)).toContainText('bb × O111 · run 1 · new row · new column')
  expect(inbox()).toEqual([])
  // One that fails is said, the others go, and the runs shown are those of the sets that went.
  await rows.nth(1).getByRole('checkbox').click()
  await expect(rows.nth(2)).toContainText('bb × O111 · run 2')
  let asked = 0
  await page.route('**/api/set/send', r => (asked++ ? r.continue() : r.fulfill({ status: 500, json: { error: 'made to fail here' } })))
  await dialog.getByRole('button', { name: 'send 3 sets' }).click()
  await expect(dialog.getByText('2 sets sent, 1 not')).toBeVisible()
  await page.unroute('**/api/set/send')
  await expect(rows.nth(1)).toContainText(/not sent.*made to fail here/)
  await expect(rows.nth(2)).toContainText('bb × O111 · run 1 · new row · new column')
  expect(errors.splice(0)).toEqual([expect.stringContaining('500')])
  await expect(dialog.getByText(/attach set… beside each of them/)).toBeVisible()
  await expect(rows.nth(2)).toContainText(/^o111 · bb.*sent.*m_o111_bb_us$/)
  expect(inbox()).toEqual(['m_o111_bb_us', 'm_o111_cc_awh'])
  await dialog.getByRole('button', { name: 'close' }).first().click()
  // From one system's card: what waits in the inbox starts unticked.
  await page.getByRole('button', { name: 'free energy of m/o111/bb' }).click()
  await page.getByRole('region', { name: 'free energy of m/o111/bb' }).getByRole('button', { name: 'send all methods…' }).click()
  await expect(dialog.getByRole('button', { name: 'send 1 set', exact: true })).toBeEnabled()
  await expect(rows.nth(1)).toContainText('in the inbox')
  expect(await ticked()).toEqual(['true', 'false'])
  await dialog.getByRole('button', { name: 'cancel' }).click()

  // Attached by the Matrix's own code, it is in compare's list with its method, temperature and error, and is drawn with its band.
  execFileSync(process.execPath, ['--import', './server/register.mjs', '-e', `import('./test/set-vault.ts').then(m => m.attached(${JSON.stringify(vault)}, 'm_o111_bb_us'))`], { cwd: RUNNER })
  await page.goto(new URL('#compare', url).href)
  const compare = page.getByRole('region', { name: 'compare', exact: true })
  await compare.getByRole('radio', { name: 'vault' }).click()
  await expect(compare.getByText('PMF · umbrella · 300 K · ± σ')).toBeVisible()
  await compare.getByText('bb × O111 · run a', { exact: true }).click()
  const card = compare.getByRole('region', { name: 'bb × O111', exact: true })
  await expect(card).toContainText('umbrella · 300 K · band: ± σ, 10 bootstraps')
  await expect(card.locator('svg path[fill-opacity="0.18"]')).toHaveCount(1)
  expect(errors).toEqual([])
})
