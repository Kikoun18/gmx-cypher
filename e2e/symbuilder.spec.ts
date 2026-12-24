// SymBuilder's build and systems views (R3c) in a browser: systems typed, the preview, the inspector's command for the
// first system, a tile moved by its buttons and one dragged from the palette, the draft kept over a reload. Nothing
// runs here (the base folder lacks files, so the build button says why); e2e/build.spec.ts builds.
import { spawn, type ChildProcess } from 'node:child_process'
import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { tmp } from '../test/helpers'
import { DEFAULT_PLAN } from '../src/lib/build/plan'
import { recipeFromDraft } from '../src/lib/recipe'
import type { Group } from '../src/lib/groups'

const RUNNER = new URL('..', import.meta.url).pathname
let runner: ChildProcess, url: string, baseDir: string

test.beforeAll(async () => {
  // A base folder with o111's files and two mdp files: pg's, and the rest, are missing.
  const allowed = tmp('e2e-sym'), base = join(allowed, 'innit_tests'), home = tmp('e2e-sym-home')
  for (const d of ['molecules/saccharides', 'ff', 'inputs']) mkdirSync(join(base, d), { recursive: true })
  for (const f of ['molecules/saccharides/o111.gro', 'ff/o111-ADD.itp', 'inputs/eq_nvt.mdp']) writeFileSync(join(base, f), f.endsWith('.mdp') ? 'integrator = md\nnsteps = 125000\n' : '\n')
  // The force field's terminus block names and water models, for pdb2gmx's menus.
  const ff = join(base, 'ff/charmm36s-jul2022-prosECCo75.ff'), menus = join(RUNNER, 'test/fixtures/build/ff-menus')
  mkdirSync(ff)
  for (const f of readdirSync(menus).filter(f => f !== 'README.md')) copyFileSync(join(menus, f), join(ff, f))
  // The umbrella windows' template (R2b): the user's own, with its two # comments.
  copyFileSync(join(RUNNER, 'test/fixtures/build/us/10.us.1.mdp'), join(base, 'inputs/10.us.1.mdp'))
  // The overview's systems (R2a): one built here (its build.json), its repeat and another found, a folder that is not a system.
  const put = (rel: string, text = '\n') => { mkdirSync(join(base, rel, '..'), { recursive: true }); writeFileSync(join(base, rel), text) }
  for (const f of ['3.salted.gro', '4.minim/4.minim.gro', '5.eqnvt/5.eqnvt.gro', '6.eqnpt/6.eqnpt.tpr']) put('solutions/hmr+fast+6/ha/aa/' + f)
  put('solutions/hmr+fast+6/ha/aa/build.json', JSON.stringify({ format: 'gmx-cypher build', version: 1, runner: '0', build: 'b1', system: { dir: 'solutions/hmr+fast+6/ha/aa', method: 'hmr+fast+6', saccharide: 'ha', sequence: 'aa' },
    plan: DEFAULT_PLAN, started: '2026-12-01T09:00:00Z', status: 'cluster', steps: [], files: {}, backups: [], folders: [], notes: [], submit: [] }))
  for (const f of ['3.salted.gro', '4.minim/4.minim.gro']) put('solutions/hmr+fast+6r/ha/aa/' + f)
  for (const f of ['3.salted.gro', '4.minim/4.minim.gro', '5.eqnvt/5.eqnvt.gro', '6.eqnpt/6.eqnpt.gro', '8.pull/8.pull.gro', '9.us/1/9.us.gro', '9.us/2/9.us.tpr']) put('solutions/charmm+4/o111/MMMMMMMM/' + f)
  put('solutions/x/ha/old/notes.txt')
  baseDir = base
  writeFileSync(join(home, 'config.json'), JSON.stringify({ allow: [allowed], base }))
  runner = spawn(process.execPath, ['--import', './server/register.mjs', 'server/main.ts', '--port', '0', '--gmx', join(RUNNER, 'test/fake-gmx.mjs')],
    { cwd: RUNNER, env: { ...process.env, GMX_CYPHER_HOME: home } })
  url = await new Promise<string>((resolve, reject) => {
    let log = ''
    runner.stdout!.on('data', d => { log += d; const m = /(http:\/\/127\.0\.0\.1:\d+\/\?token=[\w-]+)/.exec(log); if (m) resolve(m[1]) })
    runner.on('exit', code => reject(new Error('runner exited ' + code + ': ' + log)))
  })
})
test.afterAll(() => { runner?.kill() })

test('plan a build: systems, the preview, a tile\'s command, tiles moved and dragged, kept over a reload (R3c)', async ({ page }) => {
  const errors: string[] = []
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(url + '#symbuilder/systems')
  await page.getByLabel('add a saccharide').fill('o111'); await page.keyboard.press('Enter')
  await page.getByLabel('add a sequence').fill('aaaaaaaa'); await page.keyboard.press('Enter')
  await page.getByLabel('add a sequence').fill('a b'); await expect(page.getByText('a sequence is one-letter amino-acid codes')).toBeVisible()
  await page.getByLabel('add a sequence').fill('')
  await expect(page.getByRole('button', { name: 'build 1 system' })).toBeDisabled()
  // Its row in the preview: the base folder here holds only some of its files, so the check names the rest.
  await expect(page.getByRole('region', { name: 'preview' }).getByText('inputs/minim.mdp', { exact: false })).toBeVisible()
  // The walkers stage, checkable.
  await page.getByRole('button', { name: 'multiwalker' }).click()
  await expect(page.getByRole('button', { name: 'multiwalker' })).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('tab', { name: 'build', exact: true }).click()
  const inspector = page.getByRole('complementary', { name: /the selected tile: pdb2gmx/ })
  await expect(inspector).toContainText('pdb2gmx -f ../solutions/hmr+fast+6/o111/aaaaaaaa/aaaaaaaa.gro -v -ignh')
  await expect(inspector).toContainText('# stdin  1 · 8 · 0 · 0')
  // pdb2gmx moved above what it reads: the order is a problem, said in words.
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'move pdb2gmx up' }).click()
  await expect(page.getByText('pdb2gmx, inside ff/ reads aaaaaaaa.gro before centre the peptide writes it')).toBeVisible()
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'move pdb2gmx down' }).click()
  await expect(page.getByText('reads aaaaaaaa.gro before')).toHaveCount(0)
  // A tile dragged from the palette onto the stack.
  const salt = page.getByRole('button', { name: /^add salt/ })
  await expect(salt).toHaveCount(1)
  const dt = await page.evaluateHandle(() => new DataTransfer())
  await page.getByRole('button', { name: /^add add salt/ }).dispatchEvent('dragstart', { dataTransfer: dt })
  const water = page.getByRole('button', { name: /^add water/ }).first()
  await water.dispatchEvent('dragover', { dataTransfer: dt })
  await water.dispatchEvent('drop', { dataTransfer: dt })
  await expect(page.getByRole('button', { name: /^add salt/ })).toHaveCount(2)

  await page.reload()
  await expect(page.getByText('= 1 systems')).toBeVisible()
  const axe = await new AxeBuilder({ page }).analyze()
  expect(axe.violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => v.id + ' ' + v.nodes[0].target.join(' '))).toEqual([])
  expect(errors).toEqual([])
})

test('the systems grid: m1/ha/aa and m2/ha/pp ticked, two systems in the preview; a name added keeps them; kept over a reload (R1, T270)', async ({ page }) => {
  const errors: string[] = []
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(url + '#symbuilder/systems')
  await page.getByLabel('leave out hmr+fast+6').click()
  for (const [list, name] of [['method', 'm1'], ['method', 'm2'], ['saccharide', 'ha'], ['sequence', 'aa'], ['sequence', 'pp']]) {
    await page.getByLabel('add a ' + list).fill(name); await page.keyboard.press('Enter')
  }
  // The first sequence's cells came with the first names (every combination); pp's were added unticked.
  const box = (label: string) => page.getByRole('checkbox', { name: label, exact: true })
  await expect(box('build m1/ha/aa')).toBeChecked()
  await expect(box('build m2/ha/pp')).not.toBeChecked()
  await box('build m2/ha/aa').click()
  await box('build m2/ha/pp').click()
  const preview = page.getByRole('region', { name: 'preview' })
  await expect(page.getByRole('button', { name: 'build 2 systems' })).toBeVisible()
  await expect(preview.getByText('m1 / ha / aa')).toBeVisible()
  await expect(preview.getByText('m2 / ha / pp')).toBeVisible()
  await expect(box('every sequence of m1 in ha')).toHaveAttribute('aria-checked', 'mixed')
  // A name added keeps the two cells ticked and adds its own unticked.
  await page.getByLabel('add a sequence').fill('ww'); await page.keyboard.press('Enter')
  await expect(page.getByText('2 of 6 cells · 2 systems')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'build 2 systems' })).toBeVisible()
  // A row's box ticks every sequence of that method.
  await box('every sequence of m1 in ha').click()
  await expect(page.getByText('4 of 6 cells · 4 systems')).toBeVisible()
  const axe = await new AxeBuilder({ page }).analyze()
  expect(axe.violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => v.id + ' ' + v.nodes[0].target.join(' '))).toEqual([])
  expect(errors).toEqual([])
})

test('a method\'s variant: chosen beside its name, a name that says otherwise stops the build, a silent one is noted (8d R1)', async ({ page }) => {
  const errors: string[] = []
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto(url + '#symbuilder/systems')
  for (const [list, name] of [['method', 'batch7'], ['saccharide', 'o111'], ['sequence', 'aaaaaaaa']]) { await page.getByLabel('add a ' + list).fill(name); await page.keyboard.press('Enter') }
  const masses = (m: string) => page.getByRole('radiogroup', { name: 'hydrogen masses of ' + m }), preview = page.getByRole('region', { name: 'preview' })
  await expect(masses('hmr+fast+6').getByRole('radio', { name: 'hmr' })).toBeChecked()
  await expect(masses('batch7').getByRole('radio', { name: 'as they are' })).toBeChecked()
  await masses('batch7').getByRole('radio', { name: 'hmr' }).click()
  await expect(page.getByText('its name doesn\'t say hmr: only build.json does')).toBeVisible()
  await masses('hmr+fast+6').getByRole('radio', { name: 'as they are' }).click()
  const why = page.locator('#build-why')
  await expect(why).toHaveText('hmr+fast+6: its name says hmr, and its hydrogen masses stay as they are: change one of them')
  await expect(preview.getByRole('button', { name: /^build/ })).toBeDisabled()
  await page.reload()
  await expect(masses('batch7').getByRole('radio', { name: 'hmr' })).toBeChecked()
  await masses('hmr+fast+6').getByRole('radio', { name: 'hmr' }).click()
  await expect(why).not.toContainText('its name says')
  const axe = await new AxeBuilder({ page }).analyze()
  expect(axe.violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => v.id + ' ' + v.nodes[0].target.join(' '))).toEqual([])
  expect(errors).toEqual([])
})

test('files: each found or missing in the base folder, an mdp read in place, the system that misses one named (R4); pdb2gmx\'s answers for MET (T230)', async ({ page }) => {
  const errors: string[] = []
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto(url + '#symbuilder/systems')
  for (const [what, v] of [['saccharide', 'o111'], ['saccharide', 'pg'], ['sequence', 'aaaaaaaa']]) { await page.getByLabel('add a ' + what).fill(v); await page.keyboard.press('Enter') }
  await expect(page.getByRole('region', { name: 'preview' }).getByText('molecules/saccharides/pg.gro, ff/pg-ADD.itp')).toBeVisible()
  await page.getByRole('tab', { name: 'files', exact: true }).click()
  await expect(page.getByText('2 systems are missing a file')).toBeVisible()
  await page.getByRole('button', { name: 'inputs/eq_nvt.mdp' }).click()
  await expect(page.getByText('nsteps = 125000')).toBeVisible()
  // MET's termini menus start with the ethers' MET1 and MET2: the plan's 1 8 0 0 picks them; one press gives it 1 8 1 1.
  await page.getByRole('tab', { name: /^systems/ }).click()
  await page.getByLabel('add a sequence').fill('mmmmmmmm'); await page.keyboard.press('Enter')
  await page.getByRole('tab', { name: 'files', exact: true }).click()
  const answers = page.getByRole('region', { name: 'pdb2gmx\'s answers' })
  await expect(answers.getByText('the N-terminus answer, 0, picks MET1 for MET, not NH3+', { exact: false })).toBeVisible()
  await answers.getByRole('button', { name: 'use 1 8 1 1' }).click()
  await expect(answers.getByText('MET … MET · 1 8 1 1 (its own)')).toBeVisible()
  await expect(answers.getByText('NH3+ · COO-')).toHaveCount(2)
  expect(errors).toEqual([])
})

test('the umbrella windows: the predicted overlap and how it is calculated, in systems and in the tool; a centre edited, a preset (R2b)', async ({ page }) => {
  const errors: string[] = []
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(url + '#symbuilder/systems')
  await page.getByLabel('add a saccharide').fill('o111'); await page.keyboard.press('Enter')
  await page.getByLabel('add a sequence').fill('aaaaaaaa'); await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: 'umbrella windows' })).toHaveCount(0)
  await page.getByRole('button', { name: 'umbrella', exact: true }).click()
  const panel = page.getByRole('region', { name: 'umbrella windows' })
  // The walkers' distances at k 1000: every pair below 0.05, named; the template's checks at its own ref_t.
  await expect(panel.getByRole('row').nth(1)).toContainText('0.20 nm · 3.9 σ')
  await expect(panel).toContainText('7 of 7 pairs predicted below 0.05, marked in the table: windows 1 and 2, 2 and 3')
  await expect(panel).toContainText('inputs/10.us.1.mdp, lines 54 and 56: a # comment')
  await panel.getByText('how the predicted overlap is calculated').click()
  await expect(panel).toContainText('(ref_t of inputs/10.us.1.mdp)')
  await expect(panel).toContainText('erfc(0.200 / (2√2 × 0.0508)) = erfc(1.392) = 0.049')

  await page.getByRole('tab', { name: 'build', exact: true }).click()
  await page.getByRole('region', { name: 'umbrella', exact: true }).getByRole('button', { name: /^umbrella windows/ }).click()
  const inspector = page.getByRole('complementary', { name: /the selected tile: umbrella windows/ })
  await expect(inspector.getByRole('table', { name: 'umbrella windows' }).getByRole('row')).toHaveCount(9)
  // Window 1's steps stand for every window's (R3a): its frame, its mdp, its grompp.
  await expect(inspector.locator('pre')).toContainText('trjconv -f ../../8.pull/8.pull.xtc -s ../../8.pull/8.pull.tpr -o start.gro -dump {u1}')
  await expect(inspector.locator('pre')).not.toContainText('{u2}')
  await expect(inspector).toContainText('in solutions/hmr+fast+6/o111/aaaaaaaa/9.us/1')
  await expect(inspector).toContainText('window 1, one of 8: each runs the same in its own folder')
  // The recommended preset: 0.10 nm apart, 0.325 each, no pair low.
  await inspector.getByLabel('replace the windows with a preset').selectOption({ label: '0.40 to 1.10 nm, 0.10 apart, k 1000' })
  await expect(inspector).toContainText('every pair is at 0.05 or above')
  await expect(inspector.getByRole('row').nth(1)).toContainText('0.325')
  // Window 8 moved to 1.40 nm: the pair 7 and 8 is low.
  await inspector.getByLabel('window 8: centre, nm').fill('1.4'); await inspector.getByLabel('window 8: centre, nm').blur()
  await expect(inspector).toContainText('1 pair is below 0.05')
  // The same as a picture (R4b): small, that pair red with its word; a press opens it larger, Esc closes it.
  const card = inspector.getByRole('button', { name: /^predicted overlap · for a flat PMF.*open larger: 8 windows, 1 low pair$/ })
  await expect(card.locator('svg text', { hasText: /^low$/ })).toBeVisible()
  await expect(card.locator('svg rect[fill^="url("]')).toHaveCount(1)
  await card.click()
  const large = page.getByRole('dialog', { name: 'Predicted overlap, for a flat PMF' })
  await expect(large.locator('svg text', { hasText: 'predicted 0.000082' })).toBeVisible()
  await large.locator('svg rect[fill^="url("]').hover()
  await expect(large.locator('[data-slot="readout"]')).toContainText('predicted 0.000082, windows 7 and 8')
  await page.keyboard.press('Escape'); if (await large.count()) await page.keyboard.press('Escape')
  await expect(large).toHaveCount(0)
  await inspector.getByLabel('window 1: centre, nm').fill('0.5'); await inspector.getByLabel('window 1: centre, nm').blur()
  await expect(inspector.getByText('a centre is a distance above 0 nm that no other window has: "0.5"')).toBeVisible()
  await expect(inspector.getByLabel('window 1: centre, nm')).toHaveValue('0.4')
  await inspector.getByRole('button', { name: '+ window' }).click()
  await expect(inspector.getByLabel('window 9: centre, nm')).toHaveValue('1.8')
  await inspector.getByRole('button', { name: 'leave out window 9' }).click()
  await expect(inspector.getByLabel('window 9: centre, nm')).toHaveCount(0)
  // One added again has a number never given before (8b R1), and keeps it where its centre puts it.
  await inspector.getByRole('button', { name: '+ window' }).click()
  await inspector.getByLabel('window 10: centre, nm').fill('0.45'); await inspector.getByLabel('window 10: centre, nm').blur()
  await expect(inspector.getByRole('row').nth(2).getByLabel('window 10: centre, nm')).toHaveValue('0.45')
  await expect(inspector.getByRole('row').nth(3).getByLabel('window 2: centre, nm')).toHaveValue('0.5')
  await inspector.getByRole('button', { name: 'leave out window 10' }).click()
  // The same plan, read in systems.
  await page.getByRole('tab', { name: /^systems/ }).click()
  await expect(page.getByRole('region', { name: 'umbrella windows' })).toContainText('windows 7 and 8: 0.40 nm apart')
  const axe = await new AxeBuilder({ page }).analyze()
  expect(axe.violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => v.id + ' ' + v.nodes[0].target.join(' '))).toEqual([])
  expect(errors).toEqual([])
})

test('the overview: a system built here, its repeat and another found, a folder that is not a system; a cell unticked; the check; another root (R2a, R2b, T271, T272)', async ({ page }) => {
  const errors: string[] = []
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(url + '#symbuilder/overview')
  const table = page.getByRole('table', { name: 'systems' }), rows = table.locator('tbody tr:has(td)')
  await expect(rows).toHaveCount(3)
  // By saccharide and sequence (8d R4): the one built here, its repeat, and the other found, whose name says no variant.
  await expect(table.locator('tbody th')).toHaveText([/^ha \/ aa2 systems/, /^o111 \/ MMMMMMMM1 system$/])
  await expect(rows.nth(0)).toContainText('built here')
  await expect(rows.nth(0)).toContainText('6.eqnpt: no .gro')
  await expect(rows.nth(1).getByRole('cell').first()).toHaveText('hmr+fast+6hmr + fast water, by its name')
  await expect(rows.nth(1).getByRole('cell').nth(1)).toHaveText('r')
  await expect(rows.nth(2)).toContainText('charmm+4variant not known')
  await expect(rows.nth(2)).toContainText('found')
  await expect(rows.nth(2)).toContainText('9.us: 1 of 2 windows done')
  await expect(page.getByText('x/ha/old: not a system')).toBeVisible()
  await expect(page.getByText('3 of 3 systems · 1 built here, 2 found')).toBeVisible()
  const axe = await new AxeBuilder({ page }).analyze()
  expect(axe.violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => v.id + ' ' + v.nodes[0].target.join(' '))).toEqual([])
  // A cell unticked leaves its system out of the table; the cell with the repeat stays.
  await page.getByLabel('show charmm+4/o111/MMMMMMMM').click()
  await expect(rows).toHaveCount(2)
  await expect(page.getByText('2 of 3 systems · 1 built here, 2 found')).toBeVisible()
  // The check (R2b) of the two systems shown: each stage's run input by gmx dump -s, the report in the base folder's logs/.
  await page.getByRole('button', { name: 'check 2 systems' }).click()
  await expect(page.getByText(/2 systems · the report: logs\/check_\d{8}_\d{4}\.log in the base folder/)).toBeVisible()
  // The system built here has only 6.eqnpt's run input; its repeat has none.
  await expect(rows.nth(0)).toContainText('check4.minim: no 4.minim.tpr')
  await expect(rows.nth(0)).toContainText('check5.eqnvt: no 5.eqnvt.tpr')
  await expect(rows.nth(0)).not.toContainText('6.eqnpt: no 6.eqnpt.tpr')
  await expect(rows.nth(1)).toContainText('check4.minim: no 4.minim.tpr')
  expect(readdirSync(join(baseDir, 'logs')).filter(n => /^check_\d{8}_\d{4}\.log$/.test(n))).toHaveLength(1)
  // Another root and template: the same systems, one folder further down.
  await page.getByRole('radio', { name: 'a root and template' }).click()
  await page.getByLabel('root', { exact: true }).fill(baseDir)
  await page.getByLabel('path template').fill('solutions/{method}/{column}/{seq}')
  await page.getByRole('button', { name: 'list', exact: true }).click()
  await expect(rows).toHaveCount(3)
  expect(errors).toEqual([])
})

test('from the overview to batch: the systems shown, the windows\' template, nothing run (R2c)', async ({ page }) => {
  const errors: string[] = []
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(url + '#symbuilder/overview')
  await expect(page.getByRole('table', { name: 'systems' }).locator('tbody tr:has(td)')).toHaveCount(3)
  await page.getByLabel('show charmm+4/o111/MMMMMMMM').click()
  await page.getByLabel('trajectories').click()
  await page.getByRole('option', { name: /^the windows/ }).click()
  await expect(page.getByText('the template {method}/{column}/{seq}/9.us/{run}/9.us.xtc, only these systems\' matches ticked')).toBeVisible()
  await page.getByRole('button', { name: 'open 2 systems in batch' }).click()
  await expect(page).toHaveURL(/#setup\/inputs\?mode=batch$/)
  await expect(page.getByLabel('root', { exact: true })).toHaveValue(join(baseDir, 'solutions'))
  await expect(page.getByLabel('path template')).toHaveValue('{method}/{column}/{seq}/9.us/{run}/9.us.xtc')
  await expect(page.getByText('only the matches in the 2 systems chosen in the overview are ticked')).toBeVisible()
  // The trajectories step counts its matches with the right plural (no window has a 9.us.xtc here).
  await page.getByRole('button', { name: 'preview' }).click()
  await expect(page.getByText('0 trajectories match · nothing runs until you press run')).toBeVisible()
  await expect(page.getByRole('button', { name: '1 trajectories 0 matches' })).toBeVisible()
  await expect(page.getByText(/matchs/)).toHaveCount(0)
  // Nothing ran: no batch and no job.
  expect(await page.evaluate(async () => (await (await fetch('/api/batches')).json()).length)).toBe(0)
  expect(errors).toEqual([])
})

test('the review of 7a: a check answer that arrives after another listing is dropped; another root starts the ticks again; batch ticks only the chosen systems\' real matches', async ({ page }) => {
  const errors: string[] = []
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', e => errors.push(e.message))
  // Real trajectories in window 1 of the system built here and of charmm+4/o111/MMMMMMMM.
  for (const sys of ['hmr+fast+6/ha/aa', 'charmm+4/o111/MMMMMMMM']) {
    const d = join(baseDir, 'solutions', sys, '9.us/1')
    mkdirSync(d, { recursive: true })
    for (const [f, t] of [['nvt.xtc', '9.us.xtc'], ['nvt.tpr', '9.us.tpr'], ['nvt.gro', '9.us.gro']]) copyFileSync(join(RUNNER, 'test/fixtures/nvt', f), join(d, t))
  }
  await page.goto(url + '#symbuilder/overview')
  const rows = page.getByRole('table', { name: 'systems' }).locator('tbody tr:has(td)')
  await expect(rows).toHaveCount(3)
  await page.getByRole('radio', { name: 'a root and template' }).click()
  await page.getByLabel('root', { exact: true }).fill(baseDir)
  await page.getByLabel('path template').fill('solutions/{method}/{column}/{seq}')
  await page.getByRole('button', { name: 'list', exact: true }).click()
  await expect(rows).toHaveCount(3)
  await page.getByLabel('show charmm+4/o111/MMMMMMMM').click()
  await expect(rows).toHaveCount(2)
  // A check held back in the browser until another root is listed: its answer then belongs to a listing that is gone.
  let release!: () => void
  const held = new Promise<void>(r => { release = r })
  await page.route('**/api/build/overview/check', async route => { await held; await route.continue() })
  await page.getByRole('button', { name: 'check 2 systems' }).click()
  await page.getByLabel('root', { exact: true }).fill(join(baseDir, 'solutions'))
  await page.getByLabel('path template').fill('{method}/{column}/{seq}')
  await page.getByRole('button', { name: 'list again' }).click()
  // Another root: every system shown again.
  await expect(rows).toHaveCount(3)
  const answered = page.waitForResponse('**/api/build/overview/check')
  release()
  await answered
  await expect(page.getByText(/the report: logs\//)).toHaveCount(0)
  await expect(rows.nth(0)).not.toContainText('check')
  // To batch with charmm+4/o111/MMMMMMMM unticked: only the system built here keeps its match ticked.
  await page.getByLabel('show charmm+4/o111/MMMMMMMM').click()
  await page.getByLabel('trajectories').click()
  await page.getByRole('option', { name: /^the windows/ }).click()
  const recipe = recipeFromDraft({ options: {}, groups: [
    { role: 'reference', name: 'sulfur', tone: 'coral', steps: [{ op: 'add', rule: { kind: 'name', value: 'S1' } }] },
    { role: 'selection', name: 'sodium', tone: 'sky', steps: [{ op: 'add', rule: { kind: 'resname', value: 'Na' } }] }] as unknown as Group[] }, 'ion pairs')
  expect(await page.evaluate(async b => (await fetch('/api/recipes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) })).status, recipe)).toBe(200)
  await page.getByRole('button', { name: 'open 2 systems in batch' }).click()
  await page.getByLabel('recipe').click()
  await page.getByRole('option', { name: 'ion pairs' }).click()
  await page.getByRole('button', { name: 'preview' }).click()
  await expect(page.getByText('2 trajectories match · nothing runs until you press run')).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'run hmr+fast+6/ha/aa/9.us/1/9.us.xtc' })).toBeChecked()
  const other = page.getByRole('checkbox', { name: 'run charmm+4/o111/MMMMMMMM/9.us/1/9.us.xtc' })
  await expect(other).toBeEnabled()
  await expect(other).not.toBeChecked()
  expect(await page.evaluate(async () => (await (await fetch('/api/batches')).json()).length)).toBe(0)
  expect(errors).toEqual([])
})
