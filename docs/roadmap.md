# gmx-cypher (runner) — roadmap

From [`spec.md`](spec.md) §5. Ticked when done; new items go under the right phase or the backlog.
Order as approved in [`phase0.md`](phase0.md) §10: R5 before R4b, and R4d after R4c.

**Why this order:**
- the foundation and safety come first;
- picking atoms correctly is the hardest part and decides whether the RDF means anything;
- running RDF needs both;
- the vault handoff needs real outputs to test with;
- batches reuse everything before them.

### Phase 0: Plan
- [x] Environment questions answered; test system received
- [x] Branch created; baseline commit and `app/` results recorded — `e8a452c`; 0 errors / 7 warnings, build with 1 warning, 390 tests in 20 files
- [x] Morpheus read; PMF Sequences contract confirmed
- [x] Phase 0 report for R1–R7, with wireframe screenshots
- [x] Questions answered; decisions T1… recorded; order confirmed

### Phase 1: Foundation (R1)
- [x] R1a `runner/` scaffold, Morpheus theme and fonts, the empty-`app/`-diff check
- [x] R1b Server: 127.0.0.1, token, `Host`/`Origin` check, static GUI
- [x] R1c `gmx` configuration and detection (`--version`); a fake `gmx` for tests
- [x] R1d Job runner: spawn without a shell, stream progress, cancel the process group, keep state across reloads

### Phase 2: Inputs and groups (R2, R3)
- [x] R2a Choosing files by path (server-side browser within allowed folders) and by upload
- [x] R2b Checking inputs: formats, atom counts of structure, run input and trajectory
- [x] R3a 3D view with a drawn-atom → GROMACS-number map
- [x] R3b Groups: click, residue, rule; reference and selections; overlap warning
- [x] R3c `.ndx` read and write; existing groups shown in 3D

### Phase 3: RDF (R4, R5)
- [x] R4a Options read from the installed `gmx rdf -h`; recipe form; command preview
- [x] R5 Output names, folders, run record, nothing overwritten
- [x] R4b Run, progress, frames read, cancel, log
- [x] R4c Result chart (Morpheus LineChart) and summary
- [x] R4d Playwright smoke test: start, pick, run with the fake `gmx`, see the chart

### Phase 4: Handoff to PMF Sequences (R6)
- [x] R6a Read-only vault reader (projects, columns, rows, runs, patterns)
- [x] R6b Name templates and a landing preview made by `planBatch`
- [x] R6c Send to the vault inbox; what to do next in PMF Sequences

### Phase 5: Batches (R7)
- [x] R7a Recipes saved and reused
- [x] R7b One recipe over many trajectories by path template; queue with a concurrency limit

### Phase 6: Finish
- [x] `runner/README.md`
- [x] Manual QA in Chrome, with my real test system and real `gmx`; results recorded (passed, failed or not run) — done here in headless Chromium with your test system and GROMACS 2025.4 built here; your Chrome, your vault and your `gmx_mpi` not run (report.md)
- [x] Fresh-context review of the whole branch against section 15 (a reviewer that didn't write the code); findings fixed or recorded — 11 findings, all fixed (`41ccb30`, `9b4351f`)
- [x] Final report `runner/docs/report.md`

### Backlog (not in this task)
- Moved to Batch 2 (R7–R9): the analyses `gmx mindist`, H-bonds, RMSD and Rg. Their real outputs are in `app/test/fixtures/gmx/`.
- Moved to Batch 2 (backlog): submitting jobs to the cluster queue (PBS on MetaCentrum).
- Moved to Batch 2 (R9 candidate): trajectory preparation (`trjconv -pbc mol`, centring). Not needed for RDF: `gmx rdf -rmpbc` makes molecules whole (phase0 §6).
- Trajectories that store only some atoms (`compressed-x-grps`): `-fgroup` and a matching atom-count check.
- Selection expressions as an expert way to define a group (dynamic selections such as "water within 0.5 nm").
- Anything PMF Sequences would need to change to make the handoff even easier. Note it here for a later PMF Sequences batch; don't change `app/`:
  - export one function that plans an attached file (`parsed: parseName(…)` plus `planBatch`), which the runner now mirrors from `UploadDialog`;
  - rescan the visible tree on window focus, or watch the inbox, so a sent file shows without *Check folder now*;
  - in the folder-pattern tester, warn when a pattern also matches unrelated paths (it read the fixture's cluster path as row `tLys+O127`, column `solutions`);
  - recognise the `gmx rdf -cn` file (`Cumulative Number RDF`) as its own analysis instead of another RDF.
- Morpheus: code and log colours, if wanted (Q15).

## Batch 2

Spec: [`batch-2.md`](batch-2.md). Phase 0 report: [`batch-2-phase0.md`](batch-2-phase0.md). Branch `cypher-batch-2` from `eeb8292` (local; not pushed).

**Why this order:**
- the picking and the box are small and land on the existing RDF screen;
- the command definitions come next, with RDF moved in unchanged, so every new command is a small addition;
- commands without atom groups (energy, AWH, WHAM) come before those with groups (distance, H-bonds), because they test the definitions without the 3D view;
- the cluster view is independent, needs cluster access and changes Cypher's safety guarantees, so it comes last, when my real samples are in.

### Phase 0: Plan
- [x] Baseline commit; Cypher and `app/` results recorded (`batch-2-phase0.md` §1)
- [x] Cypher's current state described; GROMACS 2025.4 checked for the new commands; real outputs typed with PMF Sequences' `detectAna`
- [x] Phase 0 report for R1–R10, with mockups (`img/batch-2/mock-*.png`); R9 shortlist and batches proposed
- [x] Questions answered: cluster (local `qq`/`gmx-eta`, watch only, 60 s), README wording, job colours; every other question by the report's recommendation (T90–T100)

### Phase 1: Picking and the box (R1, R2)
- [x] R1-0 Frozen v1 recipe and run-record files (section 1.5)
- [x] R1a Atom-name lists: `,`, spaces and `and` → one set, said in words; recipe v2 (T92, T93)
- [x] R1b Shift+Enter: keep this rule, start the next one with the same residue name and no atom names (T105; a new rule in the same group since T139)
- [x] R1c The same-name click, as decided (section 8): kept as it is (T94)
- [x] R2 PBC box: read, draw, toggle and dimensions, for `.gro` and `.pdb`, rectangular and triclinic (T95, T96)

### Phase 2: Command definitions (R3)
- [x] R3a The definition format; RDF moved in, with the same command, record and outputs (golden tests); run record v3 (T97, T98)
- [x] R3b Command picker; the inputs and groups steps only as each command needs them; options from `gmx <tool> -h`; stdin for jobs (T99, T100)

### Phase 3: Commands without atom groups (R4–R6)
- [x] R4 `gmx energy`: terms, statistics with errors, equilibration cut (T101–T104; saved recipes and batches for energy not yet)
- [x] R5 `gmx awh`: time frames, PMF Sequences names, kJ/mol (T111–T114; tested on a small real AWH run made here, until yours comes)
- [x] R6 `gmx wham`: window lists, histogram overlap check, bootstrap errors (T115–T118; tested on a small real umbrella set made here, until yours comes)

### Phase 4: Commands with groups (R7–R9)
- [x] R7 `gmx distance`: pairs or centres of mass; average, all and histogram outputs (T119–T121)
- [x] R8 `gmx hbond`: the selection tool (GROMACS 2024+) and the legacy tool, whichever this gmx has (T122–T126; the legacy tool under its pre-2024 name tested through a fake gmx that answers as 2023.3)
- [x] R9a `gmx rms`: the fit group and further groups measured after that fit; group roles per command (T127–T128)
- [x] R9b `gmx rmsf`: fluctuation per atom or per residue (T129)
- [x] R9c `gmx gyrate`: the selection tool (2024+) and the legacy one, whichever this gmx has (T130)
- [x] R9d `gmx mindist`: minimum distance and contacts (T131)

### Phase 5: Cluster jobs (R10)
- [x] R10a Fixed-list runner, on this machine (question 1), with timeouts (T134)
- [x] R10b Parsers: `qq jobs` (the table you sent; no `--yaml` sample yet) and `gmx-eta -a`; merged by job ID (T132–T133)
- [x] R10c Cluster view: states, ETA, finish time, walltime warning, refresh (T135; checked with fakes printing your samples, not on your cluster)
- [ ] R10d Not built: watch only (question 3) means no kill; "analyse this job" needs a `qq jobs -e` sample for the input folder (T136)

### Phase 6: Finish
- [x] `runner/README.md` updated (T137)
- [x] Manual QA in Chrome with real `gmx` (and fakes for `qq` and `gmx-eta`, which aren't here); results recorded (passed, failed or not run) in the report
- [x] Fresh-context review of the whole branch against section 20 of the spec; findings fixed or recorded (R1–R4: T105–T110; R5–R10: T138)
- [x] Final report `runner/docs/batch-2-report.md`

### After batch 2 (your requests, T139–T141)
- [x] Shift+Enter adds a new rule in the same group, not a new group
- [x] Atoms keep their element colours when grouped or clicked; a group shows as a halo (group hues kept as an option)
- [x] C + click sets the centre of rotation to the clicked atom's whole group

### After batch 3 of PMF Sequences (your requests, T142–T144 and T151)
- [x] `app/` replaced by PMF Sequences batch 3, as its source came; Cypher follows it (schema 4, general data, energy typed from its header; T142)
- [x] Matrix tiles show no "±" and no "n" by default; a setting brings them back (T143)
- [x] A new project starts with COL1 and no tags; the example text is neutral; older data keeps its former columns and tags (T151)
- [x] The `app/` check compares a hash of the whole tree, so a commit can carry its own baseline (T144)

### After (de)Cypher (your requests, T152–T156)
- [x] A curve's peak is its highest point (T152)
- [x] Values under the pointer come highest first (T153)
- [x] The export's page heading and card headings are your text (T154)
- [x] RDFs that differ only in their reference can be morphed into one card: pick a reference by its atom or chip (T155)
- [x] Morphing goes by shared groups (atoms, else names), shows its menu always with the reasons, and works for RDFs without a known reference (T156)

### Backlog (Batch 2: add to it, don't do it)
- Job submission (`qq submit`), and running Cypher's analyses as cluster jobs. (Moved here from the backlog above.)
- Morpheus: a Table and a Combobox component, and an error band for `LineChart` (built locally in this batch). Morpheus's `DropdownMenu` checkbox items are a non-searchable multi-select option.
- PMF Sequences: distance and H-bond distribution histograms (titles with "Histogram") are typed as Histogram, with an umbrella axis; a gmx wham profile ("Umbrella potential") is typed as Histogram too, by its keyword "umbrella" (T118). The backlog for a later PMF Sequences batch. (`GROMACS Energies` is now typed from its header: PMF Sequences batch 3, T142.)
- Trajectory preparation (`trjconv`) is an R9 candidate; it stays out unless chosen.


## Batch 3

From [`batch-3.md`](batch-3.md) §5: one coherent app, (de)Cypher for every analysis, exports, and a vault space of its own. Baseline `a2b422e`. The Phase 0 report is [`batch-3-phase0.md`](batch-3-phase0.md); the order below is the spec's, with the three changes Phase 0 proposed and you approved (report §6).

**Why this order:**
- **Data protection comes first.** It is small, and it protects everything that comes after.
- **The contract comes before the code it governs,** so later items aren't done twice.
- **The core comes before the features drawn with it.** Exports, ramps and compare for every analysis all come from one place.
- **AWH convergence comes early,** because it is the biggest scientific gain, and it is built on the core.
- **Layout and interaction come after the core,** so the new layout uses the final components.
- **The runner's scale, the vault and the cluster items are independent.** They come last, when your samples are in.

### Phase 0: Plan and design
- [x] Baseline recorded; section 3 confirmed or corrected
- [x] Design pass: plan, review against the brief, screenshots
- [x] R1a `design-contract.md` drafted
- [x] Phase 0 report for R1–R16; samples asked for
- [x] Questions answered; decisions recorded; order confirmed (T157–T169)

### Phase 1: Protect data (R2, R3a, R14a)
- [x] R2a SIGHUP
- [x] R2b The record is written when the job starts, and completed atomically when it ends
- [x] R3a Ticket references out of the UI, with the test that keeps them out
- [x] R14a The vault space, and a copy of the record beside each sent result

### Phase 2: The contract in code (R1, R3, R4, R9c)
- [x] R1b `src/core/contract.ts`: the phrases never shown, the role → token map, the status levels (the default keys land with R8b)
- [x] R4a Colour roles; the reference in ink; `destructive` used only for errors (the class-usage scan lands with R9c, when the status component exists)
- [x] R4b `NEUTRAL` moved into the tokens; no hex outside the tokens
- [x] R4c Titles in Archivo 800 (T160)
- [x] R3b One set of words on every screen (the tabs become set-up steps with R9a; the peak words with R3d)
- [x] R14b-1 The connected project, as a setting (moved here from Phase 8: R3c names jobs from it)
- [x] R3c Display names from the project pattern
- [x] R3d Both peak rules, named and shown (in the CSV with R6a)
- [x] R9c One status component, used for every status

### Phase 3: One visualization core (R5, R6)
- [x] R5a One copy each of tones, dashes (the Matrix's 10, with names), ticks and atom ranges (T170)
- [x] R5b One structure model (T171)
- [x] R5c Every chart drawn by the core, with a hover readout; the Morpheus `LineChart` copy removed (T172)
- [x] R6a Every chart exports to SVG, PDF, PNG and CSV, and any result to HTML (T173)
- [x] R6b Export settings (T174)

### Phase 4: AWH and WHAM (R7)
- [x] R7a Ramps for ordered curves (T175)
- [x] R7b AWH convergence (T176)
- [x] R7c The AWH axis unit, from the run input (needs your `gmx dump -s` samples) (T177)

### Phase 5: Layout and interaction (R8, R9)
- [x] R9a Set-up and results; compare as `#compare`; old addresses still work; drops routed by type (T178)
- [x] R9b One result page layout; (de)Cypher's controls regrouped (T179) (with the one style menu, so the display menu is built once)
- [x] R8a One gesture scheme for structures, charts and legends (T180)
- [x] R8b Every key in one registry, rebindable, listed by `?` (T181)

### Phase 6: Compare every analysis (R10, R11)
- [x] R10a Results of any command in compare: cards, and one graph for like quantities (T182)
- [x] R10b RMSF on the structure (T183)
- [x] R10c H-bond pairs on the structure (T184)
- [x] R10d Distance and mindist lines; gmx rms's fit group (T185)
- [x] R11a Same scale (T186)
- [x] R11b Line styles (T187)
- [x] R11c Marks and lines, carried into exports (T188)
- [x] R11d Renamed groups and reference (T189)

### Phase 7: The runner at scale (R12, R13)
- [x] R12a Logs on demand; startup without logs in memory (T190)
- [x] R12b Search, filters, multi-select (T191)
- [x] R12c Archive (T192)
- [x] R13 Run diff (T193)

### Phase 8: Vault, cluster and commands (R14, R15, R16)
- [x] R14b Connect to a project: sends and saved compare views in the space (the setting itself: Phase 2) (T194)
- [x] R14c Compare reads record copies from the space, giving groups for any sent RDF (T195)
- [x] R15 A finished cluster job offers a recipe or batch (only with a `qq jobs -e` sample) (T196)
- [x] R16a `gmx density` (checked on the test system; your membrane sample did not come) (T197)
- [x] R16b `gmx order` (real files on stand-in carbons; your membrane sample did not come) (T198)

### Phase 9: Finish
- [x] `runner/README.md` updated (section 25)
- [x] Manual QA in Chromium, and with a real `gmx` where available; results recorded (62 checks on GROMACS 2025.4, light and dark; axe kept as an e2e test, T200)
- [x] Fresh-context review of the whole branch against section 26 and the design contract; findings fixed or recorded (18 fixed, 1 recorded, T199)
- [x] Final report ([`batch-3-report.md`](batch-3-report.md))

### Backlog (Batch 3: add to it, don't do it)
- Job submission and killing jobs.
- One 3D engine for the picker and compare (unless it is done in this batch; Phase 0 says it isn't small: §4, R5 of the report).
- Requests for the Matrix and for Morpheus (section 28). From batch 2's backlog: the Matrix's typing of distance and H-bond histograms and of gmx wham's profile (T118); Morpheus's Table, Combobox and the `LineChart` error band (the error band moves into the core with R5c).
- Trajectory preparation (`trjconv`), still only a candidate.
- Found in Phase 0, not on lines this batch changes: none yet.
- From the final report (§11): load the Matrix's export pipeline on demand (the main bundle grew 66 kB gzip); vault types other than RDF in compare (needs a type map from the Matrix); several AWH biases and AWH's second dimension; a GROMACS 2021 dump for R7c; a membrane run for `gmx order` and a real electron file for `gmx density`; a `qq jobs -a -e` sample with a finished job; real-gmx tests that also run against 2023.3; `vault-read`'s listing still differs now and then under a loaded parallel run (the Matrix's own setup writing late; gmx-cypher's reads go through a backend that refuses writes).

## Batch 4

From [`batch-4.md`](batch-4.md) §6: SymBuilder inside gmx-cypher, four tabs (home · symbuilder · analysis · cluster), working with the Matrix. Baseline `6de6a96` (gmx-cypher), the-matrix `7ae82be`. The Phase 0 report is [`batch-4-phase0.md`](batch-4-phase0.md); its §8 proposes the cut into two batches (question 21) and two changes of order.

**Why this order:**
- **The shell comes first:** small, and every later screen lives in it.
- **The plan comes before anything runs.** Every command is computed and tested against the notebook before a single file is written.
- **The Matrix's names come before the first build,** so the first folders a build writes already land in the right rows, columns and runs.
- **Running comes after the decisions about programs and writes** (questions 5–11), and the cluster after running here.
- **PMFs into the vault and the reports come last,** when real systems exist to test them on.

### Phase 0: Plan and design
- [x] Baseline recorded; sections 3 and 4 confirmed or corrected (report §1–§2; Playwright needs the page to have an icon with this Chromium, §1)
- [x] The notebook-to-request table; the board-to-place map; design pass with screenshots (report §3–§4, `docs/img/batch-4/`)
- [x] Phase 0 report for R1–R10; samples asked for (report §5–§7)
- [x] Questions answered; decisions recorded; order and cut confirmed (T201–T221; questions 12 and 34 open until batch 5)

### Phase 1: The shell (R1, R2)
- [x] R1a Contract amended for the new words (question 1, 2): §1's table, three phrases refused (T201, T202)
- [x] R1b Four tabs, routes, every old address; the page's icon (T216, T220)
- [x] R1c The mock-up's look: Morpheus's current tokens, coral for UI state, status as a dot and word (T218); the light theme's error red moved to `#7a1030` to stay apart from the new coral-strong
- [x] R2 home: one component from what the server knows; the cluster tab's last read handed up (T215)

### Phase 2: The plan, with nothing run (R3, R4)
- [x] R3a The build model, saved build plans (frozen format fixture first): `src/lib/build/plan.ts`, `server/builds.ts`, `test/fixtures/build/build-plan-v1.json`
- [x] R3b The planners: every step's argv, stdin and files, golden against the notebook (with the qq script text; T222)
- [x] R3c Build and systems views; the preview (drag and drop, ↑ ↓, the stages checkable, the draft kept in this browser)
- [x] R4 Files, mdp files, force field check, settings (base folder and python; stat and read only, nothing written; settings' python import check left for batch 5, with the first python run)
- [x] R4 after batch 5: pdb2gmx's answers per sequence against the force field's menus (GROMACS's `filter_ter` ported, T230); the time step of methods without hmr (T231)

### Phase 3: The Matrix's names (R8a, R8b)
- [x] R8a Systems from a project: the groups, column labels and sequences, or only the cells with no runs (`Systems.only`, each cell with its repeats) (T223)
- [x] R8b Folders and names the project reads, checked with the Matrix's code: `systemLanding` through `planBatch`, `POST /api/build/landing`, the preview's "in the project" line (T224); one PMF per system, the multiwalker one from `9.multiwalker/1` (T228, question 12)

### Phase 4: Building here (R5, R6)
- [x] R5a Folders and the writing rule; the build record (`server/build-run.ts`: one system at a time, `<system>/build.json` with every file written or replaced and GROMACS's backups; fatal text by `src/lib/build/fatal.ts`)
- [x] R5b The steps, with fake tools from real output (`test/fake-gmx-build.mjs` and `test/fake-python.mjs` print the notebook's own build of hhhhhhhh; `server/python/build_peptide.py` and `hmr.py` shipped; one system end to end)
- [x] R5c Progress, waiting for outputs, cancel (`POST /api/build/start`, runs and cancel; symbuilder · progress; the wait in settings; mdrun's own progress bar from its `-v` lines, sample 6, T232)
- [x] R6 Failures, retries, repeats, resume (`src/lib/build/retry.ts`; resume or rebuild a failed system, the folder moved to `failed/`; continue, skip or repeat for a folder that exists; a failed walker rebuilt once from the nearest; the hint on the real box errors)

### Phase 5: The cluster (R7)
- [x] R7a qq scripts and profiles (each stage's profile in settings, the walkers' an MPI gmx; submit for me, off by default, with qq's real answer from the older notebook)
- [x] R7b The cluster tab: scripts, and SymBuilder's systems among the jobs (`#cluster/scripts`; a job matched by its input folder's end; go on, on a press, prepares the walkers once the pull ended)

### Phase 6: Results (R8c–R8e, R9, R10)
- [x] R8c PMFs into the vault: the summary's *PMF in set-up* on walker 1's energy file and run input (question 12: the multiwalker PMF), sent by the AWH result's own send (T229)
- [x] R8d PMF numbers with the Matrix's code: min, where and area of the newest PMF in `9.multiwalker/1/awh/`, by `transformXY`, `runStats` and `wellArea` at walker 1's `ref_t` (T229)
- [x] R9 Reports (`src/lib/build/report.ts`, golden against the notebook's saved summary of 42 systems, pull and walker reports and termini; a build's warnings by stage reproduce the notebook's row for hhhhhhhh; symbuilder · summary; `logs/build_summary_<stamp>.log`)
- [x] R10 From a built system to analysis (`src/lib/build/analyse.ts`: the summary opens set-up's batch mode with the build's `solutions/` and a template by the notebook's names, through the cluster tab's offer; matched by `matchTrajectory`)

### Phase 7: Finish
- [x] README, contract, fresh-context review, report (`docs/batch-4-report.md`)

### Backlog (Batch 4: add to it, don't do it)
- Job submission and killing jobs (unless question 6 says otherwise).
- Python scripts as tiles (the mock-up's library board), unless question 7 says otherwise.
- The notebook's plots; the production tile (the notebook has none).
- Requests for the Matrix and for Morpheus (section 23).
- Found in the review (T225): the walkers' script needs an MPI gmx for `-multidir`; R7a should refuse a thread-MPI profile (MetaCentrum's GROMACS 2022.3 `gmx`) for the walkers, in words.
- Found in Phase 0: (fixed in R1b) the page had no icon, so Chromium 1243 (the one installed here; Playwright 1.56.1 is pinned) logs a 404 for `/favicon.ico` and 12 of the 14 e2e tests fail on their "no console errors" check (report §1). (fixed after batch 4: the theme is set in `main.tsx` before the first render) A chart drawn in the page's first render takes the light palette in the dark theme: `usePageTheme` (`src/core/theme.ts`) reads `<html data-theme>` before `App`'s layout effect sets it, and its observer starts after the change (today's result pages escape it because their charts wait for data).

## Batch 6

From [`batch-6.md`](batch-6.md): umbrella sampling in SymBuilder, from the pull to the PMF, and qq checked. Baseline `454afde` (cypher) in the-matrix `7ae82be`. The Phase 0 report is [`batch-6-phase0.md`](batch-6-phase0.md).

**Why this order:**
- **qq first:** small, it fixes what runs today, and R4 builds on it.
- **The plan before anything runs:** every window's command is computed and checked before a file is written.
- **The plan format first of all within R2,** with version 1 read everywhere, so no draft, saved plan or built system is lost.
- **The PMF last,** when windows exist to analyse.

### Phase 0: Plan and design
- [x] Baseline recorded; sections 3 and 4 confirmed or corrected
- [x] The inputs table (tutorial, `setupUmbrella.py`, notebook → requests); design pass with screenshots
- [x] Phase 0 report for R1–R6; samples asked for
- [x] Questions answered; decisions recorded; order and cut confirmed (T234–T252: this batch is R1–R3, T249)

### Phase 1: qq (R1)
- [x] R1a qq's states: X failed, W waiting, T moving; a failed job never offered (T241; the `qq jobs -a` rows wait for sample 1)
- [x] R1b The scripts and the submit line: the queue from settings, no `loop-end` (T240); LUMI's account later (T242)

### Phase 2: The plan, with nothing run (R2, R3a)
- [x] R2a Plan format 2, version 1 read everywhere (frozen fixtures first; the stage's tile with it, T254)
- [x] R2b The umbrella stage, its windows (T234), its tile, the preview's checks; the predicted overlap and how it is calculated, in the build tool and in systems (T253, T255)
- [x] R3a Each window's steps planned: frame, its mdp's text (T236), grompp (golden); the windows wait for the pull as the walkers do, and stop before their frames in words until R3b (T256)

### Phase 3: Building the windows (R3b)
- [x] R3b The steps run, with fakes from real output: frames at the `.xtc`'s times (T239), each window's mdp, grompp's start distance and reference; a failed window rebuilt (T248); go on prepares the stages that are on (T247) (T258, T259; the fake grompp's text for a window is the walker's real output with the window's numbers until sample 3)

### Phase 4: Finish
- [x] README, contract, fresh-context review (eight findings, each fixed with a test where one can show it; T260), report (`batch-6-report.md`)

### Phase 5: The windows on the cluster (R4; the next batch, T249, T261)
- [x] R4a The windows' qq scripts, one job per window (T237), each after every window is prepared; submitting; waiting for the cluster (T262)
- [x] R4b The cluster tab and progress: windows among the jobs, each window's state in progress and the summary, failed windows (T263)

### Phase 6: The PMF (R5)
- [x] R5a From a built system to WHAM in set-up (the notebook's WHAM reads `pullf`: T252, T264)
- [x] R5b The result and the summary: centres and force constants, WHAM's empty and poorly sampled bins, the PMF numbers (T244, T245, T265)
- [x] R5c The Matrix: nothing new in the vault; a PMF type for WHAM's profile asked in the report's *For the Matrix* (T243)

### Phase 7: Smoothing and finish (R6)
- [x] R6a *files* reads every stage's mdp: dt, nsteps as ns, pull-nstxout, the `#` lines grompp would read as values; the time step check reads a `dt` with a `#` comment; the umbrella stage's row in the grid (T266)
- [x] R6b The Playwright walk from a built system's pull to its WHAM result: go on in the cluster tab, the windows prepared, WHAM, the result, the summary (`e2e/umbrella.spec.ts`; nothing in the app tripped, T267)
- [x] The walkers' frames by T239's rule: not done, by your answer (the walkers stay as they are, T267)
- [x] README, contract, fresh-context review (six findings and a test gap, each fixed with a test; T268), report (`batch-6-report.md`, extended)

### Backlog (Batch 6: add to it, don't do it)
- Extra windows where overlap is low; replica exchange; WHAM over many systems at once.
- `qq clear` and `qq respawn` from the page.
- Requests for the Matrix (section 18).
- Found in Phase 0 (batch 6): the fake qq answers `qq jobs -a` with the plain `qq jobs` sample, so nothing tests finished or failed rows until sample 1 comes (R1a).
- LUMI's account (T242), with Q18 (b): the script without the line, the preview warns, submitting refused.
- R1c qq's version (`qq --version`): skipped in batch 6 by your answer (T253).
- Several PMFs of one system, compared (T243).
- Found in R3b: the summary of a system built with the walkers off still leads with *analyse the walkers in set-up* and shows the multiwalker PMF and walker report rows (empty); it says nothing of the windows. The windows' state in progress and the summary came with R4b (T263); the walkers' rows when the plan had them off are older than this batch.
- Samples still wanted for the windows: a real `8.pull/8.pull_mdout.mdp` (sample 2; R3b reads `tinit`, `dt` and `nstxout-compressed` from it), the first 40 lines of a real `pullx.xvg`, and grompp's output for one umbrella window (sample 3; the fake answers with the walker's real text, its pull table's numbers the window's).
- Found by the batch 6 review (T260): a walker's start-frame step does not name its target, so a target changed on continue keeps the walker's old frame, and grompp is not run again. The windows now name their centre; the walkers, from batch 5, need the same.
- Seen twice (R1b's and R3a's full Playwright runs): compare's "two RDFs of the vault, whose runs are unknown" failed under a full parallel run (R3a: a `toBeVisible` that timed out), then passed alone twice and in the next full run each time. It touches no code of this batch; it needs its own look.

## Batch 7

From [`batch-7.md`](batch-7.md): any systems, clearer charts, free-energy methods side by side, an interaction matrix. Baseline `6884bfd` (cypher) in the-matrix `7ae82be`. The Phase 0 report is [`batch-7-phase0.md`](batch-7-phase0.md). Your answers (T269–T294) split it into three batches on `cypher-batch-7`: **7a** = R1–R2, **7b** = R3–R4, **7c** = R5–R6, each ending with a stop.

**Why this order:**
- **Systems first:** small, and the overview is where R5 and R6 are reached from.
- **Charts before the free-energy work:** R4 and R5 draw with the new chart rules.
- **The interaction matrix last:** the largest piece, built on charts and compare as they then are.

### Phase 0: Plan and design
- [x] Baseline recorded; section 3 confirmed or corrected after batch 6; the Matrix's side read
- [x] Every chart's title, legend and axis names in a table; design pass with screenshots
- [x] Phase 0 report for R1–R6; samples asked for
- [x] Questions answered; decisions recorded; the split and order confirmed (T269–T294: three batches)

### 7a Phase 1: Systems (R1, R2)
- [x] R1 The systems grid: cells ticked, kept when names are added (T270, T295)
- [x] R2a The overview: any systems, built here or not (T271, T289, T296)
- [x] R2b The *check* button: outputs, temperature and pull from `gmx dump`, its log (T272, T297); the length from the run's `.log` came with L1 (T294, T349)
- [x] R2c From the overview to analyses: batch with only the chosen matches; the windows' template (T298)
- [x] 7a finish: README, contract, fresh-context review, report (`batch-7-report.md`; T299)

### 7b Phase 2: Charts (R3, R4)
- [x] 7b start: the plan re-checked against the code 7a left
- [x] G1 *continue* stops, with nothing written, before it would rewrite the run input of a stage, walker or window that already ran
- [x] R3a Ticks and grid: denser by default, a setting per axis (T275)
- [x] R3b Axis names, titles, legends (T273, T274, T276)
- [x] R3c Exports: title, the page's ticks, no band series (T277, T291–T293)
- [x] R4a WHAM result: red marks, one x axis, one pointer (T278, T300, T301, T303, T315)
- [x] R4b The predicted overlap card (T278, T303, T316)
- [x] 7b finish: README, contract, review, report (extended; T317–T319)

### 7c Phase 3: Free energy (R5)
- [x] 7c start: the plan re-checked against the code 7b left (`batch-7-report.md` section 14)
- [x] R5a AWH, multiwalker AWH and WHAM on one graph; the free-energy card (T284, T320–T329)
- [x] R5b Corrections and my formula (T279, T280, T330–T332)
- [x] R5c The integral between two lines (T282, T333); the band from repeats is built and tested but on no page until sample 4 (T281, T334)
- [x] The review of 7c's first half: 15 findings fixed, and the hand-over to sessions 3 and 5 (T335–T338; `batch-7-report.md` sections 14–16)

### 7c Phase 4: Interactions (R6)
- [x] 7c start, second half: the plan re-checked against the code R5 left (`batch-7-report.md` section 17)
- [x] R6a The matrix from the RDFs compared (T285, T290, T339, T340); the first shell by the rule as written, between two distances you set (T343); the coordination number at one r (T344)
- [x] R6b A cell: its atoms ringed in 3D, its RDF, its H-bond occupancy (T287, T341, T342); distance and lifetime said to be not offered yet (T286)
- [x] R6c Fingerprints side by side, and the difference of two by name (T288, T345, T346)

### 7c Phase 5: Finish
- [x] L1 The *check* says how far each trajectory got, from the end of its `.log` (T294, T349); the length of one cut short, whose `.log` has no end, waits for a sample of such a `.log` (sample 7's other half)
- [x] L2 Batch's own preview refuses tokens that touch and more than three in one folder name, in the overview's words (T348)
- [x] L3 The vault copy of a WHAM record keeps each window's centre and k (T347)
- [x] L4 `test/vault-read.test.ts` takes the schema number from the Matrix
- [x] README, contract, fresh-context review, report (extended, with *For the Matrix*): 33 findings fixed (T351–T355; `batch-7-report.md` section 19)

### Backlog (Batch 7: add to it, don't do it)
- A check after each stage during a build (T272).
- R5d The umbrella PMF over time: N WHAM jobs with `-e` at k/N (T283).
- Pairing the rows of a difference yourself where no name matches, such as `S_Met` with `S_Cys` (T288, T350): a later session.
- How far a trajectory got when its `.log` was cut short: waits for the end of such a `.log` (sample 7's other half; T349).
- The band from repeats on a page: waits for two repeats of one system (sample 4; T334).
- Tank's list of borrowed files and its page fixture, once the-matrix pins batch 7 (the report's section 18).
- Distance distribution and contact lifetime per matrix cell: `gmx mindist` per cell, or `gmx pairdist` with its `-h` and an output (T286).
- Requests for the Matrix: the report's section 8, for sessions 4 to 6.

## Batch 8a

From [`batch-8a.md`](batch-8a.md) (session 7 of 11, run after 8b to 8d): everything sent to the Matrix in one go. Baseline `3e232d0` (cypher) in the-matrix `b36882d`, on `cypher-batch-8a`. The Phase 0 report is [`batch-8a-phase0.md`](batch-8a-phase0.md).

**Why this order:**
- **One copy of each rule first:** the figures and the set's notes are then made with the Matrix's own rules.
- **The set's files before the dialog:** the dialog shows what the files are.
- **Many at once last:** it only repeats what one send does.

### Phase 0: Plan and design
- [x] Baseline beside the merged Matrix; section 3 confirmed; where each shared function goes; mock-ups (the send dialog, a system found on disk, *send PMFs*)
- [x] Questions answered (T495–T504) — **stop**

### Phase 1: The same rules and figures (R1, R2)
- [x] R1 One copy (T505–T507)
- [x] R2 Figures (T508–T511) — **stop**

### Phase 2: A result as a set (R3)
- [x] R3a The set's files (T512–T516)
- [x] R3b The dialog and the landing (T517–T520) — **stop**

### Phase 3: Many at once, and finish (R4)
- [x] R4 Many at once (T521–T524)
- [x] The vault's PMFs in compare (question 3; T525, T526)
- [x] README (*Safety*, *Where files go*, *The vault space*), the contract, a fresh-context review and its fixes (T527–T532), `docs/batch-8-report.md` — **stop**

### Backlog (Batch 8a: add to it, don't do it)
- Compare draws the band of a vault PMF, but not of a WHAM job of this gmx-cypher; its result page does.
- Compare names a vault run by its letter ("run b"), the send dialogs by its number ("run 2"). Changing it changes names in exports and saved views.
- For the Matrix: its mdp reader takes `d-t` for another key than `dt`, and a line without a value for a setting (Phase 0 report, section 9).

## Batch 8b

From [`batch-8b.md`](batch-8b.md) (session 8 of 11): run one umbrella window again, run it longer, add one or take one out, and make the PMF again. Baseline `acea79f` (cypher) in the-matrix `c6f3f92`, on `cypher-batch-8`. The Phase 0 report is [`batch-8b-phase0.md`](batch-8b-phase0.md).

**Why this order:**
- **The numbers first:** every other request moves, adds or names one window, which is only safe once a window's number is its own.
- **Rerun and add before longer:** they need no more samples; running longer needs sample 3.
- **WHAM last:** it says what the other actions changed.

### Phase 0: Plan and design
- [x] Baseline recorded; section 3 checked, with one correction; A → B → A reproduced; `convert-tpr -extend` tried with a real GROMACS 2025.4
- [x] The numbers' migration planned; mock-ups (a window's menu, *run again*, *add a window* with its overlaps)
- [x] Questions answered (T360–T372); sample 1 (samples 2 and 3 are still to come)

### Phase 1: The numbers (R1)
- [x] R1a Frozen files
- [x] R1b The plan's new format, the number everywhere (T373–T375)
- [x] R1c Steps matched by what they do (T376–T378) — **stop**

### Phase 2: One window (R2, R4)
- [x] R2 Rerun one window (T379–T384)
- [x] R4 Add, take out, put back (T385–T390) — **stop**

### Phase 3: Longer, and WHAM (R3, R5)
- [ ] R3 Run longer (**waits for sample 3**, not sent yet, 2026-12-23)
- [x] R5 WHAM again (T391–T395) — **stop**

### Phase 4: Finish
- [x] README (*Umbrella windows*, *Where files go*, *Safety*: what may now be moved), the contract's words, a fresh-context review told to look first for a run beside a run input that isn't its own (15 findings, all fixed; one older one handed to batch 8c), the report extended (T396–T401) — **stop**

### Backlog (Batch 8b: add to it, don't do it)
- Putting a *replaced* run back from the page.
- *Rebuild* of a failed or cancelled system moves its whole folder to `failed/` without asking qq, so a window or walker whose job runs moves with it (older than this batch, found by the review). For batch 8c, R3.
- A window with an mdp of its own whose grompp fails on *continue* is rebuilt from a neighbour's start with the template's mdp, not its own (T248, T397).
- The other stages' steps have the same fault as the windows' before R1c: a value changed back isn't noticed, and a walker's centre isn't in its step's name (session 9; T260).
- Compare can lose a press on *one graph* while its results still load: seen once, in one of two full Playwright runs of R4 (`e2e/compare-kinds.spec.ts:93`; 6 of 6 alone). The press had the focus and *each result* stayed chosen.
- The windows' script name has no saccharide in it, so two saccharides share one file in `scripts/us/`.
- A result made from one window's own trajectory (`9.us/<n>/<command>/`) moves with the window's folder on *rerun…* and *take out…*, and its page can't open it any more; WHAM's results are not affected. Found in batch 8c's Phase 0, question 8 there.

## Batch 8c

From [`batch-8c.md`](batch-8c.md) (session 9 of 11): change, reproduce and rerun anything that finished. Baseline `f88e39f` (cypher) in the-matrix `c6f3f92`, on `cypher-batch-8`. The Phase 0 report is [`batch-8c-phase0.md`](batch-8c-phase0.md).

**Why this order:**
- **What a step was made from first:** every other request compares with it.
- **Say what would change before changing it:** R3 moves only what R2 has shown.
- **Analyses last:** a stage that ran again is what makes them out of date.

### Phase 0: Plan and design
- [x] Baseline; section 3 confirmed after session 8 by running it; the record's new fields and how old records read; mock-ups (*what would change*, *change it*)
- [x] Questions answered (T402–T411) — **stop**

### Phase 1: What it was made from (R1, R2)
- [x] R1 What each step was made from (T412–T415)
- [x] R2 What would change (T416–T420) — **stop**

### Phase 2: Change and reproduce (R3, R4)
- [x] R3 Change it, or beside; with *rebuild* asking qq first (from batch 8b's backlog) (T421–T428)
- [x] R4 Reproduce (T429–T432) — **stop**

### Phase 3: Analyses (R5)
- [x] R5 Out of date, and rerun in one batch (T433–T439)

### Phase 4: Finish
- [x] README, contract, a fresh-context review told to look first for a record that says something other than what ran (T440–T451), the report extended — **stop**

### Backlog (Batch 8c: add to it, don't do it)
- Running a stage longer (awh, the pull, the walkers together): needs batch 8b's R3, which waits for sample 3.
- A hard stop (the computer turned off) after a step wrote its files and before `build.json` was written: *continue* then says that the file "exists, and this build did not write it". *rebuild*, or moving that file away by hand, goes on (older than this batch, found by the review).

## Batch 8d

From [`batch-8d.md`](batch-8d.md) (session 10 of 11): the four variants (original, fast water, hmr, hmr + fast water) as a choice, each complete to the PMF. Baseline `0b02791` (cypher) in the-matrix `c6f3f92`, on `cypher-batch-8`. The Phase 0 report is [`batch-8d-phase0.md`](batch-8d-phase0.md).

**Why this order:**
- **The variant and the check first:** no template is offered before a stage at 4 fs without hydrogen masses is stopped.
- **2 fs files before the templates:** without them, two of the four can't run to the PMF.
- **Several variants last:** it only puts together what the others made.

### Phase 0: Plan and design
- [x] Baseline; section 3 confirmed by running it; the format; the 2 fs rule tried on a real GROMACS; mock-ups (the variant in systems, the templates, the table in files, the overview by system)
- [x] Questions answered (T452–T459) — **stop**

### Phase 1: The variant (R1, R2a)
- [x] R1 The variant is a choice (T460–T463)
- [x] R2a mdp files per variant, and the build's check (T464–T470) — **stop**

### Phase 2: Complete to the PMF (R3, R2b)
- [x] R3 mdp files for 2 fs (T471–T475)
- [x] R2b The four templates (T476–T480) — **stop**

### Phase 3: Several variants, and finish (R4)
- [x] R4 One system in several variants, built and compared (T481–T486)
- [x] README, contract, a fresh-context review told to look first for a stage that could run at 4 fs without hydrogen masses, the final report of batch 8, the steps to merge (T487–T494) — **stop**

### Backlog (Batch 8d: add to it, don't do it)
- The charge check leaves a folder `gmx-cypher-charge-…` with one run input in the computer's temporary folder for each system (since batch 5).
- A build done again in part and then stopped: until it is continued, the overview's *plan* column still counts the later stages as done (T488 puts the build itself right).
- *All four variants of these systems* gives a method of one of the four names its own variant back, also when you had changed it in *systems* (the review's 11; the method's pills show it).
- In the grids of *systems* and *overview* a cell's box stands left in its cell, and its column's box in the middle (since batch 7).
- That the stages of a plan are in an order that can work is checked on the page only, not by the server (read by the reviewer, not tried).

---

## Graphs, second round (batch 5 of the Matrix)

The spec, the Phase 0 report and the plan for both apps are in the Matrix's folder: `matrix/docs/feature-batch-5.md`, `matrix/docs/feature-batch-5-phase0.md` and `matrix/docs/roadmap.md`. gmx-cypher's part comes after the Matrix's, on the branch `graphs-2`; decisions continue from T533.
