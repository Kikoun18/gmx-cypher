// A system's free energies side by side (R5a): three systems found on disk, with one, two and three methods; their PMFs
// made by set-up's own jobs on the real fixture pair (one water box, one distance, by AWH and by nine umbrella windows);
// the card in the overview.
import { spawn, type ChildProcess } from 'node:child_process'
import { copyFileSync, cpSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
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
})
