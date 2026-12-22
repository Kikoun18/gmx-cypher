# Task: gmx-cypher batch 6 — umbrella sampling in SymBuilder, from the pull to the PMF, and qq checked

**gmx-cypher** (`cypher/`) runs GROMACS analyses and, through **SymBuilder**, builds my peptide × saccharide systems up to the pull and the multiwalker AWH windows (batches 4 and 5), with qq scripts for the stages that run on the cluster. This batch adds **umbrella sampling** as a second way to a PMF: from the pull's trajectory, a set of windows (8 in my case), each with its own centre and force constant, prepared here, run on the cluster through qq, then `gmx wham` with its histograms, overlap and final PMF, all reachable from SymBuilder. It also checks and fixes how gmx-cypher uses qq, including with an older qq, and smooths what the check finds along the way. My umbrella mdp is `10.us.1.mdp` (section 4.1); my notebook `01.ipynb`, Mike Harms's `setupUmbrella.py` folder and the mdtutorials umbrella page are the references (sections 4.2–4.3). The scripts may be wrong: section 4 says where they are.

| # | Request | Kind | Section |
|---|---|---|---|
| R1 | qq: failed jobs, the submit line, LUMI's account, qq's version | cluster | 8 |
| R2 | The umbrella stage and its windows in the build plan (centre and force constant per window; plan format 2) | builder | 9 |
| R3 | Each window's inputs: its start frame, its own mdp, grompp; checks before anything runs | builder | 10 |
| R4 | The windows on the cluster: qq scripts, submitting, following them, go on, failures | cluster | 11 |
| R5 | From the windows to the PMF: WHAM in set-up, histograms, overlap, profile, its numbers, the Matrix | analysis | 12 |
| R6 | Smoothing: the small fixes this check found | fixes | 13 |

Take your time with each request. A small, correct, tested change is worth more than a fast one. When you are unsure, ask (section 0.5).

**What this spec knows:**
- It was written from the copy of `cypher/` I uploaded (no `.git`, no `matrix/`), my mdp, the script folder, my notebook and the tutorial page. Anything marked **verified** was read in that code or in the named source, or run: lint ran on that copy with Node 22.23; the probes in section 3 called gmx-cypher's own functions (`mdpValue`, `stateOf`, `endedBetween`, `qqScript`, `planProblems`, `walkerFrames`) on my mdp and on small inputs; GROMACS's mdp reading and pull defaults were read in GROMACS's source (master of 2026-12-01: `src/gromacs/fileio/readinp.cpp`, `src/gromacs/gmxpreprocess/readpull.cpp`); qq's behaviour was read in qq's own source at tags v0.9.0 to v0.14.0, its `CHANGELOG.md` and its manual (v0.14).
- No `gmx`, `qq` or cluster was available: nothing ran with them. Vitest, the build and Playwright need `matrix/`, so their numbers are batch 5's report's.
- Wherever this spec and the code disagree, the code wins; tell me when that happens.

---

## 0. How to work on this task

### 0.1 Repository

- The git root is **the-matrix**: `cypher/` (gmx-cypher, a submodule) beside `matrix/` (the Matrix). **Paths in this spec are relative to `cypher/`**, unless they start with `matrix/`.
- **`matrix/` is read-only.** `npm test` runs `scripts/matrix-pinned.mjs` first; keep it passing at every commit. Anything this batch wants from the Matrix goes into the report's "For the Matrix" list (section 18).
- Work on a new branch, `cypher-batch-6`, from `cypher/`'s current HEAD (batch 5 ended on `cypher-batch-4`). Record that hash, and the-matrix's, in the Phase 0 report.

### 0.2 Living documents (in `docs/`)

- Save this spec as `batch-6.md`.
- Add a **Batch 6** section to `roadmap.md` with the checklist in section 5. Keep the existing backlogs.
- Continue `decisions.md` from **T234** (the last one is T233), one line of rationale each.
- Amend `design-contract.md` where this batch changes a rule, and keep `src/core/contract.ts` in step with it. The contract already says *windows* for WHAM's (§2's ordered series); use *window*, *centre* and *force constant*, never "the run".
- Save the Phase 0 report as `batch-6-phase0.md`, and finish with `batch-6-report.md` (section 18).
- **My notebook and the script folder:** read them from where I give them; don't commit them. The notebook's outputs hold my cluster storage path and user name: quote only what you need, with those replaced.

### 0.3 Phase 0: Investigate, design and plan (no code changes)

Scratch scripts are fine, outside the repository. Commit only the Phase 0 documents and small screenshots in `docs/img/batch-6/`.

1. **Baseline.** Run lint, build, Vitest and Playwright in `cypher/`. Compare with section 3. If anything fails, stop and tell me.
2. **Check this spec against the code.** For each request, confirm or correct its **Today**, with file references. Section 3 is a start, not the whole check.
3. **Check the outside facts again where you can:** `gmx grompp` on my mdp if a gmx is on this machine (section 4.1); `qq --version` if qq is (section 4.4). Say which you could check.
4. **Read section 4's inputs** and make a table: each step of the tutorial, `setupUmbrella.py` and my notebook → the request that does it, or "left out" with the reason.
5. **Design pass:** where umbrella sampling shows in build (its tile), systems (the windows table and its checks), progress, summary, and cluster · scripts. One sentence each with an ASCII wireframe, then screenshots in light and dark at 1280 and 1024 px of the windows table and the summary's umbrella part (throwaway mock-ups are fine; commit only the images).
6. **For each request R1–R6, write:** current behaviour (verified, with files); the smallest change that meets the requirements, with every file you will touch; a code budget; **writes** (every new place on disk gmx-cypher would write to); **programs** (every new program or argument list); tests by name; risks; open questions with options and your recommendation.
7. **Ask me for the samples in section 4.5,** and don't build a parser or a fake without real text.
8. **Size and order.** Estimate the batch (batch 5 added about 1,500 lines of code); propose a cut if it is more than one batch (question 16).
9. **Questions.** One numbered list at the end of the report, starting from section 6.

**Then STOP and wait for my answers.** Do not start Phase 1 until I reply.

### 0.4 Phases 1–n: one roadmap item at a time

For each item, in roadmap order:

1. Re-read its section, the design contract and the approved plan. If anything has changed since Phase 0, stop and ask.
2. **Write the tests first,** and check that they fail for the right reason.
3. Make the smallest change that makes them pass.
4. **Review your own diff:** simplify, delete what became dead, match the surrounding names, remove debug output.
5. Run lint, build and Vitest (which includes the `matrix/` check); for anything that changes a screen, Playwright too.
6. **Run the item's manual checks in Chromium** and watch the console; screenshot every visual check in light and dark. Mark anything you can't run (a real `gmx`, `qq`, the cluster, my data) as **not run**, and list it for me. Never report a check as passed unless you ran it.
7. Update `roadmap.md`, `decisions.md`, and `design-contract.md` if a rule changed.
8. Commit (section 17).
9. Give me a short summary (3–5 lines): what changed, net lines, tests added, manual checks run or not run, anything you want me to look at.

**At the end of each phase, stop and wait for my go-ahead.**

### 0.5 When to stop and ask

Ask instead of guessing when:
- a request is ambiguous, or has more than one reasonable behaviour or look;
- gmx-cypher would start a program it doesn't start today, or with arguments that aren't fixed in code (`qq --version` is question 7);
- gmx-cypher would write anywhere new, change a file it didn't write in this build, or delete anything;
- a change would alter a number (a window's centre, force constant or start frame, a walker's frame, a PMF value), a stored record, a saved build plan, an existing file name or address, or how an old file is read;
- anything would be submitted to the cluster without *submit them for me* on;
- the tutorial, my notebook, my mdp and this spec disagree;
- an item would exceed its code budget by more than about 50 %;
- you want a dependency that isn't already in `cypher/`;
- a parser, a fake tool or a test needs real output you don't have.

Batch your questions, each with options and a recommendation. Don't ask about anything the code, the docs, the contract or this spec already settles.

---

## 1. Principles

### 1.1 Minimal, concise code

- **Extend what exists before adding anything.** The windows are the walkers' pattern: reuse `walkerFrames` and `pullx` (`src/lib/build/text.ts`), the `{tN}` values and the walkers' steps (`src/lib/build/steps.ts`), their failure handling (`rebuildWalkers` in `server/build-run.ts`), `qqScript` (`src/lib/build/qq.ts`), `jobSystem` (`src/lib/build/jobs.ts`), `mdpValue` and `timestepProblems` (`src/lib/build/mdp.ts`); the analysis is the existing `gmx wham` command (`src/lib/wham.ts`, `server/wham.ts`, `src/views/Wham.tsx`) and `pmfNumbers` (`src/lib/build/pmf.ts`).
- **Every decision is a pure function, with table-driven tests:** the window list, each window's start frame, each window's mdp text, the overlap estimate, the checks, the script text, the job-to-window match, the report rows.
- **Delete code that becomes unused.** No commented-out code, no `TODO` without a roadmap entry.

### 1.2 Design and front-end practice

- **The design contract decides** (`docs/design-contract.md`); the quality floor stays: keyboard everywhere, contrast 4.5:1 for text and 3:1 for marks in both themes, `prefers-reduced-motion`, every screen at 1024 px, no console errors, status changes announced.
- New screens reuse what exists: the walkers' rows in progress and summary, the WHAM result page (histograms along a ramp, the overlap table, the profile with its band).

### 1.3 Running programs and files safely

Unchanged, from the README's *Safety* section: no shell; 127.0.0.1 only, the token, a local Host and Origin; paths from the page checked against the allowed folders; the vault read-only except `_inbox/` and `gmx-cypher/`.

What this batch adds (each in the Phase 0 report under **writes** and **programs**):
- **No new gmx tool:** the windows need `trjconv` and `grompp`, already on the build's list.
- **New writes, all inside a system's folder that its build created:** `10.us/<n>/` per window with its start frame, its own mdp (a file the build writes from my template; my template in `inputs/` is only read), its run input and grompp's mdout; the windows' qq scripts in `<base>/scripts/us/` (created only where none is, as today).
- **qq:** `qq submit -q <queue> <script>` once per window, only with *submit them for me* on, as today; `qq --version` only if question 7 says yes. Never `qq clear`, `qq respawn`, `qq kill` or `qq wipe`.

### 1.4 Data practice

- **Every number that changes the PMF is visible and recorded** in the build record: each window's centre and force constant, the frame it starts from (its time, its distance in `pullx.xvg`, and the distance grompp reports), the temperature WHAM uses, WHAM's `-b`, `-e`, bins and bootstrap, and the PMF correction.
- **GROMACS output stays exactly as gmx wrote it.** gmx-cypher never edits my template; it writes each window's own mdp beside its run input.
- **One formula, one place:** PMF numbers come from the Matrix's code, as for the AWH PMF (T229).

---

## 2. Scope limits

- `matrix/` stays unchanged. `tank/` is not touched.
- No new dependency. No undo/redo.
- Not in this batch (backlog): adding windows automatically where overlap is low; replica exchange; one WHAM run over many systems at once; running windows' mdrun on this machine; `qq clear` or `qq respawn` from the page.
- Bugs you find along the way go into the backlog, unless they sit on lines this batch already changes.

---

## 3. What was verified for this spec

**Baseline,** on the uploaded copy (Node 22.23, `npm ci` in a separate folder):

| Check | Result |
|---|---|
| `npx oxlint` | 0 warnings, 0 errors, 302 files (run) |
| `tsc -b`, `vite build`, Vitest | **not run** (they need `matrix/`). Batch 5's report §9: Vitest 1390 passed, 1 skipped |
| Playwright | **not run**. Batch 5's report: 18 passing |

**Claims checked:**

| Claim | What the check found |
|---|---|
| The build plan's stages are fixed | **True.** `STAGES` is sb, min, nvt, npt, awh, pull, walkers (`src/lib/build/plan.ts`); `planProblems` refuses any other list. **Probed:** a plan with a `us` stage → "its stages are not solution builder, minimisation, nvt, npt, awh, pull, multiwalker". `scienceProblems` requires every key of `SCIENCE`. |
| A plan that fails `planProblems` is dropped in three places | **True.** `src/buildDraft.ts` replaces the draft with `DEFAULT_PLAN`; `server/builds.ts` lists the saved plan with its problems; `readRecord` in `server/build-run.ts` treats a `build.json` whose plan fails as not gmx-cypher's, so resume, rebuild and go on refuse that system. A plan format change without a reader for version 1 would lose my draft and orphan every system built so far. Frozen fixture: `test/fixtures/build/build-plan-v1.json`. |
| Walker frames match the frame written | **Not always.** `walkerFrames` picks the `pullx.xvg` row nearest each target, then `trjconv -dump` writes the `.xtc` frame nearest that row's time. My pull's `.xtc` has a frame every 40 ps (`test/fixtures/build/notebook/tools/trjconv-dump.txt`); `pullx.xvg` is written every `pull-nstxout` steps, GROMACS's default 50 (`readpull.cpp`; 0.2 ps at 4 fs) unless `pull.mdp` sets it. When they differ, the frame written is not the row chosen. **Probed** with a slow linear pull: target 1.55 nm takes row t = 8500 ps, `-dump` writes t = 8520 ps. Not checked on my files (no `pull.mdp` here). |
| grompp reports a window's real start | **True, real text.** `test/fixtures/build/notebook/tools/grompp-walker.txt`: "Pull group  natoms  pbc atom  distance at start  reference at t=0", then `0.705 nm  0.000 nm` (walker 1). |
| qq's states | **Incomplete.** `STATES` (`src/lib/cluster.ts`) knows Q R F E H S; qq also prints X (failed), W (waiting), T (moving) (`BatchState` in qq, the same from v0.9.0 to v0.14.0). **Probed:** `stateOf('X')` → word "X", neutral tone; `endedBetween` with a job going R → X returns nothing: a failed job is never reported as ended while *show finished* is on. |
| `qq jobs -a` text | **No real sample.** `test/fake-qq.mjs` answers `-a` with the `-e` sample. qq's presenter adds an "Exit" column with `-a`, and prints a finished or failed job's end date in "Times". |
| The submit line | **Two different queues.** `qqScript` prints `qq submit -q gpu …` whatever the queue in settings; the server submits with the setting's queue (`server/build-run.ts`: `args: ['submit', '-q', sub.queue, argv[1]]`). |
| `# qq loop-end 10` in continuous scripts | **True** (`qqScript`, probed with the pull's script). qq ignores it for a continuous job and, since v0.12.0, warns at every submission: "Option 'loop_end' is specified but job type is 'continuous', not 'loop' - 'loop_end' will be ignored." (`submit/factory.py`). |
| LUMI's account | **Missing.** The manual says `--account` is required on LUMI and Karolina; the `lumi` profile writes no `# qq account` line. |
| One qq job per folder | **True** (qq v0.14 `submit/cli.py`): a folder with another job's runtime files is refused ("Detected qq runtime files in the submission directory. Submission aborted"), except to continue a continuous job. |
| Cluster jobs matched to systems | `jobSystem` matches an input folder ending in a stage folder (`STEP_FOLDER`); a window folder (`…/10.us/3`) matches nothing today. go on (`goOn` in `server/build-run.ts`) turns on only the walkers' stage. |
| The stages the cluster runs | `CLUSTER = ['awh', 'pull', 'walkers']` in `server/build-run.ts`: a stage not listed is never submitted or shown as waiting for the cluster. |
| WHAM exists as an analysis | **True.** `findWindows` (a root and `*/<name>.tpr`; the pull file `<stem>_pullx.xvg` or `pullx.xvg`), the temperature from each run input with `gmx dump` (T116), histograms along a ramp, `neighbourOverlaps` with gaps named and no threshold (T117), the bootstrap band. The vault gets the histograms only (T118: the Matrix types the profile *Histogram* by its title "Umbrella potential"). The form offers `-b -e -temp -nBootstrap -bs-method -bins -zprof0 -cycl` (`WHAM_FORM`). |
| A window's centre and force constant in its run input | **Real text.** `test/fixtures/wham/dump-head.txt`, `pull-coord 0:` block: `init = 0.3`, `k = 2000`, and `pull-nstxout = 50`; the same dump gives ref-t today. |
| WHAM's own warnings | **Not read.** "WARNING, no data point in bin …" and "Warning, poor sampling bin …" are in `test/fixtures/wham/out/wham-run.stderr` (2025.4) and in my notebook's output (2022.3); nothing parses them. |
| The time step check | `timestepProblems` (T231) knows only the stages `stageMdp` maps. |
| PMF numbers | `pmfNumbers`: the Matrix's `transformXY(ENTROPY, …)`, `runStats`, `wellArea` at a temperature; it takes any xy PMF file. |

---

## 4. The inputs: my mdp, the scripts, the tutorial, qq

### 4.1 My mdp, `10.us.1.mdp`

| Lines | What GROMACS does with them | Note |
|---|---|---|
| `pull_coord1_k = 1000 # FORCE CONSTANT, …` and `pull_coord1_init = 0.5 # THE EQUILIBRIUM DISTANCE, …` | **grompp refuses both.** Only `;` starts a comment (`readinp.cpp`: `setTrimTrailingComment(true, ';')`), so the value is `1000 # FORCE CONSTANT, CAN BE CHANGED FOR DIFFERENT WINDOWS`, and `get_ereal` adds the error "Right hand side '…' for parameter '…' in parameter file is not a real value". **Probed:** `mdpValue` reads the same values. | Read in source, not run with grompp. Question 3 |
| `pull_coord1_start = no` | `init` is the centre itself | with `yes`, `init` would be added to the start distance |
| `pull_coord1_geometry = distance`, `pull_coord1_dim = Y Y Y` | a 3-D distance: the centre must be above 0 and below 0.49 × the box (grompp's real error is in `test/fixtures/build/notebook/grompp-awh-fatal.txt`) | checked before building (R2) |
| `pull_group1_name = Protein`, `pull_group2_name = CARB` | the groups of the pull's `index.ndx`, with `[ CARB ]` appended | grompp needs `-n` |
| `dt = 0.004`, `constraints = h-bonds` | 4 fs | needs hmr: flagged for methods without it (T231) |
| `nsteps = 125000000` | **500 ns per window**, 4 µs for 8 | question 5 |
| no `pull-nstxout`, `pull-nstfout` | both every 50 steps (GROMACS's default, `readpull.cpp`) | **2.5 million lines per window per file**: question 5 |
| `nstxout-compressed = 500000` | a frame every 2 ns | WHAM reads the pull files, not the trajectory |
| `continuation = yes`, no `gen_vel` | no velocities made, constraints not applied to the start | a start frame from an `.xtc` has no velocities: question 2 |
| `pcoupl = c-rescale` | needs GROMACS 2021 or newer | both profiles' GROMACS (2022.3, 2025.4) have it |
| `ref_t = 310.15` | WHAM's temperature, read from each run input (T116) | |

### 4.2 The tutorial and `setupUmbrella.py`

- **The tutorial** (mdtutorials, step six): frames from the pull, a short NPT per window (`npt_umbrella.mdp`), then production from that `.gro` and `.cpt` (`md_umbrella.mdp`, `pull_coord1_start = yes`, so each centre is its start distance), about 0.2 nm apart. Take: the order and the per-window equilibration (question 2). Leave: `start = yes` (I want to set each centre).
- **`setupUmbrella.py`** (verified): **Python 2 only** (print statements, `keys.sort()` on a dict's keys, `raw_input`); Python 3 refuses it ("Missing parentheses in call to 'print'"). Its frame choice walks forward from each chosen frame to the one closest to that frame's distance + 0.2 nm. Rerun in Python 3 on its own `summary_distances.dat`, it gives exactly its saved 24 frames, and shows three faults: the end is never checked (the last spacing is 0.077 nm, frame 495 after 478); spacing is measured from the frame chosen, so errors carry on; and a frame behind the current one is never taken, though 168 of the file's 500 steps go backwards. Its `frame-*_run-umbrella.sh` came from an older template: they call `grompp` and `mdrun` (GROMACS 4) with `-pf`/`-px` and no `-r`, while `run-umbrella.sh` now calls `gmx grompp` with `-r` and no `-pf`/`-px`. Take: windows chosen from a distance table, and its summary (frame, distance, spacing). Leave: the code.

### 4.3 My notebook, `01.ipynb`

Umbrella sampling of another system (a membrane, cylinder geometry), verified: phase 03 takes every 30th `.xtc` frame (by time, not distance) and maps frames to `pullx` rows by a ratio (`norm_coef = traj_len / data_len`), which assumes both files cover the same times evenly; phase 04 copies `us.mdp` with `<FC>` set to 1000 for every window and `<CV>` to the frame's distance, through `cp` in a shell; the analysis copies each window's `us.tpr` and pull files into `../wham/`, runs `gmx_mpi wham -if … -min -4.5 -max 2.5` with a bootstrap, and plots the histograms, the profile and the bootstrap band. Its saved output: 21 windows, GROMACS 2022.3-plumed, 894,683 WHAM iterations, empty bins at both ends. Take: the order (frames → each window's mdp → grompp → run → WHAM → plots; the plots exist in gmx-cypher). Leave: the shell copies and the ratio mapping.

### 4.4 qq versions (read in qq's source and `CHANGELOG.md`)

| What gmx-cypher uses | Since | Note |
|---|---|---|
| `# qq job-type continuous`, `QQ_NO_RESUBMIT` | v0.9.0 | **an older qq can't run today's scripts** |
| `Job '<id>' submitted successfully.`, the script's folder as the job's input folder | unchanged v0.9.0 – v0.14.0 | what `server/build-run.ts` reads |
| `qq jobs -e`, `-a`; `qq --version` (prints the version alone) | v0.7.0 | `-a` adds the Exit column |
| a warning for `loop-end` in a continuous script | v0.12.0 | |
| several scripts in one `qq submit` | v0.12.0 | gmx-cypher submits one at a time |
| installed into `~/.qq/qq` (was `~/qq`, removed by the installer), `qq killall` removed | v0.14.0 | a qq path in settings may point to a folder that is gone |

My `test/fixtures/cluster-tools/qq-submit-missing.txt` prints "Usage: qq submit [OPTIONS] SCRIPT", one script: that qq was older than v0.12.0. Nothing gmx-cypher does needs v0.12 or newer.

### 4.5 Samples to ask me for

1. `qq --version` on each cluster I use, and `qq jobs -a` (and `qq jobs -a -e`) with at least one finished and one failed job (user, paths and nodes may be replaced).
2. My `pull.mdp`; one system's `8.pull/8.pull_mdout.mdp`; the first 40 lines of its `pullx.xvg`.
3. grompp's output for one window, after I fix the `#` comments (paths and user replaced).
4. If question 2 is (a): the equilibration mdp.
5. LUMI's project account name, if I use LUMI.
6. Optional: a short real set of 2–3 windows with built-system names; otherwise the tests use `test/fixtures/wham/`, copied under the new names (renamed, never edited).

---

## 5. Roadmap

Copy this into `docs/roadmap.md`, and keep it current.

**Why this order:**
- **qq first:** small, it fixes what runs today, and R4 builds on it.
- **The plan before anything runs:** every window's command is computed and checked before a file is written.
- **The plan format first of all within R2,** with version 1 read everywhere, so no draft, saved plan or built system is lost.
- **The PMF last,** when windows exist to analyse.

### Phase 0: Plan and design
- [ ] Baseline recorded; sections 3 and 4 confirmed or corrected
- [ ] The inputs table (tutorial, `setupUmbrella.py`, notebook → requests); design pass with screenshots
- [ ] Phase 0 report for R1–R6; samples asked for
- [ ] Questions answered; decisions recorded; order and cut confirmed

### Phase 1: qq (R1)
- [ ] R1a qq's states, finished and failed jobs (the `qq jobs -a` sample first)
- [ ] R1b The scripts and the submit line: the queue, `loop-end`, LUMI's account
- [ ] R1c qq's version (if question 7 says yes)

### Phase 2: The plan, with nothing run (R2, R3a)
- [ ] R2a Plan format 2, version 1 read everywhere (frozen fixtures first)
- [ ] R2b The umbrella stage, its windows, its tile, the preview's checks
- [ ] R3a Each window's steps planned: frame, its mdp's text, grompp (golden)

### Phase 3: Building the windows (R3b, R4)
- [ ] R3b The steps run, with fakes from real output: frames, mdp, grompp's start distance and reference
- [ ] R4a The windows' qq scripts, submitting, waiting for the cluster
- [ ] R4b The cluster tab: windows among the jobs, go on after the pull, failed windows

### Phase 4: The PMF (R5)
- [ ] R5a From a built system to WHAM in set-up
- [ ] R5b The result and the summary: centres and force constants from the run inputs, WHAM's empty bins, the PMF numbers
- [ ] R5c The Matrix, as question 10 decides

### Phase 5: Smoothing and finish (R6)
- [ ] R6 The small fixes, each its own commit
- [ ] README, contract, fresh-context review, report

### Backlog (add to it, don't do it)
- Extra windows where overlap is low; replica exchange; WHAM over many systems at once.
- `qq clear` and `qq respawn` from the page.
- Requests for the Matrix (section 18).

---

## 6. Decisions to put to me in Phase 0

Each needs options and your recommendation in the report. The recommendations below are mine; change them if the code says otherwise.

1. **The windows: centres and force constants.** At 310.15 K, kT = 2.579 kJ/mol, and one window's width on a flat PMF is σ = √(kT/k): 0.051 nm at k = 1000 kJ mol⁻¹ nm⁻². Neighbours overlap well when their centres are about 2σ apart or less, so 8 windows at k = 1000 cover about 0.7 nm. The walkers' distances (0.4 … 3.0 nm, 0.2 and 0.5 nm apart) at k = 1000 give estimated overlaps of 0.049 and 8.5 × 10⁻⁷: gaps WHAM can't bridge. Eight windows evenly over 0.4–3.0 nm (0.37 nm apart) need k ≈ 75. Options: a narrower range at k = 1000; the full range with smaller k; more windows. *Recommendation: the build plan holds N windows, each with its own centre and k (default: 8 windows, as you answer this question); the preview shows each window's σ, the spacing in σ and the estimated overlap of each pair, and names pairs below a threshold you choose (I suggest 0.05), without stopping the build. WHAM's own overlap (R5) is the real test.*
2. **How a window starts.** My mdp has `continuation = yes` and no `gen_vel`; a frame from the pull's `.xtc` has no velocities, so each window would start at 0 K with its bonds unconstrained. Options: (a) a short equilibration per window with its own mdp, as the tutorial (two cluster rounds per window, or grompp inside the qq script, a new pattern); (b) production straight from the frame with `gen_vel = yes`, `gen_temp = 310.15`, `continuation = no` in my template, and the first part left out with WHAM's `-b`; (c) frames from the pull's `.trr`, if my `pull.mdp` writes velocities. *Recommendation: (b), as the walkers start today; gmx-cypher checks my template and says what it finds.*
3. **The `#` comments in my template** (section 4.1). *Recommendation: each window's mdp replaces the whole value of the two keys it sets and keeps my words after it as a `;` comment; any other value with a `#` is a problem in files and the preview; I fix my template.*
4. **One qq job per window, or one for all.** *Recommendation: one per window,* each in its own folder (qq's rule): windows are independent, one failing doesn't hold the others, any profile works (no MPI gmx needed), and the cluster tab shows each. The walkers' `-multidir` job stays as it is.
5. **Each window's length and its pull output** (section 4.1). *Recommendation: confirm 500 ns; set `pull-nstxout` and `pull-nstfout` in my template (for example 500 steps, 2 ps); the preview shows the length in ns and the pull lines per window, and changes nothing.*
6. **Start frames at times the pull's `.xtc` holds** (section 3). *Recommendation: choose among `pullx.xvg` rows whose time is an `.xtc` frame time (from `8.pull_mdout.mdp`'s `dt`, `nstxout-compressed` and `tinit`, sample 2), record the distance grompp reports, and use the same rule for the walkers (that changes which frame a walker starts from: a decision).*
7. **qq's version.** *Recommendation: run `qq --version` (a fourth fixed command, a change to the README's Safety section) with each cluster read; show it in cluster · scripts; below v0.9.0, refuse to submit, in words; drop `# qq loop-end` from continuous scripts (a recorded difference from the notebook, as T213's).*
8. **Failed and other qq states.** *Recommendation: X is* failed *(the contract's error role), W* waiting*, T* moving*; a failed job is shown as failed, never offered for go on or analysis; built on the `qq jobs -a` sample.*
9. **LUMI's account.** *Recommendation: an account in settings for the LUMI profile, written as `# qq account <name>` in its scripts; LUMI is refused for a stage until it is set.*
10. **Where an umbrella PMF goes in the Matrix.** A system sends one PMF today, the multiwalker one (T228), and the landing check reads `9.multiwalker/1` (T224); WHAM's profile does not go to the vault (T118). Options: (a) the profile stays in gmx-cypher (result page, summary numbers), the histograms go as today; (b) the profile to the vault as a PMF, which needs the Matrix to type it (a request); (c) another project or method for umbrella systems. *Recommendation: (a) now, and (b) in "For the Matrix"; ask me which project and pattern if I want (c).*
11. **PMF numbers.** *Recommendation: as T229 for the AWH PMF: `pmfNumbers` (the Matrix's +2kT ln r and tail at zero, `runStats`, `wellArea`) at the windows' `ref_t`; the summary says so.*
12. **WHAM's options.** With few windows, gmx wham's own help says the b-hist bootstrap underestimates the error unless each point is covered by many histograms ("e.g. 10"). *Recommendation: add `-min`/`-max` and `-ac`; the result says in words when b-hist ran with fewer than 10 histograms over a point.*
13. **Names.** *Recommendation:* the stage `us`, shown as *umbrella*; folder `10.us`, windows `10.us/1` … `10.us/8`; `-deffnm 10.us`, pull files `10.us_pullx.xvg` and `10.us_pullf.xvg`; each window's mdp `10.us/<n>/10.us.mdp`; the template `inputs/10.us.1.mdp` by default (`science.mdp.us`); scripts `scripts/us/<method>_us_<sequence>_<n>.sh`. What does the `.1` in my file's name mean?
14. **Walkers and windows together.** Both start from the pull. *Recommendation: either or both may be on; go on after the pull prepares the stages that are on in the system's plan.*
15. **A window whose preparation fails.** *Recommendation: as the walkers (T219): the others go on, then it is rebuilt once from the start frame of the nearest working window, its donor recorded.*
16. **Size and split.** *Recommendation: one batch if Phase 0 finds it under about 1,500 lines of code; otherwise R1–R3 first, R4–R6 next.*

---

## 7. Files you will mostly work with

| Area | Files |
|---|---|
| qq | `src/lib/cluster.ts`, `server/cluster.ts`, `src/lib/build/qq.ts`, `src/views/Cluster.tsx`, `src/views/ClusterScripts.tsx`, `src/views/Settings.tsx`, `server/api.ts`, `server/state.ts`, `test/fake-qq.mjs` |
| The plan | `src/lib/build/plan.ts`, `tiles.ts`, `mdp.ts`, `inputs.ts`, `src/buildDraft.ts`, `server/builds.ts`, `src/views/Build.tsx`, `src/views/Systems.tsx`, `src/views/BuildFiles.tsx` |
| Steps and running | `src/lib/build/steps.ts`, `text.ts`, `retry.ts`, `jobs.ts`, `report.ts`, `server/build-run.ts`, `server/build-check.ts`, `test/fake-gmx-build.mjs` |
| WHAM and the PMF | `src/lib/wham.ts`, `server/wham.ts`, `src/views/Wham.tsx`, `src/lib/gmxText.ts`, `src/lib/build/pmf.ts`, `src/lib/build/analyse.ts`, `src/views/Summary.tsx`, `src/App.tsx` |
| Tests | `test/build-*.test.ts`, `test/cluster*.test.ts`, `test/wham*.test.ts`, `test/fixtures/build/`, `test/fixtures/cluster-tools/`, `test/fixtures/wham/`, `e2e/build.spec.ts`, `e2e/cluster.spec.ts` |

---

## 8. R1: qq

### Today (verified)
- Section 3: qq's states, `-a` without a sample, the two queues, `loop-end` in continuous scripts, LUMI's account, one job per folder; section 4.4 for versions.
- **Verified:** gmx-cypher runs exactly three qq-side commands (`QQ_JOBS`, `QQ_ALL`, `GMX_ETA` in `server/cluster.ts`) and `qq submit -q <queue> <script>` in the step's folder; it reads the job's number from `Job '…' submitted successfully` (`server/build-run.ts`), true from qq v0.9.0 to v0.14.0.

### Requirements
- **R1a States.** X, W and T in words and roles (question 8). A job that goes from running to X is *failed*, with its input folder; it is never offered for go on or analysis. `qq jobs -a` rows (the Exit column, an end date in Times) are read as the sample shows; nothing in a row is dropped.
- **R1b Scripts.** One function makes the submit line, so the printed line and the command run use the same queue. `# qq loop-end` leaves continuous scripts (question 7); LUMI's scripts get `# qq account` (question 9). Everything else in the script text is unchanged and stays golden.
- **R1c Version** (question 7). `qq --version` with fixed arguments; shown in cluster · scripts; below v0.9.0, submitting is refused in words. A qq path in settings that no longer exists says so, and that qq v0.14 installs into `~/.qq/qq`.

### Tests
- `parseQqJobs` on the real `-a` and `-a -e` samples; the states table; `endedBetween` for R → X, R → F and R → gone.
- Script text: golden with the queue from settings, without `loop-end`, with LUMI's account.
- With R1c: the version read from the fake qq answering with the real `qq --version` text; refused below v0.9.0.

### Manual checks
- The cluster tab with the fake qq, light and dark, 1024 px. **Not run** unless I give you a machine with qq: a real read and a real submit.

---

## 9. R2: The umbrella stage and its windows

### Today (verified)
- Section 3: fixed stages; three places that drop a plan that fails `planProblems`; the frozen v1 fixture.
- **Verified:** adding a stage touches `STAGES`, `StageId`, `TileType`, `DEFAULT_PLAN`, `NAMES`, `STEP_FOLDER`, `SCRIPTED`, `SCRIPTED_STAGES`, `DEFAULT_PROFILES`, `stageMdp`, `where` and `KINDS` (`tiles.ts`), and `CLUSTER` (`server/build-run.ts`).

### R2a Plan format 2
- `PLAN_VERSION` 2: the `us` stage after the walkers, off by default; `science.mdp.us` and `science.umbrella.windows`, a list of `{ at, k }` (nm, kJ mol⁻¹ nm⁻²), defaults as question 1 decides; names as question 13.
- A version 1 plan is read as version 2 (the `us` stage off, the defaults), by one function, wherever a plan is read: saved plans, an import, the draft in the browser, the plan inside each `build.json`. A file on disk is never rewritten for it. A newer version is refused in words, as today.
- Each window checked as what it becomes: a centre above 0, k above 0, 1 to 64 windows, numbered in order of centre.

### R2b The stage, its tile, the preview
- The tile *umbrella windows* (category `sampling`), its values on its row (the number of windows, their centres, k), *cluster · qq script*.
- **systems** shows each window: its number, centre, k, σ, the spacing to the next in σ and the estimated overlap (question 1).
- **Checks before anything runs,** each in words: the template is in `inputs/`, sets `pull-coord1-k` and `pull-coord1-init` once each, `pull-coord1-type = umbrella`, `pull-coord1-start = no`, `pull-ncoords = 1`, and no other value with a `#` (question 3); its `dt` for methods without hmr (extend `timestepProblems`); each centre below 0.49 × the smallest box edge of `6.eqnpt/6.eqnpt.gro` when it exists; the length in ns and the pull lines per window (question 5).

### Tests
- Frozen fixtures first: `build-plan-v1.json` read and upgraded; a `build.json` written by unchanged code (before R2a) still recognised, so resume and go on work; a draft with a v1 plan kept, not reset.
- Window validation as a table; the overlap estimate as a table (k = 1000 at 310.15 K: σ = 0.0508 nm; 0.2 nm apart → 0.049).
- The template checks on my `10.us.1.mdp`: both `#` lines found, nothing else.

### Manual checks
- build and systems with umbrella on, light and dark, 1024 px.

---

## 10. R3: Each window's inputs

### Today (verified)
- The walkers' steps (`steps.ts`): `trjconv -f ../../8.pull/8.pull.xtc -s ../../8.pull/8.pull.tpr -o start.gro -dump {tN} -pbc whole -n ../../8.pull/index.ndx` with `System` on stdin, then grompp with `inputs/<walkers' mdp>`; `{tN}` filled from `walkerFrames` once `8.pull/pullx.xvg` exists (`server/build-run.ts`); the frame mismatch and grompp's start distance (section 3).

### R3a The plan
- For window n, in `10.us/<n>/`: its start frame (the walkers' `trjconv`, its own `{…}` value); its mdp (a write step: my template line by line, the values of `pull-coord1-k` and `pull-coord1-init`, in any spelling, replaced by the window's; every other line byte for byte); grompp with `-f 10.us.mdp -p ../../<sequence>.top -n ../../8.pull/index.ndx -c start.gro -r start.gro -o 10.us.tpr -po 10.us_mdout.mdp -maxwarn <maxwarn>`; then its qq script (R4). If question 2 is (a), each window's equilibration comes first, as Phase 0 designs it.

### R3b Running them
- Start frames by question 6. A window waits for its pull, as the walkers do.
- From grompp's output: the reference at t = 0 must equal the window's centre (to grompp's three decimals), or the window fails, in words; the distance at start is recorded, and noted when more than 0.10 nm from the centre (T219's rule).
- A failed window as question 15 decides.

### Tests
- Golden plans: each window's argv and stdin; its mdp text from my template with the `#` lines handled (question 3).
- grompp's pull table read from real text (`grompp-walker.txt` now, sample 3 for a window).
- One system's windows prepared with the fakes: the folder tree, every file in `build.json`, nothing written outside it. The fake grompp answers with sample 3; until it comes, that test waits.

---

## 11. R4: The windows on the cluster

### Today (verified)
- One script per stage per system (`qqScript`); the walkers' one `-multidir` job; `jobSystem`, `CLUSTER` and `goOn` (section 3).

### R4a Scripts and submitting
- As question 4 decides; by default one script per window: `scripts/us/<method>_us_<sequence>_<n>.sh`, copied into `10.us/<n>/`, with `-deffnm 10.us -cpi 10.us.cpt -px 10.us_pullx.xvg -pf 10.us_pullf.xvg`, resubmitted until `10.us.gro` exists. The stage's profile in settings (MetaCentrum 2025.4 by default).
- With *submit them for me* on, one `qq submit` per window, in its folder; off, a submit line per window.

### R4b The cluster tab and progress
- A job whose input folder ends in `<system>/10.us/<n>` is that system's window n.
- progress and summary show each window: prepared, queued, running, done (its `10.us.gro`), failed (R1a).
- go on after the pull prepares the stages that are on (question 14), from the plan in `build.json`, read through R2a.
- A failed window says what to do in words: qq refuses a folder with another job's runtime files, so `qq clear` there, then submit again. gmx-cypher runs neither.

### Tests
- Script text per window, golden; one `qq submit` per window with the fake qq, each in its own folder.
- `jobSystem` on window folders, with the `/mnt/storage-…` and `/storage/…` spellings.
- go on with the walkers off and the windows on, and with both on.

### Manual checks
- cluster · scripts and progress with the fakes, light and dark. **Not run:** a real submit.

---

## 12. R5: From the windows to the PMF

### Today (verified)
- The `gmx wham` command and its result page (section 3); `pmfNumbers`; `analyseOffer` knows the walkers and awh only.

### R5a From a built system
- The summary's *WHAM in set-up*, once a system's windows have run inputs and pull files: opens analysis's WHAM with the root `<system>/10.us`, the template `*/10.us.tpr` and the pull files; windows without a pull file are named, as today. Nothing runs until I press run.

### R5b The result and the summary
- Each window's centre and k, read from its run input with the same `gmx dump` that reads ref-t (`pull-coord 0:`'s `init` and `k`), shown beside its histogram's peak.
- WHAM's own warnings read: empty bins between the first and the last window's centre named as gaps, poorly sampled bins counted. WHAM's form gains the options question 12 decides, each checked against `gmx wham -h` as today; the bootstrap caveat as it decides.
- The summary's umbrella part: per system, each window (centre, k, start distance, its mark as in the walker report: `x` output, `o` run input ready, `-` missing), and the newest WHAM job's PMF numbers (question 11), linked to its result.

### R5c The Matrix
- As question 10 decides. Nothing new is written in the vault unless I say so.

### Tests
- The `init` and `k` read from `test/fixtures/wham/dump-head.txt`; the warnings parser on the 2025.4 fixture and on my notebook's output (paths replaced).
- The offer's route and its filled form; `findWindows` on a built tree; the PMF numbers on `test/fixtures/wham/out/profile.xvg`; the summary's rows.

### Manual checks
- The WHAM result of the fixture windows under built-system names, light and dark, 1024 px.

---

## 13. R6: Smoothing

- **files** reads every stage's mdp for what grompp would refuse (a value with `#`) and shows the numbers that change a PMF (`dt`, `nsteps` as ns, `pull-nstxout`); it only reads.
- The walkers' frames follow question 6's rule, if I agree.
- One Playwright walk with the fakes from a built system's pull to its WHAM result; fix what trips, or put it in the backlog.
- A fresh-context review of the batch, its findings fixed with a test each.

---

## 14. Testing (all requests)

- **Vitest, in Node:** pure functions with table-driven tests; components with `renderToStaticMarkup` (T179).
- **Real text only.** Fakes answer with real output (section 4.5); a test that needs output you don't have waits for my sample.
- **Frozen formats:** a v1 build plan and a `build.json` from unchanged code, read first.
- **Golden:** each window's argv, mdp text and qq script.
- **Playwright:** build and systems with umbrella on; progress with windows; cluster · scripts; the walk in R6.
- **Real-tool tests** run when `GMX` is set, and are listed as run or not run.

---

## 15. Documentation

`README.md`: SymBuilder's umbrella stage (what it prepares, where it writes, what it submits); qq (the versions it needs, failed jobs, LUMI's account); *Safety* if `qq --version` is added; *Where files go* gains `10.us/<n>/` and `scripts/us/`; WHAM's new lines. The contract and `roadmap.md` as above.

---

## 16. Acceptance criteria

- **A. qq.** Failed jobs show as failed; the submit line and the command agree; scripts carry what my qq version and LUMI need; nothing runs without *submit them for me* on.
- **B. The plan.** Each window's centre and k are mine, in the build plan; every window's command and mdp are shown before anything runs; what grompp would refuse in my template (the `#` lines) is named first; my v1 plans, my draft and every system built before still open, resume and go on.
- **C. Building.** With the fakes, one system's windows are prepared into `10.us/1…8/`, each with its frame, its mdp, its run input and its script; grompp's reference equals each centre; nothing outside the agreed places is written.
- **D. The PMF.** From a system, WHAM opens filled; its result shows each window's centre and k, the histograms, the overlap, WHAM's empty bins and the profile; the summary shows the PMF numbers by the Matrix's code.
- **E. Quality.** Lint, build, Vitest and Playwright pass; no console errors; light and dark at 1024 px; lines and tests reported for each item.

---

## 17. Commits

- One commit per roadmap item, its ID first (`R2a: build plan format 2, version 1 read everywhere`), plus one each for the Phase 0 documents and the final report.
- Every commit passes lint, build and tests on its own (check the commit, not the working tree), and leaves `matrix/` unchanged.
- Stage files by name. Never commit my notebook, my data, or samples with my name or paths (ask first).
- Don't amend, rebase or force-push, and don't push unless I ask.

---

## 18. Final report: `docs/batch-6-report.md`

1. **Summary table:** item → status → commit → code lines added/removed → test lines → tests passing → decisions.
2. **Per request:** what changed and why, before and after, known limitations.
3. **Sections 3 and 4, completed:** every claim confirmed or corrected.
4. **The inputs table** (Phase 0, step 4), final.
5. **Screenshots** (`docs/img/batch-6/`), light and dark: the windows table, progress with windows, cluster · scripts, the WHAM result, the summary.
6. **Tests:** counts before and after; which ran with real tools; the manual checks, each passed, failed or not run.
7. **Writes and programs:** every place gmx-cypher now writes and every program it now starts, matching the README.
8. **qq:** the versions found on my clusters (sample 1) and what each needs.
9. **For the Matrix:** requests (the WHAM profile as a PMF, if question 10 says so), each with its reason.
10. **Review:** what the fresh-context review found and what was done.
11. **History:** `git log --oneline` for the batch, and `git diff --stat` from the baseline, showing `matrix/` unchanged.
