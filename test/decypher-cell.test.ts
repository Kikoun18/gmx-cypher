// A cell of the interaction matrix, opened (R6b): its two groups, the H-bond occupancy a finished job gives, and the
// batch that would make it.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { batchPlace, findBonds, hbondOffer, noBondWhy, occupancy, optionsSaid, ringWhy, type BondRun } from '../src/decypher/cell'
import { matrixGroups } from '../src/decypher/matrix'
import { fromFiles, fromVault } from '../src/decypher/parse'
import { matchTrajectory, presetTicks } from '../src/lib/batch'
import { hbondFrom, type Draft } from '../src/draft'
import { exportData, exportHtml } from '../src/decypher/export'
import type { Analysis } from '../src/core/kit'
import { themeTokens } from '../src/core/tokens'
import { RUNNER } from './helpers'

const F = RUNNER + 'test/fixtures/decypher/', read = (n: string) => readFileSync(F + n, 'utf8')
const NAMES = ['9.multiwalker.gro', ...['H', 'S'].flatMap(k => ['ndx', 'run.json', 'xvg'].map(x => 'rdf_o111_Methionine_' + k + '.' + x))]
const loaded = () => fromFiles(NAMES.map(n => ({ path: n, text: read(n) })))
const WALKER = JSON.parse(read('rdf_o111_Methionine_H.run.json')).inputs.trajectory.path as string, ROOT = WALKER.slice(0, WALKER.indexOf('/hmr'))
const on = (a: Analysis, trajectory: string | null): Analysis => ({ ...a, run: { ...a.run!, trajectory } })

describe('the H-bond batch a cell offers (R6b, T287)', () => {
  it('the cell\'s two groups with the steps of their record, on the trajectories of the RDFs compared; the runs counted', () => {
    const [h, s] = loaded().analyses, o = hbondOffer(h, h.sels[2], [h, s], [ROOT])
    if ('why' in o) throw new Error(o.why)
    // Both RDFs are of one trajectory: one run.
    expect([o.root, o.template, o.only]).toEqual([WALKER.slice(0, WALKER.lastIndexOf('/')), '{*}.xtc', ['9.multiwalker.xtc']])
    const rec = JSON.parse(read('rdf_o111_Methionine_H.run.json')), group = (name: string) => rec.groups.find((g: { name: string }) => g.name === name)
    expect(o.groups).toEqual([{ role: 'reference', name: 'H_Met', tone: group('H_Met').tone, steps: group('H_Met').steps }, { role: 'selection', name: 'O5...S', tone: group('O5...S').tone, steps: group('O5...S').steps }])
    expect([o.name, o.options, o.left]).toEqual(['{analysis}_{trajectory}_H_Met_O5...S', {}, 0])
    // Another system's RDF: a run each, and only those two of what the template finds.
    const other = on(s, WALKER.replace('/o111/m/', '/pg/w/')), two = hbondOffer(h, h.sels[2], [h, s, other], [ROOT])
    if ('why' in two) throw new Error(two.why)
    expect([two.root, two.template, two.only]).toEqual([ROOT + '/hmr+fast+6', '{*}/{*}/9.multiwalker/3/9.multiwalker.xtc', ['o111/m/9.multiwalker/3/9.multiwalker.xtc', 'pg/w/9.multiwalker/3/9.multiwalker.xtc']])
    const found = [...two.only, 'o111/w/9.multiwalker/3/9.multiwalker.xtc'].map(rel => ({ rel, problems: matchTrajectory(rel, two.template)!.problems }))
    expect([...presetTicks(found, null, two.template, two.only)]).toEqual(two.only)
  })

  it('the frames the RDF read are the batch\'s; groups without steps are taken by their atoms', () => {
    const [h] = loaded().analyses, o = hbondOffer({ ...h, run: { trajectory: WALKER, frames: { b: '100', dt: '20' }, groups: h.run!.groups.map(g => ({ ...g, steps: undefined })) } }, h.sels[1], [h], [ROOT])
    if ('why' in o) throw new Error(o.why)
    expect(o.options).toEqual({ b: '100', dt: '20' })
    expect(o.groups.map(g => g.steps)).toEqual([[{ op: 'add', rule: { kind: 'atoms', atoms: expect.stringMatching(/^125-127, 142-144/) } }], [{ op: 'add', rule: { kind: 'atoms', atoms: '11' } }]])
  })

  it('set-up opens on the H-bond form with them: the last job\'s criteria kept, its frames not', () => {
    const [h] = loaded().analyses, o = hbondOffer({ ...h, run: { ...h.run!, frames: { b: '100' } } }, h.sels[2], [h], [ROOT])
    if ('why' in o) throw new Error(o.why)
    const d: Draft = { inputs: { trajectory: { path: '/x.xtc', why: 'picked' } }, groups: [], options: { bin: '0.03' }, optionsBy: { hbond: { hbr: '0.4', b: '5', dt: '10' } }, outDir: '/elsewhere' }
    expect(hbondFrom(d, o)).toMatchObject({ analysis: 'hbond', inputs: d.inputs, groups: o.groups, options: { hbr: '0.4', b: '100' }, template: o.name, outDir: null, optionsBy: { rdf: { bin: '0.03' } } })
    expect(hbondFrom(d, o).options).not.toHaveProperty('dt')
  })

  it('where it can\'t be offered, why: no groups, no trajectory, none allowed, groups that share some of their atoms', () => {
    const [h, s] = loaded().analyses, why = (o: ReturnType<typeof hbondOffer>) => ('why' in o ? o.why : 'offered')
    const v = fromVault({ id: 'vault:p/r/a', title: 'M × o111', label: 'M × o111 · 1', source: 'vault', curves: [{ label: 'O5...S', text: read('rdf_o111_Methionine_H.xvg'), xCol: 1, yCol: 4, xScale: 1 }], record: null, struct: null, structNote: 'the row has no structure' })
    expect(why(hbondOffer(v, v.sels[0], [v, h], [ROOT]))).toBe('the atoms of these groups are not known, so gmx hbond can\'t be given them')
    expect(why(hbondOffer(h, h.sels[2], [on(h, null)], [ROOT]))).toBe('no record of the RDFs compared names its trajectory')
    expect(why(hbondOffer(h, h.sels[2], [h, s], ['/data']))).toBe('the trajectory of the RDFs compared is in none of the allowed folders (settings)')
    expect(why(hbondOffer(h, h.sels[2], [h, on(s, '/data/a/b.xtc')], [ROOT, '/data']))).toBe('the trajectories of the RDFs compared are in different allowed folders, and a batch has one root')
    expect(why(hbondOffer(h, { ...h.sels[2], atoms: [125, 5] }, [h], [ROOT]))).toMatch(/share 1 atom: gmx hbond needs the same atoms or none in common/)
    // Some of them out of reach: offered for the others, and those counted.
    expect(hbondOffer(h, h.sels[2], [h, on(s, '/data/a/b.xtc'), on(s, null)], [ROOT])).toMatchObject({ only: ['9.multiwalker.xtc'], left: 2 })
  })

  it('a root and a template for any set of trajectories: each is matched', () => {
    expect(batchPlace(['/s/a/1/md.xtc'])).toEqual({ root: '/s/a/1', template: '{*}.xtc', only: ['md.xtc'] })
    expect(batchPlace(['/s/a/md.xtc', '/s/b/run/md.xtc']).template).toBe('{*}/md.xtc')
    for (const l of [['/s/a/1/md.xtc', '/s/a/2/md.xtc'], ['/s/a/md.xtc', '/s/b/run/md.xtc'], ['/s/a.xtc', '/s/b/c.trr'], ['/s/{x}/md.xtc', '/s/y/md.xtc']]) {
      const p = batchPlace(l)
      expect(p.only.map(r => p.root + '/' + r)).toEqual(l)
      expect(p.only.map(r => !!matchTrajectory(r, p.template))).toEqual(l.map(() => true))
    }
  })
})

describe('a cell\'s H-bond occupancy (R6b, T287)', () => {
  const NUM = readFileSync(RUNNER + 'test/fixtures/hbond/new/hbond_nvt.xvg', 'utf8')
  it('the share of frames with at least one H-bond, from gmx hbond\'s -num', () => {
    const rows = NUM.split('\n').filter(l => l.trim() && !/^[#@]/.test(l)).length
    expect(occupancy(NUM)).toEqual({ frames: rows, bonded: rows, mean: expect.any(Number) })
    expect(occupancy('@ s0 legend "Hydrogen bonds"\n0 0\n10 2\n20 1\n30 0\n')).toEqual({ frames: 4, bonded: 2, mean: 0.75 })
  })

  it('from a job on the cell\'s trajectory with its two groups, whichever of them was the reference; the newest', () => {
    const [h] = loaded().analyses, atoms = (g: { atoms: number[] }) => g.atoms
    const run = (id: string, x: Partial<BondRun>): BondRun => ({ id, title: id, trajectory: WALKER, groups: [atoms(h.ref!), atoms(h.sels[2])], ...x })
    const l = [run('first', {}), run('turned', { groups: [atoms(h.sels[2]), atoms(h.ref!)] }), run('elsewhere', { trajectory: '/x/md.xtc' }), run('other groups', { groups: [atoms(h.ref!), atoms(h.sels[3])] })]
    expect(findBonds(h, h.sels[2], l).map(r => r.id)).toEqual(['first', 'turned'])
    expect(findBonds(on(h, null), h.sels[2], l)).toEqual([])
    expect(findBonds(h, h.sels[4], l)).toEqual([])
  })

  it('what it was counted with, where that wasn\'t gmx\'s default', () => {
    const o = (flag: string, value: unknown, isDefault = false) => ({ flag, value, isDefault })
    expect(optionsSaid({ groups: [], options: [o('hbr', '0.4'), o('hba', '30', true), o('pbc', false), o('de', ''), o('b', null), o('dan', true)] })).toBe('-hbr 0.4 -nopbc -dan')
    expect(optionsSaid({ groups: [] })).toBe('')
  })

  it('a group without N or O is said before the batch is offered: gmx hbond finds none with its own donors and acceptors', () => {
    const { analyses: [h, s], structs } = loaded(), st = structs[h.struct!]
    expect(noBondWhy(h, h.sels[2], st)).toBe('H_Met has no N or O atom, and gmx hbond takes only those as donors and acceptors unless its command step says otherwise: these runs would find no H-bond')
    expect(noBondWhy(s, s.sels[6], st)).toBe('H_Met and CH...S have no N or O atom, and gmx hbond takes only those as donors and acceptors unless its command step says otherwise: these runs would find no H-bond')
    expect(noBondWhy({ ...h, ref: { ...h.ref!, name: 'O', atoms: h.sels[2].atoms } }, h.sels[0], st)).toBeNull()
    // An element the structure doesn't tell is not taken for a missing one.
    expect(noBondWhy(h, h.sels[2], { ...st, el: st.el.map(() => null) })).toBeNull()
    expect(noBondWhy(h, h.sels[2], undefined)).toBeNull()
  })
})

describe('what a cell knows', () => {
  it('the group each cell is of, in its own RDF; a cell without atoms says why nothing is ringed', () => {
    const [h, s] = loaded().analyses, g = matrixGroups([h, { ...s, sels: s.sels.slice(1) }])
    expect(g.rows[1].slice(0, 2)).toEqual([undefined, s.sels[1]])
    expect(ringWhy(h, h.sels[0])).toBeNull()
    expect(ringWhy({ ...h, ref: null, structNote: 'no record' }, { ...h.sels[0], atoms: [] })).toBe('nothing is ringed: the atoms of these groups are not known (no record)')
  })

  it('no path of the run reaches the HTML page', () => {
    const { analyses, structs } = loaded(), tokens = themeTokens(readFileSync(RUNNER + 'src/tokens.json', 'utf8'), readFileSync(RUNNER + 'src/roles.json', 'utf8'))
    expect(analyses[0].run!.trajectory).toBe(WALKER)
    const html = exportHtml(exportData({ analyses, structs, selected: a => [a.sels[0].name], tones: {}, theme: 'light', tokens, structures: true, by: 't', matrix: 'peak', compare: null, view: { rep: 'ball & stick', rest: 'grey', labels: true, hydrogens: true, arrange: 'side by side' } }))
    expect(html).not.toContain(ROOT)
  })
})
