# Batch 6 — Phase 0 report

Umbrella sampling in SymBuilder, from the pull to the PMF, and qq checked ([`batch-6.md`](batch-6.md)). Nothing in the code changed in Phase 0. This report holds the baseline, the spec checked against the code, the inputs table, the design pass, the plan for R1–R6, the samples I need, the size of the batch, and the questions (section 9). I stop here until you answer.

## 1. Baseline

| | |
|---|---|
| gmx-cypher | `454afde` (Merge pull request #4 from Kikoun18/cypher-batch-4), the default branch's HEAD. Batch 5 ended on `cypher-batch-4` (`45fdd9c`), merged as `454afde`. |
| the-matrix | `7ae82be` (Pin Tank at main: batch 2 and the Mac fix). It pins gmx-cypher at `6de6a96` (the move into the-matrix), **not** at `454afde`; the pin check passes and says so. |
| `matrix/` | `0b4a7da`, unchanged |
| Branch | `cypher-batch-6`, made from `454afde`, checked out as the-matrix's `cypher/` (a git worktree of the gmx-cypher clone) |
| Node | 22.23.5, npm 10.9.9 |

| Check | Result | Spec §3 |
|---|---|---|
| `node scripts/matrix-pinned.mjs` | passes: "../matrix is the Matrix at 0b4a7da …, unchanged; the-matrix pins gmx-cypher at 6de6a96, this is 454afde" | — |
| `npx oxlint` | 0 warnings, 0 errors | same |
| `npm run build` (`tsc -b`, `vite build`) | passes; main chunk 930.28 kB (288.96 kB gzip) | not run there |
| Vitest (`npm test`) | **1390 passed, 1 skipped** (108 files + 1 skipped) | same as batch 5's report |
| Playwright | **18 passed** (37.7 s) | same as batch 5's report |

**Playwright, as in batches 4 and 5:** the project pins `@playwright/test` 1.56.1, which looks for Chromium build 1194; this container has build 1243. Run as pinned, all 18 tests fail at launch ("Executable doesn't exist"). I ran them through a scratch config outside the repository that imports `playwright.config.ts` and sets `executablePath` to the installed Chromium; nothing in the repository changed.

**This container is new.** The session was moved to a fresh container before this batch began. The repositories were cloned again; your mdp, notebook and script folder are not here (section 7).

## 2. The spec checked against the code

### 2.1 Section 3, claim by claim

Every claim was re-read in the code at `454afde`; the probes were rerun with gmx-cypher's own functions (a scratch script calling `mdpValue`, `stateOf`, `endedBetween`, `qqScript`, `planProblems`, `walkerFrames`).

| Claim | Found |
|---|---|
| The build plan's stages are fixed | **Confirmed.** `STAGES` and `planProblems` (`src/lib/build/plan.ts:10-14`, `:136-150`); a plan with a `us` stage → "its stages are not solution builder, minimisation, nvt, npt, awh, pull, multiwalker". `scienceProblems` loops over every key of `SCIENCE` and of `SCIENCE.mdp` (`:163`, `:179`), so adding `mdp.us` or `umbrella` alone would make every version 1 plan fail. |
| A failing plan is dropped in three places | **Confirmed.** `src/buildDraft.ts:24` (the draft becomes `DEFAULT_PLAN`), `server/builds.ts:16`, `:21`, `:35` (listed with problems; import and read refuse), `readRecord` in `server/build-run.ts:619` (the system is not gmx-cypher's). |
| Walker frames match the frame written | **Confirmed in principle.** `walkerFrames` (`src/lib/build/text.ts:147`) picks the nearest `pullx.xvg` row; `trjconv -dump` writes the `.xtc` frame nearest that time; the pull's `.xtc` holds a frame every 40 ps (`test/fixtures/build/notebook/tools/trjconv-dump.txt`). The frame written is at most half a frame interval (20 ps) from the row chosen. My rerun with rows every 100 ps happened to land on a frame time, so it shows no gap; your 8500 → 8520 ps example needs rows that don't. Not checked on your files. |
| grompp reports a window's real start | **Confirmed, real text** (`grompp-walker.txt:38-40`). **Nothing parses it today:** no code reads "distance at start" or "reference at t=0". |
| qq's states | **Confirmed.** `STATES` knows Q R F E H S (`src/lib/cluster.ts:7`); `stateOf('X')` → `{ word: "X", tone: "stone" }`; `endedBetween` R → X returns `[]`, R → F "finished", R → gone "no longer running". |
| `qq jobs -a` text | **Corrected:** the fake qq answers `jobs -a` with `qq-jobs.txt`, the plain `qq jobs` sample (no `> Input directory` lines), not the `-e` sample. Either way, no real `-a` text exists. |
| The submit line | **Confirmed.** `qqScript` returns `'qq submit -q gpu ' + …` (`src/lib/build/qq.ts:70`); the server runs `['submit', '-q', sub.queue, argv[1]]` (`server/build-run.ts:515`). cluster · scripts shows the `-q gpu` line beside a note naming the queue in settings (`src/views/ClusterScripts.tsx:66-68`), so the page itself shows the two disagree. |
| `# qq loop-end 10` in continuous scripts | **Confirmed.** `renderQq` writes it in every script (`qq.ts:51`), and every script is continuous. cluster · scripts lists it as a row (`ClusterScripts.tsx:45`). |
| LUMI's account | **Confirmed missing.** Note: the walkers' default profile is LUMI (`DEFAULT_PROFILES.walkers = 'lumi'`, `qq.ts:28`), which matters for question 9. |
| One qq job per folder | Not re-checked (no qq source here); the windows' design follows it. |
| Cluster jobs matched to systems; go on | **Confirmed.** `jobSystem` (`src/lib/build/jobs.ts:10`); `goOn` turns on the walkers' stage **even when the plan has it off** (`server/build-run.ts:262`): this matters for question 14 (question 17). |
| `CLUSTER` | **Confirmed** (`server/build-run.ts:136`). |
| WHAM as an analysis | **Confirmed** (`server/wham.ts`, `src/lib/wham.ts`). Its default output folder is `<common folder of the run inputs>/wham` (`server/runs.ts:103`): for a system's windows, `<system>/10.us/wham/`. |
| Centre and force constant in a run input | **Confirmed** (`test/fixtures/wham/dump-head.txt:114-134`: `start = false`, `init = 0.3`, `k = 2000`; `:93-94` `pull-nstxout = 50`, `pull-nstfout = 50`). gmx dump prints booleans as `false`/`true`. |
| WHAM's own warnings | **Corrected:** the 2025.4 fixture (`test/fixtures/wham/out/wham-run.stderr`) has 10 lines "WARNING, no data point in bin …" and **no** "Warning, poor sampling bin" line. That wording comes only from your notebook's 2022.3 output, which is not here. |
| The time step check | **Confirmed** (`stageMdp` and `timestepProblems`, `src/lib/build/mdp.ts:18-43`). |
| PMF numbers | **Confirmed** (`src/lib/build/pmf.ts:31`). |

**More places that list the stages by hand** than section 9's list names, each to change for `us`: `ScriptedStage` and `profileProblem` (`qq.ts:25-36`); `qqBuild.profiles`'s type (`server/state.ts:32`) and its check (`server/api.ts:411-422`); the stage labels in settings (`src/views/Settings.tsx:221`); cluster · scripts' `NAME` and its `['awh', 'pull', 'walkers']` (`ClusterScripts.tsx:12`, `:67`); systems' `HEAVY`, the qq script count and the words "of 7 stages" (`src/views/Systems.tsx:24`, `:149`, `:180`); the tile inspector's fields (`src/views/Build.tsx:172`); the files a plan needs (`src/lib/build/inputs.ts:34`); the summary's analysis buttons (`src/views/Summary.tsx:154`).

### 2.2 Each request's Today

| Request | Today, as the spec says it | Found |
|---|---|---|
| R1 | three qq-side commands; submit in the step's folder; the job number read from "Job '…' submitted successfully" | **Confirmed** (`server/cluster.ts:16`, `server/build-run.ts:515-517`); the fake's real submit text is `INFO     Job '1500135.robox.cluster.test' submitted successfully.` |
| R2 | the stage touch list | **Confirmed**, plus the places in 2.1 |
| R3 | the walkers' trjconv and grompp, `{tN}` from `walkerFrames` | **Confirmed** (`src/lib/build/steps.ts:116-126`; `server/build-run.ts:337-347`) |
| R4 | one script per stage; the walkers' `-multidir` job | **Confirmed** (`qq.ts:58-71`) |
| R5 | `analyseOffer` knows the walkers and awh only | **Confirmed** (`src/lib/build/analyse.ts:7`) |

### 2.3 Outside facts

| Fact | Checked here? |
|---|---|
| `gmx grompp` on your mdp | **Not run:** no gmx on this machine, and your mdp is not here. |
| `qq --version` | **Not run:** no qq on this machine. |
| GROMACS's mdp comments and pull defaults | **Re-read** in GROMACS's `main` (downloaded today): `readinp.cpp:87` `setTrimTrailingComment(true, ';')`; `get_ereal` (`:490-518`) adds "Right hand side '…' for parameter '…' in parameter file is not a real value" when text follows the number; `readpull.cpp:552-558` reads `pull-coord<n>-init` and `-k` with `get_ereal`; `:428-429` `pull-nstxout` and `pull-nstfout` default to 50. All as the spec says. |
| qq's source, changelog and manual | Not re-read (not here). |
| The mdtutorials umbrella page | **Not read:** this environment's network does not allow www.mdtutorials.com. The table below uses section 4.2's summary. |
| The overlap numbers of question 1 | **Recomputed:** kT = 2.579 kJ/mol at 310.15 K; σ = 0.0508 nm at k = 1000; two windows 0.2 nm apart overlap 0.049, 0.5 nm apart 8.5 × 10⁻⁷ (the overlap of two Gaussians of width σ, as `neighbourOverlaps` measures it on histograms); 8 windows over 0.4–3.0 nm at 2σ spacing need k ≈ 75. |

## 3. The inputs table

From section 4's descriptions: the originals are not in this container (section 7), so nothing here was re-read from them.

| Source | Step | Request | Note |
|---|---|---|---|
| Tutorial | frames written from the pull's trajectory | R3a | one start frame per window, not every frame |
| Tutorial | each frame's centre-of-mass distance measured | left out | `8.pull/pullx.xvg` already holds the distance at each time |
| Tutorial | frames chosen about 0.2 nm apart | R2a | you set each window's centre in the plan; the frame is the one nearest it (question 6) |
| Tutorial | a short NPT per window (`npt_umbrella.mdp`) | question 2 | in only with option (a) |
| Tutorial | production per window (`md_umbrella.mdp`, `start = yes`) | R3a, R4a | production with each window's own mdp; `start = no`, `init` = the centre |
| Tutorial | `gmx wham` over the windows | R5a | set-up's WHAM, filled from the system |
| Tutorial | histograms and profile plotted, overlap checked, windows added where needed | R5b; backlog | adding windows is in the backlog |
| `setupUmbrella.py` | read `summary_distances.dat` (frame, distance) | R3b | from `pullx.xvg` at the `.xtc`'s frame times |
| `setupUmbrella.py` | walk forward to the frame nearest the last one's distance + 0.2 nm | left out | its three faults (§4.2); the plan's centres and the nearest-frame rule replace it |
| `setupUmbrella.py` | a `frame-*_run-umbrella.sh` per window | R3a, R4a | grompp here; a qq script per window |
| `setupUmbrella.py` | its summary: frame, distance, spacing | R2b, R3b | the windows table (centre, σ, spacing) and each window's recorded start |
| Notebook | every 30th `.xtc` frame, by time | left out | windows are chosen by distance |
| Notebook | frames mapped to `pullx` rows by a ratio (`norm_coef`) | left out | assumes both files cover the same times evenly; R3b reads each frame's own time |
| Notebook | `us.mdp` copied with `<FC>` and `<CV>`, by `cp` in a shell | R3a | a write step: the template line by line, k and init replaced, no shell |
| Notebook | grompp per window | R3a | |
| Notebook | the windows run on the cluster | R4a, R4b | |
| Notebook | each window's `us.tpr` and pull files copied into `../wham/` | left out | WHAM reads the windows where they are |
| Notebook | `gmx_mpi wham -if … -min -4.5 -max 2.5` with a bootstrap | R5a, R5b | `-min`/`-max` by question 12 |
| Notebook | the histograms, profile and bootstrap band plotted | R5b | the WHAM result page has them |
| Notebook | empty bins at both ends in its output | R5b | WHAM's warnings read; gaps between the first and last centre named |

## 4. Design pass

Each place, one sentence and a wireframe. The windows table and the summary's umbrella part are also mocked up as throwaway HTML pages that use the app's own built stylesheet and its components' classes, with illustrative numbers: `docs/img/batch-6/mock-windows-{light,dark}-{1280,1024}.png` and `docs/img/batch-6/mock-summary-umbrella-{light,dark}-{1280,1024}.png`. Neither page scrolls sideways at 1024 px.

**build: the tile.** *umbrella windows* sits in the `sampling` category after *walker windows*: its row shows the number of windows, their centres and k, and *cluster · qq script*; the inspector edits the template's name and the windows (centre, k), with *spread evenly* to fill a range.

```
┌ umbrella ─────────────────────────────── 1 tile ┐
│ ▣ umbrella windows   8 windows · 0.40…1.30 nm · k 1000   cluster · qq script │
└─────────────────────────────────────────────────┘
 inspector: template [10.us.1.mdp]  windows: # centre nm  k  [×]   [+ window] [spread evenly…]
```

**systems: the windows table and its checks.** Under the preview, one row per window (number, centre, k, σ, the spacing to the next in nm and in σ, the estimated overlap, its start frame once the pull has run), then the checks as status lines, errors first.

```
UMBRELLA WINDOWS ─────────────────────────────────────────── 08
 window  centre nm  k     σ nm   to the next      overlap, est.        start frame
 1       0.40       1000  0.051  0.10 nm · 2.0 σ  0.325                after the pull
 7       1.00       1000  0.051  0.30 nm · 5.9 σ  0.003 ● check < 0.05 after the pull
 ● grompp  inputs/10.us.1.mdp: pull_coord1_k = 1000 # … grompp refuses it: write your words after a ;
 ● check   windows 7 and 8: estimated overlap 0.003, below 0.05
 ● note    500 ns per window · pull lines per window: 2.5 million (pull-nstxout not set)
```

**progress: a system's windows.** A system with umbrella on shows one mark per window beside its stage, in the walkers' style, with each window's word (prepared, queued, running, done, failed) and its qq job number when the cluster tab has read it.

```
 hmr+fast+6 / wta / vvvvvvvv   ● cluster   umbrella  [x][x][R][R][Q][Q][o][!]   window 8 failed · qq clear in 10.us/8, then submit again
```

**summary: the umbrella part.** A *PMF · umbrella* table: per system, its windows' marks, the newest WHAM job's numbers (min, at, area) with where they came from, *WHAM in set-up* and *result*; under it, each system's windows as the build recorded them (centre, k, start time, the distance in `pullx.xvg` and the distance grompp reports, a check when it is more than 0.10 nm from the centre).

```
PMF · UMBRELLA ───────────────────────────────────────────── 03
 system                       windows             min    at    area   from                         
 hmr+fast+6/wta/vvvvvvvv      x x x x x x x x     −8.42  0.52  −1.96  10.us · gmx wham · 310.15 K  [WHAM in set-up] [result]
 hmr+fast+6r/wta/vvvvvvvv     x x x x x x x –                         ● failed window 8 …
 ▾ its windows: # centre k start t ps pullx nm grompp nm
```

**cluster · scripts.** The stage table gains *umbrella* (resubmit until `10.us.gro` exists, its profile); the script shown is window 1's, with its submit line, which uses the queue from settings; qq's version shows beside qq's path (R1c).

```
 stage      resubmit until            profile
 umbrella   10.us.gro exists, each    MetaCentrum · GROMACS 2025.4 cuda
 qq 0.14.0 · /home/you/.qq/qq      submit line: qq submit -q <queue> solutions/…/10.us/1/hmr+fast+6_us_vvvvvvvv_1.sh
```

**cluster: a failed job.** X shows as *failed* through the status component (the contract keeps `destructive` to that component and to destructive buttons), never as a tone badge; W *waiting* and T *moving* get badges as the other states do.

## 5. The plan, request by request

Budgets are lines of code in `src/` and `server/`, without tests.

### R1a qq's states, finished and failed jobs

- **Today:** section 2.1.
- **Change:** `STATES` gains X *failed*, W *waiting*, T *moving*; `JobState` gains a status level so the cluster tab draws X with the status component; `endedBetween` reports R → X as `failed`; the cluster tab's ended list offers a batch only for *finished* and *no longer running*, never for *failed*. The `-a` rows (Exit column, end date in Times) are read as sample 1 shows, with nothing dropped (today's parser keeps any word it doesn't place in `raw` and `planned`).
- **Files:** `src/lib/cluster.ts`, `src/views/Cluster.tsx`, `test/fake-qq.mjs` (answers `-a` with sample 1), `test/fixtures/cluster-tools/` (sample 1).
- **Budget:** 50. **Writes:** none. **Programs:** none new.
- **Tests:** `cluster.test.ts`: the states table; `parseQqJobs` on the real `-a` and `-a -e` samples; `endedBetween` for R → X, R → F, R → gone. `e2e/cluster.spec.ts`: a failed job shown failed, with no batch offered.
- **Risks:** the `-a` table's layout is unknown until sample 1; the parser change waits for it.

### R1b The scripts and the submit line

- **Change:** one function, `submitLine(queue, script)`, used for the printed line (`qqScript`'s `submit`) and the command run (`server/build-run.ts`); `qqScript` takes the queue (settings, else `gpu` as today) and the account; `renderQq` writes `# qq loop-end` only for a `loop` job, so no script carries it (and `Profile.loopEnd` and cluster · scripts' row go); the LUMI profile writes `# qq account <name>`. Everything else stays byte for byte (golden).
- **Files:** `src/lib/build/qq.ts`, `src/lib/build/steps.ts`, `server/build-run.ts`, `server/state.ts`, `server/api.ts`, `src/views/Settings.tsx`, `src/views/ClusterScripts.tsx`.
- **Budget:** 50. **Writes:** settings gain `qqBuild.account` (gmx-cypher's own `config.json`). Scripts already in `scripts/` stay as they are (they are created only where none is). **Programs:** none new.
- **Tests:** `build-steps.test.ts` / `build-qq` goldens: the queue from settings, no `loop-end`, LUMI's account; the submit line and the argv agree (`build-run.test.ts`).
- **Risks:** a changed script text against systems built before: none is rewritten, so old and new scripts can sit side by side in `scripts/`. Question 9 (LUMI) needs care: the walkers' default profile is LUMI (question 18).

### R1c qq's version (if question 7 says yes)

- **Change:** `QQ_VERSION = ['--version']`, run once per cluster read beside `qq jobs`, with the same environment and timeout; `parseQqVersion` reads the version alone (sample 1); cluster · scripts shows it; below 0.9.0 the build refuses to submit, in words, and prints the submit lines; a qq path in settings that doesn't exist says so, and that qq 0.14 installs into `~/.qq/qq`.
- **Files:** `server/cluster.ts`, `src/lib/cluster.ts`, `server/build-run.ts`, `src/views/ClusterScripts.tsx`, `src/views/Settings.tsx`, `README.md` (Safety), `test/fake-qq.mjs`.
- **Budget:** 60. **Writes:** none. **Programs:** `qq --version` (a fourth fixed qq command).
- **Tests:** the version read from the fake answering with sample 1's real text; refused below 0.9.0; the missing path said.
- **Risks:** none known; it waits for sample 1's text.

### R2a Plan format 2, version 1 read everywhere

- **Change:** `PLAN_VERSION = 2`; `Science` gains `mdp.us` and `umbrella: { windows: { at: number; k: number }[] }`; one pure `readPlan(raw)` upgrades a version 1 plan in memory (the `us` stage off with its tile, the defaults of question 1) and then checks it; `buildDraft.ts`, `server/builds.ts` (list, read, import) and `readRecord` call it. A newer version is refused as today. Windows are checked as what they become: 1 to 64, each centre above 0 and each k above 0; numbered in order of centre.
- **Files:** `src/lib/build/plan.ts`, `src/buildDraft.ts`, `server/builds.ts`, `server/build-run.ts`.
- **Budget:** 70. **Writes:** none new. A file on disk is never rewritten to upgrade it. Note: when a system built under version 1 goes on, its `build.json` is written by that build as today, so it then holds the version 2 plan.
- **Tests, first:** `build-plan-v1.json` read and upgraded; a `build.json` written by today's code (made now, before R2a, and frozen) still recognised, so resume and go on work; a draft holding a version 1 plan kept, not reset; window validation as a table.
- **Risks:** missing a reader would orphan systems; the frozen fixtures come first.

### R2b The umbrella stage, its tile, the preview's checks

- **Change:** the stage `us` (*umbrella*) after the walkers, off by default, with its tile (`KINDS.us`, category `sampling`), its names (question 13) in `NAMES`, `STEP_FOLDER`, `SCRIPTED`, `SCRIPTED_STAGES`, `DEFAULT_PROFILES` (MetaCentrum 2025.4), `stageMdp`, `where`, `CLUSTER`, and every list in 2.1. A new pure module `src/lib/build/windows.ts`: each window's σ, spacing in nm and σ, and the estimated overlap of each neighbouring pair; the template checks (`umbrellaTemplateProblems`: in `inputs/`; `pull-coord1-k` and `-init` set once each; `type = umbrella`, `start = no`, `pull-ncoords = 1`; no other value with a `#`); the box limit (0.49 × the smallest box edge of `6.eqnpt/6.eqnpt.gro`, when it exists); the length in ns and the pull lines per window. `timestepProblems` learns `us`. systems shows the windows table and the checks; the inspector edits the windows.
- **Files:** `src/lib/build/plan.ts`, `tiles.ts`, `qq.ts`, `mdp.ts`, `inputs.ts`, `windows.ts` (new), `server/build-check.ts`, `server/build-run.ts`, `server/state.ts`, `server/api.ts`, `src/views/Systems.tsx`, `src/views/Build.tsx`, `src/views/Settings.tsx`, `src/views/ClusterScripts.tsx`.
- **Budget:** 220 (the windows editor and table are most of it). **Writes:** none. **Programs:** none.
- **Tests:** `build-windows.test.ts`: σ and overlap as a table (k = 1000 at 310.15 K: σ = 0.0508 nm; 0.2 nm → 0.049); the template checks on your mdp's lines (both `#` lines found, nothing else); the box limit. `build-plan.test.ts`: the stage list. `e2e/symbuilder.spec.ts`: build and systems with umbrella on.
- **Risks:** the overlap estimate assumes a flat profile; the table says so, and WHAM's own overlap (R5) is the test.

### R3a Each window's steps planned

- **Change:** in `planSystem`, for window n in `10.us/<n>/`: the walkers' `trjconv` with its own value `{uN}`; a write step (`make: 'us-mdp'`) whose text is a pure `windowMdp(template, window)`: your template line by line, the values of `pull-coord1-k` and `pull-coord1-init` in any spelling replaced by the window's, your words after a `#` kept as a `;` comment (question 3), every other line byte for byte; grompp `-f 10.us.mdp -p ../../<sequence>.top -n ../../8.pull/index.ndx -c start.gro -r start.gro -o 10.us.tpr -po 10.us_mdout.mdp -maxwarn <maxwarn> -quiet` (the walkers' `-quiet` kept); then its qq script (R4a). With question 2 (a), an equilibration per window comes first (not budgeted).
- **Files:** `src/lib/build/steps.ts`, `src/lib/build/text.ts`, `server/build-run.ts` (the write step's text).
- **Budget:** 70. **Writes:** `10.us/<n>/start.gro`, `10.us.mdp`, `10.us.tpr`, `10.us_mdout.mdp` (planned here, written in R3b). **Programs:** `gmx trjconv` and `gmx grompp` with the argument lists above (both tools already on the build's list).
- **Tests:** golden plans: each window's argv and stdin; `windowMdp` on your template's lines (`#` handled; every other line unchanged), table-driven over spellings (`pull_coord1_k`, `pull-coord1-k`, `Pull-Coord1-K`).

### R3b The steps run

- **Change:** the windows wait for the pull as the walkers do; start frames by question 6 (pullx rows at the `.xtc`'s frame times, from `8.pull_mdout.mdp`'s `tinit`, `dt` and `nstxout-compressed`); a pure `gromppPull(log)` reads grompp's pull table; the reference at t = 0 must equal the centre to three decimals, or the window fails in words; the start distance is recorded, with a note beyond 0.10 nm; `build.json` gains each window's centre, k, start time, pullx distance and grompp distance; a failed window as question 15 (the walkers' rebuild, made to serve both).
- **Files:** `server/build-run.ts`, `src/lib/build/text.ts`, `test/fake-gmx-build.mjs` (grompp of `10.us.tpr` answers with sample 3).
- **Budget:** 150. **Writes:** as R3a, plus `10.us/failed/<n>_<stamp>/` for a window rebuilt (moved there, never deleted, as the walkers'). **Programs:** as R3a.
- **Tests:** `gromppPull` on `grompp-walker.txt` and on sample 3; frames at frame times as a table; one system's windows prepared with the fakes: the folder tree, every file in `build.json`, nothing written outside it (waits for sample 3).
- **Risks:** without sample 2, the frame times can't be read from a real mdout; without sample 3, the fake grompp can't answer for a window.

### R4a The windows' qq scripts, submitting

- **Change:** `qqScript('us', …, window n)`: `scripts/us/<method>_us_<sequence>_<n>.sh`, copied into `10.us/<n>/`; mdrun `-deffnm 10.us -cpi 10.us.cpt -px 10.us_pullx.xvg -pf 10.us_pullf.xvg`; resubmitted until `10.us.gro` exists; one `qq submit` per window in its folder with *submit them for me* on, else a submit line per window.
- **Files:** `src/lib/build/qq.ts`, `src/lib/build/steps.ts`, `server/build-run.ts`.
- **Budget:** 50. **Writes:** `<base>/scripts/us/<method>_us_<sequence>_<n>.sh` (exclusive; one that exists is kept and used); its copy in `10.us/<n>/`. **Programs:** `qq submit -q <queue> <script>` once per window, only with *submit them for me* on.
- **Tests:** each window's script, golden; one `qq submit` per window with the fake qq, each in its own folder.

### R4b The cluster tab, progress and go on

- **Change:** `jobSystem` matches `…/<system>/10.us/<n>` (both storage spellings) and returns the window; progress and summary show each window's state (prepared, queued, running, done by its `10.us.gro`, failed by R1a); go on prepares the stages on in the system's plan (questions 14 and 17); a failed window says, in words, to run `qq clear` in its folder and submit again (gmx-cypher runs neither).
- **Files:** `src/lib/build/jobs.ts`, `server/build-run.ts`, `src/views/Progress.tsx`, `src/views/Cluster.tsx`, the server's build report.
- **Budget:** 130. **Writes:** none new. **Programs:** none new.
- **Tests:** `build-jobs.test.ts` on window folders; go on with walkers off and windows on, and with both on; `e2e/build.spec.ts` progress with windows.

### R5a From a built system to WHAM in set-up

- **Change:** the summary's *WHAM in set-up*, once a system's windows have run inputs and pull files: set-up's WHAM with the root `<system>/10.us`, the template `*/10.us.tpr`, pull `pullx`; windows without a pull file named, as today; nothing runs until you press run. (`failed/<n>_<stamp>/10.us.tpr` is two levels down, so `*/10.us.tpr` leaves it out.)
- **Files:** `src/views/Summary.tsx`, `src/App.tsx`, `src/views/Wham.tsx`.
- **Budget:** 50. **Writes:** the WHAM job, when you run it, writes into `<system>/10.us/wham/` (set-up's rule: beside the windows' common folder). **Programs:** none new.
- **Tests:** the offer's route and its filled form; `findWindows` on a built tree.

### R5b The result and the summary

- **Change:** a pure `pullCoord(dump)` reads `pull-coord 0:`'s `init`, `k` and `start` from the same `gmx dump` that gives ref-t; the WHAM result shows each window's centre and k beside its histogram's peak; a pure `whamWarnings(stderr)` names empty bins between the first and the last centre as gaps and counts the rest; the form gains `-min`, `-max`, `-ac` (question 12), each checked against `gmx wham -h` as today (both 2023.3 and 2025.4 help fixtures list them); the bootstrap caveat (question 12); the summary's *PMF · umbrella* part: per system, each window (centre, k, start distance, mark) and the newest WHAM job's numbers by `pmfNumbers` at the windows' ref-t (question 11), linked to its result.
- **Files:** `src/lib/gmxText.ts`, `src/lib/wham.ts`, `server/runs.ts` or `server/wham.ts` (the dump already read for ref-t), `src/views/Wham.tsx`, `src/views/Result.tsx`, `src/views/Summary.tsx`, the server's build report.
- **Budget:** 190. **Writes:** none new. **Programs:** none new (`gmx dump -s` on each run input already runs for ref-t).
- **Tests:** `pullCoord` on `dump-head.txt`; `whamWarnings` on the 2025.4 stderr (and on your notebook's lines, if you send them, paths replaced); the PMF numbers on `test/fixtures/wham/out/profile.xvg`; the summary's rows.

### R5c The Matrix

- **Change:** with question 10 (a), none: the histograms go to the vault as today, the profile stays in gmx-cypher; the request goes into "For the Matrix". **Budget:** 0.

### R6 Smoothing

- **Change:** *files* reads every stage's mdp for a value with `#` and shows `dt`, `nsteps` as ns and `pull-nstxout` (read only); the walkers' frames by question 6's rule, if you agree (R3b's function, about 10 lines); one Playwright walk from a built system's pull to its WHAM result; the fresh-context review.
- **Files:** `src/views/BuildFiles.tsx`, `server/build-check.ts`, `server/build-run.ts`, `e2e/build.spec.ts`.
- **Budget:** 90.

## 6. Writes and programs, all together

**Writes** (each inside a system folder its build created, or gmx-cypher's own space):
- `<system>/10.us/` and `<system>/10.us/<n>/` (folders, recorded in `build.json`);
- in `10.us/<n>/`: `start.gro`, `10.us.mdp`, `10.us.tpr`, `10.us_mdout.mdp`, and the qq script's copy;
- `<system>/10.us/failed/<n>_<stamp>/` (a failed window moved before its rebuild, question 15);
- `<system>/build.json` (gmx-cypher's own file, as today; it gains the windows);
- `<base>/scripts/us/<method>_us_<sequence>_<n>.sh` (created only where none is);
- `<system>/10.us/wham/` (a WHAM job's outputs, by set-up's existing rule, when you run it);
- gmx-cypher's `config.json`: `qqBuild.account` and `qqBuild.profiles.us`.

Nothing new in the vault (question 10). Your template in `inputs/` is only read.

**Programs:**
- `gmx trjconv -f ../../8.pull/8.pull.xtc -s ../../8.pull/8.pull.tpr -o start.gro -dump {uN} -pbc whole -n ../../8.pull/index.ndx -quiet`, stdin `System` (the walkers' list);
- `gmx grompp -f 10.us.mdp -p ../../<sequence>.top -n ../../8.pull/index.ndx -c start.gro -r start.gro -o 10.us.tpr -po 10.us_mdout.mdp -maxwarn <maxwarn> -quiet`;
- `qq submit -q <queue> <script>`, once per window, only with *submit them for me* on;
- `qq --version`, only if question 7 says yes;
- `gmx wham` (existing) with `-min`, `-max`, `-ac` added to what the form may pass (question 12).

## 7. Samples I need from you

1. `qq --version` on each cluster you use, and `qq jobs -a` and `qq jobs -a -e` with at least one finished and one failed job (user, paths and nodes may be replaced). R1a and R1c wait for it.
2. Your `pull.mdp`; one system's `8.pull/8.pull_mdout.mdp`; the first 40 lines of its `pullx.xvg`. R3b's frame times wait for it.
3. grompp's output for one window, after you fix the `#` comments (paths and user replaced). The fake grompp for windows waits for it.
4. If question 2 is (a): the equilibration mdp.
5. LUMI's project account name, if you use LUMI.
6. Optional: 2–3 real windows with built-system names; otherwise the tests copy `test/fixtures/wham/` under the new names (renamed, never edited).
7. **New: the section 4 inputs again.** This container is new, and your `10.us.1.mdp`, `01.ipynb` and the `setupUmbrella.py` folder are not here. For Phase 1–2 I need at least the mdp (R2b's checks and R3a's golden test run on its lines); the notebook's WHAM warning lines would let R5b test the 2022.3 wording.

## 8. Size and order

| Item | Code | Tests (estimate) |
|---|---:|---:|
| R1a | 50 | 70 |
| R1b | 50 | 60 |
| R1c | 60 | 50 |
| R2a | 70 | 100 |
| R2b | 220 | 150 |
| R3a | 70 | 120 |
| R3b | 150 | 150 |
| R4a | 50 | 60 |
| R4b | 130 | 110 |
| R5a | 50 | 40 |
| R5b | 190 | 150 |
| R5c | 0 | 0 |
| R6 | 90 | 100 |
| **In all** | **about 1,180** | **about 1,160** |

That is under the 1,500 lines of batch 5, so one batch (question 16). The order is the roadmap's. Two things could push it over: question 2 (a) (an equilibration per window: about 150 more lines and a second cluster round), and a `qq jobs -a` table unlike today's. If either happens, I propose the cut after Phase 3 (R1–R4 in this batch, R5–R6 next).

## 9. Questions

Section 6's sixteen first, each with my recommendation where it differs from yours or the code adds something; then the ones Phase 0 found.

1. **The windows: centres and force constants.** Your numbers check out (section 2.3). *Recommendation: as yours:* N windows in the plan, each with its own centre and k; the preview shows σ, the spacing in σ and the estimated overlap, and names pairs below 0.05 without stopping the build. **Which default:** (a) 8 windows at k = 1000 from 0.40 to 0.75 nm, 0.05 nm apart (overlap ≈ 0.62 each); (b) 8 windows at k = 1000 from 0.40 to 1.10 nm, 0.10 nm apart (≈ 0.33 each, as the mock-up); (c) the walkers' 8 distances at k = 75. *I recommend (b)*: it covers the bound region with good overlap at your k; tell me the range you want.
2. **How a window starts.** *Recommendation: (b), as yours:* production straight from the frame, with `gen_vel = yes`, `gen_temp = 310.15`, `continuation = no` in your template; the first part left out with WHAM's `-b`. gmx-cypher checks the template for these three and says what it finds (a check, not a stop).
3. **The `#` comments.** *Recommendation: as yours.* Each window's mdp replaces the two values it sets and keeps your words as a `;` comment; any other value with a `#` is an error in files and the preview.
4. **One qq job per window.** *Recommendation: as yours.*
5. **Each window's length and pull output.** *Recommendation: as yours:* confirm 500 ns; set `pull-nstxout` and `pull-nstfout` in your template; the preview says the length and the lines per window and changes nothing.
6. **Start frames at the `.xtc`'s times.** *Recommendation: as yours,* for the windows. For the walkers, it changes which frame a walker starts from, so I would do it only in R6 and only if you say yes.
7. **qq's version.** *Recommendation: as yours:* `qq --version` with each cluster read; refuse to submit below 0.9.0; no `loop-end` in continuous scripts.
8. **Failed and other states.** *Recommendation: as yours,* with X drawn by the status component (the contract keeps `destructive` to it), W and T as badges.
9. **LUMI's account.** See question 18 before answering: the walkers' default profile is LUMI.
10. **The Matrix.** *Recommendation: as yours,* (a) now and (b) as a request.
11. **PMF numbers.** *Recommendation: as yours.*
12. **WHAM's options.** *Recommendation: as yours:* `-min`, `-max`, `-ac` (both help fixtures offer them); the caveat when b-hist ran with fewer than 10 histograms over a point, counted from the histograms file.
13. **Names.** *Recommendation: as yours.* **What does the `.1` in `10.us.1.mdp` mean?** If it numbers templates (one per window, or per round), the default template name may need a pattern.
14. **Walkers and windows together.** *Recommendation: as yours,* with question 17.
15. **A window whose preparation fails.** *Recommendation: as yours* (the walkers' rebuild, made to serve both).
16. **Size and split.** About 1,180 lines: *one batch*, cut after Phase 3 if it runs over (section 8).
17. **go on with neither stage on.** Today go on turns the walkers on even when the plan has them off (the default plan has them off, since the notebook runs them by hand). With question 14, what should go on do when the plan has neither the walkers nor the windows on? (a) the walkers, as today; (b) nothing, with a note that the plan has no stage after the pull; (c) both. *I recommend (a):* it keeps today's behaviour for every plan that doesn't use umbrella.
18. **LUMI's account against the walkers' default.** The walkers' default profile is LUMI. If LUMI is refused until an account is set (your recommendation), every build with the walkers on stops until you set one. Options: (a) refuse, as yours; (b) write the script without the line, name it as a check in the preview, and refuse only submitting; (c) make MetaCentrum the walkers' default and refuse LUMI until the account is set. *I recommend (b),* and the account (sample 5) if you use LUMI.
19. **Window numbers after a build.** Windows are numbered in order of centre, and their folders by number. If a plan's windows change after a system's windows are built (a window added between two), go on and resume would put different centres into existing folders. *I recommend:* a system's `build.json` keeps its windows; go on and resume use those, and a plan whose windows differ from a built system's is refused for that system, in words (build it as a repeat instead).
20. **Pushing.** This session's container was replaced before the batch began, and whatever was not pushed was lost with it. Section 17 says not to push unasked. *I recommend* pushing `cypher-batch-6` to gmx-cypher's origin at the end of each phase, starting with this report, so a replaced container loses nothing. Say yes or no; until then I keep it local.
21. **The sources of section 4.** Your mdp, notebook and script folder are not in this container, and the tutorial page is outside this environment's network. Can you upload the three again (section 7, sample 7)? The tutorial can stay as section 4.2 summarises it.

## 10. Your answers (2026-12-09)

Asked as a quiz of the questions above; recorded as T234–T252 in [`decisions.md`](decisions.md).

| # | Answer | Decision |
|---|---|---|
| 1 | a, with the walkers' distances as the default and my set as a second preset | T234 |
| 2 | d: the template as it is (no velocities) | T235 |
| 3 | a: rewrite each window's mdp, `#` switched to `;` | T236 |
| 4 | a: one job per window | T237 |
| 5 | a | T238 |
| 6 | a: windows only | T239 |
| 7 | "I have 0.10.1" | T240 (R1c asked again) |
| 8 | a | T241 |
| 9 | b: skip LUMI's account for now | T242 |
| 10 | a, and be ready to compare several PMFs later | T243 |
| 11 | a | T244 |
| 12 | a | T245 |
| 13 | a, with the folder `9.us` | T246 |
| 14 | a | T247 |
| 15 | a | T248 |
| 16 | b: R1–R3 now, R4–R6 next | T249 |
| 17 | b: nothing, with a note ("I still can run just basic AWH") | T247 |
| 18 | b (when LUMI's account comes) | T242 |
| 19 | the walkers' naming: numbered folders, `9.us` files inside | T250 |
| 20 | a | T251 |
| 21 | a: the three files uploaded | T252 |

**Names:** with T246, every `10.us` in this report reads `9.us` (`9.us/<n>/9.us.tpr`, `9.us_pullx.xvg`, …); the template's default name stays `10.us.1.mdp`.
