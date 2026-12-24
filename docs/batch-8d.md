# Task: gmx-cypher batch 8d — the four variants as templates (session 10 of 11)

**gmx-cypher** (`cypher/`) builds my peptide × saccharide systems. I need to run the same system in four ways, and compare them: **original** (plain TIP3P water, no hydrogen masses repartitioned), **fast water** (TIP3PF), **hmr** (hydrogen masses, TIP3P), and **hmr + fast water**. Today a variant is hidden in the method's name, and only hmr systems have mdp files that suit them all the way. **This session makes the four variants a choice, each a complete template that runs from the first step to the PMF.**

| # | Request | Kind | Section |
|---|---|---|---|
| R1 | The variant is a choice, not a word in the name | builder | 4 |
| R2 | Four templates, each with its own mdp file per stage | builder | 5 |
| R3 | mdp files for 2 fs, where I have none | builder | 6 |
| R4 | One system in several variants, built and compared | builder | 7 |

Take your time with each request. A small, correct, tested change is worth more than a fast one. Where this spec says **verified**, it was read in the code of batch 7a or run with its own functions. Where this spec and the code disagree, the code wins; tell me when that happens.

---

## The sessions

This work is split into eleven sessions, each a fresh Claude Code session with its own prompt and its own stops. This is **session 10**. Don't start another session's work, even when it looks small; write what you find for it into the hand-over.

| # | Where | What |
|---|---|---|
| 1 | `cypher/`, branch `cypher-batch-7` | Batch 7b: a guard for windows that already ran; charts (R3, R4) |
| 2 | the same branch | Batch 7c, first half: free-energy methods side by side (R5) |
| 3 | the same branch | Batch 7c, second half: the interaction matrix (R6); what batch 7 left open; batch 7 closed |
| 4 | `matrix/`, branch `feature-batch-4` | Matrix 4a: charts and figures as gmx-cypher now draws them |
| 5 | the same branch | Matrix 4b: free-energy methods (AWH, multiwalker, umbrella, any other), stored and compared |
| 6 | the same branch | Matrix 4c: histograms under the plot, insufficient sampling, the setup with its whole mdp files |
| 7 | `cypher/`, branch `cypher-batch-8` | Batch 8a: gmx-cypher sends all of this to the Matrix in one go |
| 8 | the same branch | Batch 8b: rerun, extend, add or remove one umbrella window after it ran |
| 9 | the same branch | Batch 8c: change, reproduce and rerun anything else that finished |
| 10 | the same branch | Batch 8d: the four variants (original, fast water, hmr, hmr + fast water) as templates |
| 11 | both | Graphs, second round |

---

## 0. How to work on this task

### 0.1 Repository

- The git root is **the-matrix**: `cypher/` (gmx-cypher, a submodule) beside `matrix/` (the Matrix). **Paths in this prompt are relative to `cypher/`**, unless they start with `matrix/`.
- **`matrix/` is read-only in this session.** `npm test` runs `scripts/matrix-pinned.mjs` first; it needs a git checkout with nothing uncommitted under `matrix/`. Keep it passing at every commit.
- Continue on the branch **`cypher-batch-8`**, from where session 9 ended. Record the hashes.
- Playwright: the repository pins `@playwright/test` 1.56.1, whose Chromium your container may not have; then use a scratch config outside the repository that sets `executablePath`.

### 0.2 Documents (in `docs/`)

- Save this spec as `batch-8d.md`; add **Batch 8d** to `roadmap.md` with the checklist in section 10; keep the backlogs.
- Continue `decisions.md` from the next free **T** number, one line of rationale each. T212 (one walkers' mdp for every method) and T231 (flagged, not stopped) are replaced by this session's decisions; say so there.
- Save the Phase 0 report as `batch-8d-phase0.md`, and finish `batch-8-report.md`.

### 0.3 Start: check, then plan, then STOP

Scratch scripts are fine, outside the repository. Commit only the Phase 0 documents and small screenshots in `docs/img/batch-8/`.

1. **Baseline.** Run lint, build, Vitest and Playwright, and record the numbers. If anything fails, stop and tell me.
2. **Check section 3 against the code as it is now,** claim by claim, with files and lines. Run again what this spec says was run.
3. **For each request:** what the code does today, the smallest change with every file you will touch, a budget in lines, **writes** (every new place on disk) and **programs** (every new program or argument), tests by name, risks.
4. **Mock-ups** as the roadmap lists them, in light and dark, at 1280 and 1024 px.
5. **Ask me for the samples of section 9,** and say what each mdp file of mine sets that matters here.
6. **Questions:** one numbered list, starting from section 8, each with options and your recommendation.

**Then STOP and wait for my answers.** No code before that.

### 0.4 One roadmap item at a time

1. Re-read the item here, the decisions it names and `design-contract.md`. If the code no longer matches, stop and ask.
2. **Write the tests first,** and check that they fail for the right reason.
3. Make the smallest change that makes them pass; extend what exists before adding anything.
4. **Review your own diff:** simplify, delete what became dead, match the names around it.
5. Run lint, build and Vitest; Playwright for anything that changes a screen.
6. **Do the item's manual checks in Chromium,** in light and dark, at 1280 and 1024 px, watching the console. What you can't run (a real `gmx`, the cluster, my data) is **not run**, and you list it for me. Never report a check as passed unless you ran it.
7. Update `roadmap.md`, `decisions.md` (one line of rationale each), and `design-contract.md` with `src/core/contract.ts` where a rule changes.
8. Commit: one commit per item, its ID first. Every commit passes lint, build and tests on its own (check it out in a scratch worktree). Stage files by name. Don't amend, rebase or force-push; don't push unless I ask. Never commit my data, or a sample with my name or paths, without asking.
9. Give me 3–5 lines: what changed, lines added and removed, tests added, what was checked and what was not run.

**At the end of each phase, stop and wait for my go-ahead.**

### 0.5 When to stop and ask

Ask instead of guessing, with options and your recommendation, when:
- a request has more than one reasonable behaviour or look;
- a change would alter a number I may already have used (a PMF's minimum or area, an overlap, a peak), a stored record, a saved view or plan, an existing file name or address, or how an old file is read;
- gmx-cypher would start a program it doesn't start today, or with arguments that aren't fixed in code; or would write, move or delete anywhere new;
- a chart on the page and its export would stop matching;
- an item would pass its budget by more than about 50 %, or you want a new dependency;
- a parser, a fake or a test needs real output you don't have.

Batch the questions. Don't ask what the code, the documents or this prompt already settle.

---

## 1. Principles

- **Physics first.** 4 fs needs the hydrogen masses repartitioned; without them the limit is 2 fs with h-bonds constrained. A variant that would run at the wrong step is stopped, not only flagged.
- **My files in `inputs/` and `ff/` are never changed.**
- **Names stay names.** Folders, scripts, landing in the Matrix and existing systems keep the method names they have.
- **Minimal code.** `switches()`, the topology text, the hmr step and the planners already handle all four combinations; this session gives them their inputs.

---

## 2. Scope limits

- No other water model, force field or mass scheme (GROMACS's own mass repartitioning included).
- No change to how gromologist is called.
- `matrix/` stays unchanged.

---

## 3. What was verified for this spec

| Claim | Found |
|---|---|
| gmx-cypher can't build without hmr or fast water | **It can, by name only.** `switches()` (`src/lib/build/plan.ts:98`) looks for `hmr` and `fast` in the method's name; a line in systems says so. Nothing else on the page chooses. Run with the planner: |

| Method's name | Water | hmr step | awh's mdp | pull, walkers, windows |
|---|---|---|---|---|
| `orig+6` | the force field's `tip3p.itp` | no | `awh.mdp` | `pull.mdp`, `hmr_multi.mdp`, `10.us.1.mdp` |
| `fast+6` | `TIP3PF/TIP3PF_orig.itp` | no | `awh.mdp` | the same three |
| `hmr+6` | the force field's `tip3p.itp` | yes | `awh_hmr.mdp` | the same three |
| `hmr+fast+6` | `TIP3PF_orig.itp`, then `TIP3PF_HMR.itp` after the hmr step | yes | `awh_hmr.mdp` | the same three |

| Claim | Found |
|---|---|
| The two variants without hmr can run to a PMF | **Not safely.** The pull, the walkers and the windows have one mdp file for every method, and mine are for 4 fs: `10.us.1.mdp` and `pull.mdp` set `dt = 0.004`, and my notebook's grompp printed a 4 fs step for `hmr_multi.mdp`. gmx-cypher warns about it in files and systems (`timestepProblems`), **and pressing build doesn't check it.** |
| hmr is all or nothing | **No.** The hmr tile can be switched off or removed in the build tool while the name still says hmr. Then no masses change, yet awh still takes `awh_hmr.mdp`, at 4 fs. |
| My other mdp files | Not in the repository. My notebook's output shows 1 fs for nvt and npt. `awh.mdp`'s step is not known here. |
| Scaling a file to 2 fs is one number | **No.** `dt` halves, and to keep the same length and the same spacing in ps, every output interval counted in steps doubles: `nsteps`, `nstxout-compressed` (and `nstxout`, `nstvout`, `nstfout`), `nstenergy`, `nstlog`, `pull-nstxout`, `pull-nstfout`, and AWH's `awh-nstout` and `awh-nstsample`, where set. `awh-nsamples-update` counts samples, not steps, so it stays. `nstcalcenergy`, `nstlist`, `nsttcouple` and `nstpcouple` are a choice, not arithmetic. |

---

## 4. R1: The variant is a choice

### Requirements
- A method has a name and a **variant** (hydrogen masses yes or no; water TIP3P or TIP3PF). systems shows both, and each cell says its variant in words.
- **Today a build plan holds no methods:** they are in the systems (`Systems.methods`, a list of names in the draft), and a saved plan has only stages and science values. So the variant is kept with the method in the systems and in each system's `build.json`, and the plan holds the mdp files per variant. Confirm this in Phase 0, or propose better.
- A name that contradicts its variant (named `hmr…`, built without) is said, and can't be built until I change one of them.
- The formats of the plan, the draft and `build.json` go up where they change, or amend session 8's or 9's step if I haven't used it yet: ask me. Old plans, drafts and built systems read their variant from the name, exactly as today. The frozen files come first.
- The hmr tile belongs to the whole plan and the variant to a method, so they can disagree: a plan whose hmr tile is off can't build a variant with hydrogen masses, and says so.

### Tests
- The table of section 3, from the variant and not the name; old plans; the contradictions; a project's row groups turned into methods (*From the project*).

---

## 5. R2: Four templates

### Requirements
- In the build tool: *original · fast water · hmr · hmr + fast water*, each a complete build plan I can start from, see side by side, change and save under my own name.
- **mdp files per stage and variant:** files shows a table of stages by variant, each cell the file, its `dt` and length, found or missing. A stage with one file for all variants says so once.
- The four share everything that doesn't belong to the variant (box, salt, ions, distances, windows), and a change there can go to all four at once.
- **Building checks the time step:** a stage over 2 fs without hydrogen masses stops the build, in words, with what to do.

### Tests
- Each template's steps in full, golden, for one system; the notebook's own hmr + fast build is still reproduced argument for argument.

---

## 6. R3: mdp files for 2 fs

### Requirements
- Where a variant without hmr has no file of its own for a stage, gmx-cypher offers to make one from the 4 fs file: a **new text in the system's folder** (as each window's mdp is made today), never in `inputs/`, with every changed or added line listed, and the same length and spacing in ps. A setting the file leaves to GROMACS's default in steps (`pull-nstxout` and `pull-nstfout`, 50 steps) would halve its spacing in ps, so it is written out.
- The rule is a pure function on the file's lines, as `windowMdp` is, with question 2's answer for the settings that aren't arithmetic.
- The page says what 2 fs costs: twice the steps for the same time.

### Tests
- My `10.us.1.mdp`: `dt` 0.002, `nsteps` 250000000 (500 ns still), the three output intervals of 500000 doubled, `pull-nstxout` and `pull-nstfout` added at 100 (the file sets neither), every other byte the same, the `#` lines handled as today. A file that sets no `dt` (GROMACS's 0.001: nothing to do). AWH's keys on a real file of mine.

---

## 7. R4: One system in several variants

### Requirements
- In the grid, a system can be ticked in one, several or all four variants, and *all four variants of these systems* is one press.
- The overview groups a system's variants and says what differs between them; analyses open for all of them.
- The free-energy card and compare can put one method's PMF in four variants on one graph, named by variant.
- The preview says where each lands in the Matrix (the variant is part of the group), with the Matrix's own code, as today.

### Tests
- One system in four variants: four folders, four sets of files, one landing each.

---

## 8. Decisions to put to me in Phase 0

1. **Names.** *Recommendation:* `orig+6`*,* `fast+6`*,* `hmr+6`*,* `hmr+fast+6`*. **Ask me what the 6 stands for,** and whether it changes with the variant.*
2. **Settings that aren't arithmetic at 2 fs** (`nstcalcenergy`, `nstlist`, the coupling intervals). *Recommendation: left as they are, and listed.*
3. **My own 2 fs files.** *Recommendation: if I send them they win over made ones, per stage.*
4. **nvt and npt.** They run at 1 fs in my notebook. *Recommendation: one file for all four.*
5. **The original's force field and ions** stay prosECCo75 with my scaled ions. *Recommendation: yes; "original" is only about water and masses. Correct me if I mean something else by it.*

## 9. Samples I'll send

1. All my mdp files from `inputs/`, and any 2 fs ones I have.
2. The `[ moleculetype ]` and `[ atoms ]` of `TIP3PF_orig.itp` and `TIP3PF_HMR.itp`, if a check needs them.

---

## 10. Roadmap

- [ ] Phase 0: baseline; section 3 confirmed; the format; mock-ups (the variant in systems, the templates, the table in files); questions answered
- [ ] R1 The variant · R2a mdp files per variant, and the build's check — **stop**
- [ ] R3 2 fs files · R2b The four templates — **stop**
- [ ] R4 Several variants
- [ ] README, contract, a fresh-context review (told to look first for a stage that could run at 4 fs without hydrogen masses), the final report of batch 8, the steps to merge — **stop**

---

## 11. Acceptance criteria

- I pick *original*, one system, and build: plain TIP3P, no hydrogen masses, no stage over 2 fs, from pdb2gmx to the prepared walkers and windows.
- The four variants of one system build in one go, and their PMFs come together on one graph.
- No stage can run at more than 2 fs without hydrogen masses.
- Old plans and systems behave as before; the notebook's build is unchanged.
- Lint, build, Vitest and Playwright pass; no console errors; light and dark at 1024 px.
