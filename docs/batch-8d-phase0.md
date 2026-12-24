# Batch 8d — Phase 0 report

The four variants as a choice, each complete to the PMF ([`batch-8d.md`](batch-8d.md)). No code of gmx-cypher changed in Phase 0. The report has the baseline, section 3 checked by running it, where the prompt and the code disagree, the formats, the mock-ups, the plan for each request, the samples and the questions.

## 1. Baseline

| | |
|---|---|
| gmx-cypher | `0b02791` on `cypher-batch-8`: batch 8c finished, 8b all but its R3 (*run longer*, which waits for sample 3) |
| the-matrix | `c6f3f92`; it pins gmx-cypher at `acea79f` |

| Check | Result |
|---|---|
| `scripts/matrix-pinned.mjs` | passes |
| `npx oxlint` | 0 warnings, 0 errors |
| `npm run build` | passes |
| Vitest | **2150 passed, 1 skipped** |
| Playwright | **36 passed** |

These are the runs that closed batch 8c on the same day, on the same code. Nothing failed. Your own GROMACS, the cluster, qq and your data were not run.

## 2. Section 3 against the code

| Claim | Found |
|---|---|
| gmx-cypher builds without hmr or fast water, by name only | **Holds.** `switches()` is now at `src/lib/build/plan.ts:104`; the line in systems at `src/views/Systems.tsx:133`. Nothing else on the page chooses. Twelve places in the code read the name. |
| The table of the four methods | **Holds**, run again with the planner, every stage on: 87, 90, 89 and 92 steps. nvt and npt read one file for all four, and the charge check reads `minim.mdp`. |
| The two without hmr can't run safely to a PMF, and pressing build doesn't check it | **Holds, and tried:** `orig+6` built with a 4 fs `awh.mdp` and `pull.mdp` (made up here) warned in systems and files, and then prepared both run inputs and printed both submit lines. |
| hmr is all or nothing: no | **Holds, and nothing is said.** With the hmr tile off, `hmr+6` prepared `awh_hmr.mdp` at 4 fs without hydrogen masses, and with no warning at all: the check goes by the name too (`src/lib/build/mdp.ts:67`). |
| My other mdp files aren't in the repository; 1 fs for nvt and npt | **Holds.** Your notebook's mdrun says 125,000 steps, 125.0 ps, and 200,000 steps, 200.0 ps. Its grompp printed a step of 4 fs for `awh_hmr.mdp`, `pull.mdp` and `hmr_multi.mdp`. `awh.mdp`'s step isn't known. |
| Scaling to 2 fs is more than one number | **Holds, with two more settings** (section 3, point 1). |

**The 2 fs rule, tried on a real GROMACS 2025.4** in this container (a box of water with two groups named Protein and CARB, not your system), with your `10.us.1.mdp` and with an AWH file made here. grompp took both the 4 fs and the 2 fs text. `gmx dump` of the two run inputs differs in the time step, the number of steps, the output intervals, a random seed, and `rlist`, which grompp works out from the time step by itself. Nothing else differs.

| `10.us.1.mdp` | 4 fs | 2 fs |
|---|---|---|
| `dt` | 0.004 | 0.002 |
| `nsteps` | 125000000 | 250000000 (500 ns still) |
| `nstlog`, `nstxout-compressed`, `nstenergy` | 500000 | 1000000 |
| `pull-nstxout`, `pull-nstfout` | not set: GROMACS's 50 | 100, added |
| `nstxout`, `nstvout`, `nstfout` | 0 | 0 |
| `nstcalcenergy`, `nstlist`, `nsttcouple`, `nstpcouple`, `nstcomm` | 100, 20, 10, 10, 100 | question 2 |

## 3. Where the prompt and the code disagree

1. **AWH's two intervals need writing out as well when a file doesn't set them.** GROMACS's defaults are `awh-nstout` 100000 and `awh-nstsample` 10, both in steps. Left out of a 2 fs file, AWH would sample twice as often in ps. So they are written like `pull-nstxout`. The same goes for `nstlog` and `nstenergy` (1000 each). GROMACS refuses an `awh-nstout` that isn't a multiple of `nstenergy` (tried); with both doubled it stays one.
2. **There is a fifth setting that is a choice:** `nstcomm`, which your `10.us.1.mdp` sets to 100 steps.
3. **A name counts by its letters.** `chmr` and `nohmr+6` count as hmr; `HMR+fast` counts as fast water without hydrogen masses, because capital letters don't count. *From the project* takes the project's group names as they are, so such a group would build another variant than its name says, without a word. The variant will stand beside each name and can be changed there.
4. **One build plan already serves every method.** The four templates don't need to be four plans: one plan with an mdp file per stage and variant holds all four, and a change to the box or the salt is then in all four without an extra step (question 7). The plan holds no methods, as section 4 says.
5. **Batch 8c refuses a name that turns hmr or fast on or off** (T408, `server/change-system.ts:53`), because the name decided. With the variant in `build.json` that rule becomes this batch's rule on contradictions.
6. **The word *template*** is taken twice already: the umbrella windows' mdp template and the path template. The page will say *variants*.
7. **The curves on compare's one graph already have the right names.** Four PMFs that differ only in the method's folder are called `orig+6`, `fast+6`, `hmr+6` and `hmr+fast+6`, with a project connected (tried); without one, `awh · orig+6`.
8. **Your `inputs/` may lack two of the files.** In batch 5 your upload had `awh.mdp` and `awh_multi.mdp`, but no `awh_hmr.mdp` or `hmr_multi.mdp`, the names your notebook's run used.

**Could go wrong, and can't be tried here:** a variant without hmr is a topology your notebook may never have built. The hmr step also gives gromologist the restraints' values (`POSRES_FC_BB=400` and so on). Without that step they have to come from the `define` line of `eq_nvt.mdp` and `eq_npt.mdp`. If those don't have them, grompp stops in words. Your files will tell.

## 4. The formats

| | Today | Then |
|---|---|---|
| The method in systems | a name | a name, and its variant where you chose one; without one it is read from the name, exactly as today |
| `build.json`, `system` | method, saccharide, sequence | also `variant`; its own version stays 1, an older record reads its variant from the name |
| The build plan's mdp files | one name per stage, awh has two | one name per stage, and for a variant that needs another file, its own name or *made for 2 fs*; a saved plan also has the variants ticked |
| The plan's version | 3 (batch 8b) | 4, or 3 amended (question 8) |

A version 3 plan becomes: `awh_hmr.mdp` for awh, with `awh.mdp` as the own file of *original* and *fast water*; everything else one file for all four. So `hmr+fast+6` builds the same commands, argument for argument. A new plan also has *made for 2 fs* on for the pull, the walkers and the windows of the two variants without hydrogen masses. An older gmx-cypher doesn't read a version 4 plan, says so, and leaves such a system as *found*.

## 5. Mock-ups

Throwaway pages in gmx-cypher's own colours and fonts, shot in Chromium. Nothing scrolls sideways or leaves its card at either width. Sixteen images, 1.8 MB, in `docs/img/batch-8/`. The fourth isn't in the roadmap's list: R4's look has several reasonable answers, so you see it now.

| Screen | Images |
|---|---|
| The four variants of a build plan, in *build* (R2) | `mock-variants-templates-{light,dark}-{1280,1024}.png` |
| The variant in *systems*, the grid, the preview (R1, R4) | `mock-variants-systems-*` |
| The table in *files*, and what a 2 fs file changes (R2, R3) | `mock-variants-files-*` |
| The overview by system, and one free-energy card for its variants (R4) | `mock-variants-overview-*` |

![The variants of a build plan](img/batch-8/mock-variants-templates-light-1280.png)
![The variant in systems](img/batch-8/mock-variants-systems-light-1280.png)
![mdp files by stage and variant](img/batch-8/mock-variants-files-light-1280.png)
![The overview by system](img/batch-8/mock-variants-overview-light-1280.png)

## 6. The plan, request by request

Budgets are lines of code without tests. **No new program is started in this batch, and none gets a new kind of argument:** grompp reads a made file by its name in the stage's folder, as it reads each window's today.

### R1 The variant is a choice

**Smallest change**
- `src/lib/build/plan.ts`: a variant (hydrogen masses, water) in `Systems` and in each `System`; `switches()` stays as what a name says, used where no variant is stored. The rule on contradictions is here, so the page and the server use one.
- The twelve places that read the name read the system's variant: `steps.ts`, `text.ts`, `inputs.ts`, `mdp.ts`, `made.ts`, `compare.ts`, `howBuilt.ts`, `Systems.tsx`.
- `server/build-run.ts`, `server/change-system.ts`: the variant is written to `build.json`, read back, and kept by a system built beside or once more.
- `src/views/Systems.tsx`: the methods as rows with their two choices.

**Stops a build, in words:** a name that says hmr or fast while its variant has none (question 6 for the other way round); a variant with hydrogen masses while the plan's hmr tile is off or gone and the masses would have to be made now.

**Budget:** 160. **Writes:** none new; one more field in `build.json`. **Programs:** none.

**Tests:** frozen first: a draft, a saved version 3 plan and a `build.json` as today's code writes them. `test/build-variant.test.ts`: `section 3's table, by variant with names that say nothing` · `the same by name, as before` · `a name against its variant, each way` · `the hmr tile off` · `a repeat has its method's variant` · `an old build.json: from the name` · `HMR+fast from a project: shown as it is read`. `test/change-system.test.ts`: `beside and once more keep the variant`.

**Risk:** a place that still reads the name. A test builds all four variants under names that say nothing, and compares every step with the same variant under its usual name.

### R2 Four variants, each with its own mdp files

**R2a, the files and the check**
- `plan.ts`: the version step of section 4. `mdp.ts`: the one function that says which file a stage of a variant reads; the planner, the files check, the record and *what would change* all ask it.
- `src/views/BuildFiles.tsx`: the table stage × variant: file, step, length, found or missing; one file for all variants stands once, across the four columns. A press opens it, as today; another file can be typed for one variant.
- **The time step stops the build at three points:** the button in systems, with why; the server, before a build or *resume* starts; and each grompp of awh, the pull, a walker, a window, nvt or npt, on the text it is about to read. The last also covers a window rerun (8b), a stage again (8c) and a file edited while the build runs. Whether the masses are there is asked of the record (its hmr step is done), not of the name.

**Budget:** 210. **Writes:** none. **Programs:** none.

**Tests:** `the notebook's build, argument for argument` (exists, stays as it is) · `each variant's steps in full, golden, for one system` · `a version 3 plan reads the same files` · `4 fs without masses: refused at the button, at the start, and at the step for a file edited since` · `hmr's name with its tile off: refused` · `a window rerun from a 4 fs template` · `minimisation's dt doesn't count`.

**R2b, the variants in *build***
- `src/views/Build.tsx`: the four cards. A tick adds that method to systems. Below them, what all four share. A saved plan keeps the ticks (question 7).

**Budget:** 110. **Writes:** none new. **Tests:** `a tick adds the method, once` · `saved, opened again` · `a plan saved before leaves the methods alone`; `e2e/build.spec.ts`: the cards, the table, a refused build made right with one press.

### R3 mdp files for 2 fs

**Smallest change**
- `src/lib/build/mdp.ts`: a pure function on the file's lines. `windowMdp` and it share one piece that changes values and keeps every other byte; a `#` comment is written as `;`, as in each window's mdp today. A file of 2 fs or less stays as it is. A step that isn't a whole number of 2 fs steps (5 fs) is refused: such a file needs a 2 fs one of your own.
- `steps.ts`, `build-run.ts`: a step before that stage's grompp writes the text. A window's own mdp gets both changes in one text.
- `src/lib/build/windows.ts`, `server/window-actions.ts`: a window added, or rerun after a template change, gets the 2 fs text too.
- *files*: what changes, line by line, before you press build; the same lines in the build's step and in *export how it was built*.

**Budget:** 170.
**Writes, all in the system's own folder:** `7.awh/7.awh.mdp`, `8.pull/8.pull.mdp`, `9.multiwalker/9.multiwalker.mdp` (one for all walkers); the windows' `9.us/<n>/9.us.mdp` exist already. Your 4 fs file is kept in the system's `inputs/`, as every mdp file since batch 8c.
**Programs:** none.

**Tests:** `10.us.1.mdp`: section 2's table, every other byte the same · `CRLF, capital letters, - and _, # comments` · `no dt: nothing to do` · `2 fs already: the same text` · `5 fs: refused` · `nsteps -1 stays` · `awh-nstout and awh-nstsample set, and not set` · `awh-nsamples-update stays` · `a setting in steps the rule doesn't know is listed` · with your files: each of them.

**Risk:** a setting in steps that I don't know. Every other `nst…` line of the file is therefore listed as left.

### R4 One system in several variants

- `Systems.tsx`: *all four variants of these systems*: the four methods, and each system that is ticked in one is ticked in all.
- `src/lib/build/overview.ts`, `Overview.tsx`: rows by saccharide and sequence, a system's variants together, with what else differs between them (batch 8c's comparison, of one record against another). *Analyse these 4* opens batch with them.
- `FreeEnergy.tsx`: the card for several systems, one kind of PMF at a time; the graph is compare's.
- Where each lands in the Matrix works already: four methods, four groups, run with the Matrix's own code. It gets a test.

**Budget:** 160. **Writes:** none. **Programs:** none.

**Tests:** `one system in four variants: four folders, four sets of files, one landing each` · `what differs between them, and nothing but the variant` · `a system found, without a build.json` · `the names on one graph`; `e2e/build.spec.ts`: one press, four systems, the overview, one graph.

### Size and order

| Phase | Lines |
|---|---|
| R1 the variant · R2a files per variant, and the build's check — stop | 370 |
| R3 2 fs files · R2b the four variants in *build* — stop | 280 |
| R4 several variants | 160 |
| README, contract, a fresh-context review, the report, the steps to merge — stop | – |
| **All** | **about 810** |

## 7. Settled without asking

These follow from the prompt, the code or your earlier answers. Tell me if one is wrong.

- A method's name starts with the variant it says, as before; you can then change either.
- Water changes no mdp setting, so *fast water* starts with the same files as *original*, and *hmr + fast water* with those of *hmr*. Each can still have its own.
- `10.us.1.mdp`'s k and centre stay each window's own; the 2 fs text changes neither.
- Restraints, temperature, pressure and the pull's rate aren't touched: they are in ps or nm, or without a time.
- A minimisation has no time step, so it isn't checked.
- T212 (one walkers' mdp for every method) and T231 (said, not stopped) end with this batch.
- Old plans with a method without hmr build as before, but for one thing: a stage over 2 fs now stops them.

**Found on the way, not part of this batch:** the charge check makes a folder `gmx-cypher-charge-…` in the computer's temporary folder for each system, and leaves it there with one run input (since batch 5). It is in the backlog.

## 8. Samples

**1. All mdp files from your `inputs/`**, and any 2 fs ones. What I read in each:

| File | What matters here |
|---|---|
| `awh.mdp` | `dt`: whether *original* can run awh at all as it is; `awh-nstout`, `awh-nstsample`, `nstenergy` |
| `awh_hmr.mdp`, `hmr_multi.mdp` (or `awh_multi.mdp`) | every interval in steps, and AWH's |
| `pull.mdp` | `nstxout-compressed`, `pull-nstxout`: the walkers' start frames are found by them; the pull's rate, which is per ps and stays |
| `eq_nvt.mdp`, `eq_npt.mdp`, `minim.mdp` | `define`: whether the restraints' values are there without the hmr step (section 3) |
| any 2 fs file | it is used instead of a made one |

**2. The start of `TIP3PF_orig.itp` and `TIP3PF_HMR.itp`** isn't needed so far.

R1 and R2 can start without them. R3's rule can be written on `10.us.1.mdp`, but its test on a real AWH file waits for them. Please also say whether I may commit them as test files, as you allowed for `10.us.1.mdp`.

## 9. Questions

Numbers 1 to 5 are the prompt's section 8.

1. **Names.** (a) `orig+6`, `fast+6`, `hmr+6`, `hmr+fast+6`. (b) Others, which you tell me. *Recommendation: (a).* **And what does the 6 stand for? Does it change with the variant?**
2. **Settings in steps that aren't arithmetic** (`nstcalcenergy`, `nstlist`, `nsttcouple`, `nstpcouple`, `nstcomm`). (a) Left as they are, and listed: each then happens twice as often in ps. (b) Doubled too: the same in ps as your 4 fs runs. *Recommendation: (a): as careful as before or more. It costs a little speed.*
3. **Your own 2 fs files.** (a) Used instead of a made one, per stage. (b) Always made from the 4 fs file, so that the variants differ in nothing else. *Recommendation: (a).*
4. **nvt and npt**, at 1 fs in your notebook. (a) One file for all four. (b) A file per variant. *Recommendation: (a).*
5. **"Original"** means plain water and unchanged masses only; the force field stays prosECCo75 with your scaled ions. (a) Yes. (b) No, it means something else, which you tell me. *Recommendation: (a).*
6. **A name that doesn't say what its variant has** (`batch7`, built with hydrogen masses). (a) A note, and it builds; only a name that says hmr or fast without having it stops. (b) Both stop. *Recommendation: (a): `build.json` has the variant, but your notebook would read such a name as the original.*
7. **What a saved plan is.** (a) One plan with all four variants' files, saved with the variants you ticked. (b) Four separate plans, and a button that copies a change to the others. *Recommendation: (a): the four can't drift apart. A plan for one of them alone is still a plan you save under another name.*
8. **The plan's version.** Have you saved a build plan, or built a system, with `cypher-batch-8`? (a) Version 4, whether or not you have. (b) Version 3 is amended, only if you haven't. *Recommendation: (a): it costs about ten lines, and nothing you made can be misread.*
9. **A system built before without hydrogen masses, whose run input is already at 4 fs.** Its files stay in every case. (a) It is said in progress and the overview, and its submit line is no longer offered. (b) It is only said. *Recommendation: (a).*

## 10. For other sessions

- **8b's R3** (*run longer*) still waits for sample 3: what `qq submit` prints in a finished window's folder.
- **Session 11 (graphs):** the four variants of one system on one graph are named by their method's folder. If you want *original* or *hmr + fast water* there instead, it belongs to the legend's names.
