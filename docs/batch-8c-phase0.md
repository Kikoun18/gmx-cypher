# Batch 8c — Phase 0 report

Change, reproduce and rerun anything that finished ([`batch-8c.md`](batch-8c.md)). No code of gmx-cypher changed in Phase 0. The report has the baseline, section 3 checked by running it, where the prompt and the code disagree, the record's new fields, the mock-ups, the plan for each request, and the questions.

## 1. Baseline

| | |
|---|---|
| gmx-cypher | `f88e39f` on `cypher-batch-8`: batch 8b, all but its R3 (*run longer*, which waits for sample 3) |
| the-matrix | `c6f3f92`; it pins gmx-cypher at `acea79f` |

| Check | Result |
|---|---|
| `scripts/matrix-pinned.mjs` | passes |
| `npx oxlint` | 0 warnings, 0 errors |
| `npm run build` | passes |
| Vitest | **2001 passed, 1 skipped** |
| Playwright | **35 passed** |

Nothing failed. Your own GROMACS, the cluster, qq and your data were not run.

## 2. Section 3 against the code

Run at `f88e39f` with the repository's fakes, on one finished system with eight walkers and eight windows (92 steps).

| Claim | Found |
|---|---|
| *continue* doesn't notice most changes | **Still holds after batch 8b.** Table below. |
| Why: steps matched by number and label; the plan replaced | **Holds for every stage but the windows** (`resumeAt` and `stepsLeft`, `src/lib/build/retry.ts:29`, `:49`). The record takes the new plan at `server/build-run.ts:483`. |
| The record knows the inputs | **No.** A step keeps its arguments and answers (`StepRecord`, `build-run.ts:71`), not what it read. In this system the record has no hash of the mdp files, the saccharide's `.gro`, the force field and the pull's results. |
| *Resume* and *rebuild* only for failed or cancelled systems | **Holds** (`build-run.ts:319`): both refused, in words. No action on one stage. |
| An added walker | **Holds, and it matters:** with a ninth walker the page still offers the submit line of a script whose `-multidir` names 1 to 8 (`build-run.ts:735`, a script that exists is kept). |
| Analyses | **Holds.** The record has each input's path, size and time, and its SHA-256 but for trajectories (`server/runs.ts:258`; a setting hashes those too). Nothing says that an input changed. |

| Change, then *continue* | Steps run | What `build.json` said then |
|---|---|---|
| salt 0.15 → 0.30 M | 0 | **0.30 M**, with 30 and 30 ions; 0.30 M needs 60 and 60 |
| `eq_nvt.mdp` → `eq_nvt2.mdp` | 0 | **the new file**; the step ran with the old one |
| `eq_nvt.mdp` edited, the same name | 0 | nothing about it |
| every walker + 0.1 nm | 0 | **the new distances** |
| pdb2gmx's answers for this sequence | 0 | **the new answers** |
| the force field's name | 0 | **the new name** |
| ion charge | 0 | **the new charge** |
| `-maxwarn` 6 → 9 | 0 | the new number |
| the plan's name, the qq profile of awh | 0 | right: nothing depends on them |
| box 7.0 → 7.5 nm | stopped before its first step | as before: batch 7b's guard refuses, since the pull ran |
| a window's k | 3, that window's | right (batch 8b) |

## 3. Where the prompt and the code disagree

1. **An mdp file has no `#include`.** A real GROMACS 2025.4 stops on one: "No '=' to separate .mdp parameter key and value was found on line: '#include …'". So there is nothing to follow, and the test *an edited `#include`* is written for the topology's includes instead.
2. **The force field isn't one folder.** The topology also includes `ff/ADDff.itp`, `ff/ions/iontypes.itp`, `ff/ions/ions.itp`, `ff/TIP3PF/…` for the fast methods, and `ff/<saccharide>-ADD.itp` (`src/lib/build/text.ts:98`). One hash of the `.ff` folder would miss them. They are hashed file by file, the folder as one.
3. **A change can't always start at the first step it touches.** Salt touches *add salt* (step 18), but six steps change `<sequence>.top` in place, so the topology that step read is gone. It has to start at *write the topology* (step 13). Table in section 6, R2.
4. **"Everything after it" is too much.** awh and the pull both start from npt and read nothing of each other. A changed `awh.mdp` touches awh alone, and your pull, walkers and windows stay. The start of the prompt says the same: "rerun only what depends on it".
5. **A result can leave with its folder, already since batch 8b.** An analysis writes beside its input: `7.awh/awh/`, `9.us/3/rdf/`. When a window's folder moves to `replaced/`, a result made from that window's own trajectory moves with it, and its page can no longer open it (tried: the file is in `9.us/replaced/3_…/rdf/`, the job still points to `9.us/3/rdf/`). WHAM's results are in `9.us/wham/` and aren't affected. Question 8.
6. **The method's name is a switch.** `hmr` and `fast` in it turn on the hydrogen masses and the TIP3PF water. A system built beside as `salt030` would lose both. gmx-cypher will refuse a name that changes them.
7. ***Run again*** is a phrase the design contract bans. For the windows you chose *rerun…* (T365); the analyses get the same word.
8. ***Run a stage longer*** isn't in this batch unless sample 3 comes first: batch 8b's R3 isn't built.
9. **"A moved input, the same by SHA-256":** gmx-cypher knows an input by its path. One that was copied back or moved over with another time is recognised. One no longer at its path is called *gone*; gmx-cypher can't know where it went.

## 4. The record's new fields

All are additions to `build.json`; its version stays 1, since an older gmx-cypher ignores and keeps them.

| Field | What | In an older record |
|---|---|---|
| `steps[].reads` | each file the step read, with its SHA-256: relative to the base folder; the `.ff` folder as one entry | absent: "not recorded" |
| `steps[].under` | only for a step that ran under an older plan: the values it used that differ from `plan`, such as `{ "maxwarn": 6 }` | absent |
| `plan` | the plan the steps really ran with: a value changes only when the steps that use it ran | may be wrong, as section 2 shows. The steps' own arguments and answers are right, so those are compared |
| `versions` | gmx, python, gromologist | absent: "not recorded" |
| `from` | for one built beside or built again exactly: which system, and which kept mdp files it uses | absent |
| `moved[]` | also a stage set aside, with when and why | as today |

The mdp texts are files in the system's folder (question 1), listed in `files` like every file a build writes.

**What an older record can still say.** Its salt, by arithmetic: with 11,140 waters before the ions and a net charge of 0, 0.15 M gives 30 and 30, and 0.30 M gives 60 and 60. So a record that says 0.30 M over 30 ions is found, and named. Not its mdp files' content: "its commands are the plan's, but its input files weren't recorded", which is *not known* in the overview.

## 5. Mock-ups

Throwaway pages in gmx-cypher's own colours and fonts, shot in Chromium. The step numbers are the planner's; sizes, times and dates are made up. Nothing scrolls sideways or leaves its card at either width. Eight images, 1.3 MB, in `docs/img/batch-8/`.

| Screen | Images |
|---|---|
| *What would change*, and the overview's word per system (R2) | `mock-what-would-change-{light,dark}-{1280,1024}.png` |
| *Change it*: beside, and here after the first press (R3) | `mock-change-it-*` |

![What would change](img/batch-8/mock-what-would-change-light-1280.png)
![Change it](img/batch-8/mock-change-it-light-1280.png)

**Where they sit:** under a system's row in the overview, as *windows* and *free energy* do (T360), and in progress.

## 6. The plan, request by request

Budgets are lines of code without tests. **No new program is started in this batch.**

### R1 What each step was made from

**Today:** section 2.

**Smallest change**
- `src/lib/build/steps.ts`: a step's `reads` names every file its arguments read. Today the mdp file is in none of them, and the walkers' `grompp` names neither the topology nor the index.
- `server/build-run.ts`: before a step starts, its files are hashed into `steps[].reads`, each once per build while its size and time stay the same; the mdp's text is copied. The plan is merged by value instead of replaced.
- New `src/lib/build/made.ts`: one table, which plan value each kind of step uses. The merge, `under` and R2's words all read it.
- `server/python/hmr.py`: prints python's and gromologist's versions. It is gmx-cypher's own script, started as today.

**Cost, measured here:** a force field of 300 files and 9 MB hashes in 38 ms, 200 MB in 0.5 s. The largest file a step reads is the pull's `8.pull.xtc`, hashed once.

**Budget:** 190. **Programs:** none. **Writes:** `<system>/inputs/` (question 1).

**Tests:** frozen first: a `build.json` of today's version 3 plan. New `test/build-made.test.ts`: `every step has the SHA-256 of what it read` · `an edited mdp, an edited ADDff.itp` · `touched but equal is the same` · `the mdp text kept once per different text` · `salt changed and nothing run: the plan still says 0.15` · `a step under an older plan says so` · `a record from before: not recorded`.

**Risk:** a file edited while its step reads it. It is hashed before and its size and time are checked after; a difference is said in the system's notes.

### R2 What would change

**Smallest change**
- New `src/lib/build/compare.ts`: the steps of the plan against the steps of the record, by arguments, answers and what they read; the differences in words; the stages that would run again.
- `server/api.ts`: one address that answers this for one system, one that gives a word for each system of the overview. Both only read.
- New `src/views/WhatChanges.tsx`; a column in `Overview.tsx`.

**What depends on what,** run with a prototype on the planner's own steps for all four variants:

| Changed | First step touched | Starts at | Runs again |
|---|---|---|---|
| the saccharide's `.gro`, its shift | 3 or 5 | 3, *copy the saccharide* | steps 3 to 21, and every stage |
| pdb2gmx's answers, the force field | 7, pdb2gmx | 7 | steps 7 to 21, and every stage |
| box | 12, merge | 12 | steps 12 to 21, and every stage |
| salt, ion charge, restraints, `ADDff.itp` | 13 to 20 | 13, *write the topology* | steps 13 to 21, and every stage |
| nvt's mdp | nvt's grompp | 5.eqnvt | nvt, npt, awh, pull, walkers, windows |
| npt's mdp | npt's grompp | 6.eqnpt | npt, awh, pull, walkers, windows |
| awh's mdp | awh's grompp | 7.awh | **awh only** |
| the pull's mdp | the pull's grompp | 8.pull | pull, walkers, windows |
| the walkers' mdp, one distance, or their number | that walker | 9.multiwalker | the walkers, all of them: they share one bias |
| `-maxwarn`, *strict*, the plan's name, a qq profile | – | – | **nothing**, and it is said |

A stage outside the solution builder is the smallest unit: its folder is set aside whole. Umbrella windows that differ point to their own card (batch 8b).

*How long it ran:* the simulated length and the last job's time, both from the end of mdrun's `.log`. A stage that took several jobs has only its last one there; the page says "last job".

**Budget:** 260. **Programs:** none. **Writes:** none.

**Tests:** new `test/build-compare.test.ts`: every row above, one test each · section 2's three cases on an older record · `nothing is written` (SHA-256 and times). `e2e/build.spec.ts`: the panel and the overview's words.

### R3 Change it here, or build it beside

**Smallest change**
- New `server/change-system.ts`. *Beside:* an ordinary build of one system under a new method name. *Here:* the order of batch 8b: qq read now; checks; the moves written to `build.json`; the moves; then the ordinary build goes on.
- The steps set aside leave `steps` in the record, and the record as it was goes with them, so *resume* after a failure half-way starts at the right step.
- `retry.ts`: awh and the pull each go on by themselves, as the windows do since batch 8b.
- `build-run.ts`: a walkers' script for another number of walkers gets a new name, `…_9walkers.sh`; the old one stays. The scripts' names have no saccharide in them, so changing the file in place would change another system's.
- *Rebuild* of a failed or cancelled system asks qq first. **This closes the defect found by 8b's review:** today it moves the folder of a job that may be running.
- `src/views/WhatChanges.tsx`: the panel. "Again from here…" at a stage is the same path without a change.

**Budget:** 320. **Programs:** none new; `qq jobs -e` on the press, as in 8b.
**Writes:** `<system>/replaced/<stage>_<stamp>/` (moved there), `<system>/replaced/build_<stamp>.json`, a new system's folder, a new walkers' script in `scripts/awh_multi/`.

**Tests:** new `test/change-system.test.ts`: `beside: the old system the same by SHA-256` · `here: everything before the first step unchanged` · `awh's mdp: the pull untouched` · `nvt again without a change` · `nine walkers: the script names nine, the old one is there` · `a job queued, running, or qq not answering: refused, nothing moved` · `a step fails half-way, then resume` · `stopped while moving: put back at the next start` · `the analyses still open` · `rebuild refused while a job runs`. `e2e/build.spec.ts`: both ways, the second press.

**Risks**
- As in 8b: a job submitted in the second between the read and the move can't be seen.
- `mdrun` of nvt and npt runs on your computer again after the press. The panel says so first.

### R4 Reproduce a system

**Smallest change**
- `server/change-system.ts`: *build it again exactly*: a repeat (`…r`) from the record's own plan and windows. First a list: each input the same, changed, gone, or not recorded. A changed mdp can be read from its kept copy (`-f` then names that copy), and the new record's `from` keeps that for the stages prepared later. A changed force field can't be brought back, only its hash is known: said before the press.
- New `src/lib/build/howBuilt.ts`: the text, from the record alone. Sections: system and dates, versions, inputs with SHA-256, values worked out (net charge, ions, each walker's and window's frame), every command in order with its answers, changes since. Older records: "not recorded" where it isn't.

**Budget:** 200. **Programs:** none. **Writes:** none new: a repeat is built as today; the text is downloaded by the browser, like the page's other exports.

**Tests:** new `test/build-again.test.ts`: `the same arguments, step for step` · `an input gone, one changed, one changed and taken from the copy, also after the pull` · `the export read back against the record` · `an older record's export`.

**Risk:** *exactly* means the same commands on the same files, not the same trajectory: grompp and genion take new random seeds. The page and the text say so.

### R5 Analyses, out of date

**Smallest change**
- New `server/stale.ts`: for the results the page names, their inputs' size and time against the record; when those differ and the record has a SHA-256, the file is hashed. At most 300 files a second, each file once for all the results that read it.
- The page asks for the results on screen first, then the rest, 50 at a time, and counts them.
- `src/lib/jobFilter.ts`, `Jobs.tsx`, `Result.tsx`: the mark, the sentence, the filter with "1,240 of 2,000 checked".
- `server/batch.ts`: a batch whose items each bring their own command. Today a batch runs one recipe, with groups, so WHAM or energy couldn't be in it.

| An input | Shown |
|---|---|
| another size | **out of date**: "its trajectory is newer, 41 GB → 96 GB" |
| the same size, another time, a SHA-256 in the record | hashed: *out of date*, or nothing |
| the same size, another time, no SHA-256 (trajectories) | question 5 |
| not at its path | "its trajectory is no longer there": not out of date, and not offered to rerun |
| a WHAM whose window was rerun, added or taken out | the words of batch 8b |

**Measured here:** 2,000 records of 33 kB read and their inputs looked at in 0.17 s on this container's disk. Yours may be slower; the limit is there for that.

**Budget:** 250. **Programs:** none. **Writes:** none new: a rerun gets the next free name beside the old result, as today.

**Tests:** new `test/stale.test.ts`: `longer` · `touched` · `moved over, the same by SHA-256` · `gone` · `2,000 jobs: the list answers at once, and the check keeps to its pace` · `one batch of an RDF, an energy and a WHAM`. `e2e/smoke.spec.ts`: the filter, its count, *rerun 3 in a batch*, then compare old and new.

### Size and order

| Phase | Lines |
|---|---|
| R1 what each step was made from · R2 what would change — stop | 450 |
| R3 change it, or beside · R4 reproduce — stop | 520 |
| R5 analyses — stop | 250 |
| README, contract, a fresh-context review, the report — stop | – |
| **All** | **about 1,220** |

## 7. Settled without asking

These follow from the prompt, the code or your earlier answers. Tell me if one is wrong.

- `-maxwarn` and *strict* only decide whether a build stops. A step that is done would come out the same, so nothing runs again for them.
- The file hashed is always the whole file, also the pull's trajectory.
- One system at a time. To change the salt of twenty systems, build them under a new method name, as today.
- *Change it here* that fails half-way isn't put back by itself: what was set aside is in `replaced/`, and *resume* goes on once you put the cause right. (A single window is put back, as in 8b, because it takes seconds.)
- Everything set aside is kept, its size is shown, and you delete it (T364).
- *Out of date* is not shown for archived results.

## 8. Questions

**Answered on 2026-12-24** (T402–T409): as recommended, but for question 4, where you chose (b): the force field is compared by its name only. So sections 3 to 6 change in this: no file of the force field is hashed, an edited one isn't noticed, and the page says so.

Numbers 1 to 5 are the prompt's section 9.

1. **Where the kept mdp files go.** (a) `<system>/inputs/<name>`, once per different text; an edited one gets the next free name, `eq_nvt_2.mdp`. (b) Inside `build.json`. (c) `<base>/inputs/kept/`, shared by all systems. *Recommendation: (a). It goes with the system when you copy its folder.*
2. **The default for a finished system.** (a) Build beside; changing it here always takes a second press. (b) Always choose, no default. *Recommendation: (a).*
3. **The exported file.** (a) A readable text. (b) A bash script that runs. (c) A script with its explanations as comments. *Recommendation: (a). I couldn't test a script without your tools.*
4. **Hashing the force field once per build.** (a) Yes, with the files beside it that the topology includes. (b) No. *Recommendation: (a): 38 ms for 300 files.*
5. **Out of date, when only the time can be compared.** Trajectories have no SHA-256 in their record. One of the same size with another time may be a copy, or a rerun of the same length. (a) Its own word, *touched since*, on the result's page and in the filter as a second choice. (b) Out of date. (c) Nothing. *Recommendation: (a): neither is known. A rerun of the same length would be missed by (c), and a copied folder would mark everything with (b).*
6. ***continue* with a plan that differs from a system that is done.** (a) What is done stays, with a note naming what differs and that it wasn't applied; steps still to do use the new plan; `build.json` keeps the true values. (b) The system stops in words, until you change it here or build it beside. *Recommendation: (a): it does what it does today, but says so.*
7. **The name of a system built beside with a change.** The overview and the page treat `…r` as a repeat of the same system. (a) A name made from the change, `hmr+fast+6_salt0.3`, which you can edit; `r` only for an exact repeat. (b) The next `r`. *Recommendation: (a): with (b), a system at 0.30 M would stand among the repeats of one at 0.15 M.*
8. **Results in a folder that is set aside** (section 3, point 5). (a) They stay where they are, and are marked out of date; batch 8b's *rerun…* and *take out…* are changed to do the same. (b) They move with the trajectory they were made from, and gmx-cypher finds them there by the record. *Recommendation: (a): every saved view, link and vault record keeps its path.*

## 9. For other sessions

- **Batch 8b's R3** still waits for sample 3: what `qq submit` prints in a finished window's folder.
- **Session 10 (8d, the four variants):** the method's name decides hmr and fast water (`switches`, `src/lib/build/plan.ts:104`). If the variants become templates, point 6 of section 3 should be decided there for good.
- **Session 7 (8a):** if results are sent with the setup's whole mdp files, the kept copies of R1 are the ones that ran.
