# Batch 7 — report

Batch 7 is done in three parts (T269): 7a is the systems (R1, R2), 7b the charts (R3, R4), 7c free energy and
interactions (R5, R6). The spec is [`batch-7.md`](batch-7.md), 7b's task is [`batch-7b.md`](batch-7b.md), 7c's two are
[`batch-7c-1.md`](batch-7c-1.md) and [`batch-7c-2.md`](batch-7c-2.md), the plan and your answers are in
[`batch-7-phase0.md`](batch-7-phase0.md), and the decisions are T269–T299 (7a), T300–T319 (7b), T320–T338 (7c's first half) and
T339–T355 (its second) in [`decisions.md`](decisions.md). Sections 1 to 10 are about the whole batch. Sections 11 to 13 are 7b's own: its start and items, its
review, and the hand-over to sessions 2 and 4. Sections 14 to 16 are the same for 7c's first half, with its changed numbers in section 14 and the
hand-over to sessions 3 and 5 in section 16. Section 17 is 7c's second half, section 18 the steps that bring batch 7 to the main branch, and section 19 the review of 7c's second half.

## 1. Summary

| Item | Status | Commit | Code lines (src, server) | Test lines (test, e2e) | Tests passing after it | Decisions |
|---|---|---|---|---|---|---|
| Phase 0 | done | `fd93e3c`, `dc7c7d5` | 0 | 0 | 1556, 1 skipped | T269–T294 |
| R1 The systems grid | done | `9f61fe1` | +87 −17 | +110 −3 | 1572, 1 skipped | T270, T295 |
| R2a The overview | done | `9c88646` | +460 −38 | +236 −2 | 1582, 1 skipped | T271, T289, T296 |
| R2b The *check* | done; the trajectories' lengths came with L1 | `312ed25` | +198 −11 | +111 −3 | 1587, 1 skipped | T272, T294, T297 |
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

7c, first half:

| Item | Status | Commit | Code lines (src, server) | Test lines (test, e2e) | Tests passing after it | Decisions |
|---|---|---|---|---|---|---|
| The start | done | `5e441db`, `271e977` | 0 | 0 | 1695, 1 skipped | T320–T325 |
| R5a AWH, multiwalker AWH and umbrella on one graph; the card | done, in three parts you chose; about a third over the 450 lines estimated | `bf87d5e`, `9d141ec`, `003f085`, `0064873`, `04b00a6` | +782 −173 | +697 −26 | 1736, 1 skipped | T284, T326–T329 |
| R5b Corrections and your formula | done; sample 6 has not come, so the suggestion rests on the fixture's run input and on constructed ones | `e6e52f6` | +279 −71 | +234 −15 | 1803, 1 skipped | T279, T280, T330–T332 |
| R5c The integral; the band from repeats | done; the band is on no page until sample 4 | `c872f66` | +47 −24 | +85 −8 | 1812, 1 skipped | T281, T282, T333, T334 |
| The review's findings | done: all 15 fixed, and 6 of 8 remarks; one is kept and said, one is the Matrix's (section 15) | `8ae312a` | +194 −113 | +198 −27 | 1829, 1 skipped | T335–T338 |

7c, second half:

| Item | Status | Commit | Code lines (src, server) | Test lines (test, e2e) | Tests passing after it | Decisions |
|---|---|---|---|---|---|---|
| The start | done | `0c1a641` | 0 | 0 | 1837, 1 skipped | – |
| R6a The matrix | done | `20429e5` | +237 −30 | +143 −5 | 1845, 1 skipped | T285, T290, T339, T340 |
| R6a The first shell by the rule as written, and between two distances | done, by your answer | `1d85f39` | +119 −73 | +76 −21 | 1862, 1 skipped | T343 |
| R6a The coordination number at one r | done; no `-cn` file of yours has been read | `4e02501` | +82 −56 | +39 −3 | 1865, 1 skipped | T344 |
| R6b A cell | done | `29c1479` | +263 −39 | +196 −7 | 1857, 1 skipped | T286, T287, T341, T342 |
| R6c Fingerprints | done; pairing rows yourself is for a later session | `a3a3ca4` | +269 −101 | +168 −3 | 1878, 1 skipped | T288, T345, T346, T350 |
| L4 The schema number in a test | done | `ede933b` | 0 | +7 −6 | 1878, 1 skipped | – |
| L3 A window's centre and k in the vault's copy | done | `1bc0040` | +6 −4 | +11 −1 | 1879, 1 skipped | T347 |
| L2 Batch's templates | done | `bd5e725` | +17 −9 | +13 −0 | 1880, 1 skipped | T348 |
| L1 How far each trajectory got | done for finished runs; a `.log` cut short waits for its end (sample 7) | `33d4c30` | +73 −20 | +70 −9 | 1884, 1 skipped | T294, T349 |
| The review's findings | done: all 33 fixed, each with a test (section 19) | `26a543c`, `d66a63b`, `ab982e1` | +246 −157 | +321 −28 | 1889, 1899 and 1906, 1 skipped | T351–T355 |

**The whole batch**, from `6884bfd`: Vitest went from 1556 to 1906 passed (1 skipped, which needs a real `gmx`), Playwright from 21 to 35 passed.

The acceptance criteria (section 16 of the spec):

| Criterion | |
|---|---|
| A. Systems | met. The *check* names a trajectory shorter than its run input asks. For one whose `.log` has no finished end it says so without a length; that waits for the end of such a `.log`. |
| B. Charts | met on the page and in the HTML export. SVG, PDF and PNG are drawn by the Matrix's code, which still puts the axis names in the corners, writes titles in capitals and gives one curve a legend line (section 8). |
| C. Umbrella | met. |
| D. Free energy | met on the test set. The band from repeats is built and on no page until sample 4; which correction your own systems get suggested was not seen (sample 6). By your answer, the card and the summary start with +2kT ln r for a distance in space (T325). |
| E. Interactions | met. |
| F. Quality | met here: lint, build, Vitest and Playwright pass, with no console errors, light and dark at 1024 px. |

**Not run by anyone yet:** the batch on your own systems, with your real `gmx`, qq and vault. Section 6 lists each check.

What each item gives you:

- **R1.** Under the systems lists there is now one grid per saccharide (methods down, sequences across). You tick
  exactly the systems to build. Adding a name no longer builds every combination again.
- **R2a.** symbuilder · *overview* shows every system under the base folder's `solutions/`, or under another root by
  a path template. Each system is shown as *built here* or *found*, with its stages, its cluster jobs, its PMFs and
  what is missing.
- **R2b.** *check N systems* reads each stage's run input with `gmx dump -s` and writes a dated report to `<base>/logs/`.
- **R2c.** *analyse* opens batch on the systems shown, with the walkers', AWH's or the windows' trajectories, and
  ticks only those systems' matches.
- **R3.** Charts have about twice as many ticks, light lines between them, a step you can set, a title such as "RDF – o111/MMMMMMMM", names centred on
  their axes, no legend for one curve and the shortest names that tell several apart.
- **R4.** The WHAM result marks low overlap and poor bins in red with a word. Its histograms and profile share their x axis and pointer. The predicted overlap
  is a card that opens.
- **R5.** One system's AWH, multiwalker and umbrella PMFs stand on one graph, with a correction or your own formula when you choose one, and with the range, zero
  and temperature named beside every number. The card and the summary start with +2kT ln r for a distance in space, as you chose (T325).
- **R6.** A comparison of RDFs starts with the matrix of references and selections. A cell rings its atoms and shows its RDF and H-bond occupancy, or opens the batch
  that makes it. Two trajectories' fingerprints can be compared, also as a difference.
- **G1.** *continue* stops before it would replace the run input of a cluster job that already ran.
- **L1–L4.** How far each trajectory got, batch's templates checked, a window's centre and k in the vault's copy, and the schema number in a test.

## 2. Each request

R1 and R2 are described here; G1, R3 and R4 in section 11, R5 in section 14, R6 and L1 to L4 in section 17. Limitations that remain in R3 to R6:

- **R3, R4.** What SVG, PDF and PNG can't draw is said in words there (section 8). The predicted overlap has no export (T316).
- **R5.** No umbrella PMF over time (R5d, T283, backlog).
- **R6.** Distances and contact lifetimes are not offered in a cell (T286). A difference pairs rows by name only; pairing them yourself is for a later session (T350).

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

### R2b The *check* (criterion A)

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
coordinate. A `logs` folder that is a link is refused (T297). Since L1 it also says how far each trajectory got (section 17, T349).

**Limitations.** A `.log` without a finished end gives no length (T349). In the screenshots, taken before L1, every pulling stage says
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

## 3. Section 3, completed

Every claim of the spec's section 3, as the code stands at the end of batch 7. Sections 11, 14 and 17 say what each session found when it checked them again.

| Claim | Now |
|---|---|
| Any set of systems can be built | **Yes, from the page.** The grid writes `only`, which `systemsOf` reads (`src/lib/build/plan.ts`: `cellsOf`, `tickedCells`, `tickCells`, `keepCells`). A name added no longer drops `only`. `planProblems` still checks only that `only` is a list of strings; a cell no longer in the lists is dropped when systems opens. |
| Systems not built here can be seen | **Yes.** The overview shows them as *found* (`server/overview.ts`, `src/lib/build/overview.ts`). |
| Batch can run on chosen systems | **Yes.** `presetTicks` (`src/lib/batch.ts`) ticks only the chosen systems' matches; `ANALYSE_BELOW` adds the windows' template (`src/lib/build/analyse.ts`). |
| Ticks | **Changed (R3a).** `kit.axisOf`: about one tick every 45 px of x and 28 px of y, steps of 1, 2, 2.5 or 5 × 10ⁿ or the one you set, light lines between. |
| Axis names | **Changed (R3b).** Centred, the y name turned, at the text size; in SVG, PDF and PNG as the Matrix draws them. |
| Titles | **Changed (R3b).** Every chart has one, from a template (`chartTitle`, `src/lib/displayName.ts`); so has its export. |
| One-curve legends | **Changed (R3b, R3c).** None on the page or in HTML. The Matrix's figures keep one line. σ no longer makes two curves; a sentence says it. |
| Exports draw with the Matrix's code | **Still true**, and why section 8 asks the Matrix for ten things. |
| Shared x axis and pointer | **Yes (R4a).** `Twins` in `src/core/Chart.tsx`. |
| Low overlap marked | **Yes (R4a).** Below 0.05, a setting, in the table and on both charts, with a word. |
| Red on charts | **Allowed for poor sampling only** (T278); the contract and its scan say so. |
| AWH and WHAM on one graph | **Yes (R5a).** Both are read as PMFs with their own unit and range (`src/decypher/pmfGraph.ts`); `unlike` still refuses unlike quantities. |
| PMF over time | **AWH: yes, as before. WHAM: no** (R5d, backlog, T283). |
| Entropy correction | **Changed (R5b).** Chosen on the page, in compare and in the card; the result pages still start as gmx wrote the PMF (T279). |
| No code runs from text | **Still true.** A formula is read as data (`parseFormula`). |
| My RDFs | **Confirmed.** The matrix is 2 × 13 for your two Methionine RDFs. |
| H-bond lifetimes and per-pair occupancy | **Confirmed.** A cell shows the share of frames with an H-bond, from `gmx hbond`'s own count (T341). |
| Pairwise distances | **Not used** (T286, backlog). |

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
| compare's one graph of PMFs (R5a) | PMF – {system} | AWH, multiwalker AWH, umbrella | r or ξ (nm) | PMF, with the correction (kJ/mol) |
| the interaction matrix (`src/decypher/MatrixView.tsx`, R6a) | Interaction matrix – {system} | its scale's ends | the selections, turned | the references |
| two fingerprints (R6c) | Fingerprints – {system}, with their names above each | one scale for both | the same columns in both | the references of both |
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
| A PMF's correction, zero, range and temperature | in the readout and the table | the same | under the title, or below the figure | in the `#` lines |
| The matrix's values | on pointing or with the arrow keys | written in the cells | written in the cells | a line for each cell |
| The matrix's column names | turned | turned | level, over a rule to their column | in each line |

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

7c, from the repository's own fixtures; the second trajectory of the fingerprints is made up:

| Screen | Light | Dark |
|---|---|---|
| R5a the free-energy card, three methods | `r5-card-light-1280.png` | `r5-card-dark-1280.png` |
| R5 their PMFs on one graph, +2kT ln r | `r5-graph-light-1280.png` | `r5-graph-dark-1280.png` |
| R6a, R6b the matrix with a cell open | `r6-matrix-light-1280.png` | `r6-matrix-dark-1280.png` |
| R6c the difference of two fingerprints | `r6c-difference-light-1280.png` | `r6c-difference-dark-1280.png` |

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

**7c** (each commit checked on its own in a scratch worktree: lint, build, Vitest):

| | Baseline (`cc79ebd`) | After the first half | After the second half |
|---|---|---|---|
| oxlint | 0 warnings, 0 errors | 0 warnings, 0 errors | 0 warnings, 0 errors |
| `npm run build` | passes | passes | passes |
| Vitest | 1695 passed, 1 skipped | 1837 passed, 1 skipped | 1906 passed, 1 skipped |
| Playwright | 28 passed | 33 passed | 35 passed |

New tests of 7c's second half (the first half's are in section 14):
- `test/decypher-matrix.test.ts` (new): the values of all 26 cells of your two RDFs against a separate script, the rows and columns, the coordination number, the exports.
- `test/decypher-cell.test.ts` (new): the atoms ringed, the H-bond result found by atoms and trajectory, the occupancy, the batch a cell offers.
- The review's: `test/free-energy.test.ts` and `test/decypher-server.test.ts` (files that are pipes, folders or links out), `test/core-chart.test.ts` (the readout), `test/space-views.test.ts` (what compare keeps).
- `test/fingerprints.test.ts` (new): which RDFs make one fingerprint, their names, the difference and what it says of a cell without a value.
- `test/peak.test.ts`: the first shell with wide bins and between two distances.
- `test/build-overview.test.ts`: how far each trajectory got; `test/batch.test.ts`: the templates refused; `test/space.test.ts`: a window's centre and k in the copy.
- Playwright (`e2e/decypher.spec.ts`): the matrix, a cell and its batch, the three ways to see fingerprints.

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
| 7c's first half | section 14 |
| R6: your nine RDFs in all three views, light and dark, 1024, 1280 and 1800 px; a cell with and without an H-bond result; the CSV, SVG, PNG and HTML files opened; no console errors | passed |
| The PDF of a difference | written by the tests; **not looked at** |
| The second review's fixes: the readout past a PMF's end at 1024 px light and 1280 px dark; the card, one graph, the matrix with a cell open and the difference in light and dark at 1280 px; no console errors | passed |
| L1: the *check* on a made-up system with your finished `.log`, a shorter one, one without an end and none; light and dark | passed |
| R6 with a real `gmx rdf -cn` and `gmx hbond`, or two rows of a vault | **not run** (needs your machine) |
| The *check* on your own systems, with a real `gmx` | **not run** (needs your machine) |
| Tank with this gmx-cypher | its type check and build pass, 3 of its tests fail (section 18); its Playwright tests **not run** |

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

7c's second half writes nowhere new and starts no new program. A cell of the matrix opens set-up's batch, which runs `gmx hbond` as before and only once you press *run*. The
*check* also reads the last 64 kB of each run's `.log`, inside the allowed folders. `gmx-cypher-charts` keeps the two distances of the first shell; a saved view keeps
which fingerprints it shows and the r of the coordination number. The vault's copy of a WHAM record has one more field for each window, its centre and k.

## 8. For the Matrix

The brief for sessions 4 to 6. It can be read on its own. Everything here is a request; nothing in `matrix/` was changed. Paths starting with
`matrix/` are in the-matrix, all others in gmx-cypher. Line numbers of `matrix/` are those of its last change, `0b4a7da`.

**How the two apps meet today.**

- gmx-cypher sends one file at a time: the result's `.xvg` goes to `<vault>/<project folder>/_inbox/`, named by the project's pattern, and the Matrix imports it.
- Beside it goes a copy of the run record, `<vault>/gmx-cypher/records/<sha256 of the sent file>.run.json`. The Matrix never reads that folder. The copy already
  holds much of what is asked for below: the command and its options, the groups, the run input's temperatures (`refT`), what AWH's coordinate is (`awhUnits`), and,
  since L3, each umbrella window's centre and k (`windows[].coord`). Its paths are relative and it names nothing of your machine (T158, T347). Copies from before
  batch 7c lack some of these fields; a reader must say so, not guess.
- gmx-cypher's SVG, PDF and PNG are drawn by the Matrix's own `graphScene`, so whatever session 4 adds there improves both apps. Its page and HTML export are
  drawn by `kit.chart` (`src/core/kit.ts`), which already shows all of it.

### For session 4: charts and figures

"Today" is what `drawGraph` and `buildPlotMulti` do (`matrix/src/lib/export.ts:155–242`, `matrix/src/lib/seq.ts:1595–1671`).

| # | gmx-cypher shows | The Matrix today | What could move |
|---|---|---|---|
| 1 | **Ticks** by the plot's size, about one every 45 px of x, in steps of 1, 2, 2.5 or 5 × 10ⁿ; a **step you set** for each unit; a **light line** halfway between ticks | about 6 ticks in x and 5 in y at every size; `yStep` for y alone; no lines between | `kit.axisOf`, `kit.niceTicks`, `kit.unitOf` |
| 2 | **Axis names** centred on their axes at the text size, the y name turned | 10 px, the y name level at the top left, the x name at the bottom right. No item of a scene can turn a text (`Item`, `export.ts:81`) | a `turn` on the text item, drawn by all three writers (`toSVG`, `toPDF`, `toPNG`) |
| 3 | **A title in its own case**: "RDF – o111/MMMMMMMM" | `header` prints capitals, at 24 px for every width, and cuts what doesn't fit: at 85 mm, "PMF – UMB…" | – |
| 4 | **No legend for one curve**; for several, **the fewest words that tell them apart** | a legend line always; the first 16 curves only, and nothing says that there are more | `kit.legendNames` |
| 5 | **A band** (± for each point), left out of the legend | none, so a figure's note says "± σ from 100 bootstraps: not drawn in this format" | the curve's `err`; the `shape` item can already fill a polygon, but has no opacity |
| 6 | **Marked stretches** of x: red and hatched with a word, or grey for "beyond the windows" | none, so the note says them | `Interval` and `poorNote` (`src/lib/wham.ts:76`, `:107`) |
| 7 | **Rows of words below a figure**, over its whole width | only the legend's lines wrap, and at the plot's right or inside it they take the plot's room; `note` is one line and runs out of a narrow figure | `figureScene` and `rowsOf` (`src/core/export.ts:127`, `:23`), which add them after `graphScene` |
| 8 | **y labels** all with the decimals of their step: "0.0", "−2.5" | "0" and "−2.5" on one axis | `decimals`, from `kit.niceTicks` |
| 9 | **Given ticks inside the plot only** | `xTicks` outside the x range are drawn outside the plot; gmx-cypher leaves them out itself | – |
| 10 | **∫** and other characters | the PDF prints "?" for a character outside Latin-1 that isn't Greek or in its small table (`pdfStr`, `export.ts:411`); gmx-cypher writes *integral* | – |

Arguments and results of these functions are in section 13. They take plain data. `kit.ts` is one function with everything inside, because the HTML page carries its text,
so what moves has to be copied out of it, not imported.

**Order that saves work:** 2 (the turned text) first, since session 11 needs it too; then 1, 4 and 8 together, since they change the same lines; then 5, 6 and 7. When
`graphScene` can draw a band, stretches, rows and one curve without a legend, gmx-cypher's `graphData` (`src/core/export.ts:45`) can hand them over and drop the sentences
that stand in for them. That is a change in gmx-cypher (session 11), so until then **the new parts must be off unless asked for**: gmx-cypher's exported figures, and
Tank's, are drawn by the same function.

### For session 5: free-energy methods

| # | gmx-cypher shows | The Matrix today | What could move |
|---|---|---|---|
| 11 | **Three methods**, named AWH, multiwalker AWH and umbrella, for one system side by side, any other `.xvg` called a PMF beside them | One type, `pmf`. A `gmx wham` profile is filed as a *Histogram*, since its title "Umbrella potential" holds that type's keyword (T243). A run has no field for its method (`RunRec`, `matrix/src/lib/storage/records.ts:32`) | the names: `ANALYSIS` in `src/lib/displayName.ts` |
| 12 | **Each method's numbers by themselves** | `cellValue` (`matrix/src/lib/seq.ts:640`) takes the mean over all runs of a cell. **An umbrella PMF filed as a run beside an AWH PMF would be averaged with it** | – |
| 13 | **A correction per PMF**: none, +2kT ln r (a distance in space), +kT ln r (in a plane), or a formula you type; suggested from the pull coordinate | One choice for the whole project (`pmfTransform`): *entropy correction* (+2kT ln r), *none* or a script (`TRANSFORMS`, `seq.ts:574`). An umbrella PMF, or a distance in a plane, would get AWH's +2kT ln r and nothing would say that it may be wrong | `corrected`, `parseFormula`, `uncentred` (`src/lib/correct.ts`), `suggested` (`src/lib/freeEnergy.ts:45`) |
| 14 | **The points that count**: all of an AWH PMF; an umbrella PMF from 0.25 nm to the last window's centre, both changeable | all points, always | `umbrellaRange`, `within`, `numbersOf` |
| 15 | **Four zeros**: as written, minimum at 0, tail at 0, equal at a line | the tail at 0, inside `correctCurve` (`matrix/src/lib/pmf.ts:79`) | `zeroOf`, `shifted` |
| 16 | **The temperature** from the run input, said with every number; asked for when it isn't known | each run has a `temp`: 310.15 K unless the project, the form or a file name says otherwise | `needsTemp` |
| 17 | **One PMF's difference from the others**: its RMS and its largest value, over the range all share | none | `sharedRange`, `differenceOf` |
| 18 | **∫ between two lines** | `wellArea`, only what lies below zero | `integral` |
| 19 | **The bootstrap band** of an umbrella PMF | a curve stores one y column (`CurveRec.parse`), so the error column of `_bsres.xvg` is lost | `parseBootstrap` (`src/lib/wham.ts:121`); `bandOf` for repeats |

The rules in words, the functions' arguments, and reference values for a test are in section 16. `src/lib/correct.ts` imports only the Matrix's `pmf.ts`, so session 5 can take
the file as it is. A formula is read as data by a small parser and never run as code (T280); the Matrix's script kind is something else and stays.

**To decide before anything is stored** (yours, at session 5's start):

- Where the method is kept: a field on the run, or an analysis type of its own. By row 12, runs that share a cell must not be averaged over methods.
- What an old vault means: every PMF filed until now is AWH's or the multiwalkers', because no umbrella profile was ever filed as a PMF by gmx-cypher.
- Each stored number needs its correction, zero, range and temperature beside it. gmx-cypher shows none without them (T335).
- A new field raises `SCHEMA_VERSION` (4 now). gmx-cypher's own test follows that number since L4. Its reader, `server/vault.ts`, takes the number from the Matrix's
  code too, so an older gmx-cypher refuses a newer vault in words.

### For session 6: histograms, poor sampling, the setup

| # | gmx-cypher shows | The Matrix today | What could move |
|---|---|---|---|
| 20 | **Histograms under the profile**, on one x range, with one pointer | the histograms are a result of their own, of type Histogram; no graph shares its x axis with another | `parseHistograms`, `windowsInOrder` (`src/lib/wham.ts:32`, `:215`); `Twins` (`src/core/Chart.tsx`) for the shared pointer |
| 21 | **Low overlap** between neighbours (below 0.05, a setting) and **poor bins** (gmx's empty ones, and those below 0.5 % of the mean count) | nothing | `neighbourOverlaps`, `poorIntervals`, `overlapNotes`, `poorNote` with `LIMITS` |
| 22 | **Each window's centre, k, and how far its histogram's peak is off** | no place for them; the record's copy holds centre and k since L3 | `windowRows`, `centresUsed` (`:269`, `:283`) |
| 23 | **The predicted overlap** of the planned windows, before anything ran | nothing | `predictedCurves`, `predictedLow` (`src/lib/build/windows.ts`) |
| 24 | **What each mdp sets**: `dt`, `nsteps` as ns, `pull-nstxout`, lines with a `#` that grompp would read as a value | nothing; `FileKind` (`records.ts:9`) has no kind for an mdp, only *other* | `mdpSettings`, `mdpSummary` (`src/lib/build/mdp.ts:21`, `:33`) |

**What is missing for row 24.** gmx-cypher shows these values but **keeps no mdp's whole text in a run record**: a record has the run input's path and SHA-256. The files are
in the system's folders: `<base>/inputs/<name>.mdp` for a stage, `9.us/<n>/9.us.mdp` for a window, and what grompp made of them beside it as `…_mdout.mdp`. So session 6
can store and show mdp files, and **session 7 has to send them**. An mdp may hold a comment with your name or a path; the Matrix should show the files as they are and
say where they came from.

### Not asked of the Matrix yet

- **The interaction matrix** (R6) is on no list for the Matrix. gmx-cypher draws it as a scene of its own (`matrixFigure` in `src/core/export.ts`) and needs nothing new there but
  the turned text of row 2: its column names stand level in SVG, PDF and PNG today and are turned on the page (T340). **Marked for session 11.**
- **Tank** draws its plots with the same `graphScene`. What session 4 changes there reaches Tank as soon as the-matrix pins it (section 18).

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

**Left from before 7a, and since fixed** by L2 in 7c: batch's preview took any template, so tokens that touch could make its matching slow in the
same way (finding 2).

The other reviews, each by an agent that had not seen the work: 7b in section 12, 7c's first half in section 15, and its second half, with a second look at all of the charts and
free energy, in section 19.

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

**7c**, `git log --oneline cc79ebd..ab982e1`, then this report's commit:

```
ab982e1 The review of 7c's second half, the interaction matrix: references paired by gmx's own name, the chosen pair kept
d66a63b The review of 7c's second half, free energy: no value where a curve has no point, and nothing kept from another file or root
26a543c The review of 7c's second half, the server: files a record names are read only when they are plain files in the allowed folders
33d4c30 L1 The check says how far each trajectory got, from the end of its .log
bd5e725 L2 Batch refuses a template whose tokens touch, or crowd one name
1bc0040 L3 The vault's copy of a WHAM record keeps each window's centre and k
ede933b L4 The vault tests take the schema number from the Matrix
a3a3ca4 R6c Fingerprints: side by side, and the difference of two
4e02501 R6a The coordination number in the matrix, at one r you type
1d85f39 R6a The first shell by the rule as written, between two distances you set
29c1479 R6b A cell of the matrix: its atoms ringed, its RDF, its H-bond occupancy
20429e5 R6a The interaction matrix at the top of an RDF comparison
0c1a641 7c start, second half: the task, the baseline, and the plan checked against the code
a065c21 7c, first half: the report, and the hand-over to sessions 3 and 5
8ae312a The review of 7c's first half: a missing file, narrow figures, points without a number
c872f66 R5c: the integral between two lines, and the band from repeats
e6e52f6 R5b: corrections and your formula, in compare and on result pages
04b00a6 R5a: a narrow figure says the whole sentence
0064873 R5a (3 of 3): AWH, multiwalker AWH and umbrella on compare's one graph
003f085 R5a (2 of 3): the free-energy card in the overview
9d141ec R5a (1 of 3): the build's browser test at the run input's own 300 K
bf87d5e R5a (1 of 3): a PMF's numbers with their range and temperature
271e977 7c start: your answers as T320-T325
5e441db 7c start: the task, the baseline, and the plan checked against the code
```

**The whole batch**, `git diff --stat 6884bfd..ab982e1`, without `docs/img/`:

```
 README.md                     |  191 +++++++++++--
 docs/batch-7-phase0.md        |  586 +++++++++++++++++++++++++++++++++++++++
 docs/batch-7-report.md        | 1056 +++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++
 docs/batch-7.md               |  458 +++++++++++++++++++++++++++++++
 docs/batch-7b.md              |  199 ++++++++++++++
 docs/batch-7c-1.md            |  185 +++++++++++++
 docs/batch-7c-2.md            |  148 ++++++++++
 docs/decisions.md             |   88 ++++++
 docs/design-contract.md       |   46 +++-
 docs/roadmap.md               |   58 ++++
 e2e/build.spec.ts             |    5 +-
 e2e/compare-kinds.spec.ts     |   24 ++
 e2e/decypher.spec.ts          |  147 +++++++++-
 e2e/export-html.spec.ts       |   58 ++++
 e2e/free-energy.spec.ts       |  281 +++++++++++++++++++
 e2e/symbuilder.spec.ts        |  179 +++++++++++-
 e2e/umbrella.spec.ts          |   27 +-
 server/api.ts                 |   45 ++-
 server/batch.ts               |   11 +-
 server/build-check.ts         |    2 +-
 server/build-report.ts        |   41 +--
 server/build-run.ts           |   94 ++++++-
 server/decypher.ts            |   40 +--
 server/files.ts               |   16 +-
 server/overview.ts            |  124 +++++++++
 server/pmf.ts                 |   69 +++++
 server/runs.ts                |   14 +-
 server/syscheck.ts            |   61 +++++
 src/App.tsx                   |   16 +-
 src/core/Chart.tsx            |  137 ++++++----
 src/core/browserPrefs.ts      |   18 ++
 src/core/cards.ts             |   17 +-
 src/core/chartPrefs.ts        |   20 ++
 src/core/chartState.ts        |    9 +-
 src/core/contract.ts          |    3 +-
 src/core/export.ts            |  151 +++++++++--
 src/core/exportPrefs.ts       |   17 +-
 src/core/index.ts             |    4 +-
 src/core/kit.ts               |  423 ++++++++++++++++++++++++-----
 src/core/theme.ts             |    3 +-
 src/decypher/CellView.tsx     |   94 +++++++
 src/decypher/Decypher.tsx     |  203 +++++++++-----
 src/decypher/MatrixView.tsx   |   95 +++++++
 src/decypher/cell.ts          |   84 ++++++
 src/decypher/export.ts        |   56 +++-
 src/decypher/matrix.ts        |  115 ++++++++
 src/decypher/panels.tsx       |   24 +-
 src/decypher/parse.ts         |   72 +++--
 src/decypher/pmfGraph.ts      |  117 ++++++++
 src/decypher/pmfResult.ts     |   40 +++
 src/decypher/sources.ts       |   46 +++-
 src/decypher/state.ts         |   46 +++-
 src/decypher/vaultTypes.ts    |    2 +
 src/draft.ts                  |   10 +
 src/jobs.ts                   |    9 +-
 src/lib/awh.ts                |   18 +-
 src/lib/batch.ts              |   12 +
 src/lib/build/analyse.ts      |   16 +-
 src/lib/build/overview.ts     |  161 +++++++++++
 src/lib/build/plan.ts         |   29 +-
 src/lib/build/pmf.ts          |   27 +-
 src/lib/build/retry.ts        |    7 +
 src/lib/build/syscheck.ts     |  156 +++++++++++
 src/lib/build/windows.ts      |   44 ++-
 src/lib/correct.ts            |  193 +++++++++++++
 src/lib/csv.ts                |    2 +-
 src/lib/displayName.ts        |   64 ++++-
 src/lib/draft.ts              |    6 +
 src/lib/drop.ts               |    6 +-
 src/lib/freeEnergy.ts         |  149 ++++++++++
 src/lib/gmxText.ts            |    7 +-
 src/lib/rdf.ts                |   34 ++-
 src/lib/record.ts             |   11 +-
 src/lib/route.ts              |    6 +-
 src/lib/space.ts              |    5 +-
 src/lib/wham.ts               |   87 ++++--
 src/roles.json                |    2 +-
 src/ui/checkbox.tsx           |    7 +-
 src/ui/number-field.tsx       |   19 ++
 src/views/Batch.tsx           |   20 +-
 src/views/CellGrid.tsx        |   44 +++
 src/views/ChartSettings.tsx   |   43 +++
 src/views/ExportSettings.tsx  |   12 +-
 src/views/FreeEnergy.tsx      |  160 +++++++++++
 src/views/Overview.tsx        |  221 +++++++++++++++
 src/views/Progress.tsx        |    5 +-
 src/views/Result.tsx          |  156 +++++++----
 src/views/Settings.tsx        |    3 +
 src/views/Setup.tsx           |    4 +-
 src/views/Summary.tsx         |   24 +-
 src/views/SymBuilder.tsx      |    9 +-
 src/views/Systems.tsx         |   39 ++-
 src/views/Windows.tsx         |   56 +++-
 test/awh-run.test.ts          |    4 +-
 test/awh.test.ts              |    5 +-
 test/batch.test.ts            |   21 +-
 test/build-analyse.test.ts    |   28 +-
 test/build-held.test.ts       |  239 ++++++++++++++++
 test/build-overview.test.ts   |  412 ++++++++++++++++++++++++++++
 test/build-plan.test.ts       |   51 +++-
 test/build-pmf.test.ts        |   19 +-
 test/build-resume.test.ts     |   17 +-
 test/build-windows.test.ts    |   45 ++-
 test/cards.test.ts            |   20 +-
 test/contract.test.ts         |    5 +
 test/core-chart.test.ts       |  207 +++++++++++++-
 test/core.test.ts             |    2 +-
 test/correct.test.ts          |  217 +++++++++++++++
 test/decypher-cell.test.ts    |  124 +++++++++
 test/decypher-export.test.ts  |   11 +
 test/decypher-kit.test.ts     |   35 ++-
 test/decypher-matrix.test.ts  |  185 +++++++++++++
 test/decypher-morph.test.ts   |    3 +
 test/decypher-server.test.ts  |   45 ++-
 test/display-name.test.ts     |   45 ++-
 test/export.test.ts           |   98 ++++++-
 test/fake-gmx-build.mjs       |    2 +
 test/fake-gmx.mjs             |    5 +-
 test/fingerprints.test.ts     |  166 ++++++++++++
 test/free-energy.test.ts      |  244 +++++++++++++++++
 test/graph-settings.test.ts   |   17 ++
 test/peak.test.ts             |   37 ++-
 test/pmf-graph.test.ts        |  350 ++++++++++++++++++++++++
 test/pmf-result.test.ts       |   78 ++++++
 test/result-page.test.ts      |    9 +
 test/route.test.ts            |    6 +-
 test/space-views.test.ts      |   31 ++-
 test/space.test.ts            |   10 +
 test/symbuilder-views.test.ts |  142 +++++++++-
 test/vault-read.test.ts       |   13 +-
 test/wham-run.test.ts         |   18 +-
 test/wham.test.ts             |   84 +++++-
 132 files changed, 10314 insertions(+), 684 deletions(-)
```

`matrix/` is unchanged by the whole batch: the-matrix, at `7ae82be`, shows no change under `matrix/`, and `scripts/matrix-pinned.mjs` passed at every commit.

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
| `poorIntervals` | `src/lib/wham.ts` | `histograms, centres, gmx's empty bins, {overlap, share}, unit` (the last since 7c: nm, or deg for an angle) | `{intervals, low, empty, poor}`; an `Interval` is `{from, to, word, more?, bins?, quiet?}` |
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

The table of these items is in section 1.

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
- **R6c, your answers.** Where no name matches you will pair the rows yourself, in a later session (T350). The distances of the first shell limit the first shell only, as built.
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

## 18. Bringing batch 7 to the main branch

Looked at on 2026-12-23. **You approved steps 1 to 5 the same day**, to be done once every check passes, and chose to leave Tank as it is. They follow this
report's commit, so nothing here says yet that they are done: the pull request and the-matrix's `main` do.

**How it stands.**

- gmx-cypher's main branch is `claude/quirky-cray-q845sa` (GitHub's default branch; there is no `main`).
- **Pull request 5, batch 6, is already merged into it**, on 2026-12-22, as `5751ccc`. The task said that it was still open.
- `cypher-batch-7` starts from batch 6's last commit. The main branch has one commit that it lacks, that merge, and its files are the same as batch 6's. A trial merge in
  memory had **no conflict**, and its files were exactly those of `cypher-batch-7`.
- the-matrix's `main` (`7ae82be`) pins gmx-cypher at `6de6a96`, "Pin check and README for the-matrix layout". **That is before batch 4**, so the pin moves over batches 4 to
  7 at once.
- Nothing is deployed by a push. The site is built and uploaded by hand (`deploy/README.md`), and gmx-cypher is not part of it.

**The steps.**

| # | Step | What it changes |
|---|---|---|
| 1 | Push `cypher-batch-7` | that branch on GitHub; nothing else |
| 2 | Open a pull request from `cypher-batch-7` into `claude/quirky-cray-q845sa` and merge it with a **merge commit**, as the five before it. Not squashed: this report, the roadmap and the decisions name commits by their hash | gmx-cypher's main branch gets batch 7. the-matrix and Tank don't change: they use the pin |
| 3 | In the-matrix, get that commit and test it (the commands below) | your copy of `cypher/` only |
| 4 | `git add cypher` and one commit in the-matrix | one line: the pin goes from `6de6a96` to the merge commit |
| 5 | Push the-matrix's `main` | whoever clones the-matrix, or pulls and runs `git submodule update`, gets batch 7. Session 4 can start its branch from here |
| 6 | Tank: see below | – |

For steps 3 to 5, in the-matrix's folder:

```bash
cd cypher && git fetch origin && git switch claude/quirky-cray-q845sa && git pull
```

```bash
npm ci && npm test
```

```bash
cd .. && git add cypher && git commit -m "Pin gmx-cypher at batch 7"
```

```bash
git push origin main
```

**Tank stops passing its tests with the new pin.** The task didn't mention this. Tank reads gmx-cypher's code from the pinned commit. Tried in a scratch copy, Tank `5fe3fc5` beside this
batch at `33d4c30` and again at `ab982e1`: its type check and its build pass, and 566 of its 569 tests. Three fail, and all three are Tank's own record of what it borrows:

- `docs/borrowed.md` lists each borrowed file with its hash: 13 of them have changed, and Tank now reaches 9 files that have no row.
- `test/fixtures/decypher-o111.html` has to be, byte for byte, the page gmx-cypher makes; the page has changed since.

With today's pin all 569 pass. Tank's Playwright tests were not run. So Tank keeps working and can still be built, but its `npm test` fails until those rows and that page are made
again: one commit in Tank and its pin in the-matrix. That is not part of batch 7 and is not done. **By your answer Tank stays as it is.** Session 4 reports these three as known, and Tank
needs that commit before its `npm test` passes again.

## 19. The review of 7c's second half

Two agents that had not seen the work read it at `33d4c30`, one the charts and free energy of the whole batch, one R6 and L1–L4. Both were told to look first for wrong numbers and
security problems, ran what they claim, and changed nothing. They found 33 things. All are fixed, each with a test that failed first or, where only a browser shows it, a browser step
that was seen to fail on the old code. Three fix commits: the server `26a543c`, free energy `d66a63b`, the matrix `ab982e1`.

**Did a number change that you already had?** Only in these cases: the readout past a curve's end, a card's shared range over nm and degrees, and an RDF with two
selections of one name.

Charts and free energy:

| # | Finding | Kind | What was done |
|---|---|---|---|
| 1 | A named pipe or a huge file beside a record stopped the whole server when a PMF was read | security | Only a plain file inside the allowed folders is read, at most 256 MB; a run input is hashed in pieces (T353) |
| 2 | The readout gave a curve's last value past its end: "umbrella −0.41" at 0.787 nm, where it ends at 0.697 | wrong number | A curve is named only where it has a point, and the pointer stops at every curve's points, also in the HTML page (T351) |
| 3 | A tail at zero over a range without points gave NaN | wrong number | Said in words |
| 4 | An open card kept another root's numbers | state | Each root's card reads its own files (T355) |
| 5 | The temperature field showed 400 K where a saved view used 310 K | state | The field follows the view |
| 6 | *One graph in compare* also drew a dropped PMF, which moved the shared range | state | It is hidden with the rest |
| 7 | A new file with an old one's name was a PMF at once, at the old one's temperature | state | Forgotten when the files are cleared or the page is loaded again (T355) |
| 8 | The card's shared range mixed nm and degrees | wrong number | Shared within one unit (T352) |
| 9 | A WHAM over an angle was labelled nm | wrong unit | Degrees everywhere on its page and in its notes (T352) |
| 10 | `gmx dump -s` started in more cases than the README said, once without a SHA-256 | disagreement | The README says when; without the SHA-256 it doesn't start |
| 11 | A malformed record gave a raw JavaScript error | bug | Refused in words |
| 12 | A difference of two long files took time with the square of their length | bug | Found by halving |
| 13 | *Umbrella PMF from* at or above *to* silently dropped *to* | bug | Refused, and said |
| 14 | Six tests passed with the code made wrong | test gap | Tests added |
| 15, 16 | The setting's hint named only the summary; a broken sentence for a free-energy lambda state | wording | Reworded |

The interaction matrix, fingerprints and the closing items:

| # | Finding | Kind | What was done |
|---|---|---|---|
| 1 | A record copy in the vault could make the server look at files outside the allowed folders, or hang it on a named pipe | security | Only plain files inside the allowed folders (T353) |
| 2 | The same look-up read a whole trajectory into memory | bug | A trajectory is told by its size |
| 3 | An H-bond result without rows blanked the page when its cell opened | bug | The cell says why |
| 4 | A finished run in parts (`-noappend`) was called too short | wrong number | Said that the length in all is not known; a trajectory in parts is seen (T349). *Not run:* a real `.log` in parts |
| 5, 6 | A difference was empty when a reference name stood twice on a side, or when one was renamed | bug | Paired by gmx's name, then by the RDF's (T354) |
| 7 | A space or `..` in the trajectory's path merged or split fingerprints | bug | Read to the closing quote, and the path made plain |
| 8 | The chosen pair became another when one RDF was hidden | state | Kept while an RDF of each is shown; the export dialog says when it will be another (T354) |
| 9 | Vault rows that differ in method alone were one fingerprint | bug | One for each row and run (T345) |
| 10 | Templates with `**` beside a token still took minutes | bug | Refused (T348) |
| 11 | Two selections of one name in an RDF had one curve | wrong number | Each its own |
| 12 | The HTML page left *coordination number* for the maximum when no cell had one | disagreement | It shows what the page shows |
| 13 | The note on two references of one name was untrue in a difference, and without a structure | wording | Said only where it holds |
| 14 | A trajectory also reached through a link wasn't ticked in a cell's batch | bug | Ticked by its own place |
| 15 | A header line of many blanks froze the page | security, low | Read in one pass |
| 16 | The focus was lost at a cell's × and in the HTML page's buttons; Alt with an arrow was taken from the browser | keyboard | Fixed, the HTML page's theme buttons too |
| 17 | Five tests passed with the code made wrong | test gap | Tests added |

**Known and left:** a template with three tokens in each of three folder names, on a folder name with more than 60 dashes, still takes over 15 seconds. The rule allows it, and real names are
answered at once.

**Not reviewed:** a real `gmx`, a real log in parts, vault RDFs in a browser, and a screen reader.
