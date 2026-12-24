# Batch 8a — Phase 0 report

Everything sent to the Matrix in one go ([`batch-8a.md`](batch-8a.md)). No code of gmx-cypher changed in Phase 0. The report has the baseline, section 3 checked against the code, where the prompt and the code disagree, the shared functions and how the HTML export gets them, the mock-ups, the plan for each request, and the questions.

## 1. Baseline

| | |
|---|---|
| gmx-cypher | `3e232d0`: its main branch, with batch 7 and batch 8b to 8d merged |
| the-matrix | `b36882d`: `main`, with the Matrix's feature batches 4a, 4b and 4c merged; it pins gmx-cypher at `3e232d0` |

| Check | Result |
|---|---|
| `scripts/matrix-pinned.mjs` | passes |
| `npx oxlint` | 0 warnings, 0 errors |
| `npm run build` | passes |
| Vitest | **2259 passed, 1 skipped** |
| Playwright | **40 passed** (scratch config with this container's Chromium) |

Nothing failed. Your own GROMACS, the cluster, qq and your data were not run.

**The branch is `cypher-batch-8a`, not `cypher-batch-8`.** You asked me to leave `cypher-batch-8` alone while another session worked on it. That session has finished and its work is merged, so the new branch starts from a main branch that has all of it.

## 2. Section 3 against the code

| Claim | Found |
|---|---|
| WHAM's profile doesn't reach the Matrix | **Holds.** `src/lib/commands.ts:186` keeps it back, with the reason. The page's sentence is in `src/views/Result.tsx`, not in `Wham.tsx`. The reason no longer holds: the Matrix reads the profile as a PMF since its batch 4b. |
| A send carries no setup | **Holds.** `server/send.ts` copies one file; `server/space.ts` copies the record. |
| gmx-cypher knows the setup in pieces | **Holds, and it knows more since 8c.** Every step in `build.json` has the SHA-256 of each file it read, and each mdp text is kept in `<system>/inputs/` (T402, T412). |
| 91 names from 21 modules | Now **81 names from 18 modules** in `src/` and `server/`, and 96 from 21 with the tests. |
| Compare lists only RDFs from the vault | **Holds** (`server/decypher.ts:65`, `:111`). |

**Run outside the repository:** a set made from the test data (nine windows, profile, error, histograms, nine mdp files), written as `<name>.part`, renamed, then read, planned and attached with the Matrix's own code on gmx-cypher's server side. It landed at the right row, column and group as run 2, was kept as umbrella at 300 K with nine windows, its error band and its setup, and the inbox was empty afterwards. Planning took about 60 ms.

## 3. Where the prompt and the code disagree

1. **The walkers' mdp can be told by its SHA-256** for a system built since batch 8c. The comparison of every setting with `9.multiwalker_mdout.mdp` is needed only for a system built before that, or not built by gmx-cypher.
2. **A window rerun since the PMF was made has another run input and another mdp.** The files the PMF was made from are then in `9.us/replaced/<n>_<stamp>/` or `9.us/removed/`. The set takes a window's mdp only from the folder whose run input has the SHA-256 the WHAM record names. If there is none, that window goes without an mdp and the set says so.
3. **The record copy with each window's centre and k (L3) is done already**, in session 3 (`src/lib/space.ts`).
4. **Most of the shared rules never run in the HTML export.** It holds the computed curves and sentences, not the code for corrections, formulas, zero, range, bands, integrals, overlaps, poor intervals or titles. Only three parts have to reach it as text: the ticks, the legend names, and where the words of marked stretches go.
5. **The two mdp readers are no longer the same.** Batch 8d's review changed gmx-cypher's to GROMACS's own rule (T490). Run on both: with `d-t = 0.002` the Matrix's finds no time step; with `dt = 0.004` and then `dt =` with nothing after it, the Matrix's finds none and GROMACS runs at 4 fs. Importing the Matrix's as it is would undo T490. Section 7 has the way round it, and the fix for the Matrix is in section 9.
6. **The dialog says "only g(r), not the cumulative number" for every result**, a WHAM histogram included. R3b corrects it.
7. **`landingFor` misreads a result in `9.us` or `7.awh`** (T314): it takes the wrong folder as the sequence. The set's group, column and sequence come from `placeOf`, which reads them correctly (T312).

## 4. The shared functions

*Argument* means: `decypherKit(data, shared)` gets the function as an argument. The page passes the import. The HTML export writes the same functions as text beside the kit.

| Function | Here, deleted | In the Matrix (`src/lib/`) | Called by | The HTML export |
|---|---|---|---|---|
| `niceTicks`, `stepRefused`, `cleanSteps`, `axisOf`, `X_AXIS`, `Y_AXIS` | `src/core/kit.ts:1143`–`1185` | `axis.ts` | `kit.chart`, settings | argument |
| `unitOf` | `kit.ts:1170` | `axis.ts`, `axisUnit` | `kit.chart`, figures, settings | argument |
| legend names (`legendNames`) | `kit.ts:1326` | `seq.ts`, `tellApart` | the kit's cards, compare, exports | argument, with about 8 lines in the kit that say which fields count first |
| where the words of marked stretches go | in `kit.chart` | `seq.ts`, `placeWords` | `kit.chart` | argument |
| corrections, formula, zero, ranges, difference, integral, band | `src/lib/correct.ts`, all 193 lines | `correct.ts` (the same text) | `freeEnergy.ts`, `pmfGraph.ts`, `pmfResult.ts`, `build/pmf.ts`, settings | not needed: values |
| overlaps, low pairs, poor intervals, limits | `src/lib/wham.ts` (`neighbourOverlaps`, `isLow`, `LIMITS`, `pairBand`, `poorIntervals`) | `overlap.ts` | the WHAM result, `freeEnergy.ts`, `build/windows.ts`, settings | not needed: values |
| title template (`chartTitle`) | `src/lib/displayName.ts` | `exportPrefs.ts`, `fillTitle` | cards, one graph, figures | not needed: the finished title |
| mdp reader (`mdpValue`, `mdpSettings`, `mdpSummary`) | `src/lib/build/mdp.ts:19`–`75` | `mdp.ts` | the build, windows, checks | not needed |
| band, minor lines, axis names, marked stretches, shared x range, plots under a plot | the stand-in notes in `src/core/export.ts`; `poorNote`, `poorWords` | `export.ts`, `GraphData` | figures | not needed |

**How the text is made.** A function's own source isn't enough: in the built page `axisOf` calls `niceTicks` by a shortened name, and the source alone stops with "r is not defined" (tried). So each function is written with the helpers it calls, under the names they call each other by, inside one function of their own. The shared code is 2.7 KB in a file of about 120 KB.

| Tried, the text against the functions themselves | Result |
|---|---|
| the built page | 507 calls, no difference |
| the same without shortened names, and the development server | 507 calls each, no difference |
| Playwright's loader, Vitest's loader | 378 calls and one test, no difference |

**The risk:** a later change in the build could give two functions the same shortened name. A test therefore builds the page as `npm run build` does, makes the text from that build, and runs it.

**No number changes.** Compared so far with random input:

| | Cases | Differences |
|---|---|---|
| legend names | 60,000 | none |
| ticks and steps | 40,000 | only where every value is a whole number and none is in view: today no tick, then one. No chart of gmx-cypher has that. |
| low pairs, poor intervals on the test histograms | 1 | none |
| titles | the default and typed templates | only a typed word before an empty field (question 7) |

R1 starts by writing every number of every fixture's result page, compare and summary into a file with today's code. A test compares with that file from then on.

## 5. Mock-ups

Made in a throwaway page from gmx-cypher's own components, shot in Chromium. Nothing scrolls sideways at either width.

| Screen | Images in `img/batch-8/` |
|---|---|
| The send dialog, an umbrella result (R3) | `mock-send-umbrella-{light,dark}-{1280,1024}.png` |
| The same for a system gmx-cypher didn't build, with an out-of-date PMF | `mock-send-found-*` |
| *send PMFs* from the overview (R4) | `mock-send-many-*` |
| Not a mock-up: the WHAM figure as the Matrix's code draws it from the test data (R2) | `trial-wham-figure-{light,dark}.png` |

![The send dialog](img/batch-8/mock-send-umbrella-light-1280.png)
![A system found on disk](img/batch-8/mock-send-found-light-1280.png)
![Many systems](img/batch-8/mock-send-many-light-1280.png)
![The WHAM figure](img/batch-8/trial-wham-figure-light.png)

## 6. The plan, request by request

Budgets are lines of code without tests.

### R1 One copy of every shared rule

**Today:** gmx-cypher has its own copy of every rule in section 4.

**Smallest change**
- `src/core/shared.ts` (new): the Matrix's functions the kit needs, and their text for the export.
- `src/core/kit.ts`: takes them as an argument; its own ticks, legend rule and word placement go.
- `src/core/index.ts`, `src/decypher/export.ts`: pass them, as functions and as text.
- `src/lib/correct.ts`: deleted; its importers read the Matrix's.
- `src/lib/wham.ts`, `src/lib/build/windows.ts`, `src/core/chartPrefs.ts`: the Matrix's `overlap.ts`. The Matrix's version counts windows by their place, gmx-cypher's names them by their own number (T356), so the words get the numbers afterwards.
- `src/lib/displayName.ts`: the title. `src/lib/build/mdp.ts`: the reader.

**Budget:** 90 added, about 420 deleted. **Writes:** none. **Programs:** none.

**Tests:** `the numbers of every fixture, as before` (its file made first, with today's code) · `core.test.ts: one copy, with the new names` · `the shared code as text, from a real build: the same answers` · `an HTML page with a correction, a formula, a band and a shaded interval opens offline` (Playwright, network off) · `d-t and an empty dt, as GROMACS reads them` (exists, stays).

**Risks:** the text in the export (above). The words of marked stretches move by 2 to 4 px, to the Matrix's rows.

### R2 Figures

**Today:** `graphData` (`src/core/export.ts:48`) computes its own ticks and writes a note for the band and the marked stretches. The profile and the histograms are two figures.

**Smallest change**
- `src/core/export.ts`: `graphData` passes the band, the marked stretches, the x range, the axis names and the page's steps. The Matrix then draws the minor lines, and no legend for one curve. The own ticks and the notes go.
- `src/views/Result.tsx`: the profile's *export* gives one figure, with the histograms under it on one x axis, as the page shows them. The histograms' own *export* gives them alone, as today.
- `src/decypher/Decypher.tsx`: the steps passed on.

**Budget:** 60 added, 70 deleted. **Writes:** none. **Programs:** none.

**Tests:** `graphData with a band` · `one curve: no legend` · `a shaded interval, with its word` · `a shared x range` · `the WHAM result: one figure, two plots, one x axis` · `the SVG read back: band, stretches, words, minor lines` · `the notes of T291 and T292 are gone` · Playwright: page and figure of each chart.

**Risk:** figures of RDFs change too: grid lines between the ticks, the axis names along the axes, no legend for one curve. That is what the Matrix's own figures look like. The report gets a table of every chart with page and figure side by side.

### R3 A free-energy result sent as a set

**R3a, the set's files**
- `src/lib/feSet.ts` (new, pure): from a PMF's record, its files and its run inputs to the contents of `set.json`, typed by the Matrix's own `FreeEnergySet`: roles, windows or walkers, kind, temperature, version, notes.
- `server/feSet.ts` (new): finds the files, picks the mdp files, checks every text for your user, host and folders, writes the folder.
- `server/pmf.ts`, `server/check.ts`: the run input's length is read with what they read already.

| Value | From |
|---|---|
| temperature, length of each window or walker | its run input |
| centre and k | the run input; left out, and said in the notes, for a coordinate that isn't in nm |
| start distance | the build's record; a walker's from the pull's frame it was cut from; left out when not known |
| kind | the method gmx-cypher shows: AWH, multiwalker or umbrella |
| PMF | WHAM's profile, or the last frame of `gmx awh`; with several biases the first, and the dialog says so |
| notes | low overlaps and poor bins by the limits in settings, a WHAM range you set, windows left out, out of date |

Which mdp, in this order:

| | A window | The walkers |
|---|---|---|
| 1 | its own `9.us.mdp`, beside the run input the PMF was made from | the file whose SHA-256 the build recorded |
| 2 | – | the plan's file in `inputs/`, if every setting has the value in `9.multiwalker_mdout.mdp` |
| 3 | – | that `mdout.mdp` without its user, host, date, folder and command lines |
| 4 | none, and the notes say so | none, and the notes say so |

**Budget:** 290.

**Writes, new:** a folder `<project>/_inbox/<name>.part/` with the xvg files, `mdp/…` and `set.json` last, then renamed to `<name>/`. Every file is created exclusively, and a name counts as taken if either form of it exists. The record copy goes to the vault space, as today. Nothing else.

**Programs:** none new. `gmx dump -s`, stopped at `natoms` as in the overview's *check*, runs on the run inputs of that PMF's windows or walkers, four at a time, when the dialog opens. The README's *Safety* will name it.

**Tests:** `an umbrella set, an AWH set, a multiwalker set, a WHAM without histograms: read and attached by the Matrix's code` (row, column, run, method, temperature, members, every file by SHA-256) · `no file but the xvg headers names the user, host or folders` · `a window rerun since: the mdp of the run it was made from` · `an edited template: the kept copy` · `a system from before 8c, and one found on disk` · `an mdp that names a folder` · `an inbox name taken, as a folder, a .part and a file` · `sent twice` · `a vault that can't be written` · `stopped half-way: .part stays, and is said`.

**Risk:** reading a set needs a Matrix with batch 4b or later. An older one shows the folder's files one by one.

**R3b, the dialog and the landing**
- `src/views/SendDialog.tsx`: what the set holds, its notes, where it lands, what is there already; the choice of `.mdp` files for a system gmx-cypher didn't build. A plain result keeps today's dialog, with its last sentence corrected.
- `server/api.ts`, `server/vault.ts`: the landing by the Matrix's `formOfSet` and `planBatch`; *already there* by its own SHA-256 lookup.
- `src/lib/commands.ts`: WHAM's profile can be sent. The histograms alone still can.

**Budget:** 190. **Writes:** none until *send*. **Programs:** as above.

**Tests:** `the dialog's landing is where the Matrix puts it` · `already there: which run` · `a method the project doesn't have` · `nothing written before send` (the vault's listing before and after) · `an mdp ticked and unticked`; `e2e`: an umbrella result sent, in light and dark at 1024 px.

### R4 All methods, many systems

**Smallest change**
- `src/views/SendMany.tsx` (new): the table of the mock-up. Opened by *send all methods* on a free-energy card and *send PMFs* on the overview.
- `src/views/FreeEnergy.tsx`, `src/views/Overview.tsx`: the two buttons.
- `server/api.ts`: the same functions as R3 for a list, one set after another. One that fails doesn't stop the others.

The table is filled without `gmx dump`: the lengths are read when a set is sent.

**Budget:** 150. **Writes:** as R3a, one folder for each set. **Programs:** as R3a.

**Tests:** `three systems, one with two methods, one already sent, one without a PMF: the table, and what is sent` · `one fails: the others go, and it is said` · `e2e`: the table, two sets sent.

**Risk:** the systems shown can lie in several groups; each keeps its own row and column, planned one by one. Two sets for the same new row are planned one after the other, so that the second sees the first's run number.

### Size and order

| Phase | Added | Deleted |
|---|---|---|
| R1 one copy · R2 figures — stop | 150 | 490 |
| R3a the set's files · R3b the dialog — stop | 480 | 30 |
| R4 many at once | 150 | – |
| PMFs of the vault in compare (question 3) | 60 | – |
| README, contract, a fresh-context review, the report — stop | – | – |
| **All** | **about 840** | **about 520** |

`src/core/` and `src/lib/` together end with fewer lines than they have now: about 240 added there, 480 deleted.

## 7. Settled without asking

These follow from the prompt, the code or your earlier answers. Tell me if one is wrong.

- **The mdp reader is the Matrix's**, with GROMACS's rule on `-`, `_` and empty lines (T490) applied to the text before it, in about 6 lines. T490 stays, `matrix/` stays unchanged, and there is one parser.
- The names in a set: the xvg files as gmx-cypher wrote them; a window's mdp as `mdp/<n>.mdp`, by the window's own number; one mdp for all walkers under its own name.
- A set that fails half-way leaves its `.part` folder. gmx-cypher names the folder and doesn't clean it up.
- The run number isn't a field of the dialog for a set: the Matrix gives the next free one, and the dialog shows which.
- `gmx awh -more`'s sampling needs no file of its own: the Matrix reads it from the PMF's file.
- Several results of one method: the newest is sent from the table; an older one from its own result page.

## 8. Not run, and what could help

- Your GROMACS, the cluster and your data. The sets are tested with the fixtures made on GROMACS 2025.4 and with your `10.us.1.mdp`, which you allowed.
- The attaching itself is tested with the Matrix's code, not in its page. I'll also try it in the Matrix's page, with a test vault, before R3 closes.
- No sample is needed to start.

## 9. For the Matrix (written down, not changed)

- `src/lib/mdp.ts`: a key's `-` and `_` don't count at all to GROMACS (`d-t` is `dt`, `nstxoutcompressed` is `nstxout-compressed`), and a line without a value sets nothing. Tried on GROMACS 2025.4 in batch 8d. It matters in the setup table and in *which settings differ*.

## 10. Questions

Numbers 1 to 4 are the prompt's section 8.

**Answered on 2026-12-24:** (a) for all eight; in question 1 with the method's short name (`us`, `awh`, `mw`). They are T495 to T502 in [`decisions.md`](decisions.md).

1. **The set's folder name.** (a) `<group>_<column>_<sequence>_<method>`, made safe and free, without `--`. (b) With the date after it. *Recommendation: (a).*
2. **A PMF sent again after a rerun.** (a) A new set; the Matrix asks whether it replaces the run or becomes the next one. (b) gmx-cypher refuses while an earlier set of the same system and method is still in the inbox. *Recommendation: (a): gmx-cypher never touches what it sent.*
3. **PMFs from the vault in compare.** (a) Yes: about 60 lines, with their method, temperature and error band; if it passes 80, it goes to the backlog. (b) Backlog now. *Recommendation: (a).*
4. **Pushing and the pin.** (a) As at the end of batch 7: I write the steps, you say when. (b) I push the branch after each phase. *Recommendation: (a).*
5. **A PMF that is out of date** (its inputs changed since). (a) It can be sent; the dialog says so, the set's notes say so, and in *send PMFs* its box starts unticked. (b) It can't be sent. *Recommendation: (a).*
6. **An mdp that names your user, host or a folder of yours**, in a comment or in `include = -I/…`. (a) It is left out, and the dialog and the notes say which line. (b) It is sent without that line, and the set says so; the file is then not the one that ran. *Recommendation: (a).*
7. **A chart title with a word before an empty field**, only for a template you typed: `… · run {run}` for a result without a run. (a) The Matrix's rule: the word stays, `… · run`. (b) gmx-cypher's rule stays: the word goes with the field; that keeps one rule of its own here. *Recommendation: (a): both apps then write the same title.*
8. **`.mdp` files beside a system gmx-cypher didn't build.** (a) The one whose every setting has the value the run had starts ticked, any other starts unticked, with what differs. (b) None starts ticked; from *send PMFs* such a system goes without an mdp. *Recommendation: (a).*
