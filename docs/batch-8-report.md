# Batch 8 — report

Started in session 8 (batch 8b); batch 8a (session 7) is done after it. The spec of 8b is [`batch-8b.md`](batch-8b.md), its plan, trials and questions are in [`batch-8b-phase0.md`](batch-8b-phase0.md), and its decisions start at T356 in [`decisions.md`](decisions.md).

## 1. Summary (8b)

| Item | Status | Commit | Code lines (src, server) | Test lines (test, e2e) | Tests passing after it | Decisions |
|---|---|---|---|---|---|---|
| The baseline's failing browser test | fixed | `40deeec` | 0 | +2 | Vitest 1906, 1 skipped; Playwright 35 | T359 |
| Phase 0 | done; answered on 2026-12-23 | `fa87e14` | 0 | 0 | the same | T356–T358, T360–T372 |
| R1a Frozen files | done | `0c6d108` | 0 | +36 | Vitest 1908, 1 skipped | — |
| R1b The plan's new format, the number everywhere | done | `f559c34` | +147 −102 | +190 −76 | Vitest 1922, 1 skipped; Playwright 35 | T373–T375 |
| R1c Steps matched by what they do | done | `4ca31cc` | +82 −37 | +163 −48 | Vitest 1931, 1 skipped; Playwright 35 | T376–T378 |
| R2 Rerun one window | done | `27e43b9` | +581 −109 | +487 −65 | Vitest 1960, 1 skipped; Playwright 35 | T379–T384 |
| R4 Add, take out, put back | done | `c6fad69` | +477 −162 | +322 −25 | Vitest 1978, 1 skipped; Playwright 34 of 35, then 35 | T385–T390 |
| R3 Run longer | waits for sample 3 | – | – | – | – | T363, T370 |
| R5 WHAM again | done | `45baeb4` | +170 −74 | +165 −6 | Vitest 1983, 1 skipped; Playwright 35 | T391–T395 |
| Phase 4: README, contract, the fresh-context review and its fixes | done | `f88e39f` | +147 −70 | +301 −8 | Vitest 2001, 1 skipped; Playwright 35 | T396–T401 |

R1 in code: +229 −139 lines, of a budget of 260. R2: +581 −109, of 480, so 21 % over: the page's part (the card in three places, the panel) is larger than planned. R4: +477 −162, of 330, so 45 % over: about 100 of its lines are R2's, split into pieces both use; the rest is the panel, and what WHAM sampled. R5: +170 −74, of 190.

## 2. The acceptance criteria

| Criterion (section 12 of the spec) | State | Shown by |
|---|---|---|
| Eight finished windows; 5 rerun with another k, one added at 0.9 nm, 8 taken out: the other six the same by SHA-256, every folder one run with its own run input, WHAM uses the windows chosen | met, with the fake tools | `test/window-add.test.ts`, *the batch's acceptance* (their times are the same too) |
| Old plans, drafts and built systems open, and their windows keep their folders | met | the frozen version 2 plan and `build.json` (R1a), `test/build-plan-v3.test.ts` |
| A window that runs, or was submitted a minute ago, can't be changed from the page | met, with constructed answers in qq's real format | `test/window-actions.test.ts`; more kinds of "no answer" in `test/window-review.test.ts` |
| A finished window runs 100 ns longer into its own files; or the item says which sample it waits for | **waits for sample 3**: what `qq submit` prints in a finished window's folder | roadmap, R3; the plan is in section 5 of the Phase 0 report |
| Every replaced or removed run can be found, with why | met | `build.json`'s `moved`, the *changes* column, the folder's name |
| Lint, build, Vitest and Playwright pass; no console errors; light and dark at 1024 px | met | the table above; the summary, the overview, set-up and both panels looked at in Chromium at 1280 and 1024 px |

## 3. The fresh-context review

A reviewer that hadn't written the code read the whole batch and ran 238 random sequences of up to 16 actions, looking first for a run beside a run input that isn't its own. In normal use it found none, nothing deleted or overwritten, no other window changed, no number given twice, and no wrong overlap. It found 15 defects, all in rarer situations. Each now has a test that failed first (`test/window-review.test.ts`, `wham-again`, `wham`, and the browser test of the windows).

| # | Found | Now |
|---|---|---|
| 1, critical | After one base folder was copied over another, a press on the copy's page moved a window of the original | refused (T400) |
| 2 | gmx-cypher stopped in the middle of a rerun or addition: *continue* finished it with the template's settings, while the page said "as it was" | undone at the next start (T396); the same without a stop, when a run input was lost: its own mdp stays (T397) |
| 3 | A window put back as the 65th made the system unreadable | refused |
| 4 | A window that failed on the cluster and was rerun still read *failed* | *prepared* |
| 5 | With the umbrella stage off, a rerun moved the run and prepared nothing | refused (T400) |
| 6 | After a move that failed half-way, `build.json` could describe another run than the folder's | the record of the run that is there (T396) |
| 7 | A job listed without its folder, and an error text in place of the list, counted as "no job" | no answer (T398) |
| 8 | A new PMF was called older because of a window left out before its WHAM | only since it (T401) |
| 9 | A window not submitted for you didn't say why | says it |
| 10 | A relative link in a window's folder led nowhere after the move | refused, with what to do (T399) |
| 11 | More than two low pairs were still named "1–9, 9–2" | "1 and 9, 9 and 2" (T375) |
| 12 | *As it was* for an mdp whose k you had edited: `build.json` said the old k | refused, with what to do (T399) |
| 13 | An edited `build.json` could name a folder outside the system to put back | not followed |
| 14 | An offered centre kept the settings of the neighbour chosen for another | the template's again |
| 15 | A button armed for one reason stayed armed for another | armed for that reason only |

Found while fixing them: *with another k or centre*, and *add a window…* with nothing offered, showed a refusal before anything was typed; the page now asks for a value. And the vault's copy of a WHAM record had lost each window's own number (T392).

**Older than this batch, not fixed:** *rebuild* of a failed or cancelled system moves its whole folder without asking qq, so a job of it that still runs has its folder moved. It belongs to batch 8c (R3), and is in the backlog.

**Found after the review, not fixed yet:** a result made from one window's own trajectory (an RDF in `9.us/3/rdf/`, say) moves with the window's folder on *rerun…* and *take out…*. Nothing is lost, but the job in the results list still points to the old place, so its page can't open it. WHAM's results are in `9.us/wham/` and aren't affected. Batch 8c's Phase 0 found it by trying it; its question 8 asks how it should be.

## 4. Not run

- Your GROMACS, the cluster, qq and your data. The trials in the Phase 0 report used GROMACS 2025.4 from conda-forge on the repository's own fixture; what qq does comes from the source of qq 0.10.1.

## 5. Not as the plan had it

- **A window's menu** opens as lines under its row, not as the mock-up's floating box (T384).
- **gmx-cypher stopped in the middle of a rerun** wasn't recovered from until the review (T396).
- **A number never given again in the system's folder** (R1) came with R4 (T385), where a window is added on the page.
- **One browser test failed once** in R4's first full run (compare, *one graph*; roadmap, backlog). It passed 6 of 6 alone and in the next full run. No code of compare changed in this batch.
- **Another failed once** in Phase 4 (the two WHAM charts' shared pointer): the test read the second chart before it had drawn. It now waits for both, and passed 9 of 9 with three at a time.

## 6. Batch 8c

The spec is [`batch-8c.md`](batch-8c.md), the plan, trials and questions are in [`batch-8c-phase0.md`](batch-8c-phase0.md), and the decisions start at T402.

| Item | Status | Commit | Code lines (src, server) | Test lines (test, e2e) | Tests passing after it | Decisions |
|---|---|---|---|---|---|---|
| Phase 0 | done; answered on 2026-12-23 | `28e0790`, `88f76f9` | 0 | 0 | the same as 8b's | T402–T411 |
| R1 What each step was made from | done | `ccf706b` | +188 −23 | +2035 −6, of which 1,820 are a `build.json` kept as it was before R1 | Vitest 2027, 1 skipped | T412–T415 |
| R2 What would change | done | `6219886` | +398 −32 | +233 −1 | Vitest 2065, 1 skipped; Playwright 35 | T416–T420 |
| R3 Change it here, or build it beside | done | `896f472` | +491 −149 | +392 −12 | Vitest 2103, 1 skipped; Playwright 35 | T421–T428 |
| R4 Build it again exactly, and how it was built | done | `0ebae8b` | +200 −22 | +169 −0 | Vitest 2112, 1 skipped; Playwright 35 | T429–T432 |
| R5 Out of date, and rerun in one batch | done | `0bf3d69` | +286 −34 | +276 −3 | Vitest 2125, 1 skipped; Playwright 36 | T433–T439 |
| Phase 4: README, contract, the fresh-context review and its fixes | done | the commit "8c Phase 4" | +213 −120 | +239 −13 | Vitest 2150, 1 skipped; Playwright 36 | T440–T451 |

R1 in code: +188 −23 lines, of a budget of 190. R2: +398 −32, of 260, so 53 % over by the lines added, as 8b counted them (41 % net). That is 8 lines past the 50 % at which the spec says to ask first; it was counted net while working, and seen only here. The comparison itself is larger than planned: a record from before R1 has to be compared by its commands, and *also different* and the walkers and windows have their own rules. The panel stands in two places.

R3: +491 −149 lines, of a budget of 320, so 53 % over by the lines added and 342 net. You were asked before the commit and chose to keep it. The largest parts are what may be moved and what must be refused first (qq, links, an input gone, more to set aside than shown). R4: +200 −22, of 200. R5: +286 −34, of 250.

**The acceptance criteria** (section 11 of the spec):

| Criterion | State | Shown by |
|---|---|---|
| The salt of a finished system changed: what it touches is said, it is built beside by default, and both records are true | met, with the fake tools | `test/build-compare.test.ts`, *a changed value*; `test/change-system.test.ts`, *beside* and *here*; the browser test of the build |
| `eq_nvt.mdp` edited: every system built with the old one can be found, and the old text can still be read | met | the overview's *plan* column, `test/build-compare.test.ts`, *a changed file*; `test/build-made.test.ts`, *the mdp files a system was built with stay readable* |
| A system built again exactly, and its making exported as a text for a colleague | met, with the fake tools; exact means the commands and the files, not the trajectory | `test/build-again.test.ts` |
| Out-of-date analyses are marked, and rerun in one batch | met, with the fake gmx | `test/stale.test.ts`; the browser test *results out of date* |
| Nothing finished was overwritten: every replaced file is in `replaced/` | met | `test/change-system.test.ts`, `test/results-stay.test.ts`: every file before and after by SHA-256 |
| Lint, build, Vitest and Playwright pass; no console errors; light and dark at 1024 px | met | the table above, and *Checked* below |

**The fresh-context review.** Two reviewers that hadn't written the code read the whole batch: one looked first for a record that says something other than what ran, the other at the moves, the comparison and the page. They ran about 370 random sequences of builds, changes and continues, about 100 of them with gmx-cypher stopped in the middle, all with the fake tools. In those sequences no finished file was lost or overwritten, and the values, the files read, the kept copies and the SHA-256 of the record were those of what ran. By reading and by trying single cases they found the defects below; some were found by both. Each that is fixed has a test that failed first, or was tried in the browser before and after.

| # | Found | Now |
|---|---|---|
| 1 | *nvt again* on a system last continued with awh and the pull only: npt was moved to `replaced/` and never made again | everything the system was built with is followed (T441) |
| 2 | What arrived between the panel and the press (a trajectory, another page's change) was moved without having been shown | refused, look again (T442) |
| 3 | A tile of the solution builder turned off, then *change it here*: the build could never end | starts at the step that writes the file anew (T443) |
| 4 | An `inputs/` or `molecules/` file that is gone was noticed only after the move, in two cases | refused before it, and said in the panel (T440) |
| 5 | A stage in the middle that the plan has off, and later ones need: moved, then nothing to go on from; beside, a build that stopped half-way | refused, both here and beside (T440) |
| 6 | qq silent, you say that nothing runs: the move was done, then the build stopped at an older read of qq | goes on (T446) |
| 7 | *As the plan* although a stage that is off, or a tile newly on, differed | compared, and said (T444) |
| 8 | A stage whose last step had failed counted as done | *still to do*, *not finished* (T444) |
| 9 | An mdp value changed behind a `#` was called the same setting | a difference (T445) |
| 10 | A system from before this batch with another box than its step's label can tell was *as the plan* | *the box beyond 0.1 nm* is not known (T445) |
| 11 | What the record named as moved could include folders that had not been there | only what moved |
| 12 | A link in a parent folder was followed by the move | refused |
| 13 | gmx-cypher stopped in the first step of a changed system left a record without that change | written before the first step (T447) |
| 14 | *continue* with another plan put its tiles and `-maxwarn` into the record of finished stages, so the exact repeat was another system | they stay, and it is said (T447) |
| 15 | *continue* with another box did the solution builder and all after it again in place, without setting anything aside | the box stays, and it is said (T447) |
| 16 | *continue* with other start distances replaced those of walkers that had been prepared | theirs stay |
| 17 | The exported text gave a walker prepared from its neighbour's start frame the wrong origin | names the neighbour (T448) |
| 18 | *build it again exactly* called a repeat exact when the record had no inputs to compare | says so, in the panel and in the new system's notes (T448) |
| 19 | The exported text held the home folder on the cluster, with your user name | `BASE` (T451) |
| 20 | A kept mdp copy was missing from the record after a rerun that was undone | stays in it |
| 21 | After a hard stop, `[ CARB ]` was added to an index file twice | once |
| 22 | A batch rerun of WHAM passed the old temperature for windows run at another | refused, set-up named (T450) |
| 23 | A batch rerun of WHAM left out a window you had ticked yourself, without a word | named (T450) |
| 24 | A result whose rerun still waited in a batch was offered and started again | once (T449) |
| 25 | *rerun 50*, pressed twice while the list was being checked, started 150 | the 50 shown at the first press (T449) |
| 26 | An open result kept the list's quick answer, so a file with the same size and a new time wasn't read | the result's own look counts |
| 27 | After *again…*, keyboard focus was lost | goes to the panel |

**Older than this batch, not fixed:** when the computer is turned off after a step wrote its files and before `build.json` was written, *continue* refuses with "exists, and this build did not write it". Nothing is lost; *rebuild*, or moving that file away by hand, goes on. It is in the backlog.

**Checked:** each commit alone in a clone of the repository (lint, build, Vitest). The overview and progress were looked at in Chromium, light and dark, at 1280 and 1024 px, with nothing in the console; so were R5's list, filter, result and batch, and the panel that refuses. With 2,000 finished results on 40 changing folders the list was on the screen after 0.9 s and all were checked after 13 s, while the page stayed responsive (three tasks over 50 ms, the first of them the list itself). The overview's words for 2,000 copies of a system with eight walkers and eight windows took 4.9 s here, after its rows are shown.

**Not run:** your GROMACS, the cluster, qq and your data. `build_peptide.py` was run with the real PyMOL; `hmr.py` was only compiled, and its version read from the real gromologist.

**Not as the plan had it:**

- **The version stands in each step's record** (`version`), not once per build: one system can be continued with another gmx.
- **A continued system's `build.json` has the stages of the last plan it was continued with.** What ran is in its steps, and the comparison reads those.
- **The comparison looks at a build's inputs, not at its products.** A topology or `.itp` file in the system's own folder that was edited by hand is not noticed; the record has its SHA-256 as it was written, and *build it again exactly* and the exported text say it when a later step read the edited file (R4).
- **The solution builder's tiles count as a difference** (T425), and *continue* takes awh and the walkers' own pull on by itself (T423). Both came up while R3 was written.
- **An input read from a kept copy is first copied into the new system** (T430), so that system doesn't depend on the old one's folder. The plan had it read where it was kept.
- **The exported text writes `BASE` for the base folder** (T432). The plan didn't say so; the commands hold the whole path, often with a name in it.
- **Two of R5's results go to set-up, not to a batch** (T437): groups picked by number on a structure of another size, and a WHAM with a window still to come. The plan didn't have them.
- **An energy's terms are matched by name** (T436); the plan had them taken over as they are.

**To know when using it:**

- A job submitted in the second between qq's answer and the move can't be seen.
- *rebuild* still moves the whole folder, its results included, to `failed/`.
- After a change here from inside the solution builder, its count of grompp warnings is of both builds.
- A qq script already in `scripts/` is kept and used, also when the profile changed since; the panel says which.
- A result is looked at when you open *results* or its page, not while the page stays open. A trajectory that is still being written makes its results out of date again and again.
- With `hashTrajectories` on, opening a result whose trajectory has another time reads all of it, once.

## 7. Batch 8d

The spec is [`batch-8d.md`](batch-8d.md), the plan and questions are in [`batch-8d-phase0.md`](batch-8d-phase0.md), and the decisions start at T452. **All of it is built (R1, R2a, R3, R2b, R4).**

| Item | Status | Commit | Code lines (src, server) | Test lines (test, e2e) | Tests passing after it | Decisions |
|---|---|---|---|---|---|---|
| Phase 0 | done; answered on 2026-12-24 | `fc00bac` | 0 | 0 | the same as 8c's | T452–T459 |
| R1 The variant is a choice | done | `2016089` | +140 −75 | +2383 −15, most of it a plan, a `build.json` and every step's command kept as they were before 8d | Vitest 2169, 1 skipped; Playwright 37 | T460–T463 |
| R2a mdp files per variant, and the build's check | done | `173856f` | +293 −158 | +272 −70 | Vitest 2185, 1 skipped; Playwright 38 | T464–T470 |
| R3 mdp files made for 2 fs | done | `795b910` | +211 −100 | +292 −49 | Vitest 2207, 1 skipped; Playwright 38 | T471–T475 |
| R2b The four variants in *build* | done | `79ff00d` | +112 −28 | +551 −0, 369 of them every step of the four variants of a new plan | Vitest 2225, 1 skipped; Playwright 39 | T476–T480 |
| R4 One system in several variants | done | `bd3c2d6` | +153 −45 | +207 −15 | Vitest 2237, 1 skipped; Playwright 40 | T481–T486 |
| Beside the Matrix's batch 4c | done | `4d97b3b` | +3 −1 | 0 | the same | T487 |
| README, contract, the fresh-context review and its fixes | done | the commit "8d Phase 3" | +78 −43 | +183 −7 | Vitest 2259, 1 skipped; Playwright 40 | T488–T494 |

R1's budget was 160 lines and R2a's 210. R2a is 40 % over by the lines added: the check stands at every place that prepares a run input (T466), and a system from before the check had to be told apart from one that is being built (T459, T467). R3's budget was 170 lines, and it is 24 % over: continuing, comparing and building again each had to know that a text was made. R2b's was 110, and R4's 160.

**What R2a changes for you:** a method without hydrogen masses can't be built with your `pull.mdp`, `hmr_multi.mdp` or `10.us.1.mdp` as they are, since each sets 4 fs. R3 makes a 2 fs text from each, or you choose a 2 fs file of your own for the variant in *files*. Nothing changes for `hmr+6` and `hmr+fast+6`.

**Found while reviewing R2a, and fixed before its commit:**

| # | Found | Now |
|---|---|---|
| 1 | A system that had stopped at its *hydrogen masses* step couldn't be continued: it was refused for lacking the masses that were still to come | goes on (T467) |
| 2 | *progress* said of a folder that gmx-cypher has no record of that it had no hydrogen masses | says nothing: it isn't known (T469) |
| 3 | A system left as it is, or one that reads its own kept copy, could stop a build for a file it doesn't read | doesn't count (T467) |
| 4 | *files* marked a 4 fs file in red when no method in *systems* used the variant | red only where it stops this build |

**What R3 changes for you:** a new build plan has the pull, the walkers and the windows made for 2 fs for a method without hydrogen masses, so `original+6` and `fast+6` can be built up to the PMF without a file of your own for those three. Their awh reads your `awh.mdp`, whose time step isn't known here: over 2 fs it stops the build, and *make it for 2 fs* is one press. A plan you saved before has it nowhere: there the build stops, and *make it for 2 fs* in *files* is one press for each stage.

**What R2b changes for you:** *build* begins with the four variants. Ticking `original` adds the method `original+6` in *systems*, for the saccharides and sequences you have ticked there. A plan saved with the ticks opens with them. The steps of `hmr+6` and `hmr+fast+6` are still, argument for argument, those from before 8d; `original+6` and `fast+6` have two steps more each, the mdp made for the pull and the one for the walkers.

**What R4 changes for you:** one press in *systems*, *all four variants of these systems*, and one build makes the four. The overview now stands by saccharide and sequence, where it was sorted by method: a system's variants are together, with what else sets each apart from the first one built here. From a group's heading, *analyse these 4* opens batch with them and *free energy of these 4* puts one kind of their PMFs on one graph, each under its method's name.

**Phase 0 was wrong in one point, found when looking at R4's graph:** it said that compare already names the four by their method's folder. That was tried with a project connected. Without one the curves were `awh_7.awh`, `awh_7.awh (2)`, `awh_7.awh (3)`. Now they are `awh_7.awh · original+6` and so on (T486), and the browser test reads the graph's own table.

**R3 on a real GROMACS** (2025.4, here): the texts made from your `10.us.1.mdp` and from two AWH files written for the test were read by `gmx grompp`. In the run input made from your file, compared with the 4 fs one, `dt`, `nsteps` and the output intervals are different as listed, the random seed is new, and `rlist` is 1.227 nm instead of 1.283: GROMACS sets that itself from the time step.

**Two browser tests fixed** (`311c14e`, `fccd48b`): three of the accessibility checks ran while a list was still closing or a button's colour was still changing. Two of them failed on the last pushed commit too. No code of the page changed for it.

**One browser test failed once and isn't explained:** *two RDFs of the vault, whose runs are unknown* waited in vain for a line of *compare*, in one full run of R3's code. It passed in the next full run and nine times alone. R3 changes no code of that page.

**Checked:** *build*, *systems*, *files*, *progress* and the *overview* in Chromium, light and dark, at 1280 and 1024 px, with nothing in the console. The commands and files of the four methods are compared, step by step, with those from before 8d.

**The fresh-context review.** A reviewer that hadn't written the code looked first for a stage that could run over 2 fs without hydrogen masses, by trying it with the fake tools. **It found one serious way and four narrow ones.** Each finding was made to fail in a test first (`test/variant-review.test.ts`).

| # | Found | Now |
|---|---|---|
| 1, serious | A build done again in part (a file of the solution builder was gone, so the topology was written anew), then stopped before the hydrogen masses: *continue* skipped that step, since it had been done once. The pull was prepared at 4 fs without the masses, and submitted with *submit them for me* on, without a word | a step counts only when it was done after the ones before it, and the masses only for the topology that is there (T488) |
| 2 | An nvt or npt prepared at 4 fs by a gmx-cypher from before the check, whose `mdrun` had failed, was run by *resume* | not run; prepared again (T489) |
| 3 | `dt = 0.004` with a second, empty `dt = ; 0.002`, or written `d-t`, was not seen | read as GROMACS reads it (T490) |
| 4 | An mdp edited in the moment grompp starts | `mdrun` isn't started on it (T489) |
| 5 | A minimisation whose file has `integrator = md` at 4 fs | counts as a stage (T491) |
| 6 | *Made for 2 fs* left `nstxoutcompressed` as it was, and set `nstenergy` twice beside `nst-energy`, which GROMACS refuses | both are doubled (T490) |
| 7 | *Nothing else differs* for windows from two versions of the template, a window with its own mdp, and a system not as far as the first | *not known*, and *so far* (T492) |
| 8 | In compare, a method's second PMF had no method in its name | has it (T493) |
| 9 | Opening a saved plan took methods out of *systems* without saying so | names them (T494) |

One finding stays as it is and is in the backlog: *all four variants of these systems* gives `original+6` its own variant back when you had changed it. The method's pills show it.

**The first one is older than this batch and wider than the review said.** 56 random sequences of builds, failures, stops, deleted files and stages done again went wrong 17 times with the code before the fix: a stage up to npt, or awh, could stay from the topology before. With the fix none of these 56 did, nor any of 160 longer ones (2,478 actions in all; one was flagged by the check itself, because the sequence had deleted the topology, and nothing was run there). To ask this of a system you have built, continue it: if its steps are out of order, its stages are prepared again; if a cluster job already ran there, nothing is touched and the reason is said.

**The acceptance criteria** (section 11 of the spec):

| Criterion | State | Shown by |
|---|---|---|
| *original*, one system: plain TIP3P, no hydrogen masses, no stage over 2 fs, from pdb2gmx to the prepared walkers and windows | met, with the fake tools | `test/build-four.test.ts`; the browser test of the build |
| The four variants of one system build in one go, and their PMFs come together on one graph | met, with the fake tools | `test/one-system.test.ts`; the browser test *one system in four variants* |
| No stage can run at more than 2 fs without hydrogen masses | met **since the review's fixes**; it wasn't before them (below). What you submit yourself is yours (T459) | `test/build-timestep.test.ts`, `test/build-2fs.test.ts`, `test/variant-review.test.ts` |
| Old plans and systems behave as before; the notebook's build is unchanged | met, with the fake tools | the commands of the four methods against those from before 8d, `test/build-four.test.ts`; the frozen plans and `build.json` files |
| Lint, build, Vitest and Playwright pass; no console errors; light and dark at 1024 px | met | the table above, and *Checked* below |

**Not run:** your GROMACS, the cluster, qq and your data. The 2 fs rule was tried on your `10.us.1.mdp` and on lines written for the tests, not on your other mdp files (`pull.mdp`, `hmr_multi.mdp` and the AWH files weren't at hand in this session).

**To know when using it:**

- Only `dt` is read. An mdp without one counts as GROMACS's own 1 fs.
- The check knows the masses from gmx-cypher's own step, so `mass-repartition-factor` in an mdp doesn't count (T470).
- A plan saved from now on is version 4. A gmx-cypher from before 8d refuses it, in words.

## 8. Batch 8 as a whole

| Part | Session | State |
|---|---|---|
| 8a Everything to the Matrix in one go | 7 | done after the other three, on `cypher-batch-8a`: section 10 |
| 8b Windows, one by one | 8 | done, but for **R3 (run longer)**: it waits for your sample 3, what `qq submit` prints in a finished window's folder |
| 8c Change and reproduce | 9 | done |
| 8d The four variants | 10 | done |

**Each part had a review by a reviewer that hadn't written it**: 15, 27 and 11 findings. 15, 27 and 10 of them are fixed, each with a test that failed first.

**Never run here, in any part:** your GROMACS, the cluster, qq and your data, and `hmr.py` on a real topology. What GROMACS 2025.4 from conda-forge was used for is said in each part. Before you rely on it, these are worth trying once on your computer:

1. **The build's check on your own `inputs/`.** Your `pull.mdp`, `hmr_multi.mdp` and AWH files weren't at hand. *files* shows each one's time step by variant, and what would be made for 2 fs.
2. **`original` or `fast` for one short system to the prepared pull**, then `gmx dump -s 8.pull/8.pull.tpr`: `dt` should be 0.002, and a hydrogen of the peptide should have its normal mass of 1.008.
3. **`hmr` for the same system**: `dt` 0.004, and heavier hydrogens.
4. **One window rerun and one submission from the page**, before a whole set.

**Still open:** the samples above, and the backlog in [`roadmap.md`](roadmap.md) (*Batch 8b*, *8c*, *8d*).

## 9. Steps to merge

**Done since:** gmx-cypher's main branch has batch 8b to 8d at `3e232d0`, and the-matrix pins it there (`b36882d`). What follows is as it was written before that, on 2026-12-24.

**How it stands.**

- `cypher-batch-8` starts from gmx-cypher's main branch, `claude/quirky-cray-q845sa`, with batch 7 merged (`acea79f`).
- The main branch has one commit since, `1c39f8c`, which changes a test for the Matrix's batch 4b. A trial merge in a clone had **no conflict**.
- the-matrix's `main` moved from `c6f3f92` to `bb76779` while batch 8 was written: the Matrix's feature batches 4b and 4c. It pins gmx-cypher at `1c39f8c`.
- **Beside that newer Matrix gmx-cypher didn't build**, its main branch included: the Matrix's reader takes a PMF's errors since 4c (T487). `4d97b3b` puts that right, so the-matrix's `main` needs this merge to have a gmx-cypher that builds.
- **Batch 8a (session 7) isn't on GitHub**, so it isn't part of this.
- Nothing is deployed by a push, as in batch 7.

**The steps.**

| # | Step | What it changes |
|---|---|---|
| 1 | Push `cypher-batch-8` | that branch on GitHub; nothing else |
| 2 | Open a pull request from `cypher-batch-8` into `claude/quirky-cray-q845sa` and merge it with a **merge commit**, not squashed: the report, the roadmap and the decisions name commits by their hash | gmx-cypher's main branch gets batch 8 |
| 3 | In the-matrix, get its newest `main` and that merge, and test them (the first three commands below) | your copy only |
| 4 | Commit the new pin in the-matrix | one line: the pin goes from `1c39f8c` to the merge commit |
| 5 | Push the-matrix's `main` | whoever pulls it and runs `git submodule update` gets batch 8 |

For steps 3 to 5, in the-matrix's folder:

```bash
git switch main && git pull && git submodule update --init cypher
```

```bash
cd cypher && git fetch origin && git switch claude/quirky-cray-q845sa && git pull
```

```bash
npm ci && npm test && npm run build
```

```bash
cd .. && git add cypher && git commit -m "Pin gmx-cypher at batch 8"
```

```bash
git push origin main
```

If another session has work open in `matrix/`, do steps 3 to 5 in a clone of its own, so its branch isn't switched.

## 10. Batch 8a

Session 7, done after 8b to 8d. The spec is [`batch-8a.md`](batch-8a.md); the plan, trials and answers are in [`batch-8a-phase0.md`](batch-8a-phase0.md); the decisions start at T495.

### Items

| Item | Status | Commit | Code lines (src, server) | Planned | Test lines (test, e2e) | Decisions |
|---|---|---|---|---|---|---|
| Phase 0 | done; answered on 2026-12-24 | `42a3f3f`, `4d547f7` | 0 | – | 0 | T495–T504 |
| R1 One copy of every shared rule | done | `9062df4` | +139 −417 | +90 −420 | +800 −276 | T505–T507 |
| R2 Figures | done | `31510ee`, `7d0f357` | +64 −89 | +60 −70 | +76 −79 | T508–T511 |
| R3 A result as a set | done | `2533139`, `1d2a6df` | +606 −87 | +480 −30 | +447 −7 | T512–T520 |
| R4 Many at once | done | `6cb6691` | +186 −26 | +150 | +118 −14 | T521–T524 |
| The vault's PMFs in compare | done | `961ba97` | +74 −30 | +60, at most 80 | +65 −1 | T525, T526 |
| The fresh-context review and its fixes, README, this report | done | `a155324`, `c5c0541`, `21ddfc9` | +41 −25 | – | +122 −8 | T527–T531 |

R3 is 26 % over its plan and R4 24 %: both dialogs show more than planned, the mdp files you can tick and the reason beside each PMF. In `src/core/` and `src/lib/` together the batch deletes more than it adds: +295 −462. The whole batch: code +1038 −602, tests +1596 −353. After its last commit: Vitest 2211 passed, 1 skipped; Playwright 41.

### The acceptance criteria

| Criterion (section 10 of the spec) | State | Shown by |
|---|---|---|
| An umbrella PMF with its band, histograms, marks and every window's mdp: one send, one attach | met, with the fake gmx's results | `test/fe-set.test.ts`, *an umbrella result*; attached in the Matrix's own page too |
| The same system's AWH and umbrella PMFs: the same curves, numbers and marks in both apps | met | `test/fe-set.test.ts`, *the same system in both apps*: the Matrix's tiles and hatched stretches beside the card's numbers and the page's marks |
| No second copy of a rule the Matrix has | met | `test/core.test.ts`, which lists the names |
| A PDF of a WHAM result shows its band, marks and histograms as the page does | met | *Page and figure*, below |
| Several systems' PMFs in one send, each to its own row and column | met | `test/fe-set.test.ts`, *three systems*; `e2e/free-energy.spec.ts`, *send PMFs* |
| Nothing in a vault names your user, host or folders, but an xvg's header | met | `test/fe-set.test.ts`, *no file but the xvg headers* |
| Lint, build, Vitest, Playwright; no console errors; light and dark at 1024 px | met | the full runs; each dialog looked at in both |

### Page and figure (R2)

Each chart was exported as SVG from its page and the two were looked at side by side: all of them light and 820 px wide, the WHAM and RDF results also dark, in print, and 85 mm wide.

![A WHAM result's page and its figure](img/batch-8/r2-wham-page-and-figure-light.png)

| Chart | The figure shows | What differs from the page |
|---|---|---|
| WHAM: profile | curve, bootstrap band, marked stretches with their words, ticks and light lines, the histograms under it on one x axis | the histograms' colours have no key; their own figure has one |
| WHAM: histograms | curves, marked stretches, ticks | a legend line per window, up to 16, where the page has a bar of the colours |
| AWH, multiwalker: PMF over time | curves, ticks | the same legend instead of the bar |
| RDF, one or two selections; RMSF | curves, marked peaks, g = 1 | a peak's label is its height, with its x in the legend; the page writes x |
| Gyration, H-bonds | curves, dashes, ticks | nothing |
| Compare: a card's PMF or RDF | curve, marked stretches, ticks, the shared range | a dashed line at 0 where 0 is in the range; a card on the page has none |
| Compare: one graph | curves, dashes, marked stretches, ticks, the correction, zero and ranges in words | nothing |
| Compare: interaction matrix | cells and colours, as before this batch | the column names stand level |

In all of them the letters are the Matrix's font, the y range has 8 % of room above and below (6 % on the page), and every curve of a result page is exported, also one hidden there. In the print theme two curves whose colours give the same grey look alike, as before this batch.

The ticks suit the figure's size, by the page's rule, so a figure can have another step than the page; a step set in settings is kept (T511, the user's answer after seeing both at 85 mm).

### One PMF as a set (R3)

*send to vault* on an AWH, a multiwalker AWH or a WHAM result now makes one folder in the project's `_inbox/`, and the Matrix attaches it whole: the PMF, WHAM's error and histograms, the mdp files, and a `set.json` with the windows or walkers, the method, the temperature, the GROMACS version and the notes.

![The send dialog of an umbrella PMF](img/batch-8/r3-send-umbrella-light.png)

![The send dialog of a system found on disk](img/batch-8/r3-send-found-dark.png)

- **Until now** a WHAM result sent its histograms alone, and an AWH result its PMF alone. The other results are sent as before.
- **Which mdp goes along** is said in the set: the one the build recorded, by its SHA-256 (T512); else the plan's, where each of its settings is as in the run input; else what grompp made of it, without the lines that name you.
- **Three files at most name a folder of yours**, the xvg files, in the header gmx writes. An mdp that names your user, host or a folder stays here, and the dialog names its line.
- **A system found on disk** offers the `.mdp` files beside its run inputs. Those with every setting as in the run input are ticked; at the others it says what differs.
- **Two sequences written in another case are one row:** the folder's `hhhhhhhh` lands in the Matrix's row HHHHHHHH.

**Where the spec and the code disagree:** the spec says that the build doesn't record the SHA-256 of a walker's mdp. Since batch 8c it does, so the recorded one is looked for first, and the comparison of settings is for systems built before that.

**Tried in the Matrix's own page** (built from `b36882d`, in Chromium, on a copy of a test vault): an umbrella set of 13 files and a multiwalker set of 3 were listed in *Untracked files*, planned, and attached as runs 2 and 3 of one cell, with the error band and the histograms, without an error in the console.

**Not run:** a real `gmx`, your vault, your systems. The PMFs in these trials are the fake gmx's.

### Many at once (R4)

*send PMFs…* stands beside *check N systems* in the overview, and *send all methods…* on a free-energy card. Both open one table before anything is written: the newest PMF of each method, what its set holds, its row, column and run in the Matrix, and whether it is there already.

![Four systems, one of them without a PMF yet](img/batch-8/r4-send-many-light.png)

- **Unticked at the start:** a PMF the project has already, one older than its windows, and one of which a set waits in the inbox. You can tick them.
- **Two methods of one system** get two runs of one cell, by the Matrix's own planner, in the table's order. Attached in another order they get other run numbers; the page says so afterwards.
- **A system built here is named in capitals** (T524), as the mock-ups had it: its folder `hhhhhhhh` becomes the row HHHHHHHH, also when that row is new.
- **The lengths of the runs** aren't in the table: they need a `gmx dump` of every run input. They are read when each set is sent.

### The vault's PMFs in compare

Compare's *add from → vault* lists every PMF of the vault beside its RDFs, with its method, its temperature and ± σ where it has an error. A chosen one is drawn beside your jobs' PMFs, on one graph too.

![An umbrella PMF of this gmx-cypher, the same one from the vault, and a multiwalker one](img/batch-8/vault-pmf-one-graph-light.png)

- **The same PMF gives the same numbers** from its job and from the vault. At first it didn't: the Matrix keeps four decimals of a point, so one point at the end of the shared range fell out and the minimum moved by 0.04 kJ/mol. Compare now reads the points as the file has them (T525).
- **The band** is the error the Matrix has, in the figures, the HTML page and, as a column of its own, in the CSV. A difference and a formula have none (T526).
- **A WHAM job of this gmx-cypher has no band in compare**, as before; its result page has it. That is in the backlog.
- **No marks:** the vault doesn't say where windows overlap too little.

### The fresh-context review

A reviewer that hadn't written the code read the whole batch and tried what looked wrong. It ran the code from before the batch beside this one on 1,500 random inputs and 1,500 random charts, and found no other number. It found 13 defects:

| # | Found | Now |
|---|---|---|
| 1 | The HTML page of compare drew a vault PMF's error band on other points than the page does: shifted by the points left out below 0.25 nm | the graph's own band goes along; none for a formula or a difference |
| 2 | A note of a set could name a folder of yours, as the value of an mdp setting that had changed | that value is left out (T528) |
| 3 | *send PMFs*: after one failed, the run numbers shown still counted it | they count the sets that went |
| 4 | A WHAM record from before 8b R5, without a window, gave the later windows the start frames and mdp names of their neighbours | each by its folder (T529) |
| 5 | After a stage was done again, the older PMF's set had grompp's mdout, although the system kept the mdp that ran | the mdp that ran (T530) |
| 6 | *cancel* while a set was being sent closed the dialog, and the set was sent all the same | the dialog stays until it is sent; the same in the dialog of the other results |
| 7 | A walker in a folder that isn't a number: an error, or a set without walkers and without a word | the one walker, and a note (T531) |
| 8 | A vault PMF whose file goes from large x to small could not be drawn with others | drawn from the smallest x |
| 9 | The words named a band where a formula or a difference draws none | named only where it is drawn |
| 10 | `~name/…` and `//…` weren't seen as folders of yours in an mdp | they are (T528) |
| 11 | Two requests at once with one preview made two sets | one set |
| 12 | The README said that the table of *send PMFs* never starts `gmx dump` | it does for a record without its temperature, and says so |
| 13 | A project's `_inbox` that is a link is followed, so a send writes where it points | refused, with why (T532, your answer); single sends had always followed it |

Found while closing: *send all to vault* on results rerun together sent a PMF as a lone file. It now lists it with where to send it (T527).

### What changes for you

- *send to vault* on a WHAM, AWH or multiwalker result opens the new dialog and makes one folder, not one file.
- The overview has *send PMFs…*, a free-energy card *send all methods…*, and compare lists the vault's PMFs.
- SVG, PDF and PNG have the page's band, marks and light lines, and ticks that suit their size. A WHAM profile's figure has its histograms under it.
- The words of marked stretches stand 2 to 4 px lower, and a word you typed in your title template before a field that is empty stays (T501, T506).
- A send to a project whose `_inbox` is a link is refused (T532).
- No number changed: `test/numbers.test.ts` compares 636 results with what the code before this batch gave.

### Not run

- A real `gmx`, the cluster, and your own data. All PMFs here come from the test files. Please try one real umbrella and one real multiwalker result: look at the mdp files and the notes in the dialog before sending.
- A vault on another disk or a network folder: the last step renames a folder inside `_inbox/`.

### For the Matrix, not done here

- Its mdp reader takes `d-t` for another key than `dt`, and a line without a value for a setting. gmx-cypher corrects the text before it reads (T503).
- For walkers made longer with `convert-tpr`, its setup line would show the mdp's length beside the members' own.

### Steps to merge

Nothing of this batch is pushed. `cypher-batch-8a` starts at `3e232d0`, which is gmx-cypher's main branch now, so there is nothing to merge into it first. `matrix/` has no change.

| # | Step | What it changes |
|---|---|---|
| 1 | Push `cypher-batch-8a` | that branch on GitHub; nothing else |
| 2 | Merge it into `claude/quirky-cray-q845sa` with a **merge commit**, not squashed: this report and the decisions name commits by their hash | gmx-cypher's main branch gets batch 8a |
| 3 | In the-matrix, set the pin to that merge and test both together | your copy only |
| 4 | Commit the pin and push the-matrix's `main` | one line: the pin goes from `3e232d0` to the merge commit |

I can do all four when you say so. To do steps 3 and 4 yourself, in the-matrix's folder after step 2:

```bash
git switch main && git pull && git submodule update --init cypher
```

```bash
cd cypher && git fetch origin && git switch claude/quirky-cray-q845sa && git pull
```

```bash
npm ci && npm test && npm run build
```

```bash
cd .. && git add cypher && git commit -m "Pin gmx-cypher at batch 8a"
```

```bash
git push origin main
```
