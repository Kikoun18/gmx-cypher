# Batch 6 — report

SymBuilder can now plan and prepare umbrella sampling from the pull, and qq is read and written as your qq prints and
reads it. The umbrella windows are yours, in the build plan (each a centre and a force constant); their predicted
overlap is shown with how it is calculated; your template is checked before anything runs; and a build prepares each
window from the pull's frame nearest its centre: `start.gro`, its own `9.us.mdp` and grompp's run input, with grompp's
reference checked against the centre. A window that fails to prepare is rebuilt once from its nearest neighbour, as the
walkers are. *go on* prepares what a system's plan has after the pull, and nothing it has off.

**What this batch is, by your answer to question 16 (T249):** R1 (qq), R2 (the plan) and R3 (building the windows),
and the finish. The windows on the cluster (R4), the PMF (R5) and smoothing (R6) are the next batch. Sections 2, 5
and 6 below say for each of acceptance criteria A–E what is met here and what waits.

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
| this report | done | the last commit | 0 | 0 | 1497 | |

In all, `src server scripts`: 27 files, +766/−152; `test e2e`: 22 files, +2,254/−35. Playwright: 18 → 20 (the
umbrella windows in systems and in the build tool; the failed qq job), all passing.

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
C, what waits:** each window's qq script is R4a, next batch. **Limitation:** grompp's output for a window is the
walker's real text with the window's numbers (sample 3 would make it real); the frame times are read from an mdout the
fake grompp copies from the test's `pull.mdp` (sample 2 would test a real one). **After the review** (§10): a resume
after you put the template right writes the failed window's mdp again from it; a window whose centre changed takes its
frame again on continue, nearest the new centre (T260).

### Criteria D and E
**D (the PMF)** is the next batch (R5). **E (quality):** lint, build, Vitest and Playwright pass; no console errors in
the manual checks; light and dark at 1024 px; lines and tests per item above.

## 3. Sections 3 and 4, completed

The Phase 0 report (`batch-6-phase0.md` §2) checked every claim of section 3 against `454afde`; each stands as it
says there, with these later facts:

| Claim | Final |
|---|---|
| Walker frames match the frame written | **Confirmed for the windows, by your `pull.mdp`** (T257): an `.xtc` frame every 40 ps, a `pullx.xvg` row every 2 ps, no `tinit`, so every frame time has a row; the windows choose only among those rows (T258). The walkers' frames are unchanged (question 6's rule for them is R6, if you agree). |
| grompp reports a window's real start | **Parsed now** (`gromppPull`, on `grompp-walker.txt`'s real table); a window's own grompp text is still wanted (sample 3). |
| qq's states | **Fixed** (R1a). |
| `qq jobs -a` text | **Still no real finished or failed row:** your sample had two running jobs; both are read, the truncated names marked. |
| The submit line; `# qq loop-end` | **Fixed** (R1b). |
| LUMI's account | **Left for later** (T242). |
| go on | **Fixed** (T247): it no longer turns the walkers on when the plan has them off. |
| Section 4: your notebook, `setupUmbrella.py` and the mdp | **Read from your uploads** (T252): they match §4. The notebook's WHAM reads the pull forces (`-if pullf-files.dat`), and its output holds a real "Warning, poor sampling bin" line (2022.3), both for R5. Your `10.us.1.mdp` is R2b's test fixture (T257). |

## 4. The inputs table, final

| Source | Step | Request | Status |
|---|---|---|---|
| Tutorial | frames written from the pull's trajectory | R3a, R3b | done: one start frame per window |
| Tutorial | each frame's centre-of-mass distance measured | left out | `8.pull/pullx.xvg` already holds it |
| Tutorial | frames chosen about 0.2 nm apart | R2a, R2b | done: your centres in the plan, the predicted overlap beside them |
| Tutorial | a short NPT per window | question 2 | left out by your answer |
| Tutorial | production per window (`start = yes`) | R3a | done: each window's own mdp, `start = no`, `init` the centre; grompp's reference checked |
| Tutorial | `gmx wham` over the windows | R5a | next batch |
| Tutorial | histograms, profile, overlap checked, windows added | R5b; backlog | next batch; adding windows in the backlog |
| `setupUmbrella.py` | read `summary_distances.dat` | R3b | done: from `pullx.xvg` at the `.xtc`'s frame times |
| `setupUmbrella.py` | walk forward by 0.2 nm | left out | the plan's centres and the nearest-frame rule replace it |
| `setupUmbrella.py` | a run script per window | R3a; R4a | grompp done here; the qq script next batch |
| `setupUmbrella.py` | its summary (frame, distance, spacing) | R2b, R3b | done: the windows table; each window's start in `build.json` and its notes |
| Notebook | every 30th `.xtc` frame | left out | windows are chosen by distance |
| Notebook | frames mapped to `pullx` rows by a ratio | left out | each frame's own time is read |
| Notebook | `us.mdp` from `<FC>` and `<CV>` by `cp` in a shell | R3a | done: a write step, no shell |
| Notebook | grompp per window | R3a, R3b | done |
| Notebook | the windows on the cluster | R4a, R4b | next batch |
| Notebook | pull files copied into `../wham/` | left out | WHAM will read the windows where they are |
| Notebook | `gmx wham` with a bootstrap, its plots and empty bins | R5a, R5b | next batch |

## 5. Screenshots

`docs/img/batch-6/`, light and dark at 1024 px: the failed qq job (`r1a-cluster-failed-*`), cluster · scripts with a
queue of its own (`r1b-cluster-scripts-*`), the windows table and its checks in systems (`r2b-systems-umbrella-*`),
the build tool with the umbrella tile (`r2b-build-umbrella-*`, `r3a-build-inspector-*`), progress with the windows
prepared and window 3 rebuilt (`r3b-progress-*`, taken again after the review for the start frame's new label), and
the summary (`r3b-summary-*`). The Phase 0 mock-ups are
`mock-windows-*` and `mock-summary-umbrella-*`. The WHAM result is the next batch's.

## 6. Tests

| | Before (`454afde`) | After |
|---|---|---|
| Vitest | 1390 passed, 1 skipped | 1497 passed, 1 skipped |
| Playwright | 18 | 20 |
| Real tools (`GMX` set) | not run | not run: no gmx, qq or cluster here |

**Each commit on its own:** the 18 commits from `51112d9` to `2e17246` were checked out one by one in a scratch
worktree beside a link to `matrix/`: each passes lint, the build (tokens, `tsc -b`, `vite build`) and every Vitest test
(the Vitest column of §1, each with 1 skipped). The last two, `c2805bd` (two screenshots) and this report's commit,
hold no code; they were checked the same way before the push. `matrix-pinned.mjs` was left out there, since it checks where the checkout sits, not the commit; it passes in `cypher/` at every phase's end.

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
| The *go on* button in the cluster tab (it needs `qq jobs` to list a system's pull) | **not run** in Chromium; its labels are tested server-rendered (the review's finding 3), its refusal through the API |

## 7. Writes and programs (as the README now says)

**Writes**, each inside a system folder its build created or gmx-cypher's own space:
- `<system>/9.us/` and `9.us/<n>/` (recorded in `build.json`); in each, `start.gro`, `9.us.mdp`, `9.us.tpr`,
  `9.us_mdout.mdp`, and GROMACS's backups of them if a step runs again;
- `<system>/9.us/failed/<n>_<stamp>/`: a window that failed to prepare, moved there before its rebuild, never deleted;
- `<system>/build.json` gains `windows` and, for a rebuilt window, `moved` with `window` and `donor`;
- `~/.gmx-cypher/builds/runs/<id>.json` gains `afterPull`;
- saved build plans are written as format 2 when you save them; one saved before is read as it is.

Nothing new in the vault or in `config.json`. Your template in `inputs/` is only read.

**Programs:** no new program. Per window, the configured gmx runs `trjconv -f ../../8.pull/8.pull.xtc -s
../../8.pull/8.pull.tpr -o start.gro -dump <time> -pbc whole -n ../../8.pull/index.ndx -quiet` (stdin `System`) and
`grompp -f 9.us.mdp -p ../../<sequence>.top -n ../../8.pull/index.ndx -c start.gro -r start.gro -o 9.us.tpr -po
9.us_mdout.mdp -maxwarn <maxwarn> -quiet`, never through a shell. `qq submit -q <queue> <script>` is unchanged in what
it may submit, and now names the same queue as the line printed.

## 8. qq

No `qq --version` was read (R1c skipped, T253). Your `qq jobs -a` from one cluster listed two running jobs, both read.
The scripts need qq 0.9.0 or newer (`# qq job-type continuous`), as before; without the loop-end line, qq 0.12's
warning at each submission is gone. LUMI's account line waits for its project name (T242).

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

## 11. History

`git log --oneline 454afde..c2805bd`, then this report's commit:

```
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

`git diff --stat 454afde..c2805bd` (this report's commit adds `docs/batch-6-report.md`):

```
 README.md                                          |   77 +-
 docs/batch-6-phase0.md                             |  357 ++++++
 docs/batch-6.md                                    |  469 +++++++
 docs/decisions.md                                  |   34 +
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
 docs/roadmap.md                                    |   52 +
 e2e/cluster.spec.ts                                |   16 +
 e2e/symbuilder.spec.ts                             |   51 +
 server/api.ts                                      |    8 +-
 server/build-check.ts                              |   60 +-
 server/build-run.ts                                |  209 ++-
 server/builds.ts                                   |   11 +-
 server/cluster.ts                                  |    6 +-
 src/App.tsx                                        |    2 +-
 src/buildCheck.ts                                  |    6 +-
 src/buildDraft.ts                                  |    6 +-
 src/builds.ts                                      |    2 +
 src/lib/build/inputs.ts                            |    1 +
 src/lib/build/mdp.ts                               |    2 +-
 src/lib/build/plan.ts                              |   68 +-
 src/lib/build/qq.ts                                |   29 +-
 src/lib/build/retry.ts                             |    6 +-
 src/lib/build/steps.ts                             |   18 +-
 src/lib/build/text.ts                              |   82 +-
 src/lib/build/tiles.ts                             |    9 +-
 src/lib/build/windows.ts                           |  169 +++
 src/lib/cluster.ts                                 |   17 +-
 src/views/Build.tsx                                |   30 +-
 src/views/Cluster.tsx                              |   33 +-
 src/views/ClusterScripts.tsx                       |    6 +-
 src/views/Home.tsx                                 |    5 +-
 src/views/Settings.tsx                             |    6 +-
 src/views/SymBuilder.tsx                           |    4 +-
 src/views/Systems.tsx                              |   24 +-
 src/views/Windows.tsx                              |   99 ++
 test/build-api.test.ts                             |  120 +-
 test/build-inputs.test.ts                          |    3 +-
 test/build-mdp.test.ts                             |    6 +-
 test/build-plan-v2.test.ts                         |  104 ++
 test/build-plan.test.ts                            |   20 +-
 test/build-resume.test.ts                          |  113 +-
 test/build-retry.test.ts                           |    9 +
 test/build-review5.test.ts                         |   14 +-
 test/build-steps.test.ts                           |   33 +-
 test/build-text.test.ts                            |   79 +-
 test/build-windows.test.ts                         |  174 +++
 test/builds.test.ts                                |    6 +-
 test/cluster-run.test.ts                           |   15 +
 test/cluster-view.test.ts                          |   32 +
 test/cluster.test.ts                               |   11 +-
 test/fake-gmx-build.mjs                            |   17 +-
 test/fixtures/README.md                            |    4 +
 test/fixtures/build/build-json-plan-v1.json        | 1351 ++++++++++++++++++++
 test/fixtures/build/us/10.us.1.mdp                 |   57 +
 test/symbuilder-views.test.ts                      |   54 +-
 77 files changed, 3999 insertions(+), 210 deletions(-)
```

**`matrix/` unchanged:** in the-matrix (`7ae82be`), `git status --porcelain -- matrix` prints nothing, and the last
commit that touched `matrix/` is still `0b4a7da`. Every path in the diff above is inside `cypher/`.
