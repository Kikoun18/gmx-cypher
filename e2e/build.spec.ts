// Building from the page (R5c): a system planned in systems, built with the fake tools (the notebook's own output),
// followed on progress until it waits for the cluster with its submit lines. The base folder holds every file a build
// reads, so the build button is there to press.
import { spawn, type ChildProcess } from 'node:child_process'
import { copyFileSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { baseFolder, tmp } from '../test/helpers'

const RUNNER = new URL('..', import.meta.url).pathname
let runner: ChildProcess, url: string, base: string

test.beforeAll(async () => {
  base = baseFolder()
  const home = tmp('e2e-build-home')
  writeFileSync(join(home, 'config.json'), JSON.stringify({ allow: [dirname(base)], base, python: join(RUNNER, 'test/fake-python.mjs'), buildWait: { every: 1, max: 10 } }))
  runner = spawn(process.execPath, ['--import', './server/register.mjs', 'server/main.ts', '--port', '0', '--gmx', join(RUNNER, 'test/fake-gmx.mjs')],
    { cwd: RUNNER, env: { ...process.env, GMX_CYPHER_HOME: home } })
  url = await new Promise<string>((resolve, reject) => {
    let log = ''
    runner.stdout!.on('data', d => { log += d; const m = /(http:\/\/127\.0\.0\.1:\d+\/\?token=[\w-]+)/.exec(log); if (m) resolve(m[1]) })
    runner.on('exit', code => reject(new Error('runner exited ' + code + ': ' + log)))
  })
})
test.afterAll(() => { runner?.kill() })

test('build a system from systems, follow it on progress until it waits for the cluster (R5c), read its summary (R9), its PMF in set-up and back with the Matrix\'s numbers (R8c, R8d), and take it to analysis (R10)', async ({ page }) => {
  const errors: string[] = []
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(url + '#symbuilder/systems')
  await page.getByLabel('add a saccharide').fill('o111'); await page.keyboard.press('Enter')
  await page.getByLabel('add a sequence').fill('hhhhhhhh'); await page.keyboard.press('Enter')
  const build = page.getByRole('button', { name: 'build 1 system' })
  await expect(build).toBeEnabled()
  await build.click()
  await expect(page).toHaveURL(/#symbuilder\/progress$/)
  const row = page.getByRole('button', { name: /hmr\+fast\+6 \/ o111 \/ hhhhhhhh/ })
  await expect(row.getByText('cluster', { exact: true })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('qq submit -q gpu solutions/hmr+fast+6/o111/hhhhhhhh/7.awh/hmr+fast+6_awh_hhhhhhhh.sh')).toBeVisible()
  await expect(page.getByText('net charge 0.00 e: 30 NA_s and 30 CL_2s')).toBeVisible()
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).disableRules(['region']).analyze()
  expect(axe.violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => v.id + ' ' + v.nodes[0].target.join(' '))).toEqual([])
  // What would change (8c R2): nothing, then an mdp file edited since, on progress and in the overview; nothing runs.
  const mdp = join(base, 'inputs/eq_nvt.mdp'), was = readFileSync(mdp, 'utf8'), change = page.getByRole('button', { name: /^what would change/ }), panel = page.getByRole('region', { name: /^what would change in/ })
  await change.click()
  await expect(panel.getByText(/^every value and every input file, by SHA-256/)).toBeVisible()
  await expect(panel.getByText('also different')).toHaveCount(0)
  await change.click()
  writeFileSync(mdp, was + 'nsteps = 7\n')
  await change.click()
  await expect(panel.getByRole('table', { name: 'differences' }).locator('tbody tr')).toHaveText([/^inputs\/eq_nvt\.mdpas it was when its step ranedited since · nsteps .* → 7nvt: grompp 5\.eqnvt$/])
  const marks = panel.getByRole('table', { name: 'stage by stage' }).locator('tbody tr td:nth-child(2)')
  await expect(marks).toHaveText(['stays', 'stays', 'again, here', 'again, here', 'prepared, then yours to submit', 'prepared, then yours to submit'])
  await page.getByRole('tab', { name: 'overview' }).click()
  const system = page.getByRole('table', { name: 'systems' }).locator('tbody tr').first()
  await expect(system.getByRole('cell').nth(3)).toHaveText(/^differseq_nvt\.mdp/)
  await change.click()
  await expect(marks).toHaveCount(6)
  const axe3 = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).disableRules(['region']).analyze()
  expect(axe3.violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => v.id + ' ' + v.nodes[0].target.join(' '))).toEqual([])
  // The change done (8c R3): beside it, under a name made from the change; then here, on the second press.
  const box = page.getByRole('region', { name: /^change hmr/ }), dirs = () => readdirSync(join(base, 'solutions/hmr+fast+6/o111/hhhhhhhh')).sort().join(' ')
  await expect(box.getByLabel('the new system\'s method')).toHaveValue('hmr+fast+6_nvt')
  const before = dirs()
  await box.getByRole('button', { name: 'build it beside' }).last().click()
  await expect(page.getByText('solutions/hmr+fast+6_nvt/o111/hhhhhhhh · its record is build.json in that folder')).toBeVisible()
  await expect(page.getByText(/^qq submit -q gpu solutions\/hmr\+fast\+6_nvt\/o111\/hhhhhhhh\/7\.awh\//)).toBeVisible({ timeout: 30_000 })
  expect(dirs()).toBe(before)
  // Once more (8c R4), from the one built beside it, whose nvt read the edited mdp: put back since, so its kept copy is asked for.
  writeFileSync(mdp, was)
  await page.getByRole('tab', { name: 'overview' }).click()
  await page.getByRole('button', { name: 'what would change in hmr+fast+6_nvt/o111/hhhhhhhh' }).click()
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'export how it was built' }).click()])
  expect(file.suggestedFilename()).toBe('how_hmr+fast+6_nvt_o111_hhhhhhhh.txt')
  expect(readFileSync(await file.path(), 'utf8')).toMatch(/^How hmr\+fast\+6_nvt \/ o111 \/ hhhhhhhh was built\n[^]*\$ gmx grompp -f BASE\/inputs\/eq_nvt\.mdp /)
  await page.getByRole('button', { name: 'build it again exactly…' }).click()
  await expect(page.getByRole('table', { name: 'its inputs then and now' }).getByRole('row', { name: /^inputs\/eq_nvt\.mdp changed since · the text it had is kept in this system$/ })).toBeVisible()
  const again = page.getByRole('button', { name: 'build hmr+fast+6_nvtr' })
  await expect(again).toBeDisabled()
  const axe4 = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).disableRules(['region']).analyze()
  expect(axe4.violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => v.id + ' ' + v.nodes[0].target.join(' '))).toEqual([])
  await page.getByLabel('read it from the copy this system kept, also in the stages prepared later').click()
  await again.click()
  await expect(page.getByText(/^qq submit -q gpu solutions\/hmr\+fast\+6_nvtr\/o111\/hhhhhhhh\/7\.awh\//)).toBeVisible({ timeout: 30_000 })
  writeFileSync(mdp, was + 'nsteps = 7\n')
  await page.getByRole('tab', { name: 'overview' }).click()
  const first = page.getByRole('button', { name: 'what would change in hmr+fast+6/o111/hhhhhhhh' })
  await first.click()
  // A stage again, by the keyboard, which stays in the panel; an input it needs that is gone: said, and nothing to press.
  const minim = join(base, 'inputs/minim.mdp')
  renameSync(minim, minim + '.away')
  await page.getByRole('button', { name: 'do minimisation of hmr+fast+6/o111/hhhhhhhh again' }).press('Enter')
  await expect(panel).toBeFocused()
  await expect(box.getByText('inputs/minim.mdp is not there now, and minimisation: grompp 4.minim needs it: put it back first')).toBeVisible()
  await expect(box.getByRole('button', { name: 'do minimisation again' })).toBeDisabled()
  renameSync(minim + '.away', minim)
  await page.getByRole('button', { name: 'against the build plan again' }).press('Enter')
  await expect(panel).toBeFocused()
  await box.getByRole('button', { name: /^change it here/ }).first().click()
  await expect(box.getByRole('table', { name: 'set aside' }).locator('tbody tr')).toHaveCount(4)
  await box.getByRole('button', { name: 'change it here', exact: true }).click()
  expect(dirs()).toBe(before)
  await box.getByRole('button', { name: 'press once more: set all 4 aside and build from nvt' }).click()
  // qq isn't set up here: nothing moves until you say no job is there.
  await expect(box.getByText(/^qq can't be read, so nothing was moved/)).toBeVisible()
  expect(errors.splice(0)).toEqual(['Failed to load resource: the server responded with a status of 503 (Service Unavailable)'])
  expect(dirs()).toBe(before)
  await box.getByLabel('no job of these stages is running: I looked where qq works').click()
  await box.getByRole('button', { name: 'change it here', exact: true }).click()
  await box.getByRole('button', { name: /^press once more/ }).click()
  await expect(page.getByText(/^changed \d{4}-\d\d-\d\d \d\d:\d\d \(inputs\/eq_nvt\.mdp edited since · nsteps .* → 7\): what it replaces is in replaced\//)).toBeVisible()
  await expect(page.getByText(/^qq submit -q gpu solutions\/hmr\+fast\+6\/o111\/hhhhhhhh\/7\.awh\//)).toBeVisible({ timeout: 30_000 })
  expect(readdirSync(join(base, 'solutions/hmr+fast+6/o111/hhhhhhhh/replaced')).map(f => f.replace(/_\d{8}_\d{6}/, '')).sort()).toEqual(['5.eqnvt', '6.eqnpt', '7.awh', '8.pull', 'build.json'])
  writeFileSync(mdp, was)
  // Its summary (R9): the warnings by stage as the notebook counted them for this system.
  await page.getByRole('tab', { name: 'summary' }).click()
  await expect(page.getByRole('region', { name: 'build summary' }).getByText('SB 7 · MIN 4 · NVT 4 · NPT 4 · AWH 4 · PULL 3')).toBeVisible()
  const axe2 = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).disableRules(['region']).analyze()
  expect(axe2.violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => v.id + ' ' + v.nodes[0].target.join(' '))).toEqual([])
  // Its PMF (R8c, R8d): once the walkers ran (walker 1's files, the real AWH test run's), set-up on walker 1 in one
  // press; its job's last frame comes back to the summary with the Matrix's numbers.
  const w1 = join(base, 'solutions/hmr+fast+6/o111/hhhhhhhh/9.multiwalker/1')
  mkdirSync(w1, { recursive: true })
  copyFileSync(join(RUNNER, 'test/fixtures/awh/awh.edr'), join(w1, '9.multiwalker.edr'))
  copyFileSync(join(RUNNER, 'test/fixtures/awh/topol.tpr'), join(w1, '9.multiwalker.tpr'))
  await page.getByRole('tab', { name: 'progress' }).click()
  await page.getByRole('tab', { name: 'summary' }).click()
  await page.getByRole('button', { name: 'PMF of hmr+fast+6/o111/hhhhhhhh in set-up' }).click()
  await expect(page).toHaveURL(/#setup\/command$/)
  await page.getByRole('button', { name: 'run', exact: true }).click()
  await expect(page).toHaveURL(/#results\//)
  await page.getByRole('tab', { name: /^symbuilder/ }).click()
  await page.getByRole('tab', { name: 'summary' }).click()
  const pmf = page.getByRole('region', { name: 'PMF' })
  // The run input's own 300 K, kept in the job's record (T324): no longer the Matrix's default when the mdout is missing.
  await expect(pmf.getByText('awh_9.multiwalker_t20.xvg · 300 K, the run input')).toBeVisible()
  await expect(pmf.getByText('-5.65')).toBeVisible()
  // From the built system to analysis (R10): set-up's batch mode, filled in; nothing runs before its own run.
  await page.getByRole('button', { name: 'analyse the walkers in set-up' }).click()
  await expect(page).toHaveURL(/#setup\/inputs\?mode=batch$/)
  await expect(page.getByLabel('path template')).toHaveValue('{method}/{column}/{seq}/9.multiwalker/{run}/9.multiwalker.xtc')
  await expect(page.getByLabel('root', { exact: true })).toHaveValue(/\/solutions$/)
  expect(errors).toEqual([])
})
