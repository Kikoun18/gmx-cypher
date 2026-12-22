# Batch 7 — report

Batch 7 is done in three parts (T269): 7a is the systems (R1, R2), 7b the charts (R3, R4), 7c free energy and
interactions (R5, R6). This report covers **7a**; 7b and 7c will extend it. The spec is [`batch-7.md`](batch-7.md),
the plan and your answers are in [`batch-7-phase0.md`](batch-7-phase0.md), and the decisions are T269–T299 in
[`decisions.md`](decisions.md).

## 1. Summary

| Item | Status | Commit | Code lines (src, server) | Test lines (test, e2e) | Tests passing after it | Decisions |
|---|---|---|---|---|---|---|
| Phase 0 | done | `fd93e3c`, `dc7c7d5` | 0 | 0 | 1556, 1 skipped | T269–T294 |
| R1 The systems grid | done | `9f61fe1` | +87 −17 | +110 −3 | 1572, 1 skipped | T270, T295 |
| R2a The overview | done | `9c88646` | +460 −38 | +236 −2 | 1582, 1 skipped | T271, T289, T296 |
| R2b The *check* | done, the trajectories' lengths wait for sample 7 | `312ed25` | +198 −11 | +111 −3 | 1587, 1 skipped | T272, T294, T297 |
| R2c From the overview to batch | done | `a11bc57` | +64 −17 | +51 −2 | 1591, 1 skipped | T298 |
| README and contract | done | `934d6f1` | 0 | 0 | 1591, 1 skipped | T289 |
| The review's findings | done: 7 bugs or security findings fixed; of 3 places where code and decisions disagreed, 2 fixed and 1 left as T296 decided; test gaps closed | `59ec9e9` | +129 −55 | +168 −2 | 1600, 1 skipped | T299 |

Vitest went from 1556 passed (1 skipped) at the baseline to 1600 passed (1 skipped); Playwright from 21 to 25 passed.
Criterion A (section 16) is met, with one part left: the *check* does not yet read how far each trajectory got.

- **R1.** Under the systems lists there is now one grid per saccharide (methods down, sequences across). You tick
  exactly the systems to build. Adding a name no longer builds every combination again.
- **R2a.** symbuilder · *overview* shows every system under the base folder's `solutions/`, or under another root by
  a path template. Each system is shown as *built here* or *found*, with its stages, its cluster jobs, its PMFs and
  what is missing.
- **R2b.** *check N systems* reads each stage's run input with `gmx dump -s` and writes a dated report to `<base>/logs/`.
- **R2c.** *analyse* opens batch on the systems shown, with the walkers', AWH's or the windows' trajectories, and
  ticks only those systems' matches.

## 2. Each request

### R1 The systems grid (criterion A)

**Before.** The lists of methods, saccharides and sequences built every combination. Only *build what the project
lacks* could narrow that, by setting `only`, and adding a name then dropped `only` again, so every combination came
back.

**After.** Under the lists is one grid per saccharide, with a box per cell, per row and per column, and a count that
includes the repeats ("7 of 24 cells · 14 systems with 1 repeat"). The ticks are saved as the plan's `only`, which
`systemsOf` already read. The preview, the files check, the landing check and *build N systems* therefore use exactly
the ticked cells, with no new code path. The rules (T295):
- A new draft with no cells yet ticks every combination of its first names, as before. After that, a name added adds
  its cells unticked and keeps the other ticks.
- A row's or column's box shows a minus when only some of its cells are ticked. A press ticks all of them unless all
  were ticked.
- A draft whose ticked cells name something no longer in the lists drops them and says which.
- Every cell ticked saves no `only`, so such a plan is the same file as before.

The shared checkbox gained the minus (`data-state=indeterminate`), and the grid became a shared component
(`src/views/CellGrid.tsx`) that the overview uses too.

**Limitations.** None known.

### R2a The overview (criterion A)

**Before.** A folder counted as gmx-cypher's only through its `build.json`. progress and the summary showed only the
last build, and a system built elsewhere could not be seen.

**After.** `#symbuilder/overview` lists the base folder's `solutions/{method}/{column}/{seq}` by default, or another
root inside the allowed folders with a path template a fixed number of folders down (`{method}`, `{column}`, `{seq}`,
`{*}`; no `**`). A literal folder in the template is the only one walked at its level. For each system:
- its method, saccharide, sequence and repeat (`mr` is the first repeat of `m` when `m` is there too);
- *built here* (its `build.json`, read by `readRecord`) or *found*;
- a mark per stage: done (its `.gro`; the solution's `3.salted.gro`), started (its folder), no folder, or dashed when
  not in its plan;
- the walkers and windows done out of all, and a count such as "5 of 6 stages done";
- the cluster's jobs, from the cluster tab's last `qq jobs -e` and the jobs seen to fail since, matched by their input
  folder (`jobSystem`);
- the PMFs, from set-up's finished awh and WHAM records in a stage's or walker's `awh/` or `wham/`;
- what is missing, in words ("6.eqnpt: no .gro", "9.us: 5 of 8 windows done").

A folder that is not a system (no `build.json`, none of the solution builder's files, no stage folder) is skipped,
and the page says why. The R1 grid chooses which systems the table shows. It is read only: the server lists names,
reads `build.json` and run records, and writes nothing. Links are followed only inside the allowed folders; any
other link is named under *not read*. The walk stops at 2,000 systems and 50,000 folders read (every folder counts,
T299), and the page says when it stopped (T296).

**Limitations.** A PMF's numbers (its minimum, where it is, its area) come with the free-energy card in 7c (T284);
the overview names the PMFs only. The cluster column is as fresh as the cluster tab's last read: the overview starts
no `qq`.

### R2b The *check* (criterion A, in part)

**Before.** Set-up's input check read a run input only up to `natoms`, and nothing checked a built system's stages.

**After.** *check N systems* checks the systems shown. Each stage folder's `<folder>.tpr`, and each walker's and each
window's, is read by `gmx dump -s` stopped at `natoms`, four at a time. Its findings join the overview's in the table
and carry the word *check*:
- a run input that is not there;
- a dump that read nothing;
- no pull coordinate in a stage that pulls (awh, pull, the walkers, the windows);
- a `ref-t` that differs between stages ("ref-t differs: 360 K in 5.eqnvt, 8.pull; 300 K in 9.us/1"; the minimisation
  is left out).

Several walkers or windows sharing a message become one line ("9.us/3, 4: …", "9.us, all 8 windows: …"). The report
is written once to `<base>/logs/check_<YYYYMMDD_HHMM>.log` (`_2`, `_3` when the minute's name is taken). It has a line
per run input with its `ref-t`, its planned length (nsteps × dt, or steps for the minimisation) and its pull
coordinate. A `logs` folder that is a link is refused (T297).

**Limitations.** The length each trajectory reached is **not read**. T294 reads it from the end of mdrun's `.log`,
and that reader waits for sample 7. The page and the report both say so. In the screenshots every pulling stage says
"no pull coordinate": the fake gmx answers every run input with the 2025.4 head, which has `pull = false`. The test
with the WHAM fixture's head, which has a pull coordinate, shows no such finding.

### R2c From the overview to batch (criterion A)

**Before.** Batch's preview ticked every valid match, and its preset took only a recipe, a root and a template.
There was no template for the umbrella windows' trajectories.

**After.** Under the table, *analyse* offers the walkers' (`9.multiwalker/{run}/9.multiwalker.xtc`), AWH's
(`7.awh/7.awh.xtc`) or the windows' (`9.us/{run}/9.us.xtc`) trajectories. *open N systems in batch* opens set-up's
batch mode with:
- the overview's root;
- the overview's template followed by that path;
- the systems shown.

Batch ticks a match without problems only when it lies in one of those systems' folders, and only while the root and
template are the overview's; its caption says so. You choose the recipe in batch, and nothing runs until *run* is
pressed. Fixed in passing: the batch step said "6 matchs"; it now says "1 match" and "N matches", and the caption
"1 trajectory matches" (T298).

**Limitations.** The templates use `{run}`, the Matrix's run slot, so a window or walker numbered above 10 gets
batch's own "not a run number 1–10" problem. The default plans have 8 windows and 8 walkers.

## 3. Section 3, completed for 7a

The three claims about systems, as they stand after 7a. The rest of section 3 is about charts, free energy and
interactions; 7b and 7c re-check those against the code at their start (T269).

| Claim | After 7a |
|---|---|
| Any set of systems can be built | **Yes, from the page.** The grid writes `only`, which `systemsOf` reads (`src/lib/build/plan.ts`: `cellsOf`, `tickedCells`, `tickCells`, `keepCells`). A name added no longer drops `only`. `planProblems` still checks only that `only` is a list of strings; a cell no longer in the lists is dropped when systems opens. |
| Systems not built here can be seen | **Yes.** The overview shows them as *found* (`server/overview.ts`, `src/lib/build/overview.ts`). |
| Batch can run on chosen systems | **Yes.** `presetTicks` (`src/lib/batch.ts`) ticks only the chosen systems' matches; `ANALYSE_BELOW` adds the windows' template (`src/lib/build/analyse.ts`). |

## 4. Charts

None of the charts changed in 7a. The Phase 0 table of every chart (section 4 there) is finished in 7b, with what
each export format shows.

## 5. Screenshots

All in `docs/img/batch-7/`, taken from the built page in Chromium with synthetic paths (`/tmp/gmxc-…`):

| Screen | Light | Dark |
|---|---|---|
| R1 the systems grid | `r1-grid-light-1024.png`, `r1-grid-light-1280.png` | `r1-grid-dark-1024.png`, `r1-grid-dark-1280.png` |
| R2a the overview | `r2a-overview-light-1024.png`, `r2a-overview-light-1280.png` | `r2a-overview-dark-1024.png`, `r2a-overview-dark-1280.png` |
| R2b after *check* | `r2b-check-light-1024.png`, `r2b-check-light-1280.png` | `r2b-check-dark-1024.png`, `r2b-check-dark-1280.png` |
| R2c batch opened from the overview | `r2c-batch-light-1280.png` | — |

The R2c screen is batch's existing page with the new caption, so one shot shows it.

## 6. Tests

| | Baseline (`6884bfd`) | After 7a |
|---|---|---|
| oxlint | 0 warnings, 0 errors | 0 warnings, 0 errors |
| `npm run build` | passes | passes |
| Vitest | 1556 passed, 1 skipped | 1600 passed, 1 skipped |
| Playwright | 21 passed | 25 passed |

New tests:
- `test/build-plan.test.ts`: the grid's cells.
- `test/build-overview.test.ts` (new):
  - the listing as rows;
  - repeats;
  - templates;
  - the walk;
  - links inside and outside the allowed folders;
  - the API;
  - the check's run inputs, grouping and findings from real `gmx dump` heads;
  - the check writing only its report, never replacing one.
- `test/build-analyse.test.ts`: the windows' template, `overviewOffer`, `presetTicks`.
- `test/symbuilder-views.test.ts`: the grid, the overview's table, marks and words, the check's findings, the
  *analyse* section.
- Playwright (`e2e/symbuilder.spec.ts`):
  - the systems grid (m1/ha/aa and m2/ha/pp ticked, two systems in the preview);
  - the overview (built here, a repeat, found, a folder that is not a system, a cell unticked, the check, another
    root);
  - overview → batch (the windows' template, the systems' note, the step's "0 matches", no batch made);
  - the review's: a late check answer dropped, the ticks starting again for another root, and batch ticking only the
    chosen system's real match (copies of the `nvt` fixture in two systems' first window, a saved recipe).

Every commit was checked on its own (lint, build, Vitest) in a scratch worktree: all six pass lint and build, and Vitest gives 1572, 1582, 1587, 1591, 1591 and 1600 passed (1 skipped each).

**Real tools: not run.** No real `gmx` is in this container. The check ran against the fake gmx, which answers
`gmx dump` with real 2025.4 text, and its parser is tested on real dump heads.

Manual checks in Chromium:

| Check | Result |
|---|---|
| R1: the grid at 1024 and 1280 px, light and dark; no sideways scroll; no console errors (rerun on the final code) | passed |
| R2a: the overview at 1024 and 1280 px, light and dark; the table inside its box (0 px over); no sideways scroll; no console errors | passed |
| R2b: after *check*, the same; four checks in a row wrote `check_…_2/_3/_4.log`, none replaced | passed |
| R2c: one system unticked in the overview, the windows chosen, batch opened with the recipe "ion pairs": the unticked system's 3 matches unticked, the other system's 3 ticked, no console errors | passed |
| The check on your built systems, with a real gmx | **not run** (needs your machine) |
| The cluster column against a live `qq jobs -e` | **not run** (needs the cluster) |

## 7. Writes and programs (as the README now says)

| What | Where or what | New in 7a |
|---|---|---|
| The overview | reads names under the base folder's `solutions/` or another root inside the allowed folders (at most 50,000 folders and 2,000 systems), each system's `build.json` and set-up's run records (files of at most 4 MB); writes nothing | yes |
| The check's report | `<base>/logs/check_<YYYYMMDD_HHMM>.log`, created exclusively, `_2`, `_3` when taken; a `logs` that is a link or a file is refused before any run input is read | yes |
| The check's program | the configured `gmx dump -s <run input>`, in the run input's folder, never through a shell, stopped at `natoms`, four at a time, at most 2,000 in one check, one check at a time | the program is not new (set-up's input check runs it); starting it from the overview is |
| The grid | the plan's `only`, in the browser's draft and a saved build plan (`~/.gmx-cypher/builds/<name>.json`), as before | no new place |
| Batch from the overview | nothing until *run*; then batch's jobs, as before | no |

## 8. For the Matrix

Nothing from 7a. From 7b (R3c), what `GraphData` and `graphScene` would need so that SVG, PDF and PNG show what the page shows:

| Request | Today |
|---|---|
| A **band** for a series (± per point), left out of the legend | A figure's note says the band is not drawn (T291). |
| **Marked stretches** of x: from, to, a word, red and hatched or grey | The note says them: "marked on the page: low overlap between windows 1 and 2; no samples in 9 bins; …" (T291, T315). |
| **No legend** when a figure asks for none | One curve still has a legend line under the plot (T292). |
| **Minor lines** halfway between the ticks | Only the ticks' lines. |
| **Axis names** centred on their axes, the y name turned, at the text size | The y name is small at the top left, the x name small at the bottom right. |
| The **title in its own case** | "RDF – o111/MMMMMMMM" is printed "RDF – O111/MMMMMMMM". |
| **y labels** with the decimals of their step, or given like `xTicks` | "0" and "−2.5" on one axis, where the page writes "0.0" and "−2.5". |
| `xTicks` clipped to the plot | gmx-cypher sends only those inside it. |

## 9. Review

An agent that had not seen the work reviewed `dc7c7d5..934d6f1` against the spec, decisions T269–T298, the contract
and the README, and was told to look first for security problems. It changed nothing. Its findings, and what was
done about each, are below. Every fix has a test that failed before it (`59ec9e9`, T299). One exception: the e2e
test for the view's state was written with its fix, and was then shown to fail on the old view.

| # | Finding | Kind | Done |
|---|---|---|---|
| 1 | The overview read `build.json` with no link rule: a link to a record outside the allowed folders marked a found system *built here*, and a named pipe there stopped the whole server (the read is synchronous). | security | Fixed. `build.json` is read only when the folder's listing shows a file, so through no link out of the allowed folders and never a pipe. It and each record are read only up to 4 MB, and a larger one is named. `readRecord` was split so the overview parses the text it read (`recordOf`). |
| 2 | The 50,000-folder limit counted only the walk, not the stage, walker, window, `awh/` and `wham/` folders. The check had no cap, and two could run at once. A template with tokens that touch made the Matrix's `parsePath` take over 60 s. | security | Fixed. Every folder read counts, and a system cut short is left out. One check reads at most 2,000 run inputs, and one runs at a time. Tokens that touch, or more than 3 in one folder name, are refused. Batch's own preview takes any template and has the same exposure from before 7a; it is listed below, not changed. |
| 3 | One record with `outputs: [null]` threw, so no system was listed. | bug | Fixed: each record is read on its own, and one that cannot be read is named under *not read*. |
| 4 | A late answer replaced newer state: a check of root A could land on root B's table, and a listing of A could show under the base folder. | bug | Fixed. Only the latest listing's and check's answers are shown, and the check is sent the root and template of the listing it checks. |
| 5 | Unticked cells stayed hidden for another root. | bug | Fixed: the ticks start again when the answer's root or template differs. |
| 6 | `presetTicks` ticked a match deeper in a chosen system's folder that the template reads as another system. | bug | Fixed: a match must also lie as many folders down as the template. |
| 7 | A template with spaces around it passed the page's check but found nothing. | bug | Fixed: the server trims it too. |
| 8 | README's Safety text and T296 were not true while findings 1 and 2 stood. | disagreement | True now; README gains the limits. |
| 9 | *ref-t differs* listed each walker or window, against T297's grouping. | disagreement | Fixed: "300 K in 9.multiwalker, all 4 walkers". |
| 10 | The template takes only `{method}`, `{column}`, `{seq}`, though the Matrix's `parsePath` also takes `{sequence}` and `{group}`. | disagreement (minor) | Left as T296 decided: the three tokens are what make a system, and the page's hint names them. |
| 11 | No tests for: a `logs` that is a link or a file; the `more` flag; a malformed or oversized record; a `build.json` link out; the view's state; batch with real matches. | test gap | All added. `logs` is now checked before any dump. |
| 12 | "narrow the root or the template" is figurative; the legend says "solution", where the contract's stage is "solution builder"; the solution builder's empty mark says "no folder"; the contract's **check** row conflicted with *checked: nothing found*. | wording | All four reworded. |

The reviewer found nothing for:
- a root or `..` that escapes the allowed folders;
- a race on the report's name;
- any program but `gmx dump`;
- anything sent to a shell;
- any write but the report.

R1's grid logic matched T270 and T295 in every case it traced.

**Left from before 7a:** batch's preview takes any template, so tokens that touch can make its matching slow in the
same way (finding 2). It is a local request from your own page, and changing batch's template rules belongs with batch,
so it is listed here and not changed.

## 10. History

`git log --oneline 6884bfd..59ec9e9`, then this report's commit:

```
59ec9e9 Batch 7a review: its findings, each fixed with a test first
934d6f1 Batch 7a: README and design contract
a11bc57 R2c: from the overview to batch, only the systems shown ticked
312ed25 R2b: the check: each run input by gmx dump, its report in logs/
9c88646 R2a: the overview: any systems, built here or found
9f61fe1 R1: the systems grid: cells ticked, kept when names are added
dc7c7d5 Batch 7 Phase 0: your answers as T269-T294; three batches
fd93e3c Batch 7 Phase 0: spec, report, roadmap, and the mock-ups
```

`git diff --stat dc7c7d5..59ec9e9` for 7a, without `docs/img/` (this report's commit adds `docs/batch-7-report.md`):

```
 README.md                     |  37 +++++++-
 docs/decisions.md             |   5 ++
 docs/design-contract.md       |   5 +-
 docs/roadmap.md               |   8 +-
 e2e/symbuilder.spec.ts        | 168 ++++++++++++++++++++++++++++++++++++-
 server/api.ts                 |  33 +++++++-
 server/build-run.ts           |   6 +-
 server/overview.ts            | 123 +++++++++++++++++++++++++++
 server/syscheck.ts            |  50 +++++++++++
 src/App.tsx                   |   4 +-
 src/lib/batch.ts              |  11 +++
 src/lib/build/analyse.ts      |  16 +++-
 src/lib/build/overview.ts     | 155 ++++++++++++++++++++++++++++++++++
 src/lib/build/plan.ts         |  29 ++++++-
 src/lib/build/syscheck.ts     | 110 ++++++++++++++++++++++++
 src/lib/route.ts              |   6 +-
 src/ui/checkbox.tsx           |   7 +-
 src/views/Batch.tsx           |  16 +++-
 src/views/CellGrid.tsx        |  44 ++++++++++
 src/views/Overview.tsx        | 213 ++++++++++++++++++++++++++++++++++++++++++++++
 src/views/Setup.tsx           |   4 +-
 src/views/SymBuilder.tsx      |   6 +-
 src/views/Systems.tsx         |  37 +++++---
 test/build-analyse.test.ts    |  28 ++++++-
 test/build-overview.test.ts   | 330 ++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++
 test/build-plan.test.ts       |  51 ++++++++++-
 test/route.test.ts            |   3 +-
 test/symbuilder-views.test.ts |  98 +++++++++++++++++++++-
 28 files changed, 1552 insertions(+), 51 deletions(-)
```

`matrix/` is unchanged: the-matrix shows no change under `matrix/`, its last commit there is still `0b4a7da`, and
`npm test` runs `scripts/matrix-pinned.mjs` first, which passes.

## 11. 7b: the start

The task is [`batch-7b.md`](batch-7b.md). Started from gmx-cypher `0ae3c65` on `cypher-batch-7`, with the-matrix at `7ae82be`.

### Baseline

Node 22.24.0, in a cloud container without a real `gmx`, qq or the cluster.

| Check | Result |
|---|---|
| `scripts/matrix-pinned.mjs` | passes, `matrix/` unchanged |
| `npx oxlint` | 0 warnings, 0 errors |
| `npm run build` | passes, 2 warnings (3Dmol's `eval`; a chunk over 700 kB) |
| Vitest | 1600 passed, 1 skipped (needs a real `gmx`) |
| Playwright | 25 passed (1.56.1, the container's Chromium through a scratch config outside the repository) |

### The plan checked against the code

**Holds.** Every file and function that section 6 of the Phase 0 report names for R3 and R4 is there under its name, the
table of charts in its section 4 is right, and the eight test files the plan extends exist. `chartTitle`,
`legendNames`, `poorIntervals` and `predictedCurves` do not exist yet.

**Moved.** Two references: `WindowsTable` starts at `src/views/Windows.tsx:35` (the plan says 36), and the WHAM result
is `src/views/Result.tsx:271-334` (the plan says 278–331).

**Reproduced** in a scratch test outside the repository, with the repository's own fakes:
- G1, a window added between: eight windows prepared, a finished run in folders 4 and 5, a window at 0.9 nm added.
  Folder 4 then has the run input for 0.9 nm beside the run made at 1.0 nm, and both are called *done*.
- G1, one k changed: that window and every later one are prepared again (2 to 9 of 9).
- G1, a window added above all others: no earlier run input is written again.
- G1, the same with *submit them for me* on: all 11 windows are submitted, the ten earlier ones again.
- The WHAM fixture: overlaps 0.360–0.530; the 10 empty bins as `batch-7b.md` lists them, −2.854 in the profile at each;
  the lowest point −9.44 kJ/mol at 0.789 nm on one sample; without windows 2 and 3 the overlap is 0.006 and nine
  empty bins lie between the centres.

**No longer fits, or was not in the plan:**

| Found | What follows |
|---|---|
| On the fixture, GROMACS's rule (under 0.5 % of the mean count) marks nothing beyond the empty bins: the mean is 8.1 samples a bin, so the limit is 0.04 of a sample. It can mark a bin that has samples only when the mean is above 200. | Said with question 1. The rule is tested on constructed counts as well as the fixture. |
| The HTML export drops the bootstrap's band today: `ExportAnalysis` and `buildCurves` carry no σ, though T291 counts on it there. | R3c carries it. |
| `niceTicks` counts decimals from the step's power of ten, so a step of 0.25 would be labelled with one decimal. | R3a counts them for steps of 2.5 too. |
| The Matrix draws every `xTicks` entry without checking it against its own x range, which has no shared range. | R3c sends only the ticks inside the export's range. |
| The Matrix prints a figure's title in capitals: "RDF – o111/hhhhhhhh" reads "RDF – O111/HHHHHHHH" in SVG, PDF and PNG. It does so today. | *For the Matrix*. |
| `nameFields` gives no method or group, which T274's legend names use; compare's results carry only a title and a label. | R3b reads the pattern's group from the path (batch already takes it as the method), and compare's results carry their fields. A dropped file has none and keeps its label. |
| The predicted overlap's 0.05 is a constant, `LOW_OVERLAP`, and also written out in `Windows.tsx` and the words of `windows.ts`. | R4: one threshold setting (T278) for the WHAM result and the predicted overlap, their words included. |
| Turning the walkers on after the windows were prepared moves the windows' step numbers, so *continue* prepares every window again, with the same centres. | G1 stops this too, once a window has run. A way to add the walkers then is for session 8. |
| gmx numbers its bins from 0 ("bin 1" is the histogram's second point); a comment in `src/lib/wham.ts` says from 1. | R4a corrects the comment; no number on the page uses it. |

### G1: *continue* stops where a cluster job already ran

A continued system is looked at before its first step (`inTheWay` in `server/build-run.ts`). When a step it is about to
run would write a run input, a start frame or an mdp file into a folder that holds a job's files, or whose job waits or
runs, it stops there. The words name each folder, what it holds, what it was prepared for and what the plan now asks,
and then what still works. T304–T307.

| Case, with results in some folders | Before | Now |
|---|---|---|
| a window added between, or one removed | later windows' run inputs replaced beside finished jobs | stopped, every file's SHA-256 as before |
| one k changed | that window and every later one prepared again | stopped |
| a window added above all the others | prepared; with *submit* on, every window submitted again | prepared; a folder that holds a job's files or a job is not submitted again |
| a qq file alone, or an empty folder whose job is queued | prepared again | stopped |
| a walker added, with a qq file in `9.multiwalker/` | every walker prepared again | stopped |
| windows prepared and not submitted | continued | continued |

Limits, and what later sessions should know:
- A job queued since the cluster tab last read qq, in a folder with no file of qq's yet. gmx-cypher does not run qq for this check.
- With *submit them for me* off, the submit lines of windows that already ran are still printed after a window is added last.
- Walkers turned on after windows ran, and a recorded `start.gro` that was deleted, stop too: both would prepare every later window again. The words name the missing file. A way to add walkers then is session 8's.

Checked: `test/build-held.test.ts` (15 tests), one test in `test/wham-run.test.ts`, two checks of the screens in
`test/symbuilder-views.test.ts`; progress with a stopped system and systems in Chromium, light and dark, at 1280 and
1024 px, with nothing in the console. **Not run:** real `gmx`, qq, the cluster, your own systems.

### R3a: ticks and grid

`niceTicks` takes steps of 2.5, about twice as many ticks as before, and gives the minor lines and the decimals each
label needs. `axisOf` (in `kit.ts` too) fits them to an axis: a label never meets its neighbour, and a set step that
would draw over 200 ticks is refused in words. Settings → charts keeps a step for nm, deg, ps and kJ/mol in this browser
(`src/core/chartPrefs.ts`); the HTML export carries them. T308. A small shared helper, `src/core/browserPrefs.ts`, now
keeps both the export settings and these.

### R3b: titles, axis names, legends

Three pure functions carry the rules, with plain data in and out, so that the Matrix can take them: `chartTitle` (`src/lib/displayName.ts`),
`legendNames` and the names drawn by `chart` (`src/core/kit.ts`). A job's `place` (`placeOf`) holds its fields as its
folders write them; compare gives the same to a record on disk, by its folder, and to a vault RDF, by its row.
`SeriesChart` lost its `legend` prop: more than one curve has a legend, one has none. Compare's table lost its *source*
column: the names tell the curves apart by themselves. T309–T311.

CSV columns and file names are as they were. In compare, the list of sources and the *structure of* menu still say
"rdf_nvt (2)" where the graph says "o111/MMMMMMMM"; the full name shows on hover. That is for a later session.

**A title one folder off, fixed after R3b's commit (T312).** Checking R3c's files showed "PMF – AWH – MMMMMMMM/7.awh". The
pattern reads the last folders of a path, so a job in `9.us` or `7.awh` was read one folder off. `placeOf` now lets the
project's columns decide. The job's name in the list ("o111 · hmr+fast+6 · wham") and the file-name fields had the
same fault since T162; you chose to have them read the same way (T314).

### R3c: the exports

`graphData` (`src/core/export.ts`) sends the page's ticks: a drawn chart keeps its steps under its name (`charts.steps` in
`src/core/chartState.ts`), and `axisOf` fits them to the figure's range and size. The two ± σ lines are gone; the note
says "± σ from 10 bootstraps: not drawn in this format". The HTML export has the shaded band again, which it had lost,
and says what it is. What the Matrix would need for the rest is in section 8. T313.

### R4a: the WHAM result

`poorIntervals` (`src/lib/wham.ts`) finds the poor stretches from the histograms, gmx's *no data* lines, where the
windows stand and the two thresholds. The charts, the overlap table, the notes under the profile and the exports all
read it. `kit.chart` draws them (`bands`), hatched, each with its word; `readoutTitle` says them. The profile and the
histograms share the x range, the left edge and the pointer (`Twins` in `src/core/Chart.tsx`). Settings → charts has the two
thresholds, 0.05 and 0.5 %. Under the table, "no threshold is applied" is now "low below 0.05 (settings → charts)". T315.

What it says about your WHAM results changes, their numbers don't: a test pins the fixture's overlaps and peaks as they were before.
On the fixture nothing is red. Its ten empty bins lie in the grey ends.

The bins gmx names *poor* (only in the last 5 % of the profile) are no longer quoted as gmx's words: the same rule now
covers every bin. With a share set below 0.5 %, fewer are called poor than gmx names; its own lines are still in the log.

### R4b: the predicted overlap

`predictedCurves` and `predictedLow` (`src/lib/build/windows.ts`) give the curves and the low pairs, as plain data. A test
adds up the area two curves share and finds the overlap the table shows, for one k and for two. The card is in
`src/views/Windows.tsx`, under the windows' table in systems and in the build tool. It is drawn by `kit.chart` through a
new `ChartPicture` (`src/core/Chart.tsx`), and a press opens it larger. The threshold is no longer a constant: the table, the card, the
lines under them and *how the predicted overlap is calculated* all use the one in settings → charts. T316.

With the walkers' distances every pair is low, so the card has seven red bands, with the curves clear between them.
With 0.40 to 1.10 nm it has none.
