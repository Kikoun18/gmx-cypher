# Batch 8b — Phase 0 report

Run again, run longer, add or take out one umbrella window ([`batch-8b.md`](batch-8b.md)). No code of gmx-cypher changed in Phase 0; one browser test did, with your approval (section 1). The report has the baseline, section 3 checked against the code, the trials with a real GROMACS, the mock-ups, the plan for each request, the samples I need, and the questions.

## 1. Baseline

| | |
|---|---|
| gmx-cypher | `acea79f`: the main branch with batch 7 merged |
| the-matrix | `c6f3f92`; it pins gmx-cypher at `acea79f` |
| Branch | `cypher-batch-8`, made from `acea79f`. Session 7 is not on the remote, so this session runs before it, as the prompt allows |
| Node | 22.24.0 |

| Check | Result |
|---|---|
| `scripts/matrix-pinned.mjs` | passes |
| `npx oxlint` | 0 warnings, 0 errors |
| `npm run build` | passes, with its two known warnings (a chunk over 700 kB, 3Dmol's `eval`) |
| Vitest | **1906 passed, 1 skipped** |
| Playwright | **34 passed, 1 failed**; after the fix below **35 passed** |

**The failure was in the test, not in gmx-cypher.** `e2e/decypher.spec.ts` chose a fingerprint from a list and at once focused a cell of the matrix. The list, as it finishes closing, takes the focus back, so now and then the arrow key went to the list (3 of 13 runs alone). The test now waits for the list first: 10 of 10 (`40deeec`, T359).

## 2. Section 3 against the code

| Claim | Found at `acea79f` |
|---|---|
| A window has only a place | **Holds.** `Window` is `{ at, k }` (`plan.ts:24`); n is its place by centre, `windowsInOrder` (`windows.ts:51`). |
| Who counts by place | **Holds, and some places more**, marked *new* in section 2.1. |
| The overview and WHAM's offer take every numbered folder | **Holds.** `server/overview.ts:86`, `overview.ts:72`; WHAM's offer is `*/9.us.tpr` under `9.us/` (`analyse.ts:32`), and set-up ticks every window that has a pull file. A folder one level deeper (`failed/`, and the new `replaced/` and `removed/`) is never taken. |
| A window's script stops once `9.us.gro` exists | **Holds** (`qq.ts:64`). |
| A longer run with the old `9.us.gro` in place "ends at once with nothing done" | **Corrected.** The check comes after mdrun, so the first cycle does run, up to `-maxh`. Then the job is not submitted again, the old `9.us.gro` stays, and the window reads *done* while its run is unfinished. The old file still has to move, for that reason. Run for real: trial c in section 3. |
| qq refuses a folder with another job's files | **Holds, with one exception in qq 0.10.1's source:** it accepts a *continuous* job after a *continuous* job that finished, which is what a finished window is. Sample 3 decides. |
| Going back to an old value is not noticed | **Reproduced** (section 2.2), and it is wider than the prompt says. |
| `gmx convert-tpr` isn't started today | **Holds.** It is only in the test's lists of `gmx help commands`. |
| Changing k: the start frame may stay | **Holds**: the frame is chosen by the centre alone (`windowFrames`, `text.ts:210`). |

### 2.1 Every place that counts by place

| File | What |
|---|---|
| `src/lib/build/windows.ts` | `windowRows`, `predictedCurves`, `predictedLow`, `lowPairs`, `overlapHow`, `boxProblems` |
| `src/lib/build/steps.ts:134`, `:142` | the folder, the labels, `{uN}`, the scripts |
| `src/lib/build/text.ts:210` | `windowFrames`; **new:** `nearestWalker` (`:162`), which finds a failed window's donor by place |
| `src/lib/build/plan.ts` | **new:** the plan's own checks name "window 3" by its place in the list |
| `server/build-run.ts:484`, `:513`, `:708`, `:758` | the record's windows, the rebuild, the mdp's text, what the guard says |
| `server/build-report.ts:126` | the summary's rows |
| `src/lib/build/qq.ts:81`, `jobs.ts` | the script's name, a job's window: both take the number they are given |
| `src/views/Windows.tsx`, `Summary.tsx` | the tables |
| `src/views/UmbrellaWindows.tsx`, `Progress.tsx`, `Overview.tsx`, `Cluster.tsx` | **new:** the marks, the list, the failed windows' lines |

`src/lib/wham.ts` has functions of the same names. They count the columns of a WHAM job's histograms, not a system's windows, and stay as they are.

### 2.2 A → B → A, and what else the matching does

Run with unchanged code and the repository's fakes, eight windows:

| Change, then *continue* | What ran | What was left |
|---|---|---|
| window 3 from 0.8 to 0.9 | 26 steps: windows 3 to 8 again, though only window 3 changed | right |
| window 3 back to 0.8 | **nothing**: "every step was done before" | **files at 0.9, the plan at 0.8** |
| then k of window 5 from 1500 to 2000 | 19 steps | `build.json` now says 0.8 for window 3, **whose files are still at 0.9** |
| k of window 5 back | **nothing** | its files keep k 2000 |
| a window added above all | 12 steps: the new one, and all nine scripts again | right |
| a window added between two | 31 steps: every window above it prepared again under a new number | two folders at 0.9 |

The cause is in `retry.ts` (`resumeAt`). A step counts as done if a step of the same place and label was done at any time. And one step that isn't done makes every later one run again. Since batch 7b the guard (G1) stops all of this for windows that already ran, so your finished runs were safe; windows only *prepared* were not.

## 3. Trials with a real GROMACS

Run here with GROMACS 2025.4 (conda-forge, on the CPU), on the repository's own small umbrella run input (`test/fixtures/wham/win03`, 663 atoms, 20 ps), with the mdrun line of the windows' qq script. **Your GROMACS, the cluster and qq were not run.**

| | Trial | Result |
|---|---|---|
| a | the first run | writes `9.us.cpt .edr .gro .log`, `9.us_pullf.xvg`, `9.us_pullx.xvg` |
| b | the old `.gro` and `.tpr` moved aside, `convert-tpr -extend 10`, the script's mdrun again | **Appends.** It goes on from step 10000, 20.0 ps; the pull file's old lines are the same bytes, no time stands twice, a new `9.us.gro` comes |
| c | the same, the old `9.us.gro` left in place | runs one cycle, then stops for good, unfinished; the `.gro` is the old one |
| d | `9.us_pullx.xvg` missing | mdrun stops: "Some output files listed in the checkpoint file 9.us.cpt are not present" |
| e | **another window's run input beside this window's checkpoint** | **mdrun takes it without a word.** So gmx-cypher has to check this itself |
| f | finished, not made longer, submitted again without its `9.us.gro` | ends well but writes no `9.us.gro`, so the job would be submitted again for ever |
| g | `-noappend` | writes `9.us.part0002.*` and no `9.us.gro`: the script would never stop, and WHAM would not read the second pull file |
| h | `convert-tpr -extend 0` | ends well and changes nothing: refused by gmx-cypher |
| i | `grompp` twice on the same files | two different random seeds (`ld-seed`), so *as it was* gives a second independent run, not a copy |
| j | `grompp` from a frame with velocities (a `9.us.gro`) and without (the pull's `.xtc`) | the run input takes the velocities; from the pull's frame they are all zero, as for every window today |

## 4. Mock-ups

Throwaway pages, drawn in a scratch folder with gmx-cypher's own colours and fonts and shot in Chromium. The predicted overlaps are the app's own functions' numbers; states, dates and sizes are made up. Nothing scrolls sideways or leaves its card at either width. Twelve images, 447 KB, in `docs/img/batch-8/`:

| Screen | Images |
|---|---|
| A system's windows, one window's menu open, and a PMF older than its windows (R1, R4, R5) | `mock-window-menu-{light,dark}-{1280,1024}.png` |
| *Run again*, with another k (R2) | `mock-run-again-*` |
| *Add a window*, with its overlaps (R4) | `mock-add-window-*` |

![A system's windows with one window's menu open](img/batch-8/mock-window-menu-light-1280.png)
![Run again](img/batch-8/mock-run-again-light-1280.png)
![Add a window](img/batch-8/mock-add-window-light-1280.png)

*Run longer* uses the panel of *run again*, for one window or several:

```
Run windows 8 and 9 longer                       [ 250 ] ns more
 [x] 8   1.10 nm   done   500 ns → 750 ns    predicted overlap 0.014, low
 [x] 9   1.35 nm   done   500 ns → 750 ns
 [ ] 3   0.60 nm   running: job 1530117, not offered
 more time narrows the error; it doesn't widen a window: a low overlap needs a window between, or a smaller k
 moved    9.us/8/9.us.gro and its run input → 9.us/extended/8_20261223_142005/
 made     9.us/8/9.us.tpr, by gmx convert-tpr -extend 250000 · 9.us.mdp still says 500 ns
```

## 5. The plan, request by request

Budgets are lines of code without tests. Line numbers are those of `acea79f`.

### What all four actions share

- **A new `server/window-actions.ts`** checks, moves and prepares; the steps themselves are run by the build's own `step()`. The moving part of `rebuild` (`build-run.ts:511`) becomes one function that both use.
- **The order,** so that nothing is lost if anything fails on the way:
  1. `qq jobs -e` is read now, not taken from the last read.
  2. Checks: the folder is in this system's build record; no link on the way; no build running; no job queued or running for this window; no qq file in the folder of a job that hasn't ended.
  3. The move is written to `build.json`, then done.
  4. The window's steps run, for that window only.
  5. If one fails, the half-made folder goes to `9.us/failed/<n>_<stamp>/` and the old one back to `9.us/<n>/`. If that can't be done either, the message names where it is.
- **The fresh read:** `Cluster.read` joins a read already under way and also runs gmx-eta (up to 90 s). The actions get a read of qq alone, begun after the press.
- **It belongs to the build that made the system,** so progress and the summary keep showing it with the others. If gmx-cypher no longer has that build, it says to *continue* the system first.
- **Single walkers:** the walker report says why they can't be run again alone: they share one bias.

### R1 A window's number never changes

**Today:** section 2.

**Smallest change**
- `plan.ts`: format 3. A window is `{ n, at, k }`, and the plan keeps the highest number it ever gave, so add, remove, add gives a new one. Versions 1 and 2 are read with n by centre. Two windows with one number are refused in words.
- `windows.ts`, `steps.ts`, `text.ts`, `build-run.ts`, `build-report.ts`, `Windows.tsx`: use `n`. The page still lists by centre.
- The next number in a system: one above the highest in its plan, its build record, `9.us/`, and `failed/`, `replaced/` and `removed/` in it.
- `retry.ts`: a window's step is done when the **last** step recorded for it has the same label, comes after the last one recorded for the step before it, and its file is there. Each window goes on from its own first step that isn't done. Other stages keep today's rule.
- `windowStarts` changes only the records of the windows being prepared.
- `overview.ts`, `server/overview.ts`, `analyse.ts`, `Wham.tsx`: a numbered folder the plan doesn't have is named "not in the plan" and not ticked. A system without a build record has no plan, so there nothing changes.
- G1's words: "a window added above all the others renumbers nothing" is no longer needed; for a window that ran, they point to *run again*.

**Budget:** 260. **Programs:** none.
**Writes:** no new place. A build plan is written as version 3 when it is saved, and in `build.json` when gmx-cypher next writes it. An older gmx-cypher then refuses both in words.

**Tests**
- Frozen first, made with unchanged code: `build-plan-v2.json`, `build-json-plan-v2.json`.
- New `test/build-plan-v3.test.ts`: `a version 2 plan's windows get the numbers their places gave` · `add, remove, add gives a number never used` · `a number in replaced/ or removed/ isn't given again` · `two windows with one number are refused`
- `test/build-resume.test.ts`: `A → B → A runs window 3 three times, and its files say A` · `a k put back is noticed` · `window 9 added between two runs window 9's steps and nothing else, the others the same by SHA-256` · `a stage turned on before the windows doesn't prepare them again`
- `test/build-held.test.ts`: the guard's cases, with a window added in the middle now carried out
- `test/build-overview.test.ts`, `test/wham.test.ts`: `a folder the plan doesn't have is named and not ticked`

**Risk:** a version 2 plan you edited but never continued, with a window put in the middle, gets the number 4 for it while the system's folder 4 is another window. The guard stops that in words, as today.

### R2 Run one window again

**Today:** nothing. A failed window says to run `qq clear` in its folder by hand.

**Smallest change:** `window-actions.ts` prepares, by reason:

| Reason | Start frame | mdp |
|---|---|---|
| as it was | the old `start.gro`, copied | the old `9.us.mdp`, copied |
| another start frame: the pull's | taken from the pull again. If it is the frame it has, this is said before the press | the old one, copied |
| another start frame: a neighbour's last | the neighbour's `9.us.gro`, copied; only a finished neighbour | the old one, copied |
| another k or centre | kept; taken from the pull if the centre changes | the old one with these two values changed (`windowMdp`) |
| I changed the template | kept | the template as it is now |

- Then `grompp`, in every case, and the script, as in a build. With *submit them for me* on, the script is submitted as today; otherwise its line is shown.
- `api.ts`: one address that answers what would happen (moved, prepared, mdp differences, overlaps, submit line), one that does it.
- `src/views/WindowCard.tsx`, new: the table with each window's menu, and the panel. `UmbrellaSystem` (summary) and `WindowList` (progress) use it.
- `build.json`: each entry of `moved` gains when, why and what was asked. Older ones have none.

**Budget:** 480.
**Writes:** `9.us/replaced/<n>_<stamp>/` (moved there); `9.us/<n>/` made again; `9.us/failed/<n>_<stamp>/`, as today.
**Programs:** none new. `qq jobs -e` is also run on the press; `gmx trjconv`, `gmx grompp` and `qq submit` with today's arguments.

**Tests:** new `test/window-actions.test.ts`: each of the reasons, and a refused one of each · `a job submitted since the last read is refused` · `qq not answering moves nothing, until you say for this window that it isn't running` · `a folder this build didn't make` · `a link in the way` · `grompp fails: the old folder is back, by SHA-256` · `the old folder can't come back: it is named` · `the other windows are the same by SHA-256 and by time`. In `e2e/umbrella.spec.ts`: run window 3 again with another k, armed and then done.

**Risks**
- A job submitted in the second between the read and the move can't be seen. The files qq leaves in the folder make that gap smaller, not zero.
- Until sample 1 shows a real `.qqinfo`, a window with that file and no `9.us.gro` counts as running. So a *failed* window needs `qq clear` first, as today.

### R4 Add a window, take one out

**Today:** only in the plan, before anything ran, or above all the others.

**Smallest change**
- `windows.ts`: `offerFor(pair)`, the centre between the two, or where both predicted overlaps are equal when their k differ.
- `window-actions.ts`: *add* prepares `9.us/<next>/`; *take out* moves the folder; *leave out of WHAM* is a mark in `build.json`; *put back* undoes either. *Put back* is refused when `9.us/<n>` is there again or another window has that centre. The last window can't be taken out.
- If the pull's trajectory is gone, the nearest finished neighbour's `9.us.gro`, and this is said.
- The plan in `build.json` follows; the saved build plan is not written.
- `WindowCard.tsx`: the panel, with the overlaps as you type and the chart of `PredictedOverlap`.

**Budget:** 330. **Programs:** none new.
**Writes:** `9.us/<n>/` for a new number; `9.us/removed/<n>_<stamp>/` (moved there).

**Tests:** `test/build-windows.test.ts`: `the centre offered, for one k and for two`. `test/window-actions.test.ts`: `added between two finished windows, and at both ends` · `the first, the last and a middle one taken out` · `put back` · `the summary, the cluster tab, the overview and WHAM's offer after each` · `the pull's trajectory gone`. In `e2e/umbrella.spec.ts`: add the window offered.

**Risk:** a window added now takes your template as it is now. If you changed it since, its settings differ from its neighbours' (question 10).

### R3 Run one window longer

**Today:** nothing.

**Smallest change:** `9.us.gro` and `9.us.tpr` move to `9.us/extended/<n>_<stamp>/`; the new `9.us.tpr` is made from the old; the script is submitted again, or its line shown. The checkpoint and all other files stay. For finished windows only: an unfinished one goes on when its script is submitted again, and the page says so.

**Programs, one new, with these arguments and no others,** in `9.us/<n>/`:

```
gmx convert-tpr -s ../extended/<n>_<stamp>/9.us.tpr -extend <ps> -o 9.us.tpr -quiet
```

Then `gmx dump -s 9.us.tpr`, as the overview's *check* runs it. The options are those of `gmx convert-tpr -h` 2025.4: `-s -n -o -extend -until -nsteps -[no]generate_velocities -velocity_temp -velocity_seed`; only the first, third and fourth are used.

**Refused, in words**
- no `9.us.cpt`, or one of its output files missing (trial d);
- a job queued or running;
- a run input that isn't the run's own: its SHA-256 against `build.json`, and its centre and k against the ones the run wrote at the top of its `9.us.log` (trial e);
- 0 ns or less, or a new run input that doesn't end later than the old one (trials f and h).

`build.json` keeps each time a window was made longer: when, from and to how many ns. Every length shown comes from the run input.

**Budget:** 260. **Writes:** `9.us/extended/<n>_<stamp>/` (the two files moved there); a new `9.us/<n>/9.us.tpr`.

**Tests:** `the arguments` · `what moves and what stays` · each refusal · `the script doesn't stop at the old 9.us.gro` · `two windows, one refused: the other is still made longer`.

**Waits for** samples 1 and 3, and for your answer about sample 2 (question 11).

### R5 WHAM again

**Today:** the summary shows the newest finished WHAM job and offers *WHAM in set-up*, which ticks every window with a pull file. The record already has each window's run input and pull file with their SHA-256, its centre and its k, but not its number. The name of a second result is made unique, so the old one stays.

**Smallest change**
- `build-report.ts`: compares the newest WHAM record's run inputs, by SHA-256, with those of the windows now: made longer, run again, added, taken out, left out; each with its date from `build.json`.
- `Summary.tsx`: the line, *WHAM in set-up* with the windows ticked and the others named, and *compare the two profiles*, which opens compare's one graph with the last two results (`openGraph`, as the free-energy card does).
- `server/runs.ts`: each window's number in the record.

**Budget:** 190. **Programs:** none new. **Writes:** none new; a WHAM job writes to `9.us/wham/`, as today.

**Tests:** in `test/build-report.test.ts`, `a window run again, added, taken out, still running: named, with its date` · `an older record without numbers: by the folder's name`. In `e2e/umbrella.spec.ts`: WHAM again, then the two profiles on one graph.

### Size and order

| Phase | Lines |
|---|---|
| R1a frozen files · R1b format and numbers · R1c steps matched — stop | 260 |
| R2 run again · R4 add, take out, put back — stop | 810 |
| R3 run longer · R5 WHAM again — stop | 450 |
| README, contract, review, report — stop | – |
| **All** | **about 1,520** |

## 6. Settled without asking

These follow from the prompt or the code. Tell me if one is wrong.

- *As it was* runs grompp again, so the run has a new random seed (trial i). A copy of the old run input would only repeat the old run.
- *Another k or centre* starts from the window's own mdp, not from the template, so nothing else changes.
- A window that is only *prepared* can be run again or taken out too.
- A running build blocks these actions, as it blocks a second build.
- If qq answers but doesn't know a job that the folder's `.qqinfo` says is running, the window counts as running, as you wrote. The page names the job and says that `qq clear` in that folder settles it.
- A *replaced* run can't be put back from the page: you asked for that only for a window taken out. It is in the backlog.

## 7. Samples I need

Please replace your name and paths with something else first, or tell me not to commit them.

Sample 1 came on 2026-12-23, and `gmx convert-tpr -h` of sample 2: GROMACS 2025.4, the same options as in section 5. The rest of sample 2, and sample 3, are still to come.

1. **From one finished window's folder on the cluster:** `ls -la`, the last 60 lines of `9.us.log`, and **the contents of its `.qqinfo` file** (not on your list; it says whether the job ended). If a window failed or was killed, its `.qqinfo` too. *Without it, R2 works, but a failed window needs `qq clear` first.*
2. **After one `gmx convert-tpr -extend` by hand and a restart:** the same, and `gmx convert-tpr -h` of your GROMACS. *See question 11.*
3. **What `qq submit` prints** in the folder of a finished window. *R3 waits for this.*

## 8. Questions

**Answered on 2026-12-23** (T360–T371): as recommended, but for question 6, where you chose (c), *rerun…*.

1. **Where the actions sit.** Progress and the summary show only the last build, so for an older system a link from the overview would lead nowhere. (a) One card of a system's windows with a menu on each: in progress, in the summary, and opened under the system's row in the overview, as *free energy* is. (b) In progress and the summary only. *Recommendation: (a).*
2. **Running again from a neighbour's last frame.** (a) Offered, with the sentence that the windows are then no longer independent starts. (b) Not offered. *Recommendation: (a), from a finished neighbour only. Unlike the pull's frame, it brings its velocities.*
3. **Equilibration of a new or rerun window.** (a) As your template says; set-up's WHAM then says which windows started anew and that `-b` leaves out the first part of **every** window, without a number. (b) The same, with a number suggested, such as a tenth of the shortest window. *Recommendation: (a). No document of yours gives a number.*
4. **Running longer.** (a) `-extend`, the same files; the old `9.us.gro` and run input in `9.us/extended/<n>_<stamp>/`. (b) New files (`-noappend`). *Recommendation: (a). It appended here, and with (b) the script never stops and WHAM misses the second part. The two files go outside the window's folder because qq copies that folder to the node and back.*
5. **How many replaced runs to keep.** (a) All; the page shows their size and you delete them. (b) The last one or two. *Recommendation: (a).*
6. **The name *run again*.** The design contract bans these words, because *run* there means the Matrix's run. (a) *Run again…* as you wrote, allowed for umbrella windows only; the test keeps refusing it elsewhere. (b) *Redo…* (c) *Rerun…*. *Recommendation: (a).*
7. **A saved plan continued on a system whose windows you changed on the page.** The plan may still have the window you took out, or give the number 9 to another centre. (a) The system keeps its own windows; the preview and progress say so; the plan's other values apply. (b) The system stops in words, with nothing written. (c) The plan wins. *Recommendation: (a). (c) would undo what you did.*
8. **A preset in the build plan replaces all windows.** (a) Their numbers start at 1 again, as in a new plan. (b) They go on after the highest number used, so a fresh plan would have windows 9 to 16. *Recommendation: (a). It is the one exception to "never used in this plan"; a system that already ran with the old windows is stopped by the guard.*
9. **Unfinished windows in WHAM.** R5 leaves them out when WHAM is made again. Today the first WHAM ticks them too. (a) One rule for both: named and not ticked, and you can tick them. (b) Only when WHAM is made again. *Recommendation: (a). It changes what the first WHAM ticks while windows still run.*
10. **An added window's mdp.** (a) Your template as it is now; where its other settings differ from the neighbours', they are listed before the press. (b) The nearest window's own mdp with the new centre and k. *Recommendation: (a), as for every window, with (b) as a button when they differ.*
11. **Sample 2 from my own trial.** The `convert-tpr` output and the restarted log I have come from a real GROMACS 2025.4. (a) The fake uses that text now, and your sample 2 confirms it later. (b) R3 waits for yours. *Recommendation: (a). Sample 3 is still needed before R3.*
12. **The overlap an added window would have, once WHAM has run.** (a) Its predicted curve against the neighbours' sampled histograms. (b) Its curve on WHAM's own profile. *Recommendation: (a). Where the overlap is low there are few samples, so the profile is least certain exactly there. The page says which one it shows.*

## 9. For other sessions

- **Session 7 (8a):** not on the remote yet. If it starts from `acea79f` too, the two branches of this name have to be brought together. R5 adds each window's number to the WHAM record.
- **Session 9 (8c):** other stages have the same fault as section 2.2. A changed centre of a *walker* isn't even in its step's name (batch 6's backlog), so *continue* doesn't notice it.
- **Not touched:** the windows' script name has no saccharide in it (`scripts/us/<method>_us_<sequence>_<n>.sh`), so two saccharides share one file, and an existing one is kept. The scripts are the same today; after a changed cluster setting they would not be.
