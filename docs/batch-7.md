# Task: gmx-cypher batch 7 — any systems, clearer charts, free-energy methods side by side, an interaction matrix

**gmx-cypher** (`cypher/`) runs my GROMACS analyses, compares their results, and through **SymBuilder** builds my peptide × saccharide systems up to the cluster stages; batch 6 added umbrella sampling (windows, qq, WHAM). This batch makes four things better. **Systems:** I choose exactly which systems to build (method1/ha/sequence1 with method2/ha/sequence2, not every combination), and I can pick any systems, built here or not, to see them in one overview, check them and choose what to analyse. **Charts:** real titles, legends that only appear when they tell curves apart, a denser grid, axis names that are easy to read, poor umbrella sampling marked in red, the histograms and the profile on one shared x axis, and the predicted overlap of my windows as a picture. **Free energy:** AWH, multiwalker AWH and umbrella sampling compared for a system, with optional entropy corrections, my own correction formula, uncertainty bands, an integral over an interval I choose, and the PMF over simulation time. **Interactions:** at the top of an RDF comparison, a matrix of peptide residues × saccharide groups that summarises the many RDFs, H-bond results and distance curves; a cell shows its atoms in 3D and opens its own results; matrices are compared between sequences, saccharides, methods and replicates.

| # | Request | Kind | Section |
|---|---|---|---|
| R1 | Choosing exactly the systems to build | builder | 8 |
| R2 | Any systems in one overview, a *check* tile, and the analyses to run on them | builder | 9 |
| R3 | Charts: titles, legends, grid and ticks, axis names | charts | 10 |
| R4 | Umbrella charts: poor sampling in red, one x axis, the predicted overlap as a picture | charts | 11 |
| R5 | Free-energy methods side by side: corrections, my formula, bands, integrals, the PMF over time | analysis | 12 |
| R6 | The interaction matrix and fingerprints | compare | 13 |

Take your time with each request. A small, correct, tested change is worth more than a fast one. When you are unsure, ask (section 0.5).

**What this spec knows:**
- It was written from the copy of `cypher/` I uploaded **before batch 6** (no `.git`, no `matrix/`). Batch 6 changes the build plan, qq and WHAM; Phase 0 checks every **Today** below against the code after batch 6, and says what moved.
- Anything marked **verified** was read in that code or run: lint ran on that copy with Node 22.23; the probes in section 3 called gmx-cypher's own functions (`unlike`, `quantityOf`, `systemsOf`, and `niceTicks`'s rule); the real files named are in `test/fixtures/`.
- The Matrix (`matrix/`) was not in the upload: what it does (its figure export, `transformXY`, `wellArea`) is **documented**, from how gmx-cypher calls it, and Phase 0 reads it.
- Wherever this spec and the code disagree, the code wins; tell me when that happens.

---

## 0. How to work on this task

### 0.1 Repository

- The git root is **the-matrix**: `cypher/` (gmx-cypher, a submodule) beside `matrix/` (the Matrix). **Paths in this spec are relative to `cypher/`**, unless they start with `matrix/`.
- **`matrix/` is read-only.** `npm test` runs `scripts/matrix-pinned.mjs` first; keep it passing at every commit. Anything this batch wants from the Matrix goes into the report's "For the Matrix" list (section 18).
- Work on a new branch, `cypher-batch-7`, from where batch 6 ended. Record that hash, and the-matrix's, in the Phase 0 report.

### 0.2 Living documents (in `docs/`)

- Save this spec as `batch-7.md`.
- Add a **Batch 7** section to `roadmap.md` with the checklist in section 5. Keep the existing backlogs.
- Continue `decisions.md` from the next free **T** number after batch 6 (batch 6 started at T234), one line of rationale each.
- Amend `design-contract.md` where this batch changes a rule (sections 10, 11 and question 10 change some), and keep `src/core/contract.ts` and its tests in step.
- Save the Phase 0 report as `batch-7-phase0.md`, and finish with `batch-7-report.md` (section 18).

### 0.3 Phase 0: Investigate, design and plan (no code changes)

Scratch scripts are fine, outside the repository. Commit only the Phase 0 documents and small screenshots in `docs/img/batch-7/`.

1. **Baseline.** Run lint, build, Vitest and Playwright in `cypher/`. Record the numbers (batch 6's report has the last ones). If anything fails, stop and tell me.
2. **Check this spec against the code after batch 6.** For each request, confirm or correct its **Today**, with file references. Section 3 is a start, not the whole check.
3. **Read the Matrix's side** of what this batch touches: its figure export (`renderExport`, `renderBatch`, `GraphData` in `matrix/src/lib/export`): what a figure takes (title, legend, ticks, grid, bands); `transformXY` and `ENTROPY` in `matrix/src/lib/seq`; `wellArea` and `runStats` in `matrix/src/lib/pmf`. Say what each does, from its source.
4. **Find every place a chart is drawn** (result pages, compare's cards and one graph, the HTML export, SVG/PDF/PNG exports, SymBuilder) and where each gets its title, legend and axis names; a table.
5. **Design pass:** for each request, one sentence and an ASCII wireframe; then screenshots in light and dark at 1280 and 1024 px of: a chart before and after (title, legend, grid, axis names); the systems grid; the overview; the WHAM result with red marks and one x axis; the predicted-overlap card; the methods comparison; the interaction matrix with a cell open. Throwaway mock-ups are fine; commit only the images.
6. **For each request R1–R6, write:** current behaviour (verified, with files); the smallest change that meets the requirements, with every file you will touch; a code budget; **writes** (every new place on disk gmx-cypher would write to); **programs** (every new program or argument list); tests by name; risks; open questions with options and your recommendation.
7. **Ask me for the samples in section 4,** and don't build a parser or a fake without real text.
8. **Size and order.** Estimate each request in lines of code (batch 5 added about 1,500); this batch is most likely two (question 1).
9. **Questions.** One numbered list at the end of the report, starting from section 6.

**Then STOP and wait for my answers.** Do not start Phase 1 until I reply.

### 0.4 Phases 1–n: one roadmap item at a time

For each item, in roadmap order:

1. Re-read its section, the design contract and the approved plan. If anything has changed since Phase 0, stop and ask.
2. **Write the tests first,** and check that they fail for the right reason.
3. Make the smallest change that makes them pass.
4. **Review your own diff:** simplify, delete what became dead, match the surrounding names, remove debug output.
5. Run lint, build and Vitest (which includes the `matrix/` check); for anything that changes a screen, Playwright too.
6. **Run the item's manual checks in Chromium** and watch the console; screenshot every visual check in light and dark. Mark anything you can't run (a real `gmx`, the cluster, my data) as **not run**, and list it for me. Never report a check as passed unless you ran it.
7. Update `roadmap.md`, `decisions.md`, and `design-contract.md` if a rule changed.
8. Commit (section 17).
9. Give me a short summary (3–5 lines): what changed, net lines, tests added, manual checks run or not run, anything you want me to look at.

**At the end of each phase, stop and wait for my go-ahead.**

### 0.5 When to stop and ask

Ask instead of guessing when:
- a request is ambiguous, or has more than one reasonable behaviour or look;
- gmx-cypher would start a program it doesn't start today, or with arguments that aren't fixed in code (`gmx pairdist` is question 18);
- gmx-cypher would write anywhere new, change a file it didn't write, or delete anything;
- a change would alter a number (a PMF value, a correction, an integral, an overlap, a tick), a stored record, a saved view, a saved build plan, an existing file name or address, or how an old file is read;
- a chart on the page and its export would stop matching, or gmx-cypher would stop matching the Matrix where both show the same thing (the contract's first rule);
- the contract's colour roles would change (question 10);
- an item would exceed its code budget by more than about 50 %;
- you want a dependency that isn't already in `cypher/`;
- a parser, a fake tool or a test needs real output you don't have.

Batch your questions, each with options and a recommendation. Don't ask about anything the code, the docs, the contract or this spec already settles.

---

## 1. Principles

### 1.1 Minimal, concise code

- **Extend what exists before adding anything.** Systems: `Systems.only` and `systemsOf` (`src/lib/build/plan.ts`) already build any list of cells. Charts: one chart, `kit.chart` (`src/core/kit.ts`), drawn by `ChartPanel` and `SeriesChart` (`src/core/Chart.tsx`) and by the HTML export; shared ranges (`ChartOptions.share`) and a pointer shared between charts (`at`/`onAt` on `ChartPanel`) exist. Free energy: `awhConvergence` and `awhAxis` (`src/lib/awh.ts`), `neighbourOverlaps` (`src/lib/wham.ts`), `pmfNumbers` (`src/lib/build/pmf.ts`). Compare: `unlike` and `quantityOf` (`src/core/cards.ts`), the structure's `ring` (`SceneState`).
- **Every decision is a pure function, with table-driven tests:** cells, the overview's rows, ticks, titles, legend names, the red marks, corrections, the formula, integrals, the matrix's values.
- **One copy of ticks, ranges and chart drawing** (the contract's enforcement table): new chart behaviour goes into `kit.chart`, not beside it.
- **Delete code that becomes unused.** No commented-out code, no `TODO` without a roadmap entry.

### 1.2 Design and front-end practice

- **The design contract decides** (`docs/design-contract.md`). Its first rule: where gmx-cypher and the Matrix show the same thing (a chart, an export), gmx-cypher matches the Matrix unless the contract says otherwise. This batch changes how charts look, so each change is written into the contract first (question 9).
- The quality floor stays: keyboard everywhere, contrast 4.5:1 for text and 3:1 for marks in both themes, `prefers-reduced-motion`, every screen at 1024 px, no console errors, status changes announced. Red marks also carry a word or pattern, never colour alone.

### 1.3 Running programs and files safely

Unchanged, from the README's *Safety* section: no shell; 127.0.0.1 only, the token, a local Host and Origin; paths from the page checked against the allowed folders; the vault read-only except `_inbox/` and `gmx-cypher/`.

What this batch adds (each in the Phase 0 report under **writes** and **programs**):
- **The overview reads, and writes nothing** in a system's folder; it lists folders under the base folder (inside the allowed folders).
- **The *check* tile** runs only programs gmx-cypher already runs (`gmx check`, `gmx dump`), and writes at most its report in `<base>/logs/` (question 4).
- **My correction formula is data, never code.** It is parsed by a small whitelisted grammar and never passed to `eval`, `new Function` or a `<script>`. This matters: a formula is saved in views (in the vault, which others may read) and carried in HTML exports, which run the kit's code in whoever opens them.
- **A new gmx tool** (`gmx pairdist`, if question 18 says yes) is one more command definition: fixed arguments, options from its own `-h`, its outputs named as every other command's.

### 1.4 Data practice

- **GROMACS output stays exactly as gmx wrote it.** Corrections, formulas, integrals and bands are computed for display and export, and are always named with what was done: "+2kT ln r at 310.15 K", "your formula: y − 2.5", "∫ from 0.5 to 1.2 nm".
- **One formula, one place:** the standard entropy correction is the Matrix's `transformXY(ENTROPY, …)`, as for the PMF numbers (T229).
- **Every derived number shows its inputs:** the temperature (from the run input), the interval, the threshold, the number of repeats behind a band.

---

## 2. Scope limits

- `matrix/` stays unchanged. `tank/` is not touched.
- No new dependency. No undo/redo.
- Not in this batch (backlog): editing GROMACS outputs; a 3D trajectory player; new free-energy methods; a cluster-side analysis runner.
- Bugs you find along the way go into the backlog, unless they sit on lines this batch already changes.

---

## 3. What was verified for this spec

**Baseline,** on the uploaded copy before batch 6 (Node 22.23, `npm ci` in a separate folder):

| Check | Result |
|---|---|
| `npx oxlint` | 0 warnings, 0 errors, 302 files (run) |
| `tsc -b`, `vite build`, Vitest | **not run** (they need `matrix/`). Batch 5's report §9: Vitest 1390 passed, 1 skipped |
| Playwright | **not run**. Batch 5's report: 18 passing |

**Claims checked:**

| Claim | What the check found |
|---|---|
| Any set of systems can be built | **The model can, the page can't.** `Systems.only` (a list of `method/saccharide/sequence` cells) makes `systemsOf` build only those. **Probed:** methods m1, m2, saccharide ha, sequences s1, s2, `only` = m1/ha/s1 and m2/ha/s2 → exactly `solutions/m1/ha/s1` and `solutions/m2/ha/s2` (without `only`, 4). But only *build what the project lacks* sets `only` (`src/views/Systems.tsx`, `FromProject`), and adding any name drops it (`grows`): "a name added here builds every combination again". |
| Systems not built here can be seen | **No.** progress and summary show the last build; a system folder counts as gmx-cypher's only through its `build.json` (`readRecord` in `server/build-run.ts`). |
| Batch can run on chosen systems | **Yes.** Batch's preview has a box per match (`chosen` in `src/views/Batch.tsx`); `analyseOffer` (`src/lib/build/analyse.ts`) gives a root and a path template by the notebook's names. |
| Ticks | `niceTicks` in `kit.chart` asks for `max(3, round(plot width / 90))` ticks, with steps of 1, 2, 5 × 10ⁿ. **Computed:** 0–3.5 nm on a 420 px chart gives 0, 1, 2, 3; on 600 px, 0, 0.5 … 3.5. No step of 2.5, and no minor grid lines. |
| Axis names | `kit.chart` writes the y name at the top left and the x name at the bottom right, both 11 px in the muted colour; neither is centred, and the y name is not turned. |
| Titles | The chart's SVG has no title; the card above it shows the job's display name (`displayName`: "row · column · run · command" from the connected project's pattern). Exports take `title` = the job's display name (`chartExport` in `src/views/Result.tsx`). |
| One-curve legends | On a result page a legend appears only when `legend` is passed; the WHAM profile passes none, and its curve is named "profile" in the readout. In SVG/PDF/PNG exports (`graphData` in `src/core/export.ts`), a curve with a band becomes three series, "profile", "profile + σ" and "profile − σ", and the Matrix draws the export's legend (**documented**: Phase 0 confirms with an export where I see the one-line legend). |
| Exports draw with the Matrix's code | **True.** SVG, PDF and PNG come from the Matrix's `renderExport`/`renderBatch` through `graphData`; the HTML export and the page draw with `kit.chart`. Changing `kit.chart` changes the page and the HTML export, not the SVG/PDF/PNG. |
| Shared x axis and pointer | `ChartOptions.share` gives charts one range; `ChartPanel` takes `at`/`onAt` (an x pointed at elsewhere), but `SeriesChart` does not pass them on. |
| Low overlap marked | The WHAM result's overlap table marks only an overlap of 0 as an error (`Result.tsx`); no threshold (T117); the histogram chart marks nothing. |
| Red on charts | The contract allows `destructive` classes only in the status component and destructive buttons (source scan in the contract's enforcement table). |
| AWH and WHAM on one graph | **Refused today.** compare reads gmx's own axis labels (`src/decypher/parse.ts`), and `unlike` needs the same x name and unit. **Probed:** AWH's `(nm, deg or lambda state)` against WHAM's x as gmx writes it (`\xx\f{} (nm)`) or as `ξ (nm)`, with its y in `kJ mol⁻¹` or `kJ/mol` → refused each time, on the x. The AWH result page labels its axis from the run input (`awhAxis`); compare does not. |
| PMF over time | **AWH: exists** (every stored frame along a ramp, with `awhConvergence`). **WHAM: no.** `awhConvergence` refuses frames on different grids, and gmx wham picks its range from the data unless `-min`/`-max` are set. |
| Entropy correction | `pmfNumbers` applies the Matrix's `transformXY(ENTROPY, …)` (+2kT ln r, the tail at zero) for SymBuilder's summary only; result pages and compare show gmx's PMF as written. `wellArea` is "the area below zero" (`pmf.ts`'s own comment). |
| No code runs from text | No `eval` or `new Function` anywhere in `src/` or `server/`. The HTML export carries `decypherKit.toString()` as its code. |
| My RDFs | **Real record** `test/fixtures/decypher/rdf_o111_Methionine_H.run.json`: reference `H_Met`, 13 selections that are saccharide groups (`NH_N...S`, `NH_H...S`, `O5...S`, `O...S`, `OH_O...S`, `OH_H...S`, `CH...S`, `CH2...S`, `CH3_C...S`, `CH3_H...S`, `CH2OH_CH2...S`, `CH2OH_O...S`, `CH2OH_H...S`). `-cn` is written only when asked (`rdfArgs`). |
| H-bond lifetimes and per-pair occupancy | `gmx hbond` (2024 and later) writes the pairs found, the count over time and distributions; no lifetime, no per-pair map (`gmx-2025.4/hbond-h.txt`). `gmx hbond-legacy` in 2025.4 has `-ac`, `-life` and `-hbm` (`hbond-legacy-h.txt`); `LEGACY_FORM` offers none of them. |
| Pairwise distances | `gmx pairdist` and `gmx mdmat` are in both GROMACS versions (`help-commands.txt`, 2023.3 and 2025.4); no `-h` text or output sample in the fixtures. |

---

## 4. Samples to ask me for

1. A screenshot or export of a chart where I see the one-line "profile" legend.
2. If question 18 is yes: `gmx pairdist -h`, and its output for one trajectory with my groups.
3. If question 19 is (b): a `gmx hbond-legacy -hbm` map and `-life` output for one pair of my groups.
4. Two of my AWH PMFs from repeats of one system, for the band (question 13).
5. One RDF comparison I actually look at: its jobs or records, so the matrix is built on my real groups.
6. The pull geometry of one of my run inputs (the `pull-coord` lines of `gmx dump -s`), for question 11.

---

## 5. Roadmap

Copy this into `docs/roadmap.md`, and keep it current.

**Why this order:**
- **Systems first:** small, and the overview is where R5 and R6 are reached from.
- **Charts before the free-energy work:** R4 and R5 draw with the new chart rules.
- **The interaction matrix last:** the largest piece, built on charts and compare as they then are.

### Phase 0: Plan and design
- [ ] Baseline recorded; section 3 confirmed or corrected after batch 6; the Matrix's side read
- [ ] Every chart's title, legend and axis names in a table; design pass with screenshots
- [ ] Phase 0 report for R1–R6; samples asked for
- [ ] Questions answered; decisions recorded; the split and order confirmed

### Phase 1: Systems (R1, R2)
- [ ] R1 The systems grid: cells ticked, kept when names are added
- [ ] R2a The overview: any systems, built here or not
- [ ] R2b The *check* tile
- [ ] R2c From the overview to analyses

### Phase 2: Charts (R3, R4)
- [ ] R3a Ticks and grid: denser by default, a setting per axis
- [ ] R3b Axis names, titles, legends
- [ ] R3c Exports, as question 9 decides
- [ ] R4a WHAM result: red marks, one x axis, one pointer
- [ ] R4b The predicted overlap card

### Phase 3: Free energy (R5)
- [ ] R5a AWH, multiwalker AWH and WHAM on one graph
- [ ] R5b Corrections and my formula
- [ ] R5c Bands and integrals
- [ ] R5d The umbrella PMF over time

### Phase 4: Interactions (R6)
- [ ] R6a The matrix from the RDFs compared
- [ ] R6b A cell: 3D, distance distribution, contact lifetime, H-bond occupancy, RDF
- [ ] R6c Fingerprints compared

### Phase 5: Finish
- [ ] README, contract, fresh-context review, report

### Backlog (add to it, don't do it)
- A check tile after each stage during a build.
- Requests for the Matrix (section 18).

---

## 6. Decisions to put to me in Phase 0

Each needs options and your recommendation in the report. The recommendations below are mine; change them if the code says otherwise.

1. **Split.** *Recommendation: two batches: 7a = R1–R4 (systems and charts), 7b = R5–R6 (free energy and interactions), each with its own Phase 0 report section and stop.*
2. **The systems grid.** *Recommendation: the lists stay (methods, saccharides, sequences, repeats); under them, every combination as a grid of boxes, ticked by row, by column, or one by one, saved as `only`; a name added adds its cells unticked, instead of building every combination again (a change from today, recorded).*
3. **Which systems the overview can show.** *Recommendation: the folders under `<base>/solutions/` by the notebook's names (`{method}/{saccharide}/{sequence}`, repeats included), each marked built here (its `build.json`) or found; and, for others, a root and path template as batch has.*
4. **What the *check* tile is.** My reading: a tile that builds nothing; for each chosen system, built here or not, it reads which stages' outputs exist, the trajectories' length (`gmx check`), the run inputs' temperature and pull settings (`gmx dump`), and fills the overview. Options: (a) that, as its own stage; (b) a check after each stage during a build; (c) both. *Recommendation: (a), with (b) in the backlog; its report goes to `<base>/logs/` beside the build summaries.*
5. **Titles.** *Recommendation: a title template in settings → export beside the file name template, by default `{analysis} – {column}/{sequence}` (my project's column is the saccharide), where `{analysis}` is the quantity (RDF, PMF, H-bonds, distance, RMSD, …); where the job's folder matches nothing, today's title. Systems from SymBuilder fill the fields from their path.*
6. **Legends.** *Recommendation: one curve: no legend anywhere (page, HTML, exports), its name goes into the title or the readout. Several: each curve named by the shortest set of fields that tells them apart, in this order: group, `{sequence}`, `{column}/{sequence}`, method, run. An error band is a band, never legend entries.*
7. **Ticks and grid.** *Recommendation: by default about twice as many ticks as today, with steps of 1, 2, 2.5 and 5 × 10ⁿ, and light minor lines between them; settings → charts takes a step per axis quantity (for example x in nm: 0.25), or "auto".*
8. **Axis names.** I wrote "in the middle of the axis, perpendicular to their axis". *Recommendation: the x name centred under the x axis; the y name centred beside the y axis, turned to read upwards along it (as most plotting tools draw it); both at body size in the foreground colour. Show me both readings in the design pass.*
9. **Exports.** SVG, PDF and PNG are drawn by the Matrix, which this batch can't change. Options: (a) change the page and the HTML export, pass the Matrix what its `GraphData` already takes (a title, no band series), and put the rest in "For the Matrix"; (b) draw these exports with `kit.chart` too (they would stop matching the Matrix's figures). *Recommendation: (a), after Phase 0 reads what `GraphData` takes.*
10. **Red marks.** *Recommendation: a pair of neighbouring windows whose overlap is under a threshold in settings (0.05 by default; T117 had none), and WHAM's empty or poorly sampled bins (batch 6), are shaded on the histogram and the profile in the contract's `destructive` role, with a word in the legend and the table; the contract allows that role on charts for "insufficient sampling" only.*
11. **Entropy corrections.** *Recommendation: off by default on result pages (gmx's PMF as written); offered as: none; +2kT ln r (the Matrix's, for a 3-D distance); +kT ln r (a distance in a plane); my formula. gmx-cypher suggests one from the run input's pull geometry and dimensions (sample 6), and never applies one silently. SymBuilder's summary keeps the Matrix's, as T229.*
12. **My formula.** *Recommendation: `y' = f(x, y, kT, T)` with + − × ÷ ^, parentheses, numbers, and ln, log10, exp, sqrt, abs, min, max; anything else refused in words; recorded with the chart, in saved views and in every export's notes.*
13. **Bands.** WHAM's bootstrap band exists. gmx awh gives none, and walkers share one bias, so they give one PMF. *Recommendation: for AWH, mean ± standard deviation over a system's repeats (r1 … rN, sample 4), named that way, never "bootstrap"; none from one run.*
14. **Integrals.** *Recommendation: between two vertical lines placed with ⌘/Ctrl-click (today's gesture): the area ∫PMF dr (as the Matrix's `wellArea`, on that interval) shown in the marks list; ask me before adding a Boltzmann-weighted integral (a binding constant).*
15. **The umbrella PMF over time.** *Recommendation: one press makes N WHAM jobs (5 by default) with the same `-b`, `-min`, `-max` and bins, and `-e` at 1/N, 2/N … of the data; shown together as AWH frames are (a ramp, and `awhConvergence`).*
16. **Where methods are compared.** *Recommendation: a system's free-energy card in the overview (the AWH, multiwalker and WHAM PMFs found for it, each with its numbers), and compare's one graph, once axis names come from the run inputs (section 3). Differences between curves only over their shared range, interpolated linearly, said so.*
17. **The matrix's source.** Options: (a) built from the RDFs being compared: each RDF's reference is a row (`H_Met`), each selection a column (the 13 saccharide groups); (b) a new interaction analysis run per trajectory. *Recommendation: (a): it summarises what I already run. A cell's value: the first-shell peak's g(r) by default, or the coordination number where `-cn` was written.*
18. **Distance distributions and contact lifetimes per cell.** *Recommendation: `gmx pairdist` (a new tool: one run per trajectory gives the minimum distance of every residue–group pair over time), then the distribution and the lifetime (the mean time under a cutoff, 0.35 nm by default, with the frame spacing said) computed here. Otherwise `gmx mindist` per pair (many runs).*
19. **H-bond occupancy per cell.** Options: (a) one `gmx hbond` run per cell (the share of frames with at least one H-bond); (b) `gmx hbond-legacy -hbm` per row. *Recommendation: (a), as a batch made from the matrix.*
20. **Fingerprints across sequences.** Rows differ between sequences (`H_Met` against `H_Trp`). *Recommendation: matrices side by side, and a difference matrix where rows and columns match by name; cells only one side has are greyed, in words; ask me whether rows should also match by position.*
21. **Words and places.** *Recommendation: the overview at `#symbuilder/overview`; the matrix at the top of compare when at least one RDF is shown; the contract gains *overview*, *check*, *interaction matrix* and *fingerprint*.*

---

## 7. Files you will mostly work with

| Area | Files |
|---|---|
| Systems | `src/lib/build/plan.ts`, `src/views/Systems.tsx`, `src/views/SymBuilder.tsx`, `src/buildDraft.ts`, `src/views/Summary.tsx`, `src/lib/build/analyse.ts`, `src/lib/build/tiles.ts`, `src/lib/build/steps.ts`, `server/build-run.ts`, `server/build-report.ts`, `server/api.ts` |
| Charts | `src/core/kit.ts`, `src/core/Chart.tsx`, `src/core/export.ts`, `src/core/exportPrefs.ts`, `src/ui/legend.tsx`, `src/views/ExportSettings.tsx`, `src/lib/displayName.ts`, `src/views/Result.tsx` |
| Free energy | `src/lib/awh.ts`, `src/lib/wham.ts`, `src/lib/build/pmf.ts`, `src/views/Awh.tsx`, `src/views/Wham.tsx`, `server/wham.ts`, `server/awh.ts` |
| Compare | `src/decypher/Decypher.tsx`, `src/decypher/parse.ts`, `src/decypher/panels.tsx`, `src/decypher/state.ts`, `src/decypher/export.ts`, `src/core/cards.ts`, `src/lib/rdf.ts`, `src/lib/hbond.ts`, `src/lib/mindist.ts`, `src/lib/distance.ts` |
| Contract and tests | `docs/design-contract.md`, `src/core/contract.ts`, `test/*.test.ts`, `test/fixtures/`, `e2e/*.spec.ts` |

---

## 8. R1: Choosing exactly the systems to build

### Today (verified)
- Section 3: `Systems.only` and `systemsOf` build any cells; the page sets `only` from the project alone, and a name added drops it.

### Requirements
- The grid of question 2 under the lists: each cell ticked or not, by row, by column or alone; the count of systems to build, repeats included.
- The preview, the files check, the landing check and *build N systems* use exactly the ticked cells (they all go through `systemsOf`).
- *build what the project lacks* ticks those cells, as now.
- The draft keeps `only`; an `only` naming a cell no longer in the lists is dropped, with a word.

### Tests
- `systemsOf` table: the two-cell case of section 3; repeats; a cell outside the lists.
- The grid's ticks → `only`; a name added keeps the others' ticks.
- Playwright: tick m1/ha/s1 and m2/ha/s2, see two systems in the preview.

### Manual checks
- systems at 1024 px, light and dark, with 3 × 2 × 4 cells.

---

## 9. R2: Any systems in one overview, a *check* tile, and the analyses to run

### Today (verified)
- Section 3: only the last build is shown; `build.json` decides what is gmx-cypher's; batch's `chosen` and `analyseOffer` exist.

### R2a The overview
- Systems chosen from question 3's sources, by the same grid as R1. Each row: method, saccharide, sequence, repeat; built here or found; which stage folders and outputs exist; its cluster jobs (batch 6's match); its PMFs found (R5).
- Read only: nothing is written in a system's folder.

### R2b The *check* tile
- As question 4 decides. Its findings are in the overview's rows, each in words ("6.eqnpt: no .gro", "9.multiwalker/3: 212 of 250 ns").

### R2c From the overview to analyses
- Choose systems and an analysis (a recipe, or the walkers'/awh's/windows' templates): batch opens with its root and template and only those systems' matches ticked. Nothing runs until I press run.

### Tests
- The folder listing → rows, as a table (built here, found, a repeat, a folder that is not a system).
- The check's findings from real `gmx check` and `gmx dump` text (`test/fixtures/gmx-2025.4/check.stderr`, `dump-head.txt`).
- The offer: root, template and the ticked matches.

### Manual checks
- The overview with a mix of built and found systems, light and dark, 1024 px.

---

## 10. R3: Charts — titles, legends, grid and ticks, axis names

### Today (verified)
- Section 3: ticks, axis names, titles, one-curve legends, and which code draws which export.

### R3a Ticks and grid
- As question 7 decides, in `kit.chart`'s `niceTicks` (one place). 0–3.5 nm on a 420 px chart gets 0.5 nm steps, or 0.25 with the setting.

### R3b Axis names, titles, legends
- Axis names as question 8 decides; titles as question 5; legends as question 6, in `SeriesChart`, compare's cards and one graph, and the HTML export.

### R3c Exports
- As question 9 decides. If the Matrix's figures keep their own look, the report says so per export format.

### Tests
- `niceTicks` table: ranges and widths → ticks (0–3.5 at 420 px; 0–80 kJ/mol; negative PMFs; a step setting).
- Title template: fields → title, with and without a project match.
- Legend names: curves from one system, from two sequences, from two saccharides and two sequences.
- `graphData`: a curve with a band gives no band series in the legend (if question 9 allows).
- Contract tests updated for the chart rules.

### Manual checks
- Before and after screenshots of an RDF, an AWH PMF, a WHAM profile and a compare one graph, light and dark, 1280 and 1024 px.

---

## 11. R4: Umbrella charts

### Today (verified)
- Section 3: overlap 0 marked in the table only; `share` and `at`/`onAt` exist; batch 6 adds the predicted overlap numbers in the systems preview and WHAM's empty bins.

### R4a The WHAM result
- The histograms and the profile share one x range and one pointer (hovering one shows the line on both).
- Red marks as question 10 decides, on both charts and in the overlap table, each with a word.

### R4b The predicted overlap card
- In the windows' preview (batch 6): a small card drawing each window's predicted distribution (a Gaussian at its centre, σ = √(kT/k)) and their overlaps, with low pairs marked as in R4a; it opens larger on a press. The predictions are batch 6's numbers, drawn; the card says "for a flat PMF".

### Tests
- The marks: overlaps and bins → shaded intervals, as a table; threshold from settings.
- The predicted curves: centres and k → curves (k = 1000 at 310.15 K: σ = 0.0508 nm).
- Component tests for both cards (`renderToStaticMarkup`).

### Manual checks
- The fixture windows (`test/fixtures/wham/`) with one pair forced low; the card small and open; light and dark.

---

## 12. R5: Free-energy methods side by side

### Today (verified)
- Section 3: AWH and WHAM refused on one graph; AWH frames over time exist, WHAM's don't; the correction only in SymBuilder's summary; WHAM's band only.

### R5a On one graph
- compare names a PMF's axes from its run input as the result page does (`awhAxis` for AWH; WHAM's ξ in nm and kJ/mol), so AWH, multiwalker AWH and WHAM PMFs of a system share one graph. The free-energy card as question 16 decides: each PMF's minimum, where it is, its area, and its method.

### R5b Corrections and my formula
- As questions 11 and 12 decide; the temperature from the run input. A chart with a correction says which, in its title or caption, and every export carries it.

### R5c Bands and integrals
- As questions 13 and 14 decide.

### R5d The umbrella PMF over time
- As question 15 decides.

### Tests
- `unlike` with run-input axis names: AWH and WHAM accepted, an RDF still refused.
- Corrections: +2kT ln r against the Matrix's `transformXY` on `test/fixtures/awh/out/awh_t20.xvg`; +kT ln r by hand.
- The formula parser: valid expressions; `constructor`, `alert(1)`, `x.y`, `[]`, unbalanced parentheses, unknown names refused.
- Bands from two repeats (sample 4); integrals on a straight line and on the fixture profile.
- WHAM over time: the N jobs' argv; frames on one grid; `awhConvergence` on them.

### Manual checks
- One system's three PMFs on one graph, with and without a correction, with a band and an integral; light and dark.

---

## 13. R6: The interaction matrix and fingerprints

### Today (verified)
- Section 3: my RDFs (reference `H_Met`, 13 saccharide groups); `-cn` optional; H-bond and pairwise tools; the structure's `ring`.

### R6a The matrix
- At the top of compare (question 21): rows and columns as question 17 decides, from the RDFs shown; each cell's value in the ordered ramp, its number on hover, rows and columns named as the groups are (labels included).

### R6b A cell
- Selecting a cell rings its two groups' atoms on the structure, and opens below the matrix: its RDF; its distance distribution and contact lifetime (question 18); its H-bond occupancy (question 19). What is missing says so, and offers the batch that would make it, with the cell's groups.

### R6c Fingerprints
- Matrices compared between sequences, saccharides, methods or repeats, as question 20 decides.

### Tests
- The matrix from the real RDF fixtures (`test/fixtures/decypher/rdf_o111_Methionine_H.*`, `…_S.*`): rows `H_Met` and `S_Met`, 13 columns, the values against `peaks`.
- Lifetimes from a made-up time series with known runs; the distribution from sample 2.
- Difference matrices: matching, missing and extra cells.

### Manual checks
- The matrix with my RDFs (sample 5), a cell open, its atoms ringed; light and dark, 1024 px.

---

## 14. Testing (all requests)

- **Vitest, in Node:** pure functions with table-driven tests; components with `renderToStaticMarkup` (T179).
- **Real text only.** Fakes answer with real output (section 4); a test that needs output you don't have waits for my sample.
- **Frozen formats:** a saved compare view and a build draft from before this batch, read first, if either format changes.
- **Playwright:** the systems grid, the overview, one chart before and after, the WHAM result, the matrix.
- **Real-tool tests** run when `GMX` is set, and are listed as run or not run.

---

## 15. Documentation

`README.md`: *SymBuilder* (the grid, the overview, the *check* tile), *Results* and *Compare* (titles, legends, ticks, the red marks, one x axis, corrections, formula, bands, integrals, the PMF over time, the matrix), *Exports* (what each format shows), *Safety* (the formula is data; any new tool). The contract and `roadmap.md` as above.

---

## 16. Acceptance criteria

- **A. Systems.** I tick m1/ha/s1 and m2/ha/s2 and exactly those two are built; the overview shows systems built here and elsewhere, checked, and opens batch on the ones I choose.
- **B. Charts.** A 3.5 nm chart shows 0.5 nm steps (or my setting) with a minor grid; axis names are centred and readable; the title reads like "RDF – HA/WRWYCR"; a one-curve chart has no legend; several curves are told apart by the shortest names.
- **C. Umbrella.** Low overlap and poor bins are red, with a word; histograms and profile share their x axis and pointer; the predicted overlap card opens.
- **D. Free energy.** One system's AWH, multiwalker and WHAM PMFs share one graph; a correction or my formula is applied only when I choose, named everywhere; bands, integrals and the PMF over time work as decided.
- **E. Interactions.** The matrix tops an RDF comparison; a cell rings its atoms and opens its results or the batch that would make them; fingerprints compare.
- **F. Quality.** Lint, build, Vitest and Playwright pass; no console errors; light and dark at 1024 px; lines and tests reported for each item.

---

## 17. Commits

- One commit per roadmap item, its ID first (`R3a: denser ticks and a minor grid, a step per axis in settings`), plus one each for the Phase 0 documents and the final report.
- Every commit passes lint, build and tests on its own (check the commit, not the working tree), and leaves `matrix/` unchanged.
- Stage files by name. Never commit my data, or samples with my name or paths (ask first).
- Don't amend, rebase or force-push, and don't push unless I ask.

---

## 18. Final report: `docs/batch-7-report.md`

1. **Summary table:** item → status → commit → code lines added/removed → test lines → tests passing → decisions.
2. **Per request:** what changed and why, before and after, known limitations.
3. **Section 3, completed:** every claim confirmed or corrected after batch 6.
4. **Charts:** the Phase 0 table of every chart, final; what each export format shows.
5. **Screenshots** (`docs/img/batch-7/`), light and dark, of each request's screen.
6. **Tests:** counts before and after; which ran with real tools; the manual checks, each passed, failed or not run.
7. **Writes and programs:** every place gmx-cypher now writes and every program it now starts, matching the README.
8. **For the Matrix:** requests (its figures' titles, legends, ticks and bands; anything else), each with its reason.
9. **Review:** what the fresh-context review found and what was done.
10. **History:** `git log --oneline` for the batch, and `git diff --stat` from the baseline, showing `matrix/` unchanged.
