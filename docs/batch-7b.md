# Task: gmx-cypher batch 7b — charts (session 1 of 11)

**gmx-cypher** (`cypher/`) runs my GROMACS analyses, compares their results, and builds my peptide × saccharide systems through **SymBuilder**. Batch 7 is split into three parts, all on one branch. 7a (systems, R1–R2) is done. **This session does 7b: the charts (R3) and the umbrella charts (R4)**, exactly as already planned and answered. Before them comes one small guard (G1), because a check of 7a's code found that adding a window after others have run can silently spoil them. 7c follows in sessions 2 and 3.

The spec, the plan and my answers are in the repository, and they decide. This prompt only adds what was checked in the code since, and what the later sessions need from this one:
- the spec: `docs/batch-7.md`, sections 10, 11, 14 and 16 (criteria B and C);
- the plan: `docs/batch-7-phase0.md`, section 6 (R3, R4), the table of every chart in section 4, and the mock-ups I approved (`docs/img/batch-7/mock-r3-chart-*`, `mock-r4a-wham-*`, `mock-r4b-predicted-*`);
- my answers: T273–T278 and T291–T293 in `docs/decisions.md`.

| # | Request | Kind | Section |
|---|---|---|---|
| G1 | *continue* must not rewrite the run input of a window that already ran | safety | 3 |
| R3a | Ticks and grid: about twice as many ticks, minor lines, a step per axis unit in settings | charts | 4 |
| R3b | Titles from a template, legends only when they tell curves apart, readable axis names | charts | 4 |
| R3c | Exports: the title, the page's ticks, no σ lines | exports | 4 |
| R4a | The WHAM result: red marks, one x axis, one pointer | charts | 5 |
| R4b | The predicted overlap as a picture | builder | 5 |

Take your time with each item. A small, correct, tested change is worth more than a fast one. Where this prompt says **verified**, it was read in the code of 7a or run on it. Where this prompt and the code disagree, the code wins; tell me when that happens.

---

## The sessions

This work is split into eleven sessions, each a fresh Claude Code session with its own prompt and its own stops. This is **session 1**. Don't start another session's work, even when it looks small; write what you find for it into the hand-over.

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
- Continue on the branch **`cypher-batch-7`**, from where 7a ended (its review fixes are `59ec9e9`, then the report's commit). Record the hash you start from, and the-matrix's.
- **Baseline** (measured on my copy of 7a, Node 22.24): `npx oxlint` 0 warnings, 0 errors; `npm run build` passes, with 2 warnings (3Dmol's direct `eval`; a chunk over 700 kB); Vitest 1600 passed, 1 skipped (it needs a real `gmx`); Playwright 25 passed (the repository pins `@playwright/test` 1.56.1, whose Chromium your container may not have: use a scratch config outside the repository that sets `executablePath`).

### 0.2 Documents (in `docs/`)

- The spec, the plan and the answers stay as they are; correct them only where the code proves them wrong, and say so.
- Save this prompt as `batch-7b.md`.
- Continue `decisions.md` from **T300** (T299 is the last), one line of rationale each.
- Extend `batch-7-report.md`; don't start a new report.

### 0.3 Start: check, then ask

1. **Baseline.** Run lint, build, Vitest and Playwright, and record the numbers in the report. If anything fails, stop and tell me.
2. **Re-check the plan** against the code as it is now: every file, function and line that `docs/batch-7-phase0.md` section 6 (R3, R4) and section 1 below name. Write a short note (what holds, what moved, what no longer fits) into the report.
3. Send me the note and the questions of section 2 in one message, each with options and your recommendation, and **wait for my answers.** No code before that.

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

## 1. What was checked in 7a's code

G1's own facts are in section 3.

| Claim | Found |
|---|---|
| The names 7b's plan rests on | **Verified, all still there under the same names:** `niceTicks` (`src/core/kit.ts:1004`), `chart` (`:1143`), `Palette` (`:84`, still no `destructive`), `ChartPanel` (`src/core/Chart.tsx:86`, takes `at`/`onAt`), `SeriesChart` (`:278`, takes neither), `graphData` (`src/core/export.ts:21`), the WHAM result's two charts (`src/views/Result.tsx:293` and `:299`), `WindowsTable` (`src/views/Windows.tsx:35`). `chartTitle`, `legendNames`, `poorIntervals` and `predictedCurves` don't exist yet. |
| "2022.3 prints *poor sampling bin*, 2025.4 doesn't" (Phase 0, question 10) | **False, and it matters for R4a.** The check is the same code in both versions of `gmx_wham.cpp` (GROMACS's source, v2022.3 and v2025.4): a bin is called poor when it holds under 0.5 % of the mean count, **but only in the last 5 % of the bins**, because of how its boundary test is written (`j < bins / 20 || (bins - j) > bins / 20`). My notebook's *bin 191* of 200 is in that stretch. So gmx wham never says that a bin in the middle of the profile is poorly sampled. T278's "poorly sampled bins" therefore can't rest on gmx's words (question 1). |
| An empty bin leaves a gap in the profile | **False.** On `test/fixtures/wham/out/`, 10 of the 200 bins have no sample, and `profile.xvg` holds an ordinary number there (−2.854, the same in each). Nothing in the file marks them; only the histograms and gmx's *no data point in bin* lines do. |
| The fixture shows a low overlap | **No.** Its eight neighbour overlaps are 0.360 to 0.530, all above 0.05. Leaving one window out isn't enough to force a low one: without window 2 the lowest is 0.072. **Without windows 2 and 3** (columns 3 and 4 of the file), windows 1 and 4 share 0.006, and nine bins between the centres have no sample (0.3384, 0.3465, 0.3519, 0.3600, 0.3627, 0.3654, 0.3762, 0.3843, 0.3870 nm). Use that for the tests. |

---

## 2. Questions to settle at the start

1. **What "poorly sampled" means (R4a, T278).** (a) Only what gmx wham prints: empty bins anywhere, and poor bins only in the last 5 %. (b) gmx-cypher applies GROMACS's own rule to every bin: under 0.5 % of the mean count, summed over all windows from the histogram file, the share a setting. (c) Another rule of mine, such as a number of samples. *Recommendation: (b), and the band names it: "no samples" or "under 0.5 % of the mean".*
2. **Beyond the windows.** On the fixture the profile is noise outside the first and last window's centre: its lowest point, −9.44 kJ/mol at 0.789 nm, is one bin with a single sample. (a) Red there too. (b) A quiet grey, "beyond the windows", with red kept for poor sampling between the centres. *Recommendation: (b). Red across both ends of every WHAM profile would make it mean nothing. Which points count for the minimum and the area is session 2's question, not this one's.*

---

## 3. G1: *continue* must not rewrite a window that already ran

### Today (verified, reproduced with the repository's own fakes)
- A window's folder number is its place by centre (`windowsInOrder`), and *continue* runs every step from the first one whose number or label changed (`resumeAt`, `src/lib/build/retry.ts`). Nothing looks at what the cluster left in a folder: `9.us.gro`, `.xtc` and the pull files are never in `build.json`'s `files`.
- **Reproduced:** eight windows prepared (0.4 … 3.0 nm), a finished run's `9.us.gro` and `.xtc` put in `9.us/4` and `9.us/5`, a window at 0.9 nm added, *continue*. Folders 4 to 8 each took the next centre down. Folder 4 then held a run made at 1.0 nm beside a `9.us.mdp` and a `9.us.tpr` for 0.9 nm, folder 5 one made at 1.5 nm beside 1.0 nm, and the summary called both *done* at the new centres. gmx wham takes each window's centre and k from its run input, so its PMF would be wrong, and nothing would say so.
- **Also reproduced:** removing a window shifts the later ones the same way; changing one window's k leaves its old result beside a run input with the new k, and prepares every later window again.
- systems says of *continue*: "nothing is overwritten" (`src/views/Systems.tsx:149`).

### Requirements
- Before a continued system runs its first step, look at every step it is about to run that writes a run input, a start frame or an mdp file of a cluster stage (awh, the pull, a walker, a window). **Stop the system in words before anything is written** when that step's folder holds any file the build didn't write: a run's outputs, or qq's files of a job that waits or runs. (Not in the record's `files` means not written by the build; GROMACS's `#…#` backups don't count.) Stop too when the cluster tab's last read of qq has a job queued or running there. The walkers run as one job from `9.multiwalker/`, so for a walker look there as well as in `9.multiwalker/<n>`. Say which folders, what each was prepared for (its `9.us.mdp`), what the plan now asks for, and that nothing was changed.
- It is a stop, not a way through: session 8 gives windows numbers that never change, and actions to rerun, add and remove one. The words say what still works: a new window whose centre is above all the others continues as today, since it renumbers nothing.
- With *submit them for me* on, a continued build runs every window's qq script step again, and with it `qq submit`, when a window is added (its steps move). A folder that already holds a run is not submitted again; the note says so.
- The caption in systems says what is true.
- set-up's WHAM notes a window whose run input was written after its pull file ("its run input is newer than its pull forces: check that they belong together"). It is a note, never a refusal: copying files can change their times.
- About 60 lines. No format change; nothing is moved.

### Tests
- The four cases above (a window added between, one removed, a k changed, a window added after the last), each with results in some folders: stopped before any write, or continued. Then the same with only a qq file in a folder, and with an empty folder whose job is queued. For the walkers: a changed plan with a qq file in `9.multiwalker/` itself. Compare every file's SHA-256 before and after.
- A system whose windows are prepared but have not run still continues as `test/build-resume.test.ts` has it, and *go on* after the pull still prepares the walkers and the windows.
- The WHAM note, with set times.

### Manual checks
- systems and progress with the stopped system, light and dark.

---

## 4. R3: Titles, legends, ticks, axis names

Do R3a, R3b and R3c as `docs/batch-7-phase0.md` section 6 plans them, with these additions:

- **Write the rules so that the Matrix can take them.** Session 4 gives the Matrix the same charts, and the Matrix never imports from gmx-cypher. So the tick rule, the legend names, the title template and the shaded intervals are pure functions of plain data, with no import from gmx-cypher's views, records or settings.
- **The HTML export carries the same look.** It runs the kit's code from text, so nothing the kit's `chart` needs may live outside it. A test exports one chart with a title, a turned y name, minor lines and a shaded interval, and reads them back.
- **A step setting can't freeze the page.** A step that would draw more than 200 ticks on an axis is refused in words, and that axis stays on *auto*.
- **Narrow cards.** Compare's cards are the narrowest charts: the tick labels don't overlap there at 1024 px. Check it with x values such as `0.25`, and y values such as `−12.5`.

### Tests
- Those `docs/batch-7-phase0.md` names for R3, and the HTML export's test and the refused step above.

### Manual checks
- Before and after, light and dark, 1280 and 1024 px: an RDF, an AWH PMF, a WHAM profile with its band, a compare card, compare's one graph, and an HTML export opened from disk.

---

## 5. R4: Umbrella charts

Do R4a and R4b as planned, with question 1 and 2's answers, and:

- **One function finds the poor intervals** (`poorIntervals`), from the histograms, gmx's lines, the thresholds and the window centres; the profile, the histograms, the overlap table and the exports all read it. A record without centres falls back to the histograms' peaks, as `centresUsed` does.
- **SVG, PDF and PNG can't draw the band yet** (`graphData` has no shaded interval; the Matrix gets one in session 4). Until then their note says in words what the page marks: "marked on the page: low overlap between windows 5 and 6; no samples in 1 bin".
- **Colour is never alone:** the hatch and its word are in the chart itself, and the readout says it when the pointer is inside.

### Tests
- Those `docs/batch-7-phase0.md` names for R4. The poor intervals on the real fixture: its 10 empty bins are 0.2601, 0.7352, 0.7649, 0.7730, 0.7757, 0.7784, 0.7811, 0.7865, 0.7919 and 0.7946 nm, all outside the centres (0.30–0.70 nm), and none inside.
- Windows 2 and 3 left out (section 1): the pair on either side of the hole, at 0.006, marked with its word and in the table, the nine empty bins between the centres marked as intervals.

### Manual checks
- The fixture's WHAM result as it is, and with one pair forced low; the pointer moving on one chart and shown on both; the predicted-overlap card small and open, with the walkers' spacing (most pairs low) and with the 0.40–1.10 nm preset. Light and dark.

---

## 6. Roadmap

The items are already in `docs/roadmap.md` under *7b Phase 2: Charts*. Tick them there, and add G1 before them. Order: the start, G1, **stop**, R3a, R3b, R3c, **stop**, R4a, R4b, the finish, **stop**.

**The finish of 7b:** README (*SymBuilder* and *Safety* for G1, *Results*, *Compare*, *Exports*), the contract, a fresh-context review of 7b's diff by an agent that didn't write it (told to look first for a chart and its export that disagree, and for a number that changed), each finding fixed with a test or recorded, and `docs/batch-7-report.md` extended.

**Not in this session:** anything of R5 and R6; any change to a PMF number; `matrix/`.

---

## 7. Acceptance criteria

- *continue* never leaves a finished run beside a run input it wasn't run with: it stops first, in words, with every file as it was.
- Criteria B and C of `docs/batch-7.md`, section 16.
- Poor sampling is marked by the rule I chose, between the centres and beyond them, with its word, on both charts, in the table and in words in SVG, PDF and PNG.
- No PMF number, overlap or peak changed: a test compares them before and after on the fixtures.
- Lint, build, Vitest and Playwright pass; no console errors; light and dark at 1024 px.

---

## 8. Report and hand-over

Extend `docs/batch-7-report.md` as its section list says (the chart table is due now), and add **Hand-over to sessions 2 and 4**:
- each pure function made here: its file, name, arguments and what it returns;
- the settings added and their defaults;
- what SVG, PDF and PNG still can't show, for *For the Matrix*;
- anything you found for a later session.
