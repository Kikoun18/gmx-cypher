# Batch 7 — Phase 0 report

Any systems, clearer charts, free-energy methods side by side, an interaction matrix ([`batch-7.md`](batch-7.md)). No code changed in Phase 0. This report has the baseline, the spec checked against the code after batch 6, the Matrix's side, a table of every chart, the design pass, the plan for R1–R6, the samples I need, the size and order, and the questions (section 9). I stop here until you answer.

## 1. Baseline

| | |
|---|---|
| gmx-cypher | `6884bfd` (Batch 6 report extended for R4-R6; contract and roadmap), where batch 6 ended on `cypher-batch-6`. That branch is open as [Kikoun18/gmx-cypher#5](https://github.com/Kikoun18/gmx-cypher/pull/5) and not merged yet. |
| the-matrix | `7ae82be`. It pins gmx-cypher at `6de6a96`, **not** at `6884bfd`; the pin check passes and says so. |
| `matrix/` | `0b4a7da`, unchanged |
| Branch | `cypher-batch-7`, made from `6884bfd` |
| Node | 22.23.5 |

| Check | Result | Batch 6's report |
|---|---|---|
| `node scripts/matrix-pinned.mjs` | passes: "../matrix is the Matrix at 0b4a7da …, unchanged; the-matrix pins gmx-cypher at 6de6a96, this is 6884bfd" | — |
| `npx oxlint` | 0 warnings, 0 errors | same |
| `npm run build` (`tsc -b`, `vite build`) | passes | same |
| Vitest (`npm test`) | **1556 passed, 1 skipped** (111 files + 1 skipped) | same |
| Playwright | **21 passed** (32.9 s) | same |

Playwright runs as in batches 4–6: the project pins `@playwright/test` 1.56.1, which looks for a Chromium build this container does not have, so I run it through a scratch config outside the repository that imports `playwright.config.ts` and sets `executablePath` to the installed Chromium. Nothing in the repository changed.

## 2. The spec checked against the code after batch 6

### 2.1 Section 3, claim by claim

I re-read every claim in the code at `6884bfd` and reran the probes with gmx-cypher's own functions (scratch scripts that call `systemsOf`, `niceTicks`, `quantityOf`, `unlike`, `awhAxis`, `shellOf` and `peakOf`).

| Claim | Found |
|---|---|
| Any set of systems can be built | **Confirmed.** `Systems { methods; saccharides; sequences; repeats; only? }` and `systemsOf` (`src/lib/build/plan.ts:111-142`). Rerun: methods m1, m2, saccharide ha, sequences s1, s2, `only` = m1/ha/s1 and m2/ha/s2 → exactly those two systems (four without `only`). With 1 repeat and `only` = m1/ha/s1 → `m1/ha/s1` and `m1r/ha/s1`: a cell's repeats are built with it. Only *build what the project lacks* sets `only` (`FromProject`, `src/views/Systems.tsx:48`); adding a name drops it (`grows`, `:88-91`), and the page says so (`:59`). Batch 6's plan format 2 kept `only` as it was. `planProblems` checks only that `only` is a list of strings (`plan.ts:249`), not that its cells are in the lists. |
| Systems not built here can be seen | **Confirmed: no.** A folder is gmx-cypher's only through its `build.json`, and only when the folder is `solutions/<method>/<saccharide>/<sequence>` (`readRecord`, `server/build-run.ts:744`). progress and the summary show the last build. |
| Batch can run on chosen systems | **Partly.** Batch's preview has a box per match, but it ticks every valid match when it loads (`src/views/Batch.tsx:112`), and its preset takes only a recipe, a root and a template, so nothing can arrive with chosen matches. `analyseOffer` has two templates, the walkers' and awh's (`src/lib/build/analyse.ts:10-12`). There is no template for the umbrella windows' trajectories (`9.us/<n>/`, `src/lib/build/steps.ts:128`); WHAM over the windows is offered through `whamOffer` instead. |
| Ticks | **Confirmed.** `niceTicks` (`src/core/kit.ts:1004`) with `max(3, round(iw/90))` x ticks and `max(3, round(ih/48))` y ticks (`kit.ts:1163`), steps 1, 2, 5 × 10ⁿ. Rerun for 0–3.5 nm: a 420 px chart gives 0, 1, 2, 3; 600 and 820 px give 0.5 steps; 1000 px gives 0.2 steps. No minor lines. |
| Axis names | **Confirmed.** The y name at (0, 10) and the x name end-anchored at (m.l + iw, H − 2), both 11 px in the muted colour (`kit.ts:1170`, `:1177`). Neither is centred; the y name is not turned. |
| Titles | **Confirmed.** No title in the chart's SVG. Result cards show the job's display name ("sequence · column · run N · kind", `src/lib/displayName.ts`). Exports take `job.name ?? job.title` (plus " · part") as the title (`chartExport`, `src/views/Result.tsx:75`). |
| One-curve legends | **Confirmed, and more.** In SVG/PDF/PNG exports a curve with an error becomes three series, "name", "name + σ", "name − σ" (`graphData`, `src/core/export.ts:29`), and the Matrix's `graphScene` puts every series (up to 16) in the legend, with no setting to hide it (`matrix/src/lib/export.ts:166`). So a one-curve export always has a one-line legend, and a WHAM profile with its band has three lines. On the page, four charts always pass `legend`, so one curve there also shows a one-entry legend: RDF (`Result.tsx:92`), the AWH convergence (`:243`), distance (`:347`) and gyrate (`:467`). Five already show it only for more than one curve (`legend={series.length > 1}`: H-bonds, group series, mindist, contacts, density). Sample 1 is still asked for, to see the one you mean. |
| Exports draw with the Matrix's code | **Confirmed.** SVG, PDF and PNG come from `renderExport` and `renderBatch` (`matrix/src/lib/export.ts:539`, `:550`) through `graphData` (`src/core/export.ts:21`); the page and the HTML export draw with `kit.chart`. |
| Shared x axis and pointer | **Confirmed.** `ChartPanel` takes `at`/`onAt` and `share` (`src/core/Chart.tsx:86`); `SeriesChart` (`:278`) does not pass `at`/`onAt` on. Compare's cards use them (`src/decypher/Decypher.tsx:210`). |
| Low overlap marked | **Confirmed.** The overlap table marks only an overlap of 0 as an error (`Result.tsx:325`); the caption says "no threshold is applied" (`:331`); the histogram chart (`:299`) marks nothing. Batch 6 added WHAM's empty bins in words (`binNotes`). |
| Red on charts | **Confirmed.** `destructive` classes only in the status component and destructive buttons (`docs/design-contract.md:137`, `src/core/contract.ts:58`). Batch 6 widened the error role to failed windows and qq's `X` (`design-contract.md:44`). Also: the chart palette (`Palette`, `kit.ts:84`) has no red at all, so marks on a chart need a new palette entry, which the HTML export carries too. |
| AWH and WHAM on one graph | **Confirmed refused, with two corrections.** Rerun: AWH's labels as gmx writes them, `(nm, deg or lambda state)` and `(kJ/mol)`, against WHAM's `ξ (nm)` and `E (kJ mol^{-1})` → refused on the x. **(1)** The result page's `awhAxis` label, "ξ (nm) · pull coordinate 1, distance" (`src/lib/awh.ts:156`), puts the unit before the provenance, so `quantityOf` (`src/core/cards.ts:29`), which wants the unit last, reads no unit from it; compare can't simply take that label. **(2)** WHAM's y unit `kJ mol^{-1}` is not the same text as AWH's `kJ/mol`, so with the x fixed the y would still be refused. AWH records keep the run input's units (`awhUnits`, `server/runs.ts:261`, `src/lib/record.ts:57`), so compare can name AWH's axis from them without running anything. |
| PMF over time | **Confirmed.** AWH: every stored frame along a ramp, with `awhConvergence` (`awh.ts:100`), which refuses frames on different grids. WHAM: none. gmx wham's `-b` defaults to 50 ps and `-e` to 1e+20 (`test/fixtures/gmx-2025.4/wham-h.txt:204-206`). |
| Entropy correction | **Confirmed.** `pmfNumbers` applies `transformXY(ENTROPY, …)` at the run's temperature for SymBuilder's summary only (`src/lib/build/pmf.ts:31-34`). `wellArea` is more exact than "the area below zero": it adds the trapezoids whose midpoint is below zero (`matrix/src/lib/pmf.ts:90`). This matters for question 14. |
| No code runs from text | **Confirmed.** No `eval` or `new Function` in `src/` or `server/`. The HTML export carries the kit's code as text. |
| My RDFs | **Corrected.** The H record has reference `H_Met` and the 13 selections listed. The S record (`rdf_o111_Methionine_S.run.json`) **also names its reference `H_Met`**, with different atoms: H is "125-127, 142-144, …", S is "123-242:17". `cn` is off in both. The spec's test expects rows `H_Met` and `S_Met`; the names collide, so rows have to be told apart some other way (question 22). |
| H-bond lifetimes and per-pair occupancy | **Corrected in part.** gmx hbond 2025.4 **does** write the count over time (`-num`, `test/fixtures/gmx-2025.4/hbond-h.txt:84`) and the distance distribution (`-dist`, `:86`); it has no `-ac`, `-life` or `-hbm`. `hbond-legacy` has them. `LEGACY_FORM` (`src/lib/hbond.ts:39`) offers none of the three. |
| Pairwise distances | **Confirmed.** `help-commands.txt` lists `pairdist` and `mdmat` for 2023.3 and 2025.4; no `-h` text or output sample in the fixtures. |

### 2.2 Each request's Today

| Request | Found |
|---|---|
| R1 | Section 2.1, first row. Every place that decides which systems are built goes through `systemsOf`: `server/build-run.ts:202`, `server/build-check.ts:106` and `:134`, `Systems.tsx:89`, `src/views/Build.tsx:83`, `src/lib/build/tiles.ts:66`. |
| R2 | Section 2.1, rows two and three. Also: the server lists a folder with `listFolder` (`server/files.ts:27`) and finds a batch's trajectories with `findTrajectories` (`server/batch.ts:37`). The run input and trajectory check stops early: `gmx dump -s` until `natoms` (`server/check.ts:27`) and `gmx check -f` until `# Atoms` (`:51`), so **no trajectory's length is read today**. The real `check.stderr` fixture was read to the end ("Last frame 20 time 20.000" and the timestep table), so a full read has real text to test against. `frameEstimate` (`src/lib/gmxText.ts:52`) gives the frames a run should write from its run input. Cluster jobs are matched to systems by `jobSystem` (`src/lib/build/jobs.ts:11`). Build summaries go to `<base>/logs/build_summary_<stamp>.log`, dated and never replaced (`server/build-report.ts:163-172`). |
| R3 | Section 2.1, rows four to nine, and the table in section 4. |
| R4 | Section 2.1, rows ten and eleven. Batch 6's predicted overlap is in the windows table (`src/views/Windows.tsx:36`, `:97`; `erfc`, `overlap`, `windowRows`, `lowPairs` in `src/lib/build/windows.ts`) and lists low pairs as warnings in words. k = 1000 kJ mol⁻¹ nm⁻² at 310.15 K gives σ = √(kT/k) = 0.0508 nm. The WHAM result's profile and histograms are two separate `SeriesChart`s with no shared range (`Result.tsx:278-331`). |
| R5 | Section 2.1, rows twelve to fourteen. The WHAM fixture's run input has one pull coordinate, `geometry = distance`, `dim` Y Y Y, `k = 2000`, `ref-t 300` (`test/fixtures/wham/dump-head.txt:114-134`, `:217`): a 3-D distance, for which +2kT ln r is the right suggestion. The other run input fixture (`gmx-2025.4/dump-head.txt`) has `pull = false`. |
| R6 | Section 2.1, the last three rows. `shellOf` and `peakOf` (`src/decypher/parse.ts:38`, `:44`) are what compare's peaks use (`parse.ts:56`, `:161`). `SceneState.ring` exists in the kit. |

### 2.3 What batch 6 moved

- The build plan is format 2 (stage `us`, windows); `only` and `systemsOf` are unchanged.
- WHAM has a result page with windows, centres and force constants, empty bins in words, and a PMF numbers row in the summary.
- The predicted overlap exists as numbers and words in the windows table (R4b draws it).
- Window folders are `9.us/<n>/` (R2c's windows template).

## 3. The Matrix's side (read from its source)

### 3.1 Its figure export (`matrix/src/lib/export.ts`, `exportPrefs.ts`)

- **`GraphData`** (`export.ts:45`): `file`, `kicker?`, `title`, `sub?`, `xLabel`, `yLabel`, `domain?`, `yStep?`, `note?`, `series`, `xTicks? {v, label}[]`, `parts?`, `values?`, `pins?`. A series (`GraphSeries`, `:27`) is a line, points or bars with `label`, `color`, `width`, `dash`; **there is no band or fill**.
- **`graphScene`** (`:155`) draws the figure; `renderExport` (`:539`) and `renderBatch` (`:550`) turn it into SVG, PDF or PNG.
- **Title:** drawn from `title` (with `kicker` and `sub`), when the export settings' `title` is on.
- **Legend:** every series up to 16, below, right or inside the plot (`legendAt`), plus mark and matrix-value lines. No setting hides it, and one series still gets a line.
- **Ticks:** its own nice steps of 1, 2, 2.5, 5 × 10ⁿ, at most 6 x and 5 y intervals (`buildPlotMulti`, `matrix/src/lib/seq.ts:1656-1660`). `yStep` sets the y step. **There is no x step**, but `xTicks` puts ticks and grid lines at given positions with given labels (`:173`). Rerun: 0–3.5 nm exports with 1 nm steps.
- **Grid:** on or off from the settings; no minor lines.
- **Axis names:** the y name at the top left (10 px, muted), the x name right-aligned under the axis (`:170`, `:205`).
- **Bands:** none. gmx-cypher sends σ as two dashed series today.

### 3.2 `transformXY` and `ENTROPY` (`matrix/src/lib/seq.ts:572-613`)

`ENTROPY = { kind: 'entropy' }` and `NONE`, plus a `script` kind that runs a project script. **The Matrix's own custom transform is a script, not a formula**, so question 12's formula is new in both. `TRANSFORMS` holds each kind's words; entropy's note is "corrected: + 2kT·ln r, plateau = 0". `transformXY` calls `correctCurve` (`pmf.ts:79`): y + 2·kT·ln x for x > 0, kT = 0.008314463 · T (310.15 K by default), then subtracts the mean of the last 10 % of the points, so the tail sits at zero.

### 3.3 `wellArea` and `runStats` (`matrix/src/lib/pmf.ts:90`, `:99`)

`wellArea` adds the trapezoids whose segment midpoint is below zero, over the whole curve: the area of the well, not ∫PMF dr. `runStats` returns the minimum and its index.

### 3.4 What follows for this batch

- The page and the HTML export can change freely; SVG/PDF/PNG can change only through what `GraphData` takes.
- The export's ticks can match the page without touching the Matrix: send the page's x ticks as `xTicks` and its y step as `yStep` (question 25).
- An export can't hide a one-curve legend, draw a band, draw minor lines or place axis names as the page will (section 10, "For the Matrix").
- One formula for +2kT ln r is `transformXY(ENTROPY)`. +kT ln r has no counterpart in the Matrix, so gmx-cypher would add it beside it (question 11).

## 4. Every place a chart is drawn

Titles: no chart draws its own title today; the card above it shows the job's display name. Exports take `chartExport`'s title.

| Where | Chart | Legend today | Axis names from |
|---|---|---|---|
| `Result.tsx:92` | RDF / cn curves | always | "r (nm)"; y from the file (g(r) or cn) |
| `Result.tsx:154` | energy terms, one chart each | none | "time (ps)"; the term's unit |
| `Result.tsx:203` | AWH PMF frames | a ramp (first, last) | x from `awhAxis` (the run input); "PMF (kJ/mol)" |
| `Result.tsx:243` | AWH convergence | always | "time (ps)", "ΔPMF (kJ/mol)" |
| `Result.tsx:293` | WHAM profile, its band | none; the curve is "profile" in the readout | "ξ (nm)", "E (kJ/mol)" |
| `Result.tsx:299` | WHAM histograms | a ramp | "ξ (nm)", "count" |
| `Result.tsx:347` | distance | always | from the file |
| `Result.tsx:383`, `:388` | H-bonds (pairs, count over time) | more than one curve | from the file; "time (ps)", "H-bonds" |
| `Result.tsx:415` | group series (rms and similar) | more than one curve | "time (ps)"; from the file |
| `Result.tsx:445` | RMSF | none | the residue or atom unit; "RMSF (nm)" |
| `Result.tsx:467` | gyrate | always | "time (ps)", "radius (nm)" |
| `Result.tsx:489` | mindist | more than one curve | "time (ps)", "minimum distance to <group> (nm)" |
| `Result.tsx:500` | contacts | more than one curve | "time (ps)", "atom pairs" |
| `Result.tsx:524` | density | more than one curve | from the file |
| `Result.tsx:550` | order | none | "carbon (gmx's number)", "S_CD" |
| `Decypher.tsx:210` | compare's cards (`ChartPanel` with `share`, `at`, `onAt`) | chips above the chart | gmx's labels (`src/decypher/parse.ts`) |
| `Decypher.tsx:296` | compare's one graph | chips | the same |
| `kit.ts` (`chart`, chips around `:1411`) | the HTML export | chips | the same as the page |
| `graphScene` (the Matrix) | SVG, PDF, PNG | every series, below/right/inside | `xLabel`, `yLabel` from `graphData` |
| SymBuilder | no charts (the windows' table and the summary's numbers only) | — | — |

## 5. Design pass

The mock-ups are throwaway HTML pages drawn from the real fixtures where named (the RDFs, the WHAM profile and histograms, the bootstrap band); other numbers are illustrative. They were shot in Chromium at 1280 and 1024 px, light and dark, from a scratch folder outside the repository. Only the images are committed, in `docs/img/batch-7/`, as `mock-<screen>-<theme>-<width>.png` (28 images, 1.6 MB in all). No page scrolls sideways at either width.

| Screen | Images |
|---|---|
| A chart before and after (title, legend, grid, axis names; both readings of question 8) | `mock-r3-chart-*` |
| The systems grid | `mock-r1-grid-*` |
| The overview | `mock-r2-overview-*` |
| The WHAM result, red marks, one x axis | `mock-r4a-wham-*` |
| The predicted-overlap card, small and open | `mock-r4b-predicted-*` |
| The methods comparison | `mock-r5-methods-*` |
| The interaction matrix with a cell open | `mock-r6-matrix-*` |

**R1.** Under the four lists, one grid per saccharide (methods down, sequences across), with a box per cell, per row and per column, and a count that includes the repeats.

```
which systems to build                         7 of 24 cells · 14 systems with 1 repeat   [all] [none]
 ha           WRWYCR  MMMMMMMM  AAAAAAAA  PPPPPPPP   row
              [ ]     [ ]       [ ]       [ ]
 hmr+fast+6   [x]     [ ]       [ ]       [ ]        [ ]
 hmr+slow+6   [ ]     [x]       [ ]       [ ]        [ ]
 charmm+4     [x]     [ ]       [ ]       [ ]        [ ]
 o111         ... the same, one grid per saccharide
 m9/ha/s1 was ticked but m9 is no longer in the lists: dropped
```

**R2.** One page, `#symbuilder/overview`, lists every system found under the base folder (or under a root and template), built here or not, with its stages, cluster jobs, PMFs and the check's findings in words; chosen rows open batch.

```
overview    source (•) <base>/solutions  ( ) a root and template [________]        [check 3 systems]
 [x] method      sacch.  sequence  rep  origin      stages            cluster     PMFs      check
 [x] hmr+fast+6  ha      WRWYCR    –    built here  ■■■■■■■□ 7 of 8   R 1234567   awh, us   9.multiwalker/3: 212 of 250 ns
 [ ] hmr+fast+6  ha      WRWYCR    r    built here  ■■■■■□□□          —           —         —
 [x] charmm+4    o111    MMMMMMMM  –    found       ■■■■□□□□          —           —         6.eqnpt: no .gro
 2 chosen    analysis [the walkers ▾]   [open in batch]
```

**R3.** The chart draws its own title, about twice as many ticks with minor lines between, axis names centred at body size (the y name turned, reading 1), and a legend only when there is more than one curve, with the shortest names that tell the curves apart.

```
 RDF – O111/MMMMMMMM
   20 ┤┊··┊··┊··┊··┊··┊··┊
 g    ┤  ╭╮
 (    ┤ ╱  ╲__
 r 10 ┤╱      ╲___
 )    ┤           ╲_____
    0 ┼──┬──┬──┬──┬──┬──┬──
      0.0 0.5 1.0 1.5 2.0 2.5 3.0
               r (nm)
 ── O5...S   ── CH2OH_O...S   ── CH...S
```

**R4a.** The profile and the histograms share one x range and one pointer; a low-overlap pair and poorly sampled bins are a hatched red band with a word on both charts, and a red status in the table.

```
 PMF · umbrella – O111/MMMMMMMM
 ┌────────────────────────┬▒▒▒▒▒▒▒┬──────┐
 │ ~~~ band ~~~           │▒ low ▒│      │
 └────────────────────────┴▒▒▒▒▒▒▒┴──────┘
                 │ one pointer
 Histograms · 9 windows
 ┌────────────────────────┬▒▒▒▒▒▒▒┬──────┐
 │ ∩  ∩  ∩  ∩  ∩  ∩       │▒∩▒▒▒∩▒│ ∩    │
 └────────────────────────┴▒▒▒▒▒▒▒┴──────┘
   ξ (nm), one range for both
 windows 5 ↔ 6   0.031   ● low overlap (under 0.05)
```

**R4b.** In the windows' preview, a small card draws each window's predicted Gaussian for a flat PMF and marks low pairs as R4a does; a press opens it larger.

```
 predicted overlap · for a flat PMF                 [open]
 ┌──────────────────────────────────────────────┐
 │ ∩ ∩ ∩ ∩  ∩▒▒∩  ∩ ∩    σ = √(kT/k) = 0.0508 nm│
 │          5–6: 0.049 low                      │
 └──────────────────────────────────────────────┘
```

**R5.** A system's free-energy card puts its AWH, multiwalker and umbrella PMFs on one graph, with a correction chosen (never by default), a band where one exists, two lines for an integral, and a table of each method's numbers.

```
 free energy · hmr+fast+6/ha/WRWYCR      correction [none ▾]  (suggested: +2kT ln r, a 3-D distance)
 ┌ PMF – HA/WRWYCR · corrected: +2kT ln r at 310.15 K ─────┐  method    min (kJ/mol)  at (nm)  ∫ a→b
 │ ── awh   ─ ─ multiwalker   ··· umbrella (± σ, band)     │  awh       −8.4          0.47     −1.9
 │        ┊a = 0.42      ┊b = 0.61                         │  walkers   −8.1          0.48     −1.8
 └──────────────────────────────────────────────────────────┘  umbrella  −7.6          0.46     −1.6
 your formula  y' = [ y - 2.5          ]   ok              over time  [5 WHAM jobs]
```

**R6.** At the top of an RDF comparison, a matrix of references × selections coloured by each cell's value; a cell selected rings its two groups on the structure and opens its RDF, and says what is missing with the batch that would make it.

```
 interaction matrix · g(r) at the peak        NH_N  NH_H  O5   O    OH_O ... CH2OH_H
 H_Met · Methionine_H                         ███   ██    ▒    ▒    ░        ▓
 H_Met · Methionine_S                         ███   ██    ▓    ▓    ▒        ▓
 H_Met · Methionine_S × O5...S: g = 23.0 at 0.60 nm
 ┌ structure, ringed ┐ ┌ its RDF ┐ ┌ distance, lifetime, H-bonds: not made yet → [make the batch] ┐
 fingerprints [side by side | difference]   rows matched by name
```

## 6. The plan, request by request

Budgets are lines of code without tests (batch 5 added about 1,500). Names in `test/` are the files the tests go in; a new file is marked new.

### R1 Choosing exactly the systems to build

**Current behaviour.** Section 2.1, row one; every consumer listed in 2.2 uses `systemsOf`.

**Smallest change.**
- `src/lib/build/plan.ts`:
  - `cellsOf(systems)`: every cell key of the lists.
  - `keepCells(before, after)`: when a name is added, `only` stays as it was. If it was unset (every cell), it becomes every old cell, so the new name's cells start unticked. When every cell is ticked, `only` is dropped, so a plan that builds everything is the same file as today.
  - `cleanOnly(systems)`: drops cells whose names are no longer in the lists and returns their keys, for a word.
- `src/views/Systems.tsx`:
  - the grid: one table per saccharide, a box per cell, row and column, the count with repeats; it writes `only`;
  - `grows` uses `keepCells`;
  - the note at `:59` goes.
- `src/buildDraft.ts`: the draft passes through `cleanOnly`, and the page says which cells went.

**Budget:** about 150.
**Writes:** nothing new. The draft and saved plans keep the field they already have (`only`).
**Programs:** none.

**Tests:**
- `test/build-plan.test.ts`:
  - `systemsOf builds exactly the cells in only (m1/ha/s1, m2/ha/s2)`
  - `a cell's repeats are built with it`
  - `a cell outside the lists builds nothing`
  - `cleanOnly drops cells no longer in the lists and names them`
  - `keepCells: a name added keeps the ticks and adds its cells unticked`
  - `every cell ticked drops only`
- `test/symbuilder-views.test.ts`: `the grid's row, column and cell boxes write only`
- `e2e/symbuilder.spec.ts`: `ticking m1/ha/s1 and m2/ha/s2 shows two systems in the preview`

**Risks:**
- Changing what "add a name" does to a plan that had no `only`. Today the new name builds every combination; after this, it adds unticked cells. This is the requested change and gets recorded.
- A grid of 10 × 5 × 10 cells is 500 boxes, but it is still readable as one table per saccharide.

**Questions:** 2.

### R2 Any systems in one overview, the *check* tile, and the analyses to run

**Current behaviour.** Section 2.2, R2.

**Smallest change.**
- R2a, the overview:
  - `server/api.ts` gains `GET /api/build/overview?root=` (root inside the allowed folders). It lists `<root>/<method>/<saccharide>/<sequence>` three levels down, with each system folder's stage folders and their file names (no file contents), and whether `build.json` is there (read by `readRecord`, as today).
  - A pure `overviewRows(listing, NAMES)` in a new `src/lib/build/overview.ts` turns the listing into rows. Each row has its method, saccharide, sequence and repeat, whether it was built here or found, its stages and the outputs found (the `.gro`, `.tpr`, `.xtc` each stage should leave).
  - The cluster jobs come from the cluster state through `jobSystem`.
  - The PMFs found come from gmx-cypher's own run records (AWH and WHAM) whose inputs lie under the system's folder. No guessing at file names.
  - The view is a new `src/views/Overview.tsx` at `#symbuilder/overview` (one entry in `SYM_VIEWS`, `src/lib/route.ts:42`), using R1's grid, moved into a small shared component.
- R2b, the *check*:
  - The server takes the chosen systems.
  - For each stage's run input, it runs `gmx dump -s` as today, stopped at `natoms`. This gives the temperature (`ref-t`) and the pull settings.
  - For each trajectory, it runs `gmx check -f` **read to the end** (question 26), one at a time, with a stop button.
  - A pure `checkFindings(dump, check, frameEstimate)` in `overview.ts` says each finding in words: "6.eqnpt: no .gro", "9.multiwalker/3: 212 of 250 ns".
  - The report goes to `<base>/logs/check_<YYYYMMDD_HHMM>.log`, as the build summaries are written (`server/build-report.ts`).
- R2c, from the overview to analyses:
  - Batch's preset gains `rels`: the matches to tick, all others left unticked (`Batch.tsx:112`).
  - `ANALYSE` gains `windows`: `{method}/{column}/{seq}/9.us/{run}/9.us.xtc`.
  - The overview opens batch with the root, the template and the chosen systems' matches. Nothing runs until run is pressed.

**Budget:** about 450 (R2a 220, R2b 150, R2c 80).

**Writes:**
- R2a: none. It lists folders and reads `build.json`, as today.
- R2b: `<base>/logs/check_<stamp>.log`, dated, never replaced (question 4).
- R2c: none until batch runs, and then only what batch writes today.

**Programs:** no new program.
- `gmx dump -s <tpr>`, as today (stopped at `natoms`).
- `gmx check -f <trajectory>`, with today's arguments but read to the end instead of stopped at `# Atoms`.

**Tests:**
- New `test/build-overview.test.ts`:
  - `overviewRows: built here, found, a repeat, a folder that is not a system`
  - `checkFindings from check.stderr and dump-head.txt (21 frames of 21; temperature; no pull)`
  - `checkFindings: a stage without its .gro, a trajectory short of the run input's length`
- `test/build-api.test.ts`: `the overview lists only inside the allowed folders`, `the check writes only its log in <base>/logs`
- `test/build-analyse.test.ts`: `the offer: root, template, and only the chosen matches ticked`, `the windows template finds 9.us/<n>/9.us.xtc`
- `e2e/symbuilder.spec.ts`: `the overview: a built and a found system, check, open in batch`

**Risks:**
- Reading a long trajectory to the end takes time: a 250 ns `.xtc` with a frame every 10 ps is 25,000 frames. The check runs one trajectory at a time, shows which one, and can be stopped.
- A found system's stages are known only from its folder names (`4.minim` … `9.us`).
- A base folder with thousands of systems is a long listing. It is three levels of names, but the page lists them in pages of a hundred.

**Questions:** 3, 4, 21, 26.

### R3 Charts: titles, legends, grid and ticks, axis names

**Current behaviour.** Section 2.1 and the table in section 4.

**Smallest change.**
- R3a, `kit.ts`:
  - `niceTicks` gains the 2.5 step and twice the count (`iw/45`, `ih/28`). With that, 0–3.5 nm at 420 px gives 0.5 nm steps.
  - `chart` draws minor lines halfway between ticks.
  - A step per axis quantity (`{ unit: step }`) comes from settings → charts (`src/core/exportPrefs.ts` or a sibling, kept in this browser like the export settings). The HTML export carries the step.
- R3b:
  - `kit.chart` draws the title, and the axis names centred at body size in the foreground colour, the y name turned (question 8).
  - A new pure `chartTitle(template, fields)` in `src/lib/displayName.ts`, with `{analysis}` from a table (rdf → RDF, wham and awh → PMF, hbond → H-bonds, …). The template sits in `src/views/ExportSettings.tsx` beside the file name template.
  - A new pure `legendNames(curves)` (the shortest fields that tell curves apart: group, sequence, column/sequence, method, run) in `src/core/kit.ts`.
  - `SeriesChart` shows a legend only for more than one curve, so its `legend` prop goes.
  - Compare's cards and one graph, and the HTML export's chips, use `legendNames`.
- R3c, `src/core/export.ts` `graphData`:
  - `title` from the template;
  - `xTicks` and `yStep` from the page's ticks (question 25);
  - band series as question 23 decides;
  - the rest goes in "For the Matrix".

**Budget:** about 350 (R3a 80, R3b 200, R3c 70).
**Writes:** none on disk; the step and title settings are kept in this browser, as the export settings are.
**Programs:** none.

**Tests:**
- `test/core-chart.test.ts`:
  - `niceTicks: 0–3.5 nm at 420 px → 0.5 steps`
  - `0–80 kJ/mol`
  - `a negative PMF`
  - `a step setting of 0.25`
  - `steps of 2.5 where they fit`
- `test/display-name.test.ts`: `chartTitle: fields → "RDF – HA/WRWYCR"; no project match → today's title`
- `test/core-chart.test.ts`: `legendNames: one system; two sequences; two saccharides and two sequences; one curve → none`
- `test/export.test.ts`: `graphData: a band gives no band series (question 23); the page's ticks as xTicks and yStep`
- `test/contract.test.ts`: the chart rules

**Risks:**
- Every chart changes look at once. Saved views keep their data but are drawn the new way.
- More ticks on a narrow card can crowd the labels, so the count keeps a floor and a ceiling per width.
- The SVG/PDF/PNG exports will still differ from the page in the legend, the axis names and the minor grid, whatever is chosen, until the Matrix offers them.

**Questions:** 5, 6, 7, 8, 9, 23, 24, 25.

### R4 Umbrella charts

**Current behaviour.** Section 2.2, R4.

**Smallest change.**
- R4a:
  - A new pure `poorIntervals(pairs, bins, threshold)` in `src/lib/wham.ts` gives the x intervals to shade, each with its word ("low overlap 0.031", "no data in bins").
  - `kit.chart` gains shaded intervals: a hatched red band with its word, drawn in a new `destructive` palette entry.
  - The WHAM result (`Result.tsx:278-331`) draws the profile and the histograms with one `share` and one pointer. This means `SeriesChart` passing `at`/`onAt` on to `ChartPanel`.
  - The overlap table marks pairs under the threshold.
  - The threshold (0.05 by default) is set in settings.
- R4b:
  - A new pure `predictedCurves(windows, temp)` in `src/lib/build/windows.ts` gives each window's Gaussian at its centre with σ = √(kT/k).
  - A small card in `src/views/Windows.tsx` draws them with `kit.chart` and the same shading for `lowPairs`, and opens larger on a press. It says "for a flat PMF".

**Budget:** about 250 (R4a 150, R4b 100).
**Writes:** none.
**Programs:** none.

**Tests:**
- `test/wham.test.ts`: `poorIntervals: pairs and bins → shaded intervals; the threshold from settings; none at 0.05 when all overlaps are higher`
- `test/build-windows.test.ts`: `predictedCurves: k = 1000 at 310.15 K → σ = 0.0508 nm; centres → peaks`
- `test/result-page.test.ts`: `the WHAM result: both charts share x and pointer; a low pair shaded with its word` (renderToStaticMarkup)
- `test/symbuilder-views.test.ts`: `the predicted-overlap card, small and open`
- `test/contract.test.ts`: `destructive on charts only for insufficient sampling`

**Risks:**
- The contract's colour rule changes (question 10).
- Red has to reach 3:1 against the card for marks in both themes. The hatching and the word keep it from being colour alone.

**Questions:** 10.

### R5 Free-energy methods side by side (7b if the split is taken)

**Current behaviour.** Section 2.1, rows twelve to fourteen; section 3.2 and 3.3.

**Smallest change.**
- R5a:
  - `src/core/cards.ts` gives `unlike` a quantity from the record where one exists: AWH's from `awhUnits`; WHAM's ξ and its unit from the pull geometry (nm for distances, degrees for angles).
  - `kJ mol^{-1}` and `kJ/mol` count as one unit.
  - The free-energy card (question 16) in the overview shows each PMF with its minimum, where it is, its area (`wellArea`, as the summary does) and its method.
- R5b:
  - A new `src/lib/correct.ts` holds the corrections. +2kT ln r is `transformXY(ENTROPY)`; +kT ln r is the same with 1 kT and the same tail shift (question 11).
  - The formula parser is a small tokenizer and recursive-descent parser over the question 12 grammar, which returns a tree or a refusal in words, and an evaluator over that tree. No `eval`, no `new Function`.
  - The correction or formula is named in the title or caption, in `GraphData.note`, in saved views and in the HTML export.
  - The temperature comes from the record's run input.
- R5c:
  - `bandOf(curves)` gives the mean ± sd over repeats, on the shared range, interpolated linearly.
  - `integral(x, y, a, b)` is a trapezoid integral, placed with ⌘/Ctrl-click (question 14).
- R5d:
  - `whamOverTime(record, n)` gives N WHAM argvs (same `-b`, `-min`, `-max`, `-bins`; `-e` at k/N of the data), through `whamArgv` (`src/lib/wham.ts:141`).
  - The N profiles are read as frames for `awhConvergence` and drawn as a ramp.

**Budget:** about 650 (R5a 120, R5b 220 with the parser, R5c 150, R5d 160).

**Writes:**
- R5d: N WHAM output folders (question 27), each written as a WHAM run writes today.
- The formula and corrections are saved in views (the vault's view files, as today), with a new field.

**Programs:**
- `gmx wham`, N times, with `-e` added to arguments it already builds.
- `-e` is in its `-h` (`wham-h.txt:206`), so `whamOptionProblems` accepts it.

**Tests:**
- `test/cards.test.ts`: `unlike: AWH (from awhUnits) and WHAM accepted; an RDF still refused; kJ mol^{-1} = kJ/mol`
- New `test/correct.test.ts`:
  - `+2kT ln r equals transformXY(ENTROPY) on awh_t20.xvg`
  - `+kT ln r by hand`
  - `the formula: valid expressions; constructor, alert(1), x.y, [], unbalanced parentheses, unknown names refused in words`
- `test/awh.test.ts`: `bands from two repeats (sample 4)`, `integrals on a straight line and on the fixture profile`
- `test/wham.test.ts`: `over time: the N argvs; frames on one grid; awhConvergence on them`
- `test/formats.test.ts`: `a saved compare view from before this batch still reads`

**Risks:**
- A formula saved in a view and opened in an HTML export runs only through the evaluator; the tests prove the refusals.
- WHAM over time needs a fixed `-min`/`-max`; a WHAM run without them takes them from its full profile.
- The data's time span comes from the run input (`nsteps`, `dt`), not from reading every `pullx`.

**Questions:** 11–16, 27.

### R6 The interaction matrix and fingerprints (7b if the split is taken)

**Current behaviour.** Section 2.1, the last three rows; section 2.2, R6.

**Smallest change.**
- R6a:
  - A new pure `interactionMatrix(rdfs, rule)` in `src/decypher/matrix.ts`. Rows are the references (named as question 22 decides), columns the selections, and cells the value by the rule (question 17).
  - Drawn at the top of compare (`src/decypher/Decypher.tsx`) when at least one RDF is shown, in the ordered ramp, its number and r on hover.
- R6b:
  - A selected cell sets `SceneState.ring` to the two groups' atoms and opens below the matrix.
  - Its RDF (the existing card); its distance distribution and lifetime (question 18: computed from mindist or pairdist time series by `lifetime(series, cutoff, dt)`); its H-bond occupancy (question 19: from `-num`).
  - What is missing says so and offers the batch with the cell's groups.
- R6c:
  - `diffMatrix(a, b)` matches rows and columns by name; cells only one side has are greyed and named.
  - Matrices shown side by side, or as a difference.

**Budget:** about 750 (R6a 250, R6b 300, R6c 200); about 150 more if `gmx pairdist` becomes a command.

**Writes:**
- None from the matrix itself.
- The batches it offers write what batch writes today, into the folders batch already uses.

**Programs:**
- `gmx hbond` and `gmx mindist` as they are today (one per cell, through batch).
- `gmx pairdist` only if question 18 says so: a new command definition with fixed arguments and options from its `-h` (sample 2).

**Tests:**
- New `test/decypher-matrix.test.ts`:
  - `the matrix from the real RDF fixtures: two rows (H_Met twice, told apart), 13 columns, the values against peakOf and shellOf`
  - `lifetimes from a made-up series with known runs`
  - `difference matrices: matching, missing and extra cells`
- `test/decypher-kit.test.ts`: `a cell selected rings both groups`
- `e2e/decypher.spec.ts`: `the matrix tops an RDF comparison; a cell opens`

**Risks:**
- Noisy RDFs. On the fixtures `shellOf` often picks a small first bump: O5...S in the H file has its first shell at 0.24 nm, g = 2.5, but its peak at 0.54 nm, g = 18.4 (question 17).
- The reference names collide (question 22).
- A cell's 3D needs the structure loaded for that system.

**Questions:** 17–22.

## 7. Samples I need

None of these are in the repository. I won't build a parser or a fake without them.

1. **A chart where you see the one-line "profile" legend** (a screenshot or the export). The code shows where it comes from (section 2.1); this confirms which one you mean.
2. If question 18 is (a): `gmx pairdist -h` (2025.4, or the version you run), and its output for one trajectory with your groups.
3. If question 19 is (b): a `gmx hbond-legacy -hbm` map and `-life` output for one pair of your groups.
4. **Two of your AWH PMFs from repeats of one system** (r1 and r2), for the band (question 13).
5. **One RDF comparison you actually look at:** its jobs or records, so the matrix is built on your real groups. Also: is the S file's reference really named `H_Met` in your index, or should it be `S_Met`?
6. **The pull geometry of one of your run inputs** (the `pull-coord` lines of `gmx dump -s`) for question 11. The WHAM fixture's run input (a 3-D distance) covers the code path; yours tells me what to suggest for your systems.

The RDF fixtures' records hold a cluster path with your user name in their command lines. Any sample with paths or names I'll ask about before committing.

## 8. Size and order

| Request | Lines (code) | Phase |
|---|---|---|
| R1 | about 150 | 1 |
| R2 | about 450 | 1 |
| R3 | about 350 | 2 |
| R4 | about 250 | 2 |
| R5 | about 650 | 3 |
| R6 | about 750 (900 with pairdist) | 4 |
| **All** | **about 2,600** | |

That is well above batch 5's 1,500, so I recommend the split (question 1): **7a = R1–R4** (about 1,200) and **7b = R5–R6** (about 1,400). 7b's plan is in this report; at 7b's start I re-check it against the code 7a leaves and stop once more. The order within 7a is the spec's: R1, R2a–c, R3a–c, R4a–b.

## 9. Questions

Questions 1–21 are section 6's, each with what the code says. Questions 22–27 are new from Phase 0.

1. **Split.** (a) Two batches: 7a = R1–R4, 7b = R5–R6, each with its own stop. (b) One batch. (c) Three: R1–R2, R3–R4, R5–R6. *Recommendation: (a). The total is about 2,600 lines.*
2. **The systems grid.** (a) As you wrote: the lists stay; under them a grid of boxes per saccharide, ticked by row, column or alone, saved as `only`; a name added adds its cells unticked. (b) A plain list of cells with a box each. *Recommendation: (a). Two details to confirm:*
   - *A plan with no `only` (every cell) that gets a new name keeps its old cells ticked and the new ones unticked.*
   - *A plan with every cell ticked is saved without `only`, as today.*
3. **What the overview shows.** (a) The folders under `<base>/solutions/` by the notebook's names, repeats included (the method folder with `r`, as `systemsOf` names it), each marked built here (`build.json`) or found. (b) Also any root with a path template, as batch has. *Recommendation: (a) and (b).*
4. **The *check* tile.** (a) Its own tile. (b) A check after each stage during a build. (c) Both. *Recommendation: (a), but as a button in the overview, not a stage in the build plan.*
   - *A plan stage would change the plan format, and `planProblems` fixes the stages.*
   - *(b) goes to the backlog.*
   - *Its report goes to `<base>/logs/check_<YYYYMMDD_HHMM>.log` beside the build summaries.*
5. **Titles.** (a) A title template in settings → export beside the file name template, by default `{analysis} – {column}/{sequence}`; where the job matches nothing, today's title. (b) No template; a fixed rule. *Recommendation: (a).*
   - *The title is drawn in the chart, so the page and the HTML export carry it; SVG/PDF/PNG get it as `GraphData.title`.*
   - *The fields are written as the folder names write them, so "o111" stays "o111". Your example "RDF – HA/WRWYCR" would need an upper-case column. Should the template upper-case `{column}`?*
6. **Legends.** (a) One curve: no legend anywhere; its name goes into the title or the readout. Several: each named by the shortest fields that tell them apart (group, sequence, column/sequence, method, run). A band is never legend entries. (b) Today's per-chart choices. *Recommendation: (a).*
   - *On the page, this removes the one-entry legends of RDF, the AWH convergence, distance and gyrate.*
   - *In SVG/PDF/PNG, a one-curve legend can't be hidden today (question 24).*
7. **Ticks and grid.** (a) About twice as many ticks, steps of 1, 2, 2.5, 5 × 10ⁿ, light minor lines between; settings → charts take a step per axis quantity (for example nm: 0.25) or "auto". (b) Today's ticks with only the setting added. *Recommendation: (a).*
8. **Axis names.** Reading 1: the x name centred under the axis, the y name centred beside its axis and turned to read upwards, both at body size in the foreground colour. Reading 2: the same, but the y name level, beside the middle of its axis. Both are in `mock-r3-chart-*`. *Recommendation: reading 1. Reading 2 needs about 40 px more on the left, and more for a long name such as "E (kJ/mol)".*
9. **Exports.** (a) Change the page and the HTML export; pass the Matrix what `GraphData` already takes; put the rest in "For the Matrix". (b) Draw SVG/PDF/PNG with `kit.chart` (they stop matching the Matrix's figures). *Recommendation: (a). What `GraphData` takes, from section 3.1:*
   - *a title;*
   - *x ticks at given positions (`xTicks`) and a y step (`yStep`);*
   - *a note.*

   *It takes no band, no legend switch, no minor lines and no axis-name placement. Questions 23–25 settle the details.*
10. **Red marks.** (a) A neighbouring pair whose overlap is under a threshold in settings (0.05 by default; T117 had none), and WHAM's empty or poorly sampled bins, are shaded on the histograms and the profile in the `destructive` role, with a word on the chart and in the table. The contract allows that role on charts for "insufficient sampling" only. (b) Marks in the table only, as today, at the threshold. *Recommendation: (a). One note from the code:*
    - *The chart palette has no red, so it gains one entry from the theme's `destructive`, which the HTML export carries too.*
    - *WHAM 2025.4 writes "no data point in bin" lines; "poor sampling" lines come only from 2022.3, which isn't in the fixtures.*
11. **Entropy corrections.** (a) Off by default on result pages; offered as none, +2kT ln r (the Matrix's, a 3-D distance), +kT ln r (a distance in a plane), or your formula. gmx-cypher suggests one from the run input's pull geometry and `dim`, and never applies one silently. SymBuilder's summary keeps the Matrix's (T229). (b) Only +2kT ln r and the formula. *Recommendation: (a). Two details:*
    - *+kT ln r shifts the tail to zero as the Matrix's correction does (`correctCurve`), so the two are comparable.*
    - *Geometries other than `distance` (direction, angle, …) get no suggestion.*
12. **Your formula.** `y' = f(x, y, kT, T)` with + − × ÷ ^, parentheses, numbers, and ln, log10, exp, sqrt, abs, min, max; anything else refused in words; recorded with the chart, in saved views and in every export's note. *Recommendation: as written. The Matrix has no such formula (its custom transform is a project script), so this is gmx-cypher's own grammar; I'd ask the Matrix to read the same text later.*
13. **Bands.** (a) For AWH, mean ± standard deviation over a system's repeats (r1 … rN), on the shared range, named that way, never "bootstrap"; none from one run. WHAM keeps its bootstrap band. (b) No AWH bands. *Recommendation: (a), after sample 4.*
14. **Integrals.** You wrote "as the Matrix's `wellArea`, on that interval", but `wellArea` counts only the trapezoids below zero, so it is not ∫PMF dr where the curve rises above zero. (a) ∫PMF dr from a to b (trapezoids), named "∫ from a to b". (b) `wellArea` on [a, b], named "area below zero from a to b". (c) Both. *Recommendation: (a) for the two lines, placed with ⌘/Ctrl-click. The card's "area" stays the Matrix's `wellArea` over the whole curve, as the summary shows it. I'll ask before adding a Boltzmann-weighted integral.*
15. **The umbrella PMF over time.** (a) One press makes N WHAM jobs (5 by default) with the same `-b`, `-min`, `-max` and bins, `-e` at 1/N … N/N of the data, shown as AWH's frames are (a ramp and `awhConvergence`). (b) Not in this batch. *Recommendation: (a). A WHAM run without `-min`/`-max` takes them from its full profile, so every frame has one grid. Where they write is question 27.*
16. **Where methods are compared.** (a) A system's free-energy card in the overview, and compare's one graph once axis names come from the run inputs; differences only over the shared range, interpolated linearly, said so. (b) Compare only. *Recommendation: (a). From the code:*
    - *compare names AWH's axis from `awhUnits`, which records already keep, and WHAM's from the pull geometry, instead of from `awhAxis`'s label (whose unit isn't last);*
    - *`kJ mol^{-1}` and `kJ/mol` count as the same unit.*
17. **The matrix's source and its value.** (a) Built from the RDFs being compared: each RDF's reference is a row, each selection a column. (b) A new interaction analysis per trajectory. *Recommendation: (a). On the cell's value, the code disagrees with the first-shell default:*
    - *On your fixtures `shellOf` often picks a small first bump (O5...S in the H file: first shell 0.24 nm, g = 2.5; peak 0.54 nm, g = 18.4).*
    - *Options: (i) the first shell; (ii) the highest peak (`peakOf`, the filled mark on today's RDF charts); (iii) the coordination number where `-cn` was written.*
    - *Recommendation: (ii) by default, (i) and (iii) on a switch, and each cell's r with its value on hover.*
18. **Distance distributions and contact lifetimes per cell.** (a) `gmx pairdist`, a new tool: one run per trajectory gives the minimum distance of every residue–group pair over time. (b) `gmx mindist` per cell, as a batch made from the matrix: no new tool, an existing parser and real fixtures. Either way, the distribution and the lifetime (the mean time under a cutoff, 0.35 nm by default, with the frame spacing said) are computed here. *Recommendation: (b) for 7b. (a) needs sample 2 and a new command definition; I'd add it later if (b) is too slow on your systems.*
19. **H-bond occupancy per cell.** (a) One `gmx hbond` run per cell; the occupancy is the share of frames with at least one H-bond, from `-num`, which 2025.4 writes (section 2.1 corrects the spec here). (b) `gmx hbond-legacy -hbm` per row. *Recommendation: (a), as a batch made from the matrix.*
20. **Fingerprints across sequences.** (a) Matrices side by side, and a difference matrix where rows and columns match by name; cells only one side has are greyed and named. (b) Rows also matched by position. *Recommendation: (a); then ask whether position matching is wanted, once you've seen it on sample 5.*
21. **Words and places.** *Recommendation:*
    - *the overview at `#symbuilder/overview` (one more SymBuilder view);*
    - *the matrix at the top of compare when at least one RDF is shown;*
    - *the contract gains* overview*,* check*,* interaction matrix *and* fingerprint*.*
22. **Rows when two references share a name** (new). Both fixtures name their reference `H_Met`, with different atoms. (a) The row is the reference's name, with the record's file name (or sequence and column) after it when two share a name, as the kit already names RDFs in a morph (`refLabels`). (b) Rows by atoms. *Recommendation: (a). Sample 5 tells me whether S should be `S_Met`.*
23. **Bands in SVG/PDF/PNG** (new). The Matrix's figures draw no band. (a) Drop the two σ series; `note` says "± σ from N bootstraps: not drawn in this format"; ask the Matrix for a band. (b) Keep today's two dashed σ lines with their legend entries until the Matrix draws bands. *Recommendation: (a), which follows your rule that a band is never legend entries. The σ stays on the page, in the HTML export and in the data.*
24. **A one-curve legend in SVG/PDF/PNG** (new). The Matrix always draws a legend line per series. (a) Accept one line until the Matrix offers no legend; ask it. (b) Send an empty label (a swatch with no text). *Recommendation: (a).*
25. **Ticks in SVG/PDF/PNG** (new). (a) Send the page's x ticks as `xTicks` and its y step as `yStep`, so the export's ticks match the page (no minor lines). (b) Leave the Matrix's own ticks (1 nm steps for 3.5 nm). *Recommendation: (a). It keeps the page and its export alike, but the export will then differ from a figure the Matrix makes of the same data.*
26. **A trajectory's length in the *check*** (new). Today `gmx check` stops after the first frame. (a) Read to the end, one trajectory at a time, with progress and a stop button, compared with `frameEstimate`. (b) Read the run's `.log` for its last step: no program, but no real md log is in the fixtures (it needs a sample). (c) Report only that the file exists and its size. *Recommendation: (a).*
27. **Where the PMF over time writes** (new). Today WHAM writes to `<common folder of the run inputs>/wham/`. (a) `<common folder>/wham_time/1of5/` … `5of5/`, each with the usual WHAM file names. (b) Beside it as `wham_1of5/` … *Recommendation: (a): one folder per set, nothing replaced (a set made again gets `wham_time_2/`).*

## 10. For the Matrix (draft)

Collected for the final report; nothing in `matrix/` changes.

1. A legend switch, at least "no legend for one series" (question 24).
2. A band series: a fill between two curves, kept out of the legend (question 23).
3. An x step beside `yStep` (today `xTicks` stands in), and minor grid lines.
4. Axis names centred, the y name turned, as an export setting (question 8).
5. The +kT ln r correction (a distance in a plane) in `TRANSFORMS`, so both apps use one formula (question 11).
6. A formula transform read as data (the grammar of question 12), beside the script kind.
7. Batch 6's request stands: a PMF type for WHAM's profile.

## 11. Your answers (2026-12-11)

Given one question at a time and recorded as T269–T294 in [`decisions.md`](decisions.md). What they change in this plan:

- **Three batches** (T269): 7a = R1–R2 (about 600 lines), 7b = R3–R4 (about 600), 7c = R5–R6 (about 1,150 after the two cuts below), all on `cypher-batch-7`.
- **R2b** (T294): a trajectory's length comes from the end of its run's `.log`, so the *check* runs only `gmx dump -s` (as today) and no longer needs `gmx check`. The `.log` reader waits for sample 7.
- **R5d** (T283), the umbrella PMF over time, is not in this batch; question 27 falls away.
- **R6b** (T286): the distance distribution and lifetime are left for later; samples 2 and 3 are no longer needed.
- **Samples still needed:** 1 (the one-line legend), 4 (two repeat AWH PMFs), 5 (one RDF comparison you use, and whether the S file's reference is `S_Met`), 6 (one run input's `pull-coord` lines), and a new **7**: the last 100 or so lines of an md `.log` from a run that finished and from one that was cut short, with the stage they belong to.

