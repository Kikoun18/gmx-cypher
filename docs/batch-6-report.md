# Batch 6 — report

SymBuilder can now plan and prepare umbrella sampling from the pull, and qq is read and written as your qq prints and
reads it. The umbrella windows are yours, in the build plan (each a centre and a force constant); their predicted
overlap is shown with how it is calculated; your template is checked before anything runs; and a build prepares each
window from the pull's frame nearest its centre: `start.gro`, its own `9.us.mdp` and grompp's run input, with grompp's
reference checked against the centre. A window that fails to prepare is rebuilt once from its nearest neighbour, as the
walkers are. *go on* prepares what a system's plan has after the pull, and nothing it has off. Each window then gets
its own qq script, and its state (done, running, queued, failed, prepared, missing) is shown in progress and the
summary. From a built system, *WHAM in set-up* fills set-up's `gmx wham` over the windows' pull forces; the result
shows each window's centre and k beside its histogram's peak and gmx wham's empty bins, and the summary shows the PMF
numbers.

**What this batch is:** R1 (qq), R2 (the plan) and R3 (building the windows) and their finish, by your answer to
question 16 (T249); then, on your go-ahead, R4 (the windows on the cluster), R5 (the PMF) and R6 (smoothing) and their
finish (T261). The walkers' frames stay as they are, by your answer (T267). Sections 2, 5 and 6 say for each of
acceptance criteria A–E how it is met.

Branch `cypher-batch-6`, from `454afde` (the default branch's HEAD, batch 5 merged); the-matrix at `7ae82be`, its
`matrix/` at `0b4a7da`, unchanged (§11).

## 1. Summary

Lines from `git show --numstat` (code: `src/`, `server/`, `scripts/`; tests: `test/`, `e2e/`, fixtures included).
**Vitest** is each commit checked on its own, after the batch, in a scratch worktree: lint, build (tokens, `tsc -b`,
`vite build`) and every test on that commit's tree (§6).

| Item | Status | Commit | Code +/− | Tests +/− | Vitest | Decisions |
|---|---|---|---|---|---|---|
| baseline (batch 5 merged) | | `454afde` | | | 1390 passed, 1 skipped | |
| Phase 0: spec, report, roadmap, mock-ups | done | `51112d9` | 0 | 0 | 1390 | |
| Phase 0 answers; the split at R3 | done | `20294c9` | 0 | 0 | 1390 | T234–T252 |
| R1a qq's failed, waiting and moving states | done | `c74b8d5` | +31/−19 | +41/−1 | 1393 | T241 |
| R1b one submit line, the queue from settings; no loop-end | done | `e170fe9` | +30/−22 | +16/−2 | 1395 | T240, T242 |
| R1c qq's version | skipped by your answer | | | | | T253 |
| Phase 1 screenshots | done | `e3418b8` | 0 | 0 | 1395 | |
| R2a plan format 2, version 1 read everywhere | done | `69df157` | +71/−32 | +1467/−12 (≈ 1,400 of it the two frozen files) | 1411 | T234, T246, T254 |
| R2b the windows' table, predicted overlap, checks | done | `b159cc6` | +348/−25 | +323/−3 | 1445 | T234, T253, T255 |
| R3a each window's steps planned | done | `ec3708b`, `1fb8a19` | +65/−11 | +92/−5 | 1464 | T236, T250, T256 |
| Phase 2 screenshots; decisions after your answer | done | `e82a3aa`, `4e5993b` | 0 | 0 | 1464 | T257 |
| R3b frames, grompp's reference, the record | done | `aa5af2f` | +94/−4 | +95/−13 | 1476 | T239, T258 |
| R3b a failed window rebuilt | done | `02f2d39` | +80/−34 | +37/−3 | 1477 | T248, T258 |
| R3b go on prepares what the plan has | done | `8d8ee88` | +30/−12 | +50/−5 | 1479 | T247, T259 |
| R3b the fake grompp's distance at start | done | `ae6f8f6` | 0 | +34/−13 | 1480 | |
| Phase 3: roadmap, decisions, screenshots | done | `7f44b7f` | 0 | 0 | 1480 | T258, T259 |
| README and contract | done | `84d6387` | 0 | 0 | 1480 | |
| the review's eight findings, fixed (a test for each but finding 7) | done | `2e17246` | +37/−13 | +127/−6 | 1497 | T260 |
| the review: progress screenshots taken again | done | `c2805bd` | 0 | 0 | 1497 | |
| the report for R1–R3 | done | `44a32cb` | 0 | 0 | 1497 | |
| R4a each window's qq script and submit line | done | `f8e39e7` | +61/−44 | +95/−14 | 1502 | T261, T262 |
| R4b each window's state in the cluster tab, progress and the summary | done | `68d52c7` | +184/−19 | +158/−5 | 1529 | T263 |
| R5a WHAM in set-up from a built system | done | `6288da6` | +56/−30 | +49/−4 | 1531 | T264 |
| R5b the result's centres and bins; the summary's PMF | done | `e3adf89` | +233/−48 | +154/−10 | 1545 | T265 |
| R5c the Matrix: a PMF type for WHAM's profile, asked | done | `ec8b18b` | 0 | 0 | 1545 | T243 |
| R6a *files* reads every stage's mdp | done | `cf42184` | +98/−25 | +50/−3 | 1550 | T266 |
| R6b one Playwright walk from a built pull to its WHAM result | done | `25b571e` | 0 | +109/−0 | 1550 | T267 |
| the walkers' frames by T239's rule | not done, by your answer | | | | | T267 |
| R6c the review of R4–R6: six findings and a test gap, each fixed with a test | done | `89fbde8` | +113/−41 | +101/−8 | 1556 | T268 |
| contract, roadmap, this report | done | the last commit | 0 | 0 | 1556 | |

In all, `src server scripts`: 42 files, +1,418/−266; `test e2e`: 30 files, +2,951/−60 (R4–R6 alone, from `44a32cb`:
33 files, +684/−146, and 17 files, +705/−33). Playwright: 18 → 21 (the umbrella windows in systems and in the build
tool; the failed qq job; the walk from a built pull to its WHAM result), all passing.

## 2. Each request

### R1a qq's states (criterion A)
**Before:** gmx-cypher knew Q R F E H S. qq's X read as an unknown letter in a neutral tone, and a job that went from
R to X was never reported as ended. **After:** X is *failed*, drawn by the status component as an error (in the jobs
table, the state filter and home's cluster card); W is *waiting*, T *moving*. A job that goes from running to X is
reported as failed with its input folder, and is never offered for a batch, for analysis or for *go on* ("not
offered: qq says the job failed"). **Limitation:** your `qq jobs -a` sample listed two running jobs only; the rows of
finished and failed jobs (their Exit column and end date) are still read from the plain `qq jobs` layout, untested on
real text.

### R1b The scripts and the submit line (criterion A)
**Before:** the printed line always said `-q gpu` while the command run took the queue from settings, and every
continuous script carried `# qq loop-end 10`, which qq ignores and from 0.12 warns about. **After:** one function
(`qqSubmit`) gives both the printed line and the command, with the same queue (the setting's, else `gpu`); no script
carries a loop-end. Scripts already in `scripts/` are not rewritten. **Limitation:** LUMI's account line is not
written (T242); the README says to add it by hand.

### R2a Plan format 2 (criterion B)
**Before:** the stages were fixed, and any plan with an unknown stage or science key was dropped in three places (the
draft reset, saved plans refused, a system's `build.json` not recognised). **After:** format 2 adds the stage `us`
(*umbrella*, off by default), its template `science.mdp.us` and its windows `science.umbrella.windows` (each
`{ at, k }`, the walkers' eight distances at k = 1000 by default). One function, `upgradePlan`, reads a version 1
plan as version 2 wherever a plan is read: the draft in this browser (kept), a plan file, the build check, saved
plans, and each system's `build.json`. No file is rewritten for it. Frozen first: `build-plan-v1.json` and a
`build.json` written by unchanged code; a build over that system continues it as gmx-cypher's own.

### R2b The windows, their predicted overlap, the checks (criterion B)
**After:** the build tool's inspector edits the windows (centre and k, *+ window*, *leave out*, two presets); systems
shows the full table under the preview (σ, the spacing in nm and in σ, each pair's predicted overlap). Both have *how
the predicted overlap is calculated*: kT from the template's `ref_t`, σ = √(kT/k), the shared area of two Gaussians,
one pair worked through, and the flat-profile caveat. The build check reads the template (its `#` comments, k and
init, the pull's settings, the run's length) and each system's `6.eqnpt.gro` box against the centres (the last 512
bytes of the file, the first 200 systems). A centre grompp would refuse stops the build; a pair below 0.05 is said and
the build goes on. **Limitation:** the overlap assumes a flat profile; the sampled overlap comes with WHAM (R5).

### R3a Each window's steps (criterion B)
**After:** window n in `9.us/<n>`, numbered by centre: its start frame (the walkers' `trjconv … -dump {uN}`), its
`9.us.mdp` (`windowMdp`: your template line by line, k and init the window's in any spelling, `#` comments written
with `;`, every other byte kept), grompp with the walkers' arguments. Golden tests on the steps and on your
template's lines. The inspector shows window 1's three steps, which every window runs in its own folder.

### R3b The steps run (criterion C, in part)
**After:** the windows wait for the pull as the walkers do. Each window's frame is the pull's `pullx.xvg` row nearest
its centre among the rows at the `.xtc`'s frame times (`tinit + n × nstxout-compressed × dt`, read from
`8.pull/8.pull_mdout.mdp`), so `trjconv -dump` writes that very frame; a frame more than 0.10 nm from its centre is
said. grompp's pull table is read for each window: a reference at t = 0 that is not the centre fails the window in
words; the distance at start is recorded and said only when it disagrees with the frame's. `build.json` keeps each
window's centre, k, time, pullx distance, grompp's start and reference, and a donor. A failed window is rebuilt once,
after the last window, from the nearest working window's `start.gro` (its folder moved to `9.us/failed/<n>_<stamp>/`
first); the walkers and the windows now share that one function. *go on* continues a system with its plan as it is
(T247): the walkers, the windows, or both; with neither on, nothing starts and the cluster tab says so. **Criterion
C:** each window's qq script came with R4a (below). **Limitation:** grompp's output for a window is the
walker's real text with the window's numbers (sample 3 would make it real); the frame times are read from an mdout the
fake grompp copies from the test's `pull.mdp` (sample 2 would test a real one). **After the review** (§10): a resume
after you put the template right writes the failed window's mdp again from it; a window whose centre changed takes its
frame again on continue, nearest the new centre (T260).

### R4a Each window's qq script (criterion C)
**Before:** the windows were prepared and the system waited with nothing to submit. **After:** after the last window
is prepared, each gets `scripts/us/<method>_us_<sequence>_<n>.sh` (kept if it exists), copied into `9.us/<n>/`: the
umbrella profile (MetaCentrum's GROMACS 2025.4 by default, chosen in settings), one window's cores and GPU, `mdrun
-deffnm 9.us -cpi 9.us.cpt -px 9.us_pullx.xvg -pf 9.us_pullf.xvg`, submitted again until `9.us.gro` exists. With
*submit them for me* on, one `qq submit` per window in its folder; off, a submit line per window. A failed window is
rebuilt before any script is written, and a rebuild that fails submits nothing (T237, T262). **Limitation:** no
script has run on the cluster from here. **After the review** (§10): progress says what a system waits for (*awh and
the pull*, *its umbrella windows*, …) from its scripts, when it starts to wait.

### R4b Each window's state (criterion C)
**Before:** a window's job showed in the cluster tab as an unknown folder. **After:** a job whose input folder ends
in `<system>/9.us/<n>` is that system's *umbrella window n*. Progress and the summary show each window as *done*
(`9.us.gro` exists), *running*, *queued* or *failed* (its newest job in the last `qq jobs -e` qq answered), *failed* (a job
of it seen to fail), *prepared* (`9.us.tpr`) or *missing*, with when qq was read. A failed window says: run `qq
clear` in its folder, then submit its script again; gmx-cypher runs neither (T263). **Limitation:** the states come
from the cluster tab's reads; a window that ends while the tab is closed shows its last state until the next read.
**After the review:** a read that failed, or one of the finished list (which prints no folders), no longer turns
running windows to *prepared*; the summary names each state's windows beside its colours.

### R5a WHAM from a built system (criterion D)
**Before:** WHAM in set-up was filled by hand. **After:** the summary's *WHAM in set-up* fills set-up's `gmx wham`
with the system's `9.us` folder, the template `*/9.us.tpr` and the pull forces (`pullf`, as your notebook's WHAM
reads them, T252), finds the windows as set-up opens, and writes to `9.us/wham/`. It is offered once two windows
have `9.us.tpr` and `9.us_pullf.xvg`, and only inside the allowed folders; else the reason is said (T264). Nothing
runs until you press run. **After the review:** it leaves out the last WHAM job's `-min`, `-max` and `-e`, which
*more options* hid.

### R5b The result and the summary (criterion D)
**After:** planning WHAM reads each window's run input with `gmx dump -s` (four at a time) and keeps pull-coord 0's
init, k, start and rate in the job's record. The result shows each window's centre and k beside its histogram's
peak, in order along ξ. gmx wham's own bin warnings are read (2025.4's *no data point in bin*, 2022.3's *poor
sampling bin*): between the first and last centre an empty bin is an error, a poorly sampled one a warning; beyond
them both are counted. *more options* has `-min`, `-max` (with `-noauto`, since `-auto` would take the range from the
data) and `-ac`. With a b-hist bootstrap, the result says how many histograms cover each point when fewer than 10 do.
The summary's *PMF · umbrella* shows, per system, the window marks, the newest finished WHAM job in `9.us/wham/` (its
profile checked against its record's SHA-256), the PMF numbers by the Matrix's `pmfNumbers` at the job's `-temp`,
a link to its result, *WHAM in set-up*, and each window as `build.json` has it (T265). **Limitations:** `-noauto` is
read from gmx wham's help, not tried with a real gmx (none here). The fake gmx wham writes the fixture set's outputs
whatever it is given; the fake `gmx dump` reads each fixture window's centre from its run input's bytes. **After the
review:** *more options* opens when one of its options is set; a window whose centre could not be read is named, and
its histogram's peak stands in for it alone.

### R5c The Matrix
Nothing new goes to the vault: the profile's PMF type is asked in §9 (T243).

### R6a *files* reads every stage's mdp
**Before:** *files* named each stage's mdp and checked `dt` for methods without hmr; the umbrella stage's row read
*inputs/undefined*. **After:** *what each mdp sets* lists every mdp the build grompps, the umbrella template among
them: the stages that use it, `dt`, `nsteps` as ns, `pull-nstxout` (gmx's 50 when a pulling mdp sets none), and the
lines where a `#` comes before a value's `;`, which grompp reads as part of the value: a warning, but only a note in
the umbrella template, since each window's mdp writes it after a `;` (T236). The time step check now reads a `dt`
written with a `#` comment; it found no number there before and said nothing. The umbrella row shows its template
(T266). **After the review:** an mdp two stages share names both; each mdp is read by the file view's rule (inside the
base folder, at most 256 kB, no link out of it), and one not read says why.

### R6b The walk (criterion E)
One Playwright walk (`e2e/umbrella.spec.ts`): a system built from systems with the umbrella stage on and nine
windows; its pull's job seen to end in the cluster tab, *go on* there; the windows prepared; the fixture set's run
inputs and pull forces in their place; *WHAM in set-up* from the summary, run, the result with each window's centre;
back to the summary's numbers and its link. Nothing in the app tripped; the fake gmx wham takes only the fixture's
nine windows, so the walk adds a ninth in the build tab. The walkers' frames stay as they are, by your answer (T267).

### Criteria C, D and E
**C:** met with the fakes: each window's frame, mdp, run input and script, grompp's reference equal to its centre
(R3b, R4a); the windows are in `9.us/<n>/`, not `10.us/`, by your answer to question 13 (T246). **D:** met with the fakes (R5a, R5b; the overlap
is the WHAM result's histogram overlap, batch 3's R6). **E:** lint, build, Vitest and Playwright pass; no console
errors in the manual checks; light and dark at 1024 px; lines and tests per item in §1.

## 3. Sections 3 and 4, completed

The Phase 0 report (`batch-6-phase0.md` §2) checked every claim of section 3 against `454afde`; each stands as it
says there, with these later facts:

| Claim | Final |
|---|---|
| Walker frames match the frame written | **Confirmed for the windows, by your `pull.mdp`** (T257): an `.xtc` frame every 40 ps, a `pullx.xvg` row every 2 ps, no `tinit`, so every frame time has a row; the windows choose only among those rows (T258). The walkers' frames stay as they are, by your answer (T267). |
| grompp reports a window's real start | **Parsed now** (`gromppPull`, on `grompp-walker.txt`'s real table); a window's own grompp text is still wanted (sample 3). |
| qq's states | **Fixed** (R1a). |
| `qq jobs -a` text | **Still no real finished or failed row:** your sample had two running jobs; both are read, the truncated names marked. Your `qq jobs -e` sample gives the windows' states (T263). |
| The submit line; `# qq loop-end` | **Fixed** (R1b). |
| LUMI's account | **Left for later** (T242). |
| go on | **Fixed** (T247): it no longer turns the walkers on when the plan has them off. |
| Section 4: your notebook, `setupUmbrella.py` and the mdp | **Read from your uploads** (T252): they match §4. The notebook's WHAM reads the pull forces (`-if pullf-files.dat`), and its output holds a real "Warning, poor sampling bin" line (2022.3): R5a reads `pullf` (T264), R5b reads that warning (T265). Your `10.us.1.mdp` is R2b's test fixture (T257). |

## 4. The inputs table, final

| Source | Step | Request | Status |
|---|---|---|---|
| Tutorial | frames written from the pull's trajectory | R3a, R3b | done: one start frame per window |
| Tutorial | each frame's centre-of-mass distance measured | left out | `8.pull/pullx.xvg` already holds it |
| Tutorial | frames chosen about 0.2 nm apart | R2a, R2b | done: your centres in the plan, the predicted overlap beside them |
| Tutorial | a short NPT per window | question 2 | left out by your answer |
| Tutorial | production per window (`start = yes`) | R3a | done: each window's own mdp, `start = no`, `init` the centre; grompp's reference checked |
| Tutorial | `gmx wham` over the windows | R5a | done: *WHAM in set-up* from a built system |
| Tutorial | histograms, profile, overlap checked, windows added | R5b; backlog | done: centres beside the histograms' peaks, empty bins, the profile's numbers; adding windows in the backlog |
| `setupUmbrella.py` | read `summary_distances.dat` | R3b | done: from `pullx.xvg` at the `.xtc`'s frame times |
| `setupUmbrella.py` | walk forward by 0.2 nm | left out | the plan's centres and the nearest-frame rule replace it |
| `setupUmbrella.py` | a run script per window | R3a; R4a | done: grompp, then each window's qq script |
| `setupUmbrella.py` | its summary (frame, distance, spacing) | R2b, R3b | done: the windows table; each window's start in `build.json` and its notes |
| Notebook | every 30th `.xtc` frame | left out | windows are chosen by distance |
| Notebook | frames mapped to `pullx` rows by a ratio | left out | each frame's own time is read |
| Notebook | `us.mdp` from `<FC>` and `<CV>` by `cp` in a shell | R3a | done: a write step, no shell |
| Notebook | grompp per window | R3a, R3b | done |
| Notebook | the windows on the cluster | R4a, R4b | done: a script and a job per window; each window's state |
| Notebook | pull files copied into `../wham/` | left out | WHAM reads the windows where they are (R5a) |
| Notebook | `gmx wham` with a bootstrap, its plots and empty bins | R5a, R5b | done: the result, gmx wham's empty and poorly sampled bins, and how many bootstrap histograms cover each point |

## 5. Screenshots

`docs/img/batch-6/`, light and dark at 1024 px: the failed qq job (`r1a-cluster-failed-*`), cluster · scripts with a
queue of its own (`r1b-cluster-scripts-*`), the windows table and its checks in systems (`r2b-systems-umbrella-*`),
the build tool with the umbrella tile (`r2b-build-umbrella-*`, `r3a-build-inspector-*`), progress with the windows
prepared and window 3 rebuilt (`r3b-progress-*`, taken again after the review for the start frame's new label), and
the summary (`r3b-summary-*`). The Phase 0 mock-ups are
`mock-windows-*` and `mock-summary-umbrella-*`.

R4–R6: cluster · scripts with a window's script and settings' profiles in two columns (`r4a-cluster-scripts-umbrella-*`,
`r4a-settings-qq-*`); the cluster tab with windows among the jobs, progress with each window's state, and the summary's
windows (`r4b-cluster-*`, `r4b-progress-*`, `r4b-summary-*`); *WHAM in set-up* from the summary and set-up filled
(`r5a-summary-wham-*`, `r5a-setup-wham-*`); the WHAM result with each window's centre beside its histogram's peak and
the bins beyond the centres (`r5b-result-wham-*`), set-up with *more options* (`r5b-setup-wham-light-1024`), and the
summary's *PMF · umbrella* (`r5b-summary-umbrella-*`); *files* with what each mdp sets and the umbrella row in the grid
(`r6a-files-mdps-*`, `r6a-files-grid-*`). After the review, progress and the summary (`r4b-progress-*`,
`r4b-summary-*`, `r5b-summary-umbrella-*`) were taken again for the window marks' names and the waiting text.

## 6. Tests

| | Before (`454afde`) | After |
|---|---|---|
| Vitest | 1390 passed, 1 skipped | 1556 passed, 1 skipped (1497 at the R1–R3 report) |
| Playwright | 18 | 21 (20 at the R1–R3 report) |
| Real tools (`GMX` set) | not run | not run: no gmx, qq or cluster here |

**Each commit on its own:** the 18 commits from `51112d9` to `2e17246` were checked out one by one in a scratch
worktree beside a link to `matrix/`: each passes lint, the build (tokens, `tsc -b`, `vite build`) and every Vitest test
(the Vitest column of §1, each with 1 skipped). The last two, `c2805bd` (two screenshots) and this report's commit,
hold no code; they were checked the same way before the push. The same for R4–R6: the commits from `f8e39e7` to
`89fbde8` one by one, then this report's commit, each passing lint, the build and every Vitest test (§1). `matrix-pinned.mjs` was left out there, since it checks where the checkout sits, not the commit; it passes in `cypher/` at every phase's end.

**Manual checks** (headless Chromium through the real server, the fake tools, the console watched):

| Check | Result |
|---|---|
| A job going from running to X shows *failed* as an error, never offered (R1a) | passed |
| cluster · scripts: the line and the command name the settings' queue; no loop-end (R1b) | passed |
| Systems with umbrella on: the table, *how the predicted overlap is calculated*, a centre past the box stops the build, the template's `#` note (R2b) | passed |
| The build tool: the inspector's windows, presets, *+ window*, window 1's steps (R2b, R3a) | passed |
| One system built, the pull's outputs written, *go on*: eight windows prepared, window 3 failing once and rebuilt from window 2; progress and summary (R3b) | passed |
| The same after the review: progress names each window's start frame with its centre | passed |
| No sideways scroll at 1024 px on every page above | passed |
| A real pull, real grompp on your template, `qq submit` of a window, the cluster | **not run** |
| The *go on* button in the cluster tab (it needs `qq jobs` to list a system's pull) | **not run** in Chromium at the R1–R3 report; its labels are tested server-rendered (the review's finding 3), its refusal through the API. Pressed in R6b's walk (below) |
| A system's windows prepared, then each its qq script, copied into `9.us/<n>/`; *submit them for me* off: a line per window; on: one `qq submit` per window in its folder (R4a) | passed |
| The cluster tab with your `qq jobs -e` sample moved into the windows' folders: *umbrella window n*; progress and the summary: done, running, queued, failed with what to do; a failed job submitted again (R4b) | passed |
| *WHAM in set-up* from the summary: set-up opens on `9.us`, `*/9.us.tpr` and `pullf`, finds the windows, outputs to `9.us/wham/`; not offered before two windows have their forces (R5a) | passed |
| WHAM over nine windows at the fixture set's centres: the result's centres and k, the bins beyond the centres, the b-hist caveat; the summary's numbers and its link to the result (R5b) | passed |
| *files* with the umbrella stage on: what each mdp sets, the `#` lines, the pull's `dt` checked; the umbrella row in the grid (R6a) | passed |
| A window's script run by qq on the cluster; gmx wham with `-noauto` on a real gmx | **not run**: no cluster or gmx here |
| After the review of R4–R6: *WHAM in set-up* after a job with `-min` and `-max` shows neither; the marks *all 9 done*; the windows' states kept through a failed read | passed |

## 7. Writes and programs (as the README now says)

**Writes**, each inside a system folder its build created or gmx-cypher's own space:
- `<system>/9.us/` and `9.us/<n>/` (recorded in `build.json`); in each, `start.gro`, `9.us.mdp`, `9.us.tpr`,
  `9.us_mdout.mdp`, and GROMACS's backups of them if a step runs again;
- `<system>/9.us/failed/<n>_<stamp>/`: a window that failed to prepare, moved there before its rebuild, never deleted;
- `<system>/build.json` gains `windows` and, for a rebuilt window, `moved` with `window` and `donor`;
- `~/.gmx-cypher/builds/runs/<id>.json` gains `afterPull`;
- saved build plans are written as format 2 when you save them; one saved before is read as it is.

R4–R6 add:
- `<base>/scripts/us/<method>_us_<sequence>_<n>.sh` for each window, kept if it exists, and its copy in `9.us/<n>/`;
- set-up's WHAM from a built system writes, as every WHAM job: `9.us/wham/<stem>_profile.xvg`, `_histo.xvg`, the
  two file lists it reads (`_tpr-files.dat`, `_pull-files.dat`) and its record `<stem>.run.json`, under free names;
- the cluster writes `9.us/<n>/9.us_pullx.xvg`, `9.us_pullf.xvg` and the rest of mdrun's outputs; gmx-cypher reads them.

Nothing new in the vault or in `config.json`. Your template in `inputs/` is only read.

**Programs:** no new program. Per window, the configured gmx runs `trjconv -f ../../8.pull/8.pull.xtc -s
../../8.pull/8.pull.tpr -o start.gro -dump <time> -pbc whole -n ../../8.pull/index.ndx -quiet` (stdin `System`) and
`grompp -f 9.us.mdp -p ../../<sequence>.top -n ../../8.pull/index.ndx -c start.gro -r start.gro -o 9.us.tpr -po
9.us_mdout.mdp -maxwarn <maxwarn> -quiet`, never through a shell. `qq submit -q <queue> <script>` is unchanged in what
it may submit, and now names the same queue as the line printed.

**R4–R6:** per window, with *submit them for me* on, `qq submit -q <queue> <script>` in `9.us/<n>/`. Planning a WHAM job, the
configured gmx runs `gmx dump -s <run input>` for each window (four at a time; before R5b only when no temperature was
set), then `gmx wham` as before, never through a shell.

## 8. qq

No `qq --version` was read (R1c skipped, T253). Your `qq jobs -a` from one cluster listed two running jobs, both read.
The scripts need qq 0.9.0 or newer (`# qq job-type continuous`), as before; without the loop-end line, qq 0.12's
warning at each submission is gone. LUMI's account line waits for its project name (T242). Your `qq jobs -e`
sample gives each window's job (its input folder, in either storage spelling); a window's script is the walkers' with
the umbrella profile (T262). gmx-cypher never runs `qq clear`, `qq respawn`, `qq kill` or `qq wipe`: a failed window
says to run `qq clear` in its folder yourself (T263).

## 9. For the Matrix

1. **A PMF type for gmx wham's profile** (R5c, T243, question 10 b). The Matrix types the profile (`gmx wham -o`,
   `@ title "Umbrella potential"`) as a Histogram, because the title holds Histogram's keyword "umbrella" (T118), and
   a profile filed as a PMF by hand would get the AWH correction without saying so. Asked: a PMF kind for it, kept
   apart from the multiwalker (AWH) PMF so one system's PMFs of both kinds can be compared, with its correction stated
   (gmx-cypher's summary reads it with the Matrix's own +2kT ln r and tail at zero, T244). Its histograms (`@ title
   "Umbrella histograms"`) are typed Histogram already and go to the vault as they do now. Until the Matrix has such a
   type, gmx-cypher writes nothing new to the vault: the profile, its numbers and each window's centre stay in its
   result and the summary.

## 10. Review

A fresh-context review: an agent that had not seen the work read the spec (`docs/batch-6.md`), the decisions and
the diff `454afde..84d6387`, and traced each claim to the code. It found eight things. All are fixed in `2e17246`.
Findings 1, 2, 5 and 8 each have a test that was seen failing before the fix. Findings 3 and 4 were gaps in the
tests, now filled. Finding 6's test covers the decimals the old code rounded. Finding 7 changes nothing you can see.

| # | Finding | Kind | Fix | Test |
|---|---|---|---|---|
| 1 | A resume after a window's grompp failed started at that grompp, with the `9.us.mdp` the old template made: a template put right since was not used, and the window was rebuilt from a neighbour instead | important | `resumeAt`: when the first step left is a window's grompp, its mdp step runs first | `build-retry`: a failed window 2 resumes at its mdp. `build-resume`: a template with `pull-coord1-start = yes` fails every window; put right, resume: no rebuild, every reference its centre |
| 2 | Continued with a window's centre changed, its start frame was not taken again (the step's label had not changed), yet `build.json` recorded the frame nearest the new centre: the record named a frame the window did not start from | important | The start-frame step names the centre (*window 5: its start frame, nearest 1.5 nm*), as the mdp step does, so a changed centre runs it again and the window starts nearest its new centre (T239, T260). The review proposed keeping the old frame and recording it; that keeps a frame T239 no longer chooses, so the frame is taken again instead | `build-resume`: window 3 fails once and is rebuilt; window 5 moved from 1.5 to 1.4 nm, continue: it resumes at window 5's start frame, with a new time, its pullx distance within 0.01 nm of 1.4, reference 1.4, and `-dump` the recorded time |
| 3 | The go-on button's labels had no test | test gap | `EndedJob` exported | `cluster-view`, server-rendered: the walkers, the windows, both, a run saved before batch 6, neither (the caption, no button), a failed pull (no button) |
| 4 | What a window keeps across runs (grompp's numbers, its donor) had no test | test gap | none needed | finding 2's test: windows 1–4 the same before and after; window 3 keeps donor 2 and reference 0.8 |
| 5 | A qq script written again after the queue changed printed a second submit line, with the other queue | nit | a script's line replaces its earlier one | `build-resume`: built with queue `cpu`, `7.awh.tpr` deleted, continued with queue `long`: two lines, both `long`, in the run and in `build.json` |
| 6 | Centres were written with two decimals in the read-only windows table and the tile's pills: 0.425 read 0.43 | nit | `centreText`: two decimals, up to four when the centre has them | `build-windows`: 0.4, 1, 0.425, 1.4375, 0.12345; the pills |
| 7 | Settings' submit caption fell back to the literal `'gpu'`, not `DEFAULT_QUEUE` | nit | `DEFAULT_QUEUE` | none: the text is the same either way |
| 8 | A rebuild made a window's new folder without checking for a link, unlike the branch that moves a folder (batch 5's code, now shared with the windows) | pre-existing | the same link check before the folder is made | `build-resume`: `9.us/3` a dangling link out of the base folder: window 3's step is refused, and the rebuild stops in words (before: a raw `EEXIST` with the absolute path); nothing is made at the link's target |

The review expected finding 8 to need a contrived layout to test; a dangling link at the window's folder reaches it.
Found while fixing finding 2, and left for later (roadmap backlog): a walker's start-frame step does not name its
target either, so a walker whose target changed keeps its old frame on continue (batch 5's code).

After the fixes: lint, typecheck and build clean; Vitest 1497 passed, 1 skipped; Playwright 20 passed. R3b's manual
check ran again with no console errors and no sideways scroll.

### The review of R4–R6

A second fresh-context review: an agent that had not seen the work read the spec, T262–T267, the contract and the
diff `44a32cb..25b571e`, and traced each claim to the code; it edited nothing. It found six things and a gap in the
tests. All are fixed in `89fbde8` (T268). Each test was run on the code before its fix: those of 1, 2's *more
options*, 3, 5 and 6's notes failed on what they check; those of `whamFrom`, `centresUsed` and `clusterWait` failed
because the function is new; the gap's test passed, as the code was right.

| # | Finding | Fix | Test |
|---|---|---|---|
| 1 | The windows' states came from the cluster tab's last read even when qq failed, or when that read was of the finished list, which prints no folders: running windows read *prepared* | `jobsRead`: the last `qq jobs -e` qq answered, with its time; the report and the windows' route use it | `build-resume`: right after a failed read, and after a finished one, the windows' states and their time are the earlier read's (on the code before, the failed read gave *prepared* for windows 2, 4 and 5) |
| 2 | *WHAM in set-up* kept the last WHAM job's `-min`, `-max` and `-e`, hidden under *more options* | `whamFrom` leaves them out and keeps the rest; *more options* opens when one of its options is set | `symbuilder-views`: `whamFrom` drops the range and keeps the other options (`-b`, the bootstrap, `-cycl`; `-temp` from before another command); set-up renders with *more options* open when `-min` is set, closed when only `-b` is |
| 3 | The summary's window marks showed a window's state by hue alone (contract §4) | `marksText`: each state's windows named beside the marks (*done 1 · running 2 · queued 4, 5*), or *all 9 done* | `symbuilder-views`: the marks' text, mixed and all done |
| 4 | A window whose centre `gmx dump` could not read made the result call a new record one *from before*, and every window's span fall back to the peaks | `centresUsed`: that window is named, and its histogram's peak stands in for it alone | `wham`: a record from before, no centre read, one centre not read |
| 5 | *what each mdp sets* named only the first stage that uses a shared file | `mdpUses`: every stage that grompps it | `build-mdp`: with the walkers on, `pull.mdp` is used by *the pull* and *the walkers* |
| 6 | Progress said *awh and the pull* or *its umbrella windows* by the last stage built | `clusterWait`: written when a system starts to wait, from its scripts | `build-system`: the notes; `clusterWait` for the default plan, awh off, the walkers, the walkers and the windows, the windows |
| gap | The WHAM result's windows were tested only with lists already in order along ξ | none needed | `wham`: `windowRows` with the lists shuffled |

Found while writing this report: *files* read each mdp, and the umbrella check its template, without the file view's
rule (inside the base folder, at most 256 kB, never through a link that leaves it). Both now read through it and say
why a file was not read; `build-mdp` tests a link out of the base folder and a file over 256 kB.

After the fixes: lint, typecheck and build clean; Vitest 1556 passed, 1 skipped; Playwright 21 passed. The manual
checks of R4b and of the fixes ran in Chromium with no console errors and no sideways scroll, and progress and the
summary's screenshots were taken again.

## 11. History

`git log --oneline 454afde..89fbde8`, then this report's commit:

```
89fbde8 R6c review of R4-R6: six findings and a test gap, each fixed with a test
25b571e R6b: one Playwright walk from a built system's pull to its WHAM result
cf42184 R6a: files reads every stage's mdp
ec8b18b R5c: the Matrix: a PMF type for WHAM's profile, asked
e3adf89 R5b: the umbrella PMF in the result and the summary
6288da6 R5a: WHAM in set-up from a built system
68d52c7 R4b: each umbrella window's state in the cluster tab, progress and the summary
f8e39e7 R4a: each umbrella window gets its own qq script and submit line
44a32cb Batch 6 report
c2805bd Batch 6 review: progress screenshots with the start frame's new label
2e17246 Batch 6 review: its eight findings, each fixed with a test
84d6387 Batch 6: README and design contract
7f44b7f Phase 3: R3b ticked, decisions T258 and T259, screenshots
ae6f8f6 R3b: the fake grompp gives each window its centre as the distance at start
8d8ee88 R3b: go on prepares what the system's plan has on after the pull
02f2d39 R3b: a window that fails to prepare is rebuilt once from the nearest working one
aa5af2f R3b: each umbrella window starts from the pull's frame nearest its centre
4e5993b Phase 2: decisions after your answer (T252 corrected, T257)
e82a3aa Phase 2: screenshots of the umbrella windows in systems and in build
1fb8a19 R3a: window 1's steps stand for every window's in the inspector
ec3708b R3a: each umbrella window's steps planned
b159cc6 R2b: the umbrella windows' table, predicted overlap and checks
69df157 R2a: build plan format 2, version 1 read everywhere
e3418b8 Phase 1: screenshots of a failed qq job and of cluster · scripts with a queue of its own
e170fe9 R1b: one submit line with the queue from settings; no loop-end in the scripts
c74b8d5 R1a: qq's failed, waiting and moving states; a failed job is never offered
20294c9 Batch 6: Phase 0 answers recorded (T234-T252); the batch split at R3
51112d9 Batch 6 Phase 0: spec, report, roadmap, and the umbrella mock-ups
```

`git diff --stat 454afde..89fbde8` (this report's commit changes `docs/batch-6-report.md`, `docs/design-contract.md`
and `docs/roadmap.md`):

```
 README.md                                          |  126 +-
 docs/batch-6-phase0.md                             |  357 ++++++
 docs/batch-6-report.md                             |  356 ++++++
 docs/batch-6.md                                    |  469 +++++++
 docs/decisions.md                                  |   42 +
 docs/design-contract.md                            |   13 +-
 .../batch-6/mock-summary-umbrella-dark-1024.png    |  Bin 0 -> 21196 bytes
 .../batch-6/mock-summary-umbrella-dark-1280.png    |  Bin 0 -> 21805 bytes
 .../batch-6/mock-summary-umbrella-light-1024.png   |  Bin 0 -> 21583 bytes
 .../batch-6/mock-summary-umbrella-light-1280.png   |  Bin 0 -> 22115 bytes
 docs/img/batch-6/mock-windows-dark-1024.png        |  Bin 0 -> 22530 bytes
 docs/img/batch-6/mock-windows-dark-1280.png        |  Bin 0 -> 27792 bytes
 docs/img/batch-6/mock-windows-light-1024.png       |  Bin 0 -> 23246 bytes
 docs/img/batch-6/mock-windows-light-1280.png       |  Bin 0 -> 28721 bytes
 docs/img/batch-6/r1a-cluster-failed-dark-1024.png  |  Bin 0 -> 98169 bytes
 docs/img/batch-6/r1a-cluster-failed-light-1024.png |  Bin 0 -> 99737 bytes
 docs/img/batch-6/r1b-cluster-scripts-dark-1024.png |  Bin 0 -> 54393 bytes
 .../img/batch-6/r1b-cluster-scripts-light-1024.png |  Bin 0 -> 54777 bytes
 docs/img/batch-6/r2b-build-umbrella-dark-1024.png  |  Bin 0 -> 459842 bytes
 docs/img/batch-6/r2b-build-umbrella-light-1024.png |  Bin 0 -> 457602 bytes
 .../img/batch-6/r2b-systems-umbrella-dark-1024.png |  Bin 0 -> 288987 bytes
 .../batch-6/r2b-systems-umbrella-light-1024.png    |  Bin 0 -> 288669 bytes
 docs/img/batch-6/r3a-build-inspector-dark-1024.png |  Bin 0 -> 131511 bytes
 .../img/batch-6/r3a-build-inspector-light-1024.png |  Bin 0 -> 129620 bytes
 docs/img/batch-6/r3b-progress-dark-1024.png        |  Bin 0 -> 249197 bytes
 docs/img/batch-6/r3b-progress-light-1024.png       |  Bin 0 -> 246973 bytes
 docs/img/batch-6/r3b-summary-dark-1024.png         |  Bin 0 -> 353642 bytes
 docs/img/batch-6/r3b-summary-light-1024.png        |  Bin 0 -> 353284 bytes
 .../r4a-cluster-scripts-umbrella-dark-1024.png     |  Bin 0 -> 417140 bytes
 .../r4a-cluster-scripts-umbrella-light-1024.png    |  Bin 0 -> 416446 bytes
 docs/img/batch-6/r4a-settings-qq-dark-1024.png     |  Bin 0 -> 316162 bytes
 docs/img/batch-6/r4a-settings-qq-light-1024.png    |  Bin 0 -> 332484 bytes
 docs/img/batch-6/r4b-cluster-dark-1024.png         |  Bin 0 -> 858771 bytes
 docs/img/batch-6/r4b-cluster-light-1024.png        |  Bin 0 -> 862558 bytes
 docs/img/batch-6/r4b-progress-dark-1024.png        |  Bin 0 -> 389264 bytes
 docs/img/batch-6/r4b-progress-light-1024.png       |  Bin 0 -> 388770 bytes
 docs/img/batch-6/r4b-summary-dark-1024.png         |  Bin 0 -> 452937 bytes
 docs/img/batch-6/r4b-summary-light-1024.png        |  Bin 0 -> 453491 bytes
 docs/img/batch-6/r5a-setup-wham-dark-1024.png      |  Bin 0 -> 360943 bytes
 docs/img/batch-6/r5a-setup-wham-light-1024.png     |  Bin 0 -> 360870 bytes
 docs/img/batch-6/r5a-summary-wham-dark-1024.png    |  Bin 0 -> 44952 bytes
 docs/img/batch-6/r5a-summary-wham-light-1024.png   |  Bin 0 -> 45117 bytes
 docs/img/batch-6/r5b-result-wham-dark-1024.png     |  Bin 0 -> 626861 bytes
 docs/img/batch-6/r5b-result-wham-light-1024.png    |  Bin 0 -> 617364 bytes
 docs/img/batch-6/r5b-setup-wham-light-1024.png     |  Bin 0 -> 497222 bytes
 .../img/batch-6/r5b-summary-umbrella-dark-1024.png |  Bin 0 -> 152403 bytes
 .../batch-6/r5b-summary-umbrella-light-1024.png    |  Bin 0 -> 152014 bytes
 docs/img/batch-6/r6a-files-grid-dark-1024.png      |  Bin 0 -> 106016 bytes
 docs/img/batch-6/r6a-files-grid-light-1024.png     |  Bin 0 -> 105449 bytes
 docs/img/batch-6/r6a-files-mdps-dark-1024.png      |  Bin 0 -> 103336 bytes
 docs/img/batch-6/r6a-files-mdps-light-1024.png     |  Bin 0 -> 102481 bytes
 docs/roadmap.md                                    |   59 +
 e2e/cluster.spec.ts                                |   16 +
 e2e/symbuilder.spec.ts                             |   51 +
 e2e/umbrella.spec.ts                               |  109 ++
 server/api.ts                                      |   20 +-
 server/build-check.ts                              |   92 +-
 server/build-report.ts                             |   65 +-
 server/build-run.ts                                |  240 +++-
 server/builds.ts                                   |   11 +-
 server/cluster.ts                                  |   19 +-
 server/runs.ts                                     |   14 +-
 server/state.ts                                    |    3 +-
 src/App.tsx                                        |    8 +-
 src/buildCheck.ts                                  |    8 +-
 src/buildDraft.ts                                  |    6 +-
 src/builds.ts                                      |    2 +
 src/draft.ts                                       |   19 +-
 src/lib/build/analyse.ts                           |    8 +
 src/lib/build/inputs.ts                            |   23 +-
 src/lib/build/jobs.ts                              |   10 +-
 src/lib/build/mdp.ts                               |   28 +-
 src/lib/build/plan.ts                              |   68 +-
 src/lib/build/qq.ts                                |   48 +-
 src/lib/build/retry.ts                             |    6 +-
 src/lib/build/steps.ts                             |   26 +-
 src/lib/build/text.ts                              |   82 +-
 src/lib/build/tiles.ts                             |    9 +-
 src/lib/build/windows.ts                           |  218 ++++
 src/lib/cluster.ts                                 |   17 +-
 src/lib/gmxText.ts                                 |   24 +-
 src/lib/record.ts                                  |    9 +-
 src/lib/wham.ts                                    |   88 +-
 src/views/Build.tsx                                |   32 +-
 src/views/BuildFiles.tsx                           |   50 +-
 src/views/Cluster.tsx                              |   43 +-
 src/views/ClusterScripts.tsx                       |   16 +-
 src/views/Home.tsx                                 |    5 +-
 src/views/Progress.tsx                             |   21 +-
 src/views/Result.tsx                               |   31 +-
 src/views/Settings.tsx                             |   12 +-
 src/views/Summary.tsx                              |   69 +-
 src/views/SymBuilder.tsx                           |   12 +-
 src/views/Systems.tsx                              |   34 +-
 src/views/UmbrellaWindows.tsx                      |   55 +
 src/views/Wham.tsx                                 |   34 +-
 src/views/Windows.tsx                              |   99 ++
 test/build-analyse.test.ts                         |   11 +-
 test/build-api.test.ts                             |  122 +-
 test/build-inputs.test.ts                          |    3 +-
 test/build-jobs.test.ts                            |   16 +-
 test/build-mdp.test.ts                             |   61 +-
 test/build-plan-v2.test.ts                         |  104 ++
 test/build-plan.test.ts                            |   20 +-
 test/build-resume.test.ts                          |  250 +++-
 test/build-retry.test.ts                           |    9 +
 test/build-review5.test.ts                         |   14 +-
 test/build-steps.test.ts                           |   42 +-
 test/build-system.test.ts                          |   19 +-
 test/build-text.test.ts                            |  126 +-
 test/build-windows.test.ts                         |  198 +++
 test/builds.test.ts                                |    6 +-
 test/cluster-run.test.ts                           |   38 +-
 test/cluster-view.test.ts                          |   51 +
 test/cluster.test.ts                               |   11 +-
 test/fake-gmx-build.mjs                            |   17 +-
 test/fake-gmx.mjs                                  |   18 +-
 test/fake-qq.mjs                                   |    4 +-
 test/fixtures/README.md                            |    4 +
 test/fixtures/build/build-json-plan-v1.json        | 1351 ++++++++++++++++++++
 test/fixtures/build/us/10.us.1.mdp                 |   57 +
 test/symbuilder-views.test.ts                      |  170 ++-
 test/wham-run.test.ts                              |    8 +-
 test/wham.test.ts                                  |  105 +-
 124 files changed, 5760 insertions(+), 357 deletions(-)
```

**`matrix/` unchanged:** in the-matrix (`7ae82be`), `git status --porcelain -- matrix` prints nothing, and the last
commit that touched `matrix/` is still `0b4a7da`. Every path in the diff above is inside `cypher/`.
