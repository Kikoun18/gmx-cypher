// The umbrella windows from the pull to the PMF (R6b): a system built with the umbrella stage on, from systems with the
// fake tools; its pull's job seen to end in the cluster tab (your qq jobs -e sample, that job moved into the system's
// 8.pull), go on there; the windows prepared; the fixture set's real run inputs and pull forces in their place, as the
// cluster would leave them; WHAM in set-up from the summary, run, its result; back to the summary's numbers and link.
import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { copyFileSync, cpSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { baseFolder, tmp } from '../test/helpers'

const RUNNER = new URL('..', import.meta.url).pathname, S = 'solutions/hmr+fast+6/o111/hhhhhhhh', NAME = 'hmr+fast+6/o111/hhhhhhhh'
let runner: ChildProcess, url: string, base: string, out: string, E: string

/** The sample without one job's row and the lines -e prints under it. */
const without = (text: string, key: string) => { const l = text.split('\n'), i = l.findIndex(x => x.includes(' ' + key + ' ')); return [...l.slice(0, i), ...l.slice(i + 5)].join('\n') }
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).disableRules(['region']).analyze())
  .violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => v.id + ' ' + v.nodes[0].target.join(' '))

test.beforeAll(async () => {
  base = baseFolder()
  const home = tmp('e2e-umbrella-home')
  // Your umbrella template, and a pull.mdp with the time step and output interval the windows' frames are read at.
  copyFileSync(join(RUNNER, 'test/fixtures/build/us/10.us.1.mdp'), join(base, 'inputs/10.us.1.mdp'))
  writeFileSync(join(base, 'inputs/pull.mdp'), '; pull.mdp\ndt                      = 0.004\nnstxout-compressed      = 10000\n')
  // qq jobs -e: your sample, its running job 1523408 submitted from this system's 8.pull.
  out = join(tmp('e2e-umbrella-qq'), 'out.txt')
  const l = readFileSync(join(RUNNER, 'test/fixtures/cluster-tools/qq-jobs-e.txt'), 'utf8').split('\n'), i = l.findIndex(x => x.includes(' 1523408 '))
  l[i + 2] = l[i + 2].replace(/Input directory: \S+/, 'Input directory: /storage/brno/you/innit_tests/' + S + '/8.pull')
  E = l.join('\n')
  writeFileSync(out, E)
  writeFileSync(join(home, 'config.json'), JSON.stringify({ allow: [dirname(base)], base, python: join(RUNNER, 'test/fake-python.mjs'), buildWait: { every: 1, max: 10 }, qq: join(RUNNER, 'test/fake-qq.mjs'), gmxEta: join(RUNNER, 'test/fake-gmx-eta.mjs') }))
  runner = spawn(process.execPath, ['--import', './server/register.mjs', 'server/main.ts', '--port', '0', '--gmx', join(RUNNER, 'test/fake-gmx.mjs')],
    { cwd: RUNNER, env: { ...process.env, GMX_CYPHER_HOME: home, FAKE_QQ_OUT: out } })
  url = await new Promise<string>((resolve, reject) => {
    let log = ''
    runner.stdout!.on('data', d => { log += d; const m = /(http:\/\/127\.0\.0\.1:\d+\/\?token=[\w-]+)/.exec(log); if (m) resolve(m[1]) })
    runner.stderr!.on('data', d => (log += d))
    runner.on('exit', code => reject(new Error('runner exited ' + code + ': ' + log)))
  })
})
test.afterAll(() => { runner?.kill() })

test('from a built system\'s pull to its WHAM result: go on in the cluster tab, the windows prepared, WHAM in set-up, the result, the summary\'s numbers (R6b)', async ({ page }) => {
  test.setTimeout(180_000)
  const errors: string[] = []
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', e => errors.push(e.message))
  // Built from systems with the umbrella stage on: it waits for the cluster after npt, as every build does.
  await page.goto(url + '#symbuilder/systems')
  await page.getByLabel('add a saccharide').fill('o111'); await page.keyboard.press('Enter')
  await page.getByLabel('add a sequence').fill('hhhhhhhh'); await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'umbrella', exact: true }).click()
  await expect(page.getByRole('region', { name: 'umbrella windows' })).toBeVisible()
  // Nine windows, as the fixture set has: the plan's eight and one more, 0.40 nm past the last.
  await page.getByRole('tab', { name: 'build', exact: true }).click()
  await page.getByRole('region', { name: 'umbrella', exact: true }).getByRole('button', { name: /^umbrella windows/ }).click()
  const inspector = page.getByRole('complementary', { name: /the selected tile: umbrella windows/ })
  await inspector.getByRole('button', { name: '+ window' }).click()
  await expect(inspector.getByLabel('window 9: centre, nm')).toHaveValue('3.5')
  await page.getByRole('tab', { name: /^systems/ }).click()
  await page.getByRole('button', { name: 'build 1 system' }).click()
  await expect(page).toHaveURL(/#symbuilder\/progress$/)
  await expect(page.getByRole('button', { name: /hmr\+fast\+6 \/ o111 \/ hhhhhhhh/ }).getByText('cluster', { exact: true })).toBeVisible({ timeout: 30_000 })
  // The cluster ran the pull, from 0.24 to 3.80 nm: its distances and trajectory are in 8.pull.
  writeFileSync(join(base, S, '8.pull/pullx.xvg'), Array.from({ length: 15001 }, (_, i) => (2 * i).toFixed(1) + '\t' + (0.24 + (3.8 - 0.24) * i / 15000).toFixed(4)).join('\n') + '\n')
  writeFileSync(join(base, S, '8.pull/8.pull.xtc'), 'placeholder: the pull\'s trajectory\n')
  // The cluster tab: the pull's job is the system's; once it is gone from qq, go on prepares the windows.
  await page.goto(url + '#cluster')
  await expect(page.getByRole('table').getByText(S.split('/').slice(1).join(' / ') + ' · pull')).toBeVisible()
  writeFileSync(out, without(E, '1523408'))
  await page.getByRole('button', { name: 'refresh' }).click()
  const ended = page.getByRole('list', { name: 'ended jobs' }).getByRole('listitem').filter({ hasText: '1523408' })
  await ended.getByRole('button', { name: 'go on: prepare the umbrella windows' }).click()
  await expect(ended.getByText('the umbrella windows are being prepared: see symbuilder · progress')).toBeVisible()
  // Each window prepared here (its frame, its mdp, grompp), then the system waits for the cluster again.
  const win = (n: number, f: string) => join(base, S, '9.us', String(n), f)
  await expect.poll(() => [1, 2, 3, 4, 5, 6, 7, 8, 9].every(n => existsSync(win(n, '9.us.tpr'))), { timeout: 60_000 }).toBe(true)
  await expect.poll(() => page.evaluate(async () => (await (await fetch('/api/build/runs')).json())[0].status), { timeout: 30_000 }).not.toBe('running')
  // The cluster ran the windows: the fixture set's real run inputs (centres 0.30 to 0.70 nm, k 2000) and pull forces.
  for (let n = 1; n <= 9; n++) {
    const f = join(RUNNER, 'test/fixtures/wham/win0' + (n - 1))
    copyFileSync(join(f, 'umbrella.tpr'), win(n, '9.us.tpr')); copyFileSync(join(f, 'umbrella_pullf.xvg'), win(n, '9.us_pullf.xvg'))
    writeFileSync(win(n, '9.us.gro'), 'placeholder: the window ran\n')
  }
  // A window's folder the plan doesn't have: WHAM names it and leaves it out until it is ticked (8b R1).
  cpSync(join(base, S, '9.us/9'), join(base, S, '9.us/12'), { recursive: true })
  // The summary: WHAM in set-up, its windows found in 9.us/<n>/, run.
  await page.goto(url + '#symbuilder/summary')
  const umb = page.getByRole('region', { name: 'PMF · umbrella' })
  await expect(umb.getByText('no WHAM job in 9.us/wham/ yet')).toBeVisible()
  await umb.getByRole('button', { name: 'WHAM of ' + NAME + ' in set-up' }).click()
  await expect(page).toHaveURL(/#setup\/command$/)
  await expect(page.getByText('9/9.us.tpr').first()).toBeVisible()
  await expect(page.getByRole('row').filter({ hasText: '12/9.us.tpr' })).toContainText('not in the plan')
  await expect(page.getByRole('checkbox', { name: 'use 12/9.us.tpr' })).not.toBeChecked()
  await page.getByRole('button', { name: 'run', exact: true }).click()
  await expect(page).toHaveURL(/#results\//)
  // The result: each window's centre and k from its run input, beside its histogram's peak.
  const each = page.getByRole('table').filter({ hasText: 'peak − centre' })
  await expect(each.getByRole('row')).toHaveCount(10)
  await expect(each.getByRole('row').nth(1)).toContainText('0.300')
  await expect(each.getByRole('row').nth(9)).toContainText('0.700')
  // Its two charts (R4a): one x range, one left edge, one pointer; grey beyond the windows, nothing red at 0.05.
  const charts = page.locator('[data-slot="chart"]'), plots = () => charts.locator('svg clipPath rect').evaluateAll(l => l.map(r => ['x', 'width'].map(k => r.getAttribute(k))))
  await expect(charts).toHaveCount(2)
  await expect(charts.getByText('beyond the windows')).toHaveCount(4)
  await expect(charts.locator('pattern')).toHaveCount(0)
  await expect.poll(async () => { const [a, b] = await plots(); return a.join() === b.join() }).toBe(true)
  await charts.first().hover({ position: { x: 300, y: 120 } })
  // Both draw it, the second a moment after the first: the same place in each.
  await expect.poll(async () => { const said = (await charts.locator('[data-slot="readout"] > div:first-child').allTextContents()).map(t => /at (ξ = [\d.]+ nm)$/.exec(t)?.[1]); return [said.length, !!said[0], new Set(said).size] }).toEqual([2, true, 1])
  // A threshold of its own, set in settings → charts: the pair below it is red, in the charts and in the table.
  await page.keyboard.press('Escape')
  await page.evaluate(() => localStorage.setItem('gmx-cypher-charts', JSON.stringify({ limits: { overlap: 0.37 } })))
  await page.reload()
  await expect(charts.getByText('low overlap 0.360')).toHaveCount(2)
  await expect(page.getByRole('table', { name: 'overlap of neighbouring windows' }).locator('[data-level="error"]')).toHaveText(['0.360low'])
  await expect(page.getByText('windows 1 and 2 overlap 0.360, below 0.37: a window between them, or a smaller k, widens it')).toBeVisible()
  await page.evaluate(() => localStorage.removeItem('gmx-cypher-charts'))
  expect(await serious(page)).toEqual([])
  // Back to the summary: the PMF's numbers, read from the job's profile, and the link to its result.
  await page.goto(url + '#symbuilder/summary')
  // From 0.25 nm to the last window's centre (T320); another range, set in settings → charts, is read at once.
  await expect(umb.getByText('-4.32')).toBeVisible()
  await expect(umb.getByText("from 0.25 nm to the last window's centre, 0.7 nm · its minimum lies below the first window's centre, 0.3 nm, where few or no samples may be")).toBeVisible()
  await page.getByRole('button', { name: 'settings' }).click()
  await page.getByLabel('umbrella PMF from').fill('0,3')
  await page.getByLabel('umbrella PMF from').press('Enter')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(umb.getByText('min -2.14 kJ/mol at 0.30 nm · area -0.09 · over 0.301–0.697 nm')).toBeVisible()
  await expect(umb.getByText("from 0.3 nm to the last window's centre, 0.7 nm · its minimum is at the edge of the range")).toBeVisible()
  await expect(umb.getByText(/9\.us\/wham\//).first()).toBeVisible()
  expect(await serious(page)).toEqual([])
  await umb.getByRole('button', { name: 'the WHAM result of ' + NAME }).click()
  await expect(page).toHaveURL(/#results\//)
  // Sent to the Matrix as one set (8a R3b): what it holds, its notes and where it lands, in both themes at 1024 px; nothing
  // is in the inbox before send, and the whole set is there after it.
  const vault = tmp('e2e-umbrella-vault'), inbox = () => readdirSync(vault, { recursive: true }).map(String).filter(p => p.includes('/_inbox/')).sort()
  execFileSync(process.execPath, ['--import', './server/register.mjs', 'e2e/make-vault.ts', vault], { cwd: RUNNER })
  await page.evaluate(async v => { await fetch('/api/config', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ vault: v }) }) }, vault)
  await page.setViewportSize({ width: 1024, height: 900 })
  await page.reload()
  const dialog = page.getByRole('dialog')
  for (const colorScheme of ['dark', 'light'] as const) {
    await page.emulateMedia({ colorScheme })
    await page.getByRole('button', { name: 'send to vault…' }).click()
    await expect(dialog.getByRole('table', { name: 'what the set holds' }).getByRole('row')).toHaveText([/^PMFwham_9\.us_profile\.xvg300 K/, /^error–none: a WHAM job with bootstraps has one/, /^histogramswham_9\.us_histo\.xvg9 windows/, /^setupmdp\/1\.mdp … 9\.mdp9 files, one per window/, /^windowsin set\.json9 × 0\.02 ns · centre, k and start of each/])
    await expect(dialog.getByText('lowest overlap: windows 1 and 2, 0.360')).toBeVisible()
    await expect(dialog.getByText('The Matrix will put it at HHHHHHHH × O111 · run 1 · new row · new column · PMF and Histogram, method umbrella')).toBeVisible()
    await expect(dialog.getByText('2 files name a folder of yours')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    expect(await serious(page)).toEqual([])
    if (colorScheme === 'dark') { await dialog.getByRole('button', { name: 'cancel' }).click(); await expect(dialog).toHaveCount(0) }
  }
  expect(inbox()).toEqual([])
  // Another group: the preview is made again, and what is sent is what it shows.
  await dialog.getByLabel('group').fill('hmr')
  await expect(dialog.getByRole('button', { name: 'send to vault' })).toBeDisabled()
  await expect(dialog.getByText(/_inbox\/hmr_o111_HHHHHHHH_us\/ · its record goes to gmx-cypher\/ there/)).toBeVisible()
  // While it is being sent the dialog stays: closing it wouldn't stop the send.
  let go = () => {}
  const held = new Promise<void>(r => { go = r })
  await page.route('**/api/set/send', async r => { await held; await r.continue() })
  await dialog.getByRole('button', { name: 'send to vault' }).click()
  await expect(dialog.getByRole('button', { name: 'sending…' })).toBeDisabled()
  await expect(dialog.getByRole('button', { name: 'cancel' })).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(dialog.getByRole('button', { name: 'sending…' })).toBeVisible()
  go()
  await expect(dialog.getByText(/^sent: .*\/_inbox\/hmr_o111_HHHHHHHH_us$/)).toBeVisible()
  expect(inbox().map(p => p.split('/_inbox/hmr_o111_HHHHHHHH_us/')[1])).toEqual([undefined, 'mdp', ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => 'mdp/' + n + '.mdp'), 'set.json', 'wham_9.us_histo.xvg', 'wham_9.us_profile.xvg'])
  await dialog.getByRole('button', { name: 'close' }).first().click()
  await page.setViewportSize({ width: 1280, height: 860 })
  // One window rerun with another k, from the system's row in the overview (8b R2): what it would do, the first press arms,
  // the second moves its folder and prepares it; the other windows' files stay as they are.
  const other = readFileSync(win(4, '9.us.tpr')), ran = readFileSync(win(3, '9.us.tpr'))
  await page.goto(url + '#symbuilder/overview')
  await page.getByRole('button', { name: 'windows of ' + NAME }).click()
  const card = page.getByRole('table', { name: 'umbrella windows of ' + S })
  await card.getByRole('button', { name: 'change window 3' }).click()
  await card.getByRole('button', { name: 'rerun…' }).click()
  const panel = page.getByRole('region', { name: 'rerun window 3' })
  await expect(panel.getByText('the start frame it had')).toBeVisible()
  // Armed for this reason only: another one asks for its own two presses.
  await panel.getByRole('button', { name: 'move and prepare window 3', exact: true }).click()
  await expect(panel.getByRole('button', { name: 'press once more: move and prepare window 3' })).toBeVisible()
  await panel.getByRole('radio', { name: 'with another k or centre' }).click()
  // At once, not when the first press runs out (2.6 s); and nothing is asked, or refused, before another value is typed.
  await expect(panel.getByRole('button', { name: 'move and prepare window 3', exact: true })).toBeVisible({ timeout: 1000 })
  await expect(panel.getByText('type another centre or another k')).toBeVisible()
  await page.waitForTimeout(400)
  await panel.getByLabel(/^k ·/).fill('1500')
  await expect(panel.getByRole('row', { name: 'pull_coord1_k 1000 1500' })).toBeVisible()
  await expect(panel.getByText(/9\.us\/3\/ → 9\.us\/replaced\/3_/)).toBeVisible()
  expect(await serious(page)).toEqual([])
  await panel.getByRole('button', { name: 'move and prepare window 3', exact: true }).click()
  expect(existsSync(join(base, S, '9.us/replaced'))).toBe(false)
  await panel.getByRole('button', { name: 'press once more: move and prepare window 3' }).click()
  await expect(page.getByText(/^window 3 is prepared again; its last files are in 9\.us\/replaced\/3_/)).toBeVisible({ timeout: 30_000 })
  await expect(card.getByRole('row').filter({ has: page.getByRole('button', { name: 'change window 3' }) })).toContainText(/1500.*prepared.*rerun .*, k 1000 → 1500/)
  const [was] = readdirSync(join(base, S, '9.us/replaced'))
  expect(readFileSync(join(base, S, '9.us/replaced', was, '9.us.tpr')).equals(ran)).toBe(true)
  expect(existsSync(win(3, '9.us.gro'))).toBe(false)
  expect(readFileSync(win(4, '9.us.tpr')).equals(other)).toBe(true)
  // One added where the overlap is low, as offered; then taken out, and put back (8b R4).
  await page.getByRole('button', { name: 'add a window…' }).click()
  const adds = page.getByRole('region', { name: 'add a window' }), template = join(base, 'inputs/10.us.1.mdp'), its = readFileSync(template, 'utf8')
  // With a template edited since: a neighbour's settings taken, then another offered centre, which starts from the template again.
  writeFileSync(template, its.replace(/^(nsteps\s*=\s*)\d+/m, '$11000'))
  await adds.getByLabel(/^centre/).fill('')
  await expect(adds.getByText('type a centre and a k, both above 0')).toBeVisible()
  await adds.getByLabel(/^centre/).fill('3.3')
  await adds.getByRole('button', { name: "take window 9's settings instead" }).click()
  await expect(adds.getByText("window 9's, with this centre and k")).toBeVisible()
  await adds.getByRole('button', { name: /between 8 and 9/ }).click()
  await expect(adds.getByText('inputs/10.us.1.mdp as it is now')).toBeVisible()
  writeFileSync(template, its)
  await expect(adds.getByLabel(/^centre/)).toHaveValue('3.25')
  await expect(adds.getByText('with window 8, 3.00 nm, predicted')).toBeVisible()
  await expect(adds.getByRole('button', { name: 'add window 13' })).toBeEnabled()
  expect(await serious(page)).toEqual([])
  await adds.getByRole('button', { name: 'add window 13' }).click()
  await expect(page.getByText(/^window 13 is added and prepared · submit it from the base folder: qq submit .*_13\.sh$/)).toBeVisible({ timeout: 30_000 })
  expect(existsSync(win(13, '9.us.tpr'))).toBe(true)
  await card.getByRole('button', { name: 'change window 13' }).click()
  await card.getByRole('button', { name: 'take it out' }).click()
  await card.getByRole('button', { name: 'press once more: take out window 13' }).click()
  await expect(page.getByText(/^window 13 is taken out: its folder is 9\.us\/removed\/13_/)).toBeVisible()
  expect(existsSync(win(13, '9.us.tpr'))).toBe(false)
  await expect(card.getByRole('button', { name: 'change window 13' })).toHaveCount(0)
  await page.getByRole('button', { name: 'put back window 13' }).click()
  await expect(card.getByRole('button', { name: 'change window 13' })).toBeVisible()
  expect(existsSync(win(13, '9.us.tpr'))).toBe(true)
  await card.getByRole('button', { name: 'change window 2', exact: true }).click()
  await card.getByRole('button', { name: 'leave it out of WHAM' }).click()
  await expect(card.getByRole('row').filter({ has: page.getByRole('button', { name: 'change window 2', exact: true }) })).toContainText('left out of WHAM')
  // progress and the summary have the same card.
  await page.goto(url + '#symbuilder/progress')
  await expect(card.getByText(/k 1000 → 1500/)).toBeVisible()
  await page.goto(url + '#symbuilder/summary')
  await umb.getByText('its windows, and changing one').click()
  await expect(card.getByText(/k 1000 → 1500/)).toBeVisible()
  // The PMF is older than its windows now (8b R5): what changed; set-up's WHAM names what hasn't finished and leaves it out.
  await expect(umb.getByText(/^this PMF, of .*, is older than its windows: window 2 left out by you .* · window 3 rerun .*, k 1000 → 1500 · window 13 added /)).toBeVisible()
  await expect(umb.getByText(/^7 of 10 windows ticked · not ticked: 2 \(left out by you\) · 3, 13 \(prepared\)/)).toBeVisible()
  expect(await serious(page)).toEqual([])
  await umb.getByRole('button', { name: 'WHAM of ' + NAME + ' in set-up' }).click()
  const use = (n: number) => page.getByRole('checkbox', { name: 'use ' + n + '/9.us.tpr' })
  await expect(page.getByRole('row').filter({ has: use(3) })).toContainText('not finished')
  await expect(use(3)).not.toBeChecked()
  // The cluster ran the two (the fixture's files); found again, they are ticked, and said to have started anew.
  for (const n of [3, 13]) {
    const f = join(RUNNER, 'test/fixtures/wham/win0' + (n === 3 ? 2 : 1))
    copyFileSync(join(f, 'umbrella.tpr'), win(n, '9.us.tpr')); copyFileSync(join(f, 'umbrella_pullf.xvg'), win(n, '9.us_pullf.xvg'))
    writeFileSync(win(n, '9.us.gro'), 'placeholder: the window ran\n')
  }
  await page.getByRole('button', { name: 'find windows' }).click()
  await expect(use(13)).toBeChecked()
  await expect(page.getByText(/^window 3 \(rerun .*\) and window 13 \(added .*\) started anew/)).toBeVisible()
  expect(await serious(page)).toEqual([])
  await page.getByRole('button', { name: 'run', exact: true }).click()
  await expect(page).toHaveURL(/#results\//)
  // The result says each window by its own number, not by its place in WHAM's lists.
  await expect(each.getByRole('row')).toHaveCount(10)
  await expect(each.getByRole('cell', { name: '13', exact: true })).toBeVisible()
  await expect(each.getByRole('cell', { name: '2', exact: true })).toHaveCount(0)
  // Both profiles on compare's one graph, in one press.
  await page.goto(url + '#symbuilder/summary')
  await expect(umb.getByRole('button', { name: 'compare the last two profiles' })).toBeVisible()
  await expect(umb.getByText(/is older than its windows/)).toHaveCount(0)
  await umb.getByRole('button', { name: 'compare the last two profiles' }).click()
  await expect(page).toHaveURL(/#compare/)
  const compare = page.getByRole('region', { name: 'compare', exact: true })
  await expect(compare.getByRole('radio', { name: 'one graph' })).toBeChecked()
  for (const name of ['wham_9.us', 'wham_9.us (2)']) await expect(compare.getByRole('complementary', { name: 'sources' }).getByText(name, { exact: true })).toBeVisible()
  expect(errors).toEqual([])
})
