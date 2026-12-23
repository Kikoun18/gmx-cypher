# Batch 7 — report

Batch 7 is done in three parts (T269): 7a is the systems (R1, R2), 7b the charts (R3, R4), 7c free energy and
interactions (R5, R6). The spec is [`batch-7.md`](batch-7.md), 7b's task is [`batch-7b.md`](batch-7b.md), 7c's two are
[`batch-7c-1.md`](batch-7c-1.md) and [`batch-7c-2.md`](batch-7c-2.md), the plan and your answers are in
[`batch-7-phase0.md`](batch-7-phase0.md), and the decisions are T269–T299 (7a), T300–T319 (7b), T320–T338 (7c's first half) and
from T339 (its second) in [`decisions.md`](decisions.md). Sections 11 to 13 are 7b's own: its start and items, its review, and the
hand-over to sessions 2 and 4. Sections 14 to 16 are the same for 7c's first half, with its summary, tests and changed numbers in section 14
and the hand-over to sessions 3 and 5 in section 16. Section 17 is 7c's second half.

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

7b:

| Item | Status | Commit | Code lines (src, server) | Test lines (test, e2e) | Tests passing after it | Decisions |
|---|---|---|---|---|---|---|
| The start | done | `06b4c74`, `4c4be24` | 0 | 0 | 1600, 1 skipped | T300–T303 |
| G1 *continue* beside finished jobs | done | `f350b89` | +85 −19 | +237 −1 | 1617, 1 skipped | T304–T307 |
| R3a Ticks and grid | done, 69 % over its budget | `7a3c319` | +135 −36 | +72 −1 | 1625, 1 skipped | T275, T308 |
| R3b Titles, axis names, legends | done; two later fixes: the title's saccharide, the job names and file-name fields | `42aa579`, `b53d3db`, `a4e1a3f` | +281 −135 | +133 −5 | 1650, then 1653 and 1659, 1 skipped | T273, T274, T302, T303, T309–T312, T314 |
| R3c The exports | done; what the Matrix's figure code can't draw is said in words | `832afc3` | +72 −56 | +62 −6 | 1658, 1 skipped | T291, T292, T313 |
| R4a The WHAM result | done | `c4a1d77` | +163 −67 | +172 −8 | 1674, 1 skipped | T276, T278, T300, T301, T315 |
| R4b The predicted overlap | done | `21df704` | +96 −36 | +56 −2 | 1679, 1 skipped | T277, T316 |
| README | done | `ae97c27` | 0 | 0 | 1679, 1 skipped | – |
| The review's findings | done: 10 of 13 fixed with a test, 2 fixed in part, 1 recorded | `d6afa57` | +93 −54 | +121 −7 | 1695, 1 skipped | T317–T319 |

In 7a, Vitest went from 1556 passed (1 skipped) at the baseline to 1600 passed (1 skipped); Playwright from 21 to 25 passed.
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

None of the charts changed in 7a. In 7b every one of them got the new ticks, grid, names and title. This is the Phase 0
table (its section 4), finished. "{system}" stands for the template's `{column}/{sequence}`, such as o111/MMMMMMMM; a
job outside the connected project keeps its job's title instead, over its exports only.

| Chart (`src/views/Result.tsx` unless named) | Title | Legend, for several curves | x name | y name |
|---|---|---|---|---|
| RDF | RDF – {system} | the group | r (nm) | g(r) |
| RDF's n(r) | RDF – cumulative number – {system} | the group | r (nm) | n(r) |
| energy, a chart per term | energy – *term* – {system} | – | time (ps) | the term's unit |
| AWH's PMF, frames along a ramp | PMF – AWH – {system} | the ramp's ends, in time | ξ, from the run input | PMF (kJ/mol) |
| AWH's convergence | PMF – AWH – convergence – {system} | the two differences | time (ps) | ΔPMF (kJ/mol) |
| WHAM's profile | PMF – umbrella – {system} | – | ξ (nm) | E (kJ/mol) |
| WHAM's histograms, along a ramp | PMF – umbrella – histograms – {system} | the ramp's ends, by window | ξ (nm) | count |
| distance, and its histogram | distance – {system}; distance – *what* – {system} | the group | as gmx labels it | as gmx labels it |
| H-bonds over time | H-bonds – {system} | what gmx counts | time (ps) | H-bonds |
| H-bond distances and angles | H-bonds – *what* – {system} | as gmx names them | as gmx labels it | as gmx labels it |
| RMSD and similar | RMSD – {system} | the group | time (ps) | as gmx labels it |
| RMSF | RMSF – {system} | – | atom or residue | RMSF (nm) |
| gyrate | radius of gyration – {system} | Rg and its axes | time (ps) | radius (nm) |
| mindist | minimum distance – {system} | the group | time (ps) | minimum distance to *group* (nm) |
| mindist's contacts | minimum distance – contacts – {system} | the group | time (ps) | atom pairs |
| density | density – {system} | the group | as gmx labels it | as gmx labels it |
| order | order parameters – {system} | – | carbon (gmx's number) | S_CD |
| compare's cards (`src/decypher/Decypher.tsx`) | as the result's own | its chips and table | gmx's labels | gmx's labels |
| compare's one graph | what the results share | the fewest fields that tell them apart | gmx's labels | gmx's labels |
| the predicted overlap (`src/views/Windows.tsx`, R4b) | its card's and window's heading | the ramp's ends, by window | ξ (nm) | P(ξ) (nm⁻¹) |

What each format shows of a chart:

| | On the page | HTML | SVG, PDF, PNG | CSV |
|---|---|---|---|---|
| Title | yes | yes | yes, in the Matrix's capitals | no: its `#` lines name the job |
| Ticks and their steps | yes | yes, the page's settings | the same steps, on the figure's own size | – |
| Light lines between the ticks | yes | yes | no | – |
| y name turned, x name centred | yes | yes | at the top left and the bottom right | the column's name |
| No legend for one curve | yes | its chip and table stay | a legend line stays | – |
| Error band | shaded | shaded | a sentence | a column, σ |
| Poor sampling, beyond the windows | hatched or grey, with its word | the same | a sentence | no |
| The pointer's readout | yes | yes | – | – |

The predicted overlap has no export (T316).

## 5. Screenshots

All in `docs/img/batch-7/`, taken from the built page in Chromium with synthetic paths (`/tmp/gmxc-…`):

| Screen | Light | Dark |
|---|---|---|
| R1 the systems grid | `r1-grid-light-1024.png`, `r1-grid-light-1280.png` | `r1-grid-dark-1024.png`, `r1-grid-dark-1280.png` |
| R2a the overview | `r2a-overview-light-1024.png`, `r2a-overview-light-1280.png` | `r2a-overview-dark-1024.png`, `r2a-overview-dark-1280.png` |
| R2b after *check* | `r2b-check-light-1024.png`, `r2b-check-light-1280.png` | `r2b-check-dark-1024.png`, `r2b-check-dark-1280.png` |
| R2c batch opened from the overview | `r2c-batch-light-1280.png` | — |

The R2c screen is batch's existing page with the new caption, so one shot shows it.

7b, at 1280 px, from the repository's own fixtures:

| Screen | Light | Dark |
|---|---|---|
| R3 an RDF: title, ticks, light lines, axis names, legend | `r3-rdf-light-1280.png` | `r3-rdf-dark-1280.png` |
| R3 compare's one graph, two sequences | `r3-compare-light-1280.png` | `r3-compare-dark-1280.png` |
| R4a the WHAM result, windows 2 and 3 left out so that something is poor | `r4a-wham-light-1280.png` | `r4a-wham-dark-1280.png` |
| R4b the predicted overlap, open | `r4b-overlap-light-1280.png` | `r4b-overlap-dark-1280.png` |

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

**7b** (each commit checked on its own in a scratch worktree: lint, build, Vitest):

| | Baseline (`0ae3c65`) | After 7b |
|---|---|---|
| oxlint | 0 warnings, 0 errors | 0 warnings, 0 errors |
| `npm run build` | passes | passes |
| Vitest | 1600 passed, 1 skipped | 1695 passed, 1 skipped |
| Playwright | 25 passed | 28 passed |

New tests of 7b:
- `test/build-held.test.ts` (new): every case of G1's table, each with the SHA-256 of every file before and after.
- `test/core-chart.test.ts`: the ticks, the steps refused, the labels that never meet, the axis names, the legend's names,
  the marks and their words.
- `test/display-name.test.ts`: the title template, its empty fields, several systems, a job in any folder of its system.
- `test/export.test.ts`: the page's ticks in a figure, the σ sentence, the marks' sentence, the HTML page's band.
- `test/wham.test.ts`: the poor stretches on the fixture and on constructed counts, the two thresholds, and **every overlap
  and peak of the fixture as before**.
- `test/build-windows.test.ts`: the predicted curves' shared areas equal the table's overlaps.
- `test/cards.test.ts`, `test/decypher-export.test.ts`: which results one graph takes, on the page and in its exports.
- Playwright: the exported HTML page beside the page it came from (`e2e/export-html.spec.ts`), the WHAM result's two
  charts under one pointer, the overlap card opened and closed, and one graph of unlike results
  (`e2e/compare-kinds.spec.ts`): the page draws the first alone, and neither the HTML nor the PDF draws them together.

One older Playwright test, "two RDFs of the vault" (`e2e/decypher.spec.ts`), failed once when it ran at the same time as
the unit tests. Alone it passed 3 of 3, and the whole suite passed again after it. It waits for a structure to load, so
a busy machine can make it fail; it is not changed here.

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
| G1: progress with a stopped system, and systems, light and dark, 1024 and 1280 px, no console errors | passed |
| R3: every chart of the table in section 4 that the fixtures can make, and compare's one graph, the same | passed |
| R3c: an SVG, PDF, PNG and HTML export of the RDF, AWH and WHAM results, looked at beside the page | passed |
| R4a: the WHAM result whole, and with windows 2 and 3 left out; the threshold fields typed (a decimal comma, a number out of range, a word) | passed |
| R4b: the card with the walkers' distances and with 0.40–1.10 nm, small and open; Esc closes it | passed |
| G1 on your own systems, with qq | **not run** (needs your machine and the cluster) |
| R3 and R4 on your own results, with a real gmx | **not run** (needs your machine) |
| The review's fixes: an RDF, the WHAM result and compare's one graph, light and dark, 1024 and 1280 px; the SVGs at 85 mm; the HTML page from disk; no console errors | passed |
| A chart sent to a real Matrix vault | **not run**; nothing about sending changed |

## 7. Writes and programs (as the README now says)

| What | Where or what | New in 7a |
|---|---|---|
| The overview | reads names under the base folder's `solutions/` or another root inside the allowed folders (at most 50,000 folders and 2,000 systems), each system's `build.json` and set-up's run records (files of at most 4 MB); writes nothing | yes |
| The check's report | `<base>/logs/check_<YYYYMMDD_HHMM>.log`, created exclusively, `_2`, `_3` when taken; a `logs` that is a link or a file is refused before any run input is read | yes |
| The check's program | the configured `gmx dump -s <run input>`, in the run input's folder, never through a shell, stopped at `natoms`, four at a time, at most 2,000 in one check, one check at a time | the program is not new (set-up's input check runs it); starting it from the overview is |
| The grid | the plan's `only`, in the browser's draft and a saved build plan (`~/.gmx-cypher/builds/<name>.json`), as before | no new place |
| Batch from the overview | nothing until *run*; then batch's jobs, as before | no |

7b writes nowhere new and starts no new program, nor an old one with other arguments. It writes less: *continue* stops
before its first step where it would have replaced a run input, start frame or mdp file beside a cluster job, and *submit
them for me* leaves such a folder out. The browser keeps one new entry, `gmx-cypher-charts`: the tick steps, the title
template and the two thresholds.

7c's first half writes nowhere new. It starts `gmx dump -s <run input>`, the program and arguments set-up already uses, in two more places: the
free-energy card and compare, and a result page once a correction is chosen. That happens only for a record from before batch 7c, inside the allowed folders, and only
while the run input is still the file the job read. `gmx-cypher-charts` in the browser also keeps the umbrella PMF's range; a saved view keeps
the correction, the formula as text, the zero and the typed temperatures.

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
| A **note that wraps** | It is one line, and runs out of a narrow figure. gmx-cypher says it shorter (T318). |
| A **title that fits** a narrow figure | It is 24 px at every width, and cut: at 85 mm, "PMF – UMB…". |
| More than **16 names** in the legend | It stops at 16 curves and doesn't say so. |
| **Rows of words below a figure**, over its whole width (7c) | Only the legend's lines wrap, and at the plot's right or inside it they take the plot's room. gmx-cypher adds the rows itself (T335). |
| **∫** and other characters in the PDF (7c) | The writer prints "?" for them. gmx-cypher writes *integral* (T333). |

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

7b, `git log --oneline 0ae3c65..d6afa57`, then this report's commit:

```
d6afa57 Batch 7b review: its findings, each fixed with a test or recorded
ae97c27 Batch 7b: README: continue, charts, WHAM's marks, the predicted overlap, exports
21df704 R4b: the predicted overlap as a picture, small and open
c4a1d77 R4a: the WHAM result marks where its sampling is poor, on one x axis
a4e1a3f R3b: job names and file-name fields find the system from any of its folders
832afc3 R3c: exports take the page's ticks, and an error band is a note, not two lines
b53d3db R3b: a title finds the saccharide from any folder of the system
42aa579 R3b: titles from a template, axis names on their axes, the shortest legend names
7a3c319 R3a: about twice as many ticks, light lines between them, a step per unit
f350b89 G1: continue stops, with nothing written, where a cluster job already ran
4c4be24 7b start: your answers as T300-T303
06b4c74 7b start: the task, the baseline, and the plan checked against the code
```

`git diff --stat 0ae3c65..d6afa57`, without `docs/img/`:

```
 README.md                     |  47 ++++++++++----
 docs/batch-7-report.md        | 143 ++++++++++++++++++++++++++++++++++++++++++-
 docs/batch-7b.md              | 199 ++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++
 docs/decisions.md             |  20 ++++++
 docs/design-contract.md       |  25 +++++++-
 docs/roadmap.md               |  15 ++---
 e2e/compare-kinds.spec.ts     |  24 ++++++++
 e2e/decypher.spec.ts          |   3 +-
 e2e/export-html.spec.ts       |  58 ++++++++++++++++++
 e2e/symbuilder.spec.ts        |  11 ++++
 e2e/umbrella.spec.ts          |  17 ++++++
 server/api.ts                 |   5 +-
 server/build-report.ts        |   2 +-
 server/build-run.ts           |  88 +++++++++++++++++++++++----
 server/runs.ts                |   6 +-
 src/App.tsx                   |   2 +-
 src/core/Chart.tsx            | 112 ++++++++++++++++++++++------------
 src/core/browserPrefs.ts      |  18 ++++++
 src/core/cards.ts             |   7 +++
 src/core/chartPrefs.ts        |  17 ++++++
 src/core/chartState.ts        |   9 +--
 src/core/contract.ts          |   2 +-
 src/core/export.ts            |  62 ++++++++++++-------
 src/core/exportPrefs.ts       |  17 +-----
 src/core/index.ts             |   4 +-
 src/core/kit.ts               | 230 ++++++++++++++++++++++++++++++++++++++++++++++++++++-----------------
 src/core/theme.ts             |   3 +-
 src/decypher/Decypher.tsx     |  93 ++++++++++++++++------------
 src/decypher/export.ts        |  23 +++++--
 src/decypher/panels.tsx       |  13 ++--
 src/decypher/sources.ts       |  17 ++++--
 src/jobs.ts                   |   9 ++-
 src/lib/build/retry.ts        |   7 +++
 src/lib/build/windows.ts      |  36 +++++++----
 src/lib/displayName.ts        |  56 ++++++++++++++++-
 src/lib/wham.ts               |  72 +++++++++++++++++++---
 src/roles.json                |   2 +-
 src/views/ChartSettings.tsx   |  39 ++++++++++++
 src/views/ExportSettings.tsx  |  12 +++-
 src/views/Progress.tsx        |   5 +-
 src/views/Result.tsx          |  73 ++++++++++++----------
 src/views/Settings.tsx        |   3 +
 src/views/Systems.tsx         |   2 +-
 src/views/Windows.tsx         |  56 ++++++++++++++---
 test/build-held.test.ts       | 239 ++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++
 test/build-windows.test.ts    |  45 +++++++++++++-
 test/cards.test.ts            |   7 ++-
 test/contract.test.ts         |   5 ++
 test/core-chart.test.ts       | 187 +++++++++++++++++++++++++++++++++++++++++++++++++++++++-
 test/core.test.ts             |   2 +-
 test/decypher-export.test.ts  |  11 ++++
 test/decypher-morph.test.ts   |   3 +
 test/display-name.test.ts     |  45 +++++++++++++-
 test/export.test.ts           |  89 ++++++++++++++++++++++++---
 test/fake-gmx-build.mjs       |   2 +
 test/graph-settings.test.ts   |  12 ++++
 test/symbuilder-views.test.ts |  15 +++++
 test/wham-run.test.ts         |  16 ++++-
 test/wham.test.ts             |  74 ++++++++++++++++++++--
 59 files changed, 2083 insertions(+), 333 deletions(-)
```

`matrix/` is unchanged in 7b too: the-matrix, at `7ae82be`, shows no change under `matrix/`, and
`scripts/matrix-pinned.mjs` passed at every commit.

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

## 12. The review of 7b

A fresh-context reviewer read 7b's diff, the code around it and the documents. It compared the old code with the new on 69
`.xvg` files, the WHAM fixture and 1002 sets of windows: **no number changed**. It found 13 points. Each fix has a test that
failed first.

| # | Finding | What was done |
|---|---|---|
| 1 | The page refuses to draw an RDF with an RMSF on one graph, but SVG, PDF, PNG and HTML drew them together. (Older than 7b.) | Fixed: one rule (`likeOf`) for the page, the dialog and every export (T318). |
| 2 | Two saccharides' runs were "run a" and "run b" in the legend, under a title that no longer named the saccharide. | Fixed: what the title leaves out is always in the legend (T317). The folder's method is still named only when needed: see below. |
| 3 | A result outside the project got a title from any folders, such as "RDF – me/projects", also in the HTML file. | Fixed: it keeps its own title (T317). |
| 4 | A system with a start frame rebuilt from its neighbour's could never be continued after its windows had run. | Fixed (T319). |
| 5 | The sentences about σ and the marks were cut in a narrow figure, and σ's was missing without a title. | Fixed: said shorter (T318). |
| 6 | A step set for kJ/mol missed axes written kJ mol^{-1}. | Fixed. |
| 7 | A queued job of another base folder's system with the same name stops *continue*, and a `.DS_Store` did as well. | Hidden files and unfinished copies: fixed. The job still stops it, but the line now names its folder; recorded for session 8 (T319). |
| 8 | A folder submitted a moment ago could be submitted again before the cluster tab reads qq. | Recorded. By qq's manual, `qq submit` puts its `.qqinfo` file into the folder at once, and that file already stops it. Not tried on a cluster. |
| 9 | An axis of one point had ticks outside its plot. | Fixed: its own tick. |
| 10 | The HTML page didn't say why a set step isn't used, kept room for peak labels a chart doesn't have, and ignored a typed heading in the chart's title. | Fixed; the README now says where the HTML page differs from compare. |
| 11 | Two groups under one label had one name in the legend. | Fixed: "polar (SOL)", "polar (NA)". |
| 12 | With the threshold at 0, a predicted overlap of 0 wasn't low, though a WHAM result's was. Also named: the CSV has no marks; curves hidden on a page come back in its exports; the figure's legend stops at 16 curves. | The threshold: fixed. The CSV is as in section 4's table, hidden curves are meant to come back, and the legend is in section 8. |
| 13 | Cases without a test. | Closed by the tests above. |

**Your choice, not urgent.** When two results differ in their folder method (hmr, hmr+fast+6) *and* in something else, the
legend names only what tells them apart (T274), so the method may be in neither the title nor the legend. Naming it always
is a one-line change in `legendNames`.

## 13. Hand-over to sessions 2 and 4

**The pure functions.** Plain data in and out; those of `kit.ts` are fields of `kit`, since the HTML export carries that file's text.

| Function | File | Arguments | Returns |
|---|---|---|---|
| `niceTicks` | `src/core/kit.ts` | `min, max, count, {step?, whole?}` | `{ticks, minor, step, decimals}`: steps of 1, 2, 2.5 or 5 × 10ⁿ, or the one given |
| `axisOf` | `src/core/kit.ts` | `min, max, px, {per, label, whole, steps?, room}`; `kit.X_AXIS` and `kit.Y_AXIS` give `per` and `room` | the same, with `every` (each n-th label is written), `shown` (the labelled ticks) and `refused` (why a set step isn't used, or null) |
| `unitOf` | `src/core/kit.ts` | an axis label | its unit: "ξ (nm)" → "nm" |
| `legendNames` | `src/core/kit.ts` | `{name, label?, source?, place?}[]` | a name per curve, the fewest fields that tell them apart; none for one curve |
| `likeOf` | `src/core/cards.ts` | `focus, all` | `{plotted, refused: {a, why}[]}`: what one graph draws with `focus` |
| `chartTitle` | `src/lib/displayName.ts` | `template, places[], today` | the title; `today` when a result has no place in the project (T317) |
| `placeOf` | `src/lib/displayName.ts` | `{kind, cwd}, naming \| null` | `Place {analysis, by, project, method, column, sequence, run}`, as the folders write them |
| `overlapNotes` | `src/lib/wham.ts` | `pairs, limit` | `{low, text}[]`, one line per low pair, or the one line that says how low the overlaps go |
| `poorIntervals` | `src/lib/wham.ts` | `histograms, centres, gmx's empty bins, {overlap, share}` | `{intervals, low, empty, poor}`; an `Interval` is `{from, to, word, more?, bins?, quiet?}` |
| `poorNote` | `src/lib/wham.ts` | `intervals` | the sentence for formats without marks, or undefined |
| `pairBand` | `src/lib/wham.ts` | `a, b, least?` | `{from, to}`: the middle half between two centres |
| `predictedCurves` | `src/lib/build/windows.ts` | `windows, temperature` | `{n, at, x, y}[]`, each window's Gaussian on one grid |
| `predictedLow` | `src/lib/build/windows.ts` | `windows, temperature, limit?` | `Interval[]`, one per low pair |

A chart takes marked stretches as `bands: Interval[]` (`SeriesChart`, `kit.chart`, `graphData`, `resultAnalysis`), so
session 2's window over which a minimum or an area is taken could use them with `quiet`. `Twins` in `src/core/Chart.tsx` makes the
charts inside it share their pointer and left edge. `ChartPicture` draws a small chart that takes no pointer.

**The settings**, kept in this browser (`gmx-cypher-charts`, `src/core/chartPrefs.ts`):

| Setting | Where | Default |
|---|---|---|
| A tick step for nm, deg, ps and kJ/mol | settings → charts | auto |
| Low overlap, below | settings → charts | 0.05 |
| Poor bin, below a share of the mean count | settings → charts | 0.5 % |
| The title's template | settings → export | `{analysis} – {column}/{sequence}` |

**What SVG, PDF and PNG can't show** is in section 8: the error band, the marked stretches, no legend for one curve, the
light lines, names centred on their axes, the title in its own case, the y labels' decimals.

**For session 2** (`src/lib/pmf.ts`, PMF numbers):
- Which points count for a WHAM profile's minimum and area is still open. On the fixture the lowest point, −9.44 kJ/mol at
  0.789 nm, rests on one sample. `poorIntervals` already knows which bins those are; nothing in 7b changes the number.
- An AWH and a WHAM result of one system share the title "PMF – o111/MMMMMMMM", and `legendNames` names their curves
  "AWH" and "umbrella" by `Place.by`. A new way to compute a PMF needs only its line in `ANALYSIS` (`src/lib/displayName.ts`).
- With both charts under one pointer, both readouts show at once.

**For later sessions:**
- Compare's list of sources and its *structure of* menu still say "rdf_nvt (2)" where the graph says "o111/MMMMMMMM".
- Other readers of the project's path pattern (`server/overview.ts`, `src/lib/batch.ts`, `src/lib/landing.ts`, the send
  window) still read the last folders of a path, not the system's (T312 and T314 changed names only). A result in `9.us` or
  `7.awh` may be offered the wrong row there.
- Walkers turned on after windows ran: *continue* now stops instead of preparing every window again. A way to add them then is session 8's.
- A queued job of a system with the same path in another base folder stops *continue* (T319): the cluster and your computer
  write the beginning of a path differently. Session 8 could learn which beginnings are the same.
- A job queued since the cluster tab last read qq, in a folder still without files, is not seen by *continue*.

## 14. 7c, first half: the start and the items

The task is [`batch-7c-1.md`](batch-7c-1.md). Started from gmx-cypher `cc79ebd` on `cypher-batch-7`, with the-matrix at `7ae82be`.

### Baseline

The same cloud container as 7b's, without a real `gmx`, qq or the cluster.

| Check | Result |
|---|---|
| `scripts/matrix-pinned.mjs` | passes, `matrix/` unchanged |
| `npx oxlint` | 0 warnings, 0 errors |
| `npm run build` | passes |
| Vitest | 1695 passed, 1 skipped (needs a real `gmx`) |
| Playwright | 28 passed (1.56.1, through a scratch config outside the repository) |

### The plan checked against the code

**Holds.** `quantityOf` and `unlike` (`src/core/cards.ts:29`, `:38`), `awhUnits` in the record (`src/lib/record.ts:57`), `awhAxis`
(`src/lib/awh.ts:156`), `pmfNumbers` (`src/lib/build/pmf.ts:31`), `FoundPmf` (`src/lib/build/overview.ts:16`); in the Matrix
`correctCurve`, `wellArea` and `runStats` (`pmf.ts:79`, `:90`, `:99`) and `ENTROPY` and `transformXY` (`seq.ts:572`, `:598`).
`src/lib/correct.ts` doesn't exist. The four mock-ups `mock-r5-methods-*` are there. AWH and WHAM are still refused on one
graph, for the two reasons the plan gives: the x label and the y unit.

**Reference values.** A separate script, without gmx-cypher's code, gives every number of the task's section 1 to its last digit.

**Moved.** `whamArgv` is at `src/lib/wham.ts:195` (the plan says 141), `awhUnits` in `server/runs.ts` at 265 and 276 (261).

**New since the plan, and useful** (7b): `poorIntervals` and `centresUsed` (`src/lib/wham.ts:87`, `:282`) already know the windows' centres
and the poor bins; `unitOf` reads both kJ/mol spellings; `Place.by` names the method in a legend; `likeOf` is the one rule
for what a graph draws, on the page and in its exports; a chart takes marked stretches as `bands`.

**No longer fits, or was not in the plan:**

1. **An AWH result doesn't know its temperature or its `dim`.** Its record holds neither. WHAM's holds its temperature (`-temp`), but not
   `dim`; the distance's `dim` decides between +2kT ln r and +kT ln r. gmx-cypher already reads the run input with `gmx dump` when
   the job starts, so new records can keep both. Finished results need them from somewhere (question 5).
2. **Two places would show two numbers for one PMF.** The summary always applies +2kT ln r (T229); corrections are off by default on result pages and
   in compare (T279); neither names the overview's card. The fixture's AWH PMF is −5.653 kJ/mol with the correction, and −0.913 with
   the tail at zero alone. As written, its minimum and area are both 0 by construction (question 6).
3. **Multiwalker AWH is only "AWH"** to the title and the legend (`ANALYSIS.awh`, `src/lib/displayName.ts:72`). R5a must read it from the folder (`9.multiwalker`).
4. **The overview reads only records today.** The card also has to read the PMF files, each checked against its record's SHA-256, as the
   summary does. It writes nothing.
5. **A dropped file must be `.xvg`.** `.dat` and `.txt`, which other programs write, are refused by name (`WANTED`, `src/decypher/Decypher.tsx:51`), so
   question 4's file needs that too.
6. **`seq.ts` brings more of the Matrix with it** (scripts and storage). `correct.ts` may import it, as the task allows; `correctCurve`, `wellArea` and `runStats` in
   `pmf.ts` are enough for what R5b needs, and `pmf.ts` imports one type only.

**A minimum on the edge.** Between the windows' centres, both methods' lowest points on the fixture are the first point of the range.
That is where the range was cut, not a well. The card should say "at the edge of the range" there.

### What the choices of question 1 do to the fixture's umbrella PMF

At 300 K, +2kT ln r, the tail at zero:

| | Points | Minimum (kJ/mol) | At (nm) | Area (kJ mol⁻¹ nm) |
|---|---|---|---|---|
| a. The whole profile (today) | 200, 0.257–0.795 nm | −5.760 | 0.2763 | −0.7671 |
| b. Between the windows' centres, 0.30–0.70 nm | 148 | −2.142 | 0.3006 | −0.0941 |
| c. The whole profile without its 10 empty bins | 190, 0.257–0.789 nm | −4.484 | 0.2763 | −0.2585 |

Your answers are T320–T325. For question 1 you chose the range between the centres, but starting at 0.25 nm as AWH does, and
changeable. On the fixture's umbrella PMF that gives 164 points, 0.257–0.697 nm, a minimum of −4.325 kJ/mol at 0.2763 nm and an area of
−0.1798.

### The items

| Item | Status | Commit | Code lines (src, server) | Test lines (test, e2e) | Tests passing after it | Decisions |
|---|---|---|---|---|---|---|
| The start | done | `5e441db`, `271e977` | 0 | 0 | 1695, 1 skipped | T320–T325 |
| R5a AWH, multiwalker AWH and umbrella on one graph; the card | done, in three parts you chose; about a third over the 450 lines estimated | `bf87d5e`, `9d141ec`, `003f085`, `0064873`, `04b00a6` | +782 −173 | +697 −26 | 1736, 1 skipped | T284, T326–T329 |
| R5b Corrections and your formula | done; sample 6 has not come, so the suggestion rests on the fixture's run input and on constructed ones | `e6e52f6` | +279 −71 | +234 −15 | 1803, 1 skipped | T279, T280, T330–T332 |
| R5c The integral; the band from repeats | done; the band is on no page until sample 4 | `c872f66` | +47 −24 | +85 −8 | 1812, 1 skipped | T281, T282, T333, T334 |
| The review's findings | done: all 15 fixed, and 6 of 8 remarks; one is kept and said, one is the Matrix's (section 15) | `8ae312a` | +194 −113 | +198 −27 | 1829, 1 skipped | T335–T338 |

- **R5a.** In symbuilder · *overview*, *free energy* opens a system's card: the newest PMF of each method with its temperature,
  range, minimum, area and band. *One graph in compare* draws the ones you chose together, with four zeros, three choices of
  points and one PMF's difference from the others. A dropped file can be called a PMF.
- **R5b.** *None*, *+2kT ln r*, *+kT ln r* or *your formula*, in compare and on every AWH and WHAM result. Both start with
  none and suggest one from the pull coordinate. The summary now has the correction its card starts with.
- **R5c.** Two vertical lines on the graph give ∫PMF dr between them for each curve.

### Found on the way, and fixed

- **Part 1 of R5a was committed before its whole Playwright run had ended.** One expected number was old; it was fixed in a commit of its own (`9d141ec`).
- **A narrow figure lost the correction, the zero or the range** (R5a, in the commits you had me push): at 85 mm the line under
  the title was cut, and without a title it ran out of the figure. `04b00a6` put it
  under the legend, which broke the plot with the legend at the right or inside it; it now stands below the figure (`8ae312a`, section 15).
- **The PDF printed "?" for ∫**, a character the Matrix's PDF writer doesn't have. Figures say *integral*.

### Numbers that changed for results you already have

At 300 K on the test set, in kJ/mol, nm and kJ mol⁻¹ nm:

| Where | Before | Now | Why |
|---|---|---|---|
| The summary's umbrella PMF | −5.760 at 0.276, area −0.767 (200 points, 0.257–0.795 nm) | −4.325 at 0.276, area −0.180 (164 points, 0.257–0.697 nm) | the points that count (T320) |
| The summary's AWH PMF, when walker 1's mdout was missing | read at 310.15 K: −5.81 | read at the run input's 300 K: −5.65 | the temperature comes from the record (T324) |
| The summary, for a pull that isn't a distance in space | +2kT ln r | no correction, the tail at zero; both named | your answer (T331). With `dim` 1 1 0 the test set's umbrella PMF goes from −4.325 at 0.276 to −1.524 at 0.689 |

AWH's numbers for a distance in space, every result page before a correction is chosen, and a compare view saved before batch
7c are as they were.

### Tests and checks

| | Baseline (`cc79ebd`) | After 7c's first half |
|---|---|---|
| oxlint | 0 warnings, 0 errors | 0 warnings, 0 errors |
| `npm run build` | passes | passes |
| Vitest | 1695 passed, 1 skipped | 1837 passed, 1 skipped |
| Playwright | 28 passed | 33 passed |

Each commit was checked on its own in a scratch worktree (lint, build, Vitest). New files: `test/correct.test.ts`,
`test/free-energy.test.ts`, `test/pmf-graph.test.ts`, `test/pmf-result.test.ts` and `e2e/free-energy.spec.ts`. The plan names
`test/awh.test.ts` for the bands and integrals; they are in `test/correct.test.ts`, beside the module they test. The expected numbers come
from separate Python scripts that share no code with gmx-cypher.

| Manual check in Chromium | Result |
|---|---|
| The card with one, two and three methods | passed |
| The fixture pair on one graph: as written, minimum at 0, tail at 0; none, +2kT ln r, +kT ln r, `y - 2.5`; with an integral | passed |
| An HTML export and a PDF of the graph: each says the correction, the zero and the range | passed, after the ∫ was changed |
| AWH's and WHAM's result pages, none and +2kT ln r | passed |
| After the review: figures at 85, 114 and 174 mm with the legend below, at the right and inside; a graph with an integral; an AWH page; a dropped file of 130,000 points; a result page whose file is gone | passed |
| The above in light and dark, 1280 and 1024 px; no console errors; nothing wider than the window | passed; not every picture was opened, and the console and the width were checked by the script |
| A real `gmx dump -s` on an older result's run input | **not run** (needs your machine) |
| Your own AWH, multiwalker and umbrella results | **not run** (needs your machine) |
| A view saved to and opened from a real Matrix vault | **not run** |

**Size.** R5a took 609 lines net against the 450 estimated, which you allowed in three commits. R5b took 208 of 220, R5c 23 of 150. The
review's fixes add 81.

## 15. The review of 7c's first half

A fresh-context reviewer read `cc79ebd..c872f66`, told to look first for a number whose range, grid, temperature or correction isn't said,
and for a way past the formula's parser. They computed the minima, areas, integrals and differences again in separate Python: **all agreed with the
code**. About 90 hand-made attacks and 200,000 random strings gave no way past the parser, and 6,000 random formulas gave Python's
numbers. They found 15 defects. Each fix has a test that failed first.

| # | Finding | What was done |
|---|---|---|
| 1 | An AWH or WHAM result page went blank when a PMF file was gone or empty. New in R5b, never pushed. | Fixed: the page stays, the file is named, the other frames are drawn (T336). |
| 2 | With the legend at the right, a figure at 85 or 114 mm was drawn mirrored or crushed. From `04b00a6`, never pushed. | Fixed: the words stand below the figure (T335). At 85 mm the Matrix leaves a legend at the right only 51 px of plot, with or without words. |
| 3 | `nan` and `inf` counted as 0 in the card, compare and the result pages, but were left out of the summary: −8.31 and −4.34 kJ/mol for one PMF. | Fixed: left out and counted everywhere (T336). |
| 4 | An AWH file with more columns (`-more`) lost its correction, zero and range in compare, though the view said +2kT ln r. | Fixed: the PMF is drawn as asked, the other columns are named. |
| 5 | An HTML page held this machine's folder when a run input was gone. | Fixed, also in SVG, PDF and PNG, and for folders with a space in their name. |
| 6 | A long formula or number was still cut in a narrow figure. | Fixed: broken where the row ends. |
| 7 | A figure without a correction named no temperature, and no figure each PMF's range. | Fixed (T335). |
| 8 | The sentence said "over its own range" for numbers over the shared range, when the other PMF was left out. | Fixed. |
| 9 | An older record's page said "reading its run input…" though nothing was being read. | Fixed: it says that this happens once a correction is chosen. |
| 10 | With several AWH biases, the numbers were one bias's and didn't say whose. | Fixed: each bias's last frame, by name. |
| 11 | A dropped file from the largest x to the smallest had a positive area. | Fixed: it is sorted. |
| 12 | Two dropped files given one name couldn't be told apart, and a mark moved between their differences. | Fixed: their files' names are added. |
| 13 | A dropped file of 130,000 points called a PMF stopped the page. | Fixed. *Each result* had the same fault from before this batch: fixed too. |
| 14 | The summary wrote nm for any coordinate, and the walkers' table didn't say when a minimum is at the edge. | Fixed. |
| 15 | The README promised more of a result page's figures than they say. | The README says what they do say. |

Of the remarks, these were fixed: one frame a formula leaves empty no longer keeps the whole AWH page as written; a sentence without a range has no
empty one; the tail's range is that of the points a formula leaves; a range that holds no points is named; `min(y, 2,5)` is
refused (T337); another system's graph starts without the last one's lines (T338). Kept, and written into T336: an area or an integral runs straight across
points a formula leaves out; the page says how many there are. The Matrix's: its PDF writer prints "?" for characters it doesn't have, also in a method's name.

**Not reviewed:** a real `gmx`, use by keyboard or screen reader beyond the automatic check, and the PNG's pixels.

## 16. Hand-over to sessions 3 and 5

**The pure functions of `src/lib/correct.ts`.** They import only the Matrix's `pmf.ts` (`BOLTZMANN`, `correctCurve`, `runStats`, `wellArea`), so
session 5 can take the file as it is. A `Curve` is `{x: number[], y: number[]}`, x rising; energies in kJ/mol, temperatures in kelvin.

| Function | Arguments | Returns |
|---|---|---|
| `cleanRange` | a stored range, anything | `{from, to}`: from 0 nm or more, `to` null for the last window's centre; `PMF_RANGE` is the default, 0.25 to null |
| `umbrellaRange` | the windows' centres, the unit, the range set | `{from, to, said}`: which points count, and that in words |
| `within` | a curve, `{from, to}` | its points in that range, both ends in; one without a number left out |
| `corrected` | a curve, `none`, `2kT` or `kT`, the temperature | the Matrix's `correctCurve` with f 2 or 1, so with the tail at zero |
| `parseFormula` | the text typed | `{text, tree}` or `{error}` in words; the tree holds numbers, `x y kT T` and whitelisted operators and functions |
| `needsTemp` | a correction or a formula | whether it changes with the temperature |
| `uncentred` | a curve, a correction or a formula, the temperature | the term added, or what the formula gives, on the file's own zero; points where a formula gives no number left out |
| `zeroOf` | a curve, `written`, `minimum`, `tail` or `line`, the range for the tail, the line's x | what to take off, or `{error}` |
| `shifted` | a curve, a number | the curve less that number |
| `numbersOf` | a curve, the unit | `{min, at, edge, area, points, from, to}`, or `{error}` for fewer than four points |
| `leftOut` | a count, why | "3 points left out: …", in a list; nothing for 0 |
| `sharedRange` | ranges | the one all of them have, or null |
| `valueAt` | a curve, x | y, straight between points; null outside them |
| `differenceOf` | the reference, the other, a range | `{curve, mean, rms, max, at}`: the other minus the reference, on the reference's points; or `{error}` |
| `integral` | a curve, two x, the unit | ∫ y dx in kJ/mol × the unit, or `{error}`; the order of the two doesn't matter |
| `bandOf` | repeats, already on one zero | `{curve, sd, said}`: mean and sample standard deviation on the first one's points; or `{error}` |
| `rangeText` | a range, the unit | "0.257–0.697 nm" |

**The rules, in words the Matrix can copy:**

1. *Which points count.* An AWH PMF: all of them. An umbrella PMF: from 0.25 nm to the last window's centre, both changeable in one
   setting; without centres, to the profile's end; a coordinate that isn't in nm: between its first and last window's centre. The minimum,
   the area, the zero and the integral use these points, whatever is drawn (T320). A point for which the file has no number is left out and counted, never 0 (T336).
2. *The correction.* None; +2kT ln r for a distance in space (`dim` 1 1 1); +kT ln r for a distance in a plane (two of the three); or a formula. A distance
   along one axis, an angle or any other geometry has none. Suggested, never put on silently, except in the card and the summary, which start with +2kT ln r
   for a distance in space and say so (T279, T325, T331). kT = 0.008314463 kJ mol⁻¹ K⁻¹ × T. A point at r ≤ 0 is left as it is.
3. *The temperature.* From the job's own run input or WHAM's `-temp`; for an older record, `gmx dump -s` on the run input it names; else typed. It is never
   assumed: a PMF without one is left out until you type it, when the correction needs it (T324).
4. *The zero.* As written; each one's minimum at 0; the tail at 0, the mean of the last tenth of the points (at least one), on a graph of several those in the range
   they all share; or equal at a line. A graph starts with the minimum without a correction, the tail with one, and what a formula itself gives with a formula (T321, T330).
5. *The shared range.* From the largest first point to the smallest last one, of the points that count and that a formula leaves (T322, T336).
6. *A difference.* The others minus one, on its own points in the shared range, the others straight between their points; its RMS and largest value once the mean difference is taken out (T328).
7. *The area* is the Matrix's `wellArea`: only what lies below zero. *∫ from a to b* is all of it, between two lines (T282, T333).
8. *Bands.* WHAM's is named *bootstrap*. One from repeats is their mean ± a sample's standard deviation and never called bootstrap. One run has none (T281, T334).
9. *Words.* The names are AWH, multiwalker AWH and umbrella. Every number stands with its range, temperature and correction, in every export too; the temperature also
   without a correction (T335).

**The reference values**, as `test/correct.test.ts` holds them. `awh_t20.xvg` (115 points, 0.3000–0.8000 nm) and `profile.xvg` (its 164 points from 0.2574 to 0.6974 nm), at 300 K, each number
over its method's own range:

| Correction | Zero | AWH: minimum, at, area | Umbrella: minimum, at, area |
|---|---|---|---|
| none | tail at 0, its own | −0.9133, 0.3000, −0.0243 | −1.5238, 0.6893, −0.0139 |
| +2kT ln r | tail at 0, its own | −5.6527, 0.3000, −0.9671 | −4.3247, 0.2763, −0.1798 |
| +2kT ln r | tail at 0, over the shared 0.3000–0.6974 nm | −4.9736, 0.3000, −0.6789 | −4.3296, 0.2763, −0.1809 |
| +2kT ln r | equal at 0.5 nm | −3.4897, 0.3000, −0.2523 | −3.1426, 0.2763, −0.0461 |
| +kT ln r | tail at 0, its own | −3.2830, 0.3000, −0.4915 | −2.0891, 0.2763, −0.0355 |
| +kT ln r | tail at 0, over the shared range | −2.9431, 0.3000, −0.3475 | −2.0889, 0.2763, −0.0355 |
| `y - 2.5` | as the formula gives it | −2.5000, 0.3000, −0.8092 | −9.7899, 0.6893, −2.8364 |

Over the shared range alone (91 and 148 points), +2kT ln r, the tail at 0: AWH −4.9736, 0.3000, −0.6789; umbrella −2.1420, 0.3006, −0.0941. Umbrella minus AWH there, with
+2kT ln r: RMS 1.5644, largest 3.7033 at 0.3614 nm, mean 1.7837. ∫ from 0.5 to 0.6 nm, +2kT ln r, the tail at 0 over the shared range: AWH −0.1067, umbrella −0.0027; from 0.35
to 0.65 nm: −0.4779 and 0.0151; as written, 0.5 to 0.6 nm: 0.0890 and −0.4744.

**For session 3** (R6 and closing batch 7):
- `oneGraph` (`src/decypher/pmfGraph.ts`) is where compare's graph decides what it draws and says; R6's matrix needs nothing of it. A quantity other than a PMF goes through `likeOf` as before.
- A figure takes rows below it as `also`, and `said` for the sentence that must never be cut. `figureScene` and `figureFiles` (`src/core/export.ts`) draw them; use these, not the Matrix's `renderExport` and `renderBatch`, which don't.
- Compare's `kit.ts` keeps `gaps` on a curve: the rows where its file has no number. Only PMFs use it; every other quantity still has 0 there, as before this batch.
- Still open from session 1: whether the folder's method is always named in legends (section 12).

**For session 5** (the Matrix):
- The Matrix's PDF writer prints "?" for characters outside Latin-1, except Greek ones and a few it replaces. ∫ is one of them.
- `correctCurve` puts the tail at zero as it corrects. For another zero, the term has to be added without that: `uncentred`.
- The Matrix's own page corrects at 310.15 K when it knows no temperature. gmx-cypher asks instead.

**Samples still waiting:** sample 4, two repeats of one system (the band from repeats), and sample 6, the `pull-coord` lines of one of your run inputs (which correction your systems get suggested). Also useful: one record of yours from
before batch 7c with its run input, to try `gmx dump -s` on.

## 17. 7c, second half: the start and the items

The task is [`batch-7c-2.md`](batch-7c-2.md). Started from gmx-cypher `a065c21` on `cypher-batch-7`, with the-matrix at `7ae82be`.

### Baseline

The same cloud container as before, without a real `gmx`, qq or the cluster.

| Check | Result |
|---|---|
| `scripts/matrix-pinned.mjs` | passes, `matrix/` unchanged |
| `npx oxlint` | 0 warnings, 0 errors |
| `npm run build` | passes |
| Vitest | 1837 passed, 1 skipped (needs a real `gmx`) |
| Playwright | 33 passed (1.56.1, through a scratch config outside the repository) |

**Samples 5 and 7 were not attached at the start.** The matrix was first built and tested on your two Methionine RDFs from the fixtures. You sent
sample 5 and the end of a finished `.log` during R6c; the end of a `.log` that was cut short is still missing.

### The plan checked against the code

**Holds.** `peakOf` and `shellOf` give the values the RDF charts show (`src/decypher/parse.ts:45` and `:39`, a line lower than the task says).
`SceneState.ring` rings atoms by their GROMACS number. `refLabels` in the kit already tells two references of one name apart (T290). `server/decypher.ts`
lists only RDFs from the vault. `portableRecord` (`src/lib/space.ts:115`) keeps only `tpr` and `pull` of a window. `overviewTemplateProblem`
(`src/lib/build/overview.ts:141`) has both sentences L2 needs. `test/vault-read.test.ts` holds the schema number in lines 35, 62, 63 and 84.

**Reference values.** A separate script, without gmx-cypher's code, computed both peaks of all 26 cells from the two `.xvg` files; the tests hold them.

**No longer fits, or was not in the plan.** None of these five changes an answer of yours or a number you have used.

1. **T285 doesn't say at which r the coordination number is read.** `gmx rdf -cn` writes n(r), a curve, and a cell shows one number. The first plan was
   to read it where the first shell ends; the finding below shows that this r isn't sound with wide bins. You chose one r
   you type, the same for every cell (T344). None of the RDFs you gave was made with `-cn`.
2. **Neither of your two references has an N or O atom:** one is a methyl group's hydrogens, the other the sulfur. `gmx hbond` counts only N and O as donors and
   acceptors unless `-de` and `-ae` say otherwise, so the H-bond runs of those 26 cells would find none. A cell says so before it offers the batch.
3. **A batch is one command with one pair of groups over many trajectories.** So a cell opens one run for each trajectory of the RDFs compared, and also says how
   many runs the whole matrix would take. There is no button for all cells at once.
4. **SVG, PDF and PNG need no change in `matrix/`.** The Matrix's writers draw any scene, and gmx-cypher's figures already use them that way.
5. **Two fingerprints need two matrices,** and the plan doesn't say which RDFs belong to which. RDFs of one trajectory make one matrix (R6c).

### The first shell with wide bins: a finding, and your answer

The rule is written as "the highest point of the first stretch where g(r) is above 1, dips narrower than 0.01 nm bridged" (T27, T62). `firstPeak`
in `src/lib/rdf.ts` ended the stretch at any step between two points wider than 0.01 nm, even when both points are above 1. With bins wider than 0.01 nm
the stretch was therefore one point long, and the *first shell* shown was the first point above 1. gmx's default bin is 0.002 nm, where the rule works as
written. Your two Methionine RDFs have 0.03 nm bins.

| Curve | First shell before | By the rule as written, now | Maximum |
|---|---|---|---|
| H file, O5...S | 2.52 at 0.24 nm | 18.42 at 0.54 nm | 18.42 at 0.54 nm |
| H file, NH_N...S | 17.92 at 0.45 nm | 40.33 at 0.60 nm | 40.33 at 0.60 nm |
| S file, NH_N...S | 14.31 at 0.39 nm | 21.51 at 0.45 nm | 50.00 at 0.66 nm |
| S file, NH_H...S | 14.31 at 0.39 nm | 24.69 at 0.42 nm | 32.92 at 0.63 nm |

**You answered (2026-12-23): by the rule as written, and with the distance of interest set in nm.** T343 does both. The first shell changed in all 26
curves; for 24 of them it is now the maximum. **A first shell you took from an RDF with bins wider than 0.01 nm before this change is not the one shown now**;
a maximum is unchanged. The distances are in *settings → charts* and on the matrix when it shows the first shell. They limit the first shell only.

The seven RDFs you attached (97 curves, bins of 0.03 nm) show why the distances matter: g(r) mostly stays above 1 out to about 2.5 nm, so without them the first
shell of 82 of the 97 curves is the maximum.

### The items

- **R6a, the matrix.** At the top of compare whenever an RDF is shown, in both modes: rows are references, columns selections, cells the maximum or the first
  shell on the ordered ramp, from the numbers the RDF's own chart marks. Pointing at a cell or moving with the arrow keys gives its r. SVG, PDF, PNG, CSV
  and the HTML page have it (T339, T340). Your two references of one name are two rows, with their atoms named below.
  *Checked by hand:* your two RDFs in Chromium, light and dark, at 1280 and 1024 px, no console errors; all four files opened; the HTML page in both themes.
  *Not run:* a vault of the Matrix's own.
- **R6a, after your answers.** The first shell by the rule as written, between two distances you set (T343), and the coordination number at one r (T344).
  *Checked by hand:* your seven attached RDFs beside the two fixtures, the first shell to 0.5 nm, light and dark, 1280 and 1024 px, no console errors; the
  coordination number on gmx's own `-cn` fixture in the tests, and in the browser on made-up numbers. *Not run:* a `-cn` file of yours.
- **R6b, a cell.** Pressing a cell opens it under the matrix: both groups ringed on the structure, its RDF with both marks, and its H-bond occupancy from a finished
  H-bond job on the same trajectory (T341). Without one it says so, says when a group has no N or O atom, gives the number of runs, and opens set-up's batch on
  the H-bond form with the cell's groups and trajectories (T342). A vault RDF without groups opens too; its structure says why nothing is ringed. Distances and lifetimes are
  said to be not offered yet (T286). In the HTML page the matrix shows its values and its cells don't open: the page's cards below hold the structures and RDFs.
  *Checked by hand:* a cell without and with an H-bond result, light and dark, at 1280 and 1024 px, no console errors; the batch opened, previewed and run with the
  fake `gmx`. *Not run:* a real `gmx hbond`, and a batch over several real systems.
- **R6c, fingerprints.** RDFs of more than one trajectory are one fingerprint each (T345). The matrix shows them all in one, side by side with the same columns
  on one scale, or as the difference of two you choose, matched by name (T346). SVG, PDF, PNG, CSV and the HTML page take the view shown. Which pair opens
  first is the one with most references in common.
  *Checked by hand:* your seven attached RDFs beside the two fixtures, all three views, light and dark, at 1024, 1280 and 1800 px, no console errors; the CSV,
  SVG, PNG and HTML files opened. *Not run:* two vault rows of the Matrix's own.
  *Seen in your files:* both cysteine files of one system name their reference `S_Cys`, though one file's name ends in `_H` and their curves differ.
- **L1, how far each trajectory got** (T349). The *check* reads the end of each `.log` and names a trajectory shorter than its run input asks. Your finished
  `7.awh.log`, whose end you sent, reads as 250,000,000 steps (1000 ns at 4 fs). A `.log` without a finished end is named without a length.
  *Checked by hand:* a made-up system with your `.log` in it, one shorter, one without an end and none, light at 1280 and dark at 1024 px, no console errors.
  *Waiting:* the end of a `.log` that was cut short (sample 7's other half). *Not run:* the check on your own systems.
- **L2, batch's templates** (T348). Tokens that touch and more than three in one name are refused in the overview's words, for the preview and for a start.
- **L3, a window's centre and k in the vault's copy** (T347). Copies already in a vault stay as they are; a WHAM result without centres says why.
  *Not run:* a WHAM record sent to a real vault.
- **L4, the schema number in a test.** `test/vault-read.test.ts` takes it from the Matrix's `SCHEMA_VERSION`. With the Matrix's number raised to 5 in a scratch
  copy, three of the old tests failed and all of the new ones passed.
- **Found on the way, and fixed:** the batch preview wrote a red "not run" beside every trajectory, also those without a problem that were ticked and would run.
