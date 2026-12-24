# Task: gmx-cypher batch 8b — rerun, extend, add or remove one umbrella window (session 8 of 11)

**gmx-cypher** (`cypher/`) prepares a system's umbrella windows, gives each its qq script, and reads their PMF with gmx wham. Today the windows can only be set before they run. **This session makes each window something I can work with after it ran:** run a single one again, run it longer, add one where the overlap is low, or take one out, without touching the others, and make the PMF again from the windows I choose.

| # | Request | Kind | Section |
|---|---|---|---|
| R1 | A window's number never changes | format | 4 |
| R2 | Rerun one window | builder | 5 |
| R3 | Run one window longer | builder | 6 |
| R4 | Add a window, take one out | builder | 7 |
| R5 | WHAM again, from the windows I choose | analysis | 8 |

Take your time with each request. A small, correct, tested change is worth more than a fast one: a mistake here can cost me weeks of cluster time, or give me a wrong PMF. Where this spec says **verified**, it was read in the code of batch 7a, in GROMACS's own source, or run with the repository's fakes. Where this spec and the code disagree, the code wins; tell me when that happens.

---

## The sessions

This work is split into eleven sessions, each a fresh Claude Code session with its own prompt and its own stops. This is **session 8**. Don't start another session's work, even when it looks small; write what you find for it into the hand-over.

| # | Where | What |
|---|---|---|
| 1 | `cypher/`, branch `cypher-batch-7` | Batch 7b: a guard for windows that already ran; charts (R3, R4) |
| 2 | the same branch | Batch 7c, first half: free-energy methods side by side (R5) |
| 3 | the same branch | Batch 7c, second half: the interaction matrix (R6); what batch 7 left open; batch 7 closed |
| 4 | `matrix/`, branch `feature-batch-4` | Matrix 4a: charts and figures as gmx-cypher now draws them |
| 5 | the same branch | Matrix 4b: free-energy methods (AWH, multiwalker, umbrella, any other), stored and compared |
| 6 | the same branch | Matrix 4c: histograms under the plot, insufficient sampling, the setup with its whole mdp files |
| 7 | `cypher/`, branch `cypher-batch-8` | Batch 8a: gmx-cypher sends all of this to the Matrix in one go |
| 8 | the same branch | Batch 8b: rerun, extend, add or remove one umbrella window after it ran |
| 9 | the same branch | Batch 8c: change, reproduce and rerun anything else that finished |
| 10 | the same branch | Batch 8d: the four variants (original, fast water, hmr, hmr + fast water) as templates |
| 11 | both | Graphs, second round |

---

## 0. How to work on this task

### 0.1 Repository

- The git root is **the-matrix**: `cypher/` (gmx-cypher, a submodule) beside `matrix/` (the Matrix). **Paths in this prompt are relative to `cypher/`**, unless they start with `matrix/`.
- **`matrix/` is read-only in this session.** `npm test` runs `scripts/matrix-pinned.mjs` first; it needs a git checkout with nothing uncommitted under `matrix/`. Keep it passing at every commit.
- Continue on the branch **`cypher-batch-8`**, from where session 7 ended. (If I run this session before session 7: a new branch of that name from the main branch with batch 7 merged. Nothing here needs the new Matrix.) Record the hashes.
- Playwright: the repository pins `@playwright/test` 1.56.1, whose Chromium your container may not have; then use a scratch config outside the repository that sets `executablePath`.

### 0.2 Documents (in `docs/`)

- Save this spec as `batch-8b.md`; add **Batch 8b** to `roadmap.md` with the checklist in section 11; keep the backlogs.
- Continue `decisions.md` from the next free **T** number, one line of rationale each. T250 (a window's number is its place by centre) is replaced by this session's decision; say so there.
- Save the Phase 0 report as `batch-8b-phase0.md`, and extend `batch-8-report.md` (or start it).

### 0.3 Start: check, then plan, then STOP

Scratch scripts are fine, outside the repository. Commit only the Phase 0 documents and small screenshots in `docs/img/batch-8/`.

1. **Baseline.** Run lint, build, Vitest and Playwright, and record the numbers. If anything fails, stop and tell me.
2. **Check section 3 against the code as it is now,** claim by claim, with files and lines. Run again what this spec says was run.
3. **For each request:** what the code does today, the smallest change with every file you will touch, a budget in lines, **writes** (every new place on disk) and **programs** (every new program or argument), tests by name, risks.
4. **Mock-ups** as the roadmap lists them, in light and dark, at 1280 and 1024 px.
5. **Ask me for the samples of section 10,** and build no fake without real text.
6. **Questions:** one numbered list, starting from section 9, each with options and your recommendation.

**Then STOP and wait for my answers.** No code before that.

### 0.4 One roadmap item at a time

1. Re-read the item here, the decisions it names and `design-contract.md`. If the code no longer matches, stop and ask.
2. **Write the tests first,** and check that they fail for the right reason.
3. Make the smallest change that makes them pass; extend what exists before adding anything.
4. **Review your own diff:** simplify, delete what became dead, match the names around it.
5. Run lint, build and Vitest; Playwright for anything that changes a screen.
6. **Do the item's manual checks in Chromium,** in light and dark, at 1280 and 1024 px, watching the console. What you can't run (a real `gmx`, the cluster, my data) is **not run**, and you list it for me. Never report a check as passed unless you ran it.
7. Update `roadmap.md`, `decisions.md` (one line of rationale each), and `design-contract.md` with `src/core/contract.ts` where a rule changes.
8. Commit: one commit per item, its ID first. Every commit passes lint, build and tests on its own (check it out in a scratch worktree). Stage files by name. Don't amend, rebase or force-push; don't push unless I ask. Never commit my data, or a sample with my name or paths, without asking.
9. Give me 3–5 lines: what changed, lines added and removed, tests added, what was checked and what was not run.

**At the end of each phase, stop and wait for my go-ahead.**

### 0.5 When to stop and ask

Ask instead of guessing, with options and your recommendation, when:
- a request has more than one reasonable behaviour or look;
- a change would alter a number I may already have used (a PMF's minimum or area, an overlap, a peak), a stored record, a saved view or plan, an existing file name or address, or how an old file is read;
- gmx-cypher would start a program it doesn't start today, or with arguments that aren't fixed in code; or would write, move or delete anywhere new;
- a chart on the page and its export would stop matching;
- an item would pass its budget by more than about 50 %, or you want a new dependency;
- a parser, a fake or a test needs real output you don't have.

Batch the questions. Don't ask what the code, the documents or this prompt already settle.

---

## 1. Principles

- **A run and the run input it ran with never come apart.** Whatever I press, a folder's `9.us.tpr`, `9.us.mdp`, trajectory and pull files belong to one run.
- **Nothing is deleted.** What is replaced or taken out is moved inside the system's folder, with a line that says why, as `9.us/failed/` does today.
- **Only the window I choose.** No other window's files change, by SHA-256 or by time.
- **gmx-cypher doesn't kill jobs.** A window whose job is queued or running can't be changed; it says which job, and what I can do. **An old answer from qq isn't good enough:** right before anything is moved, qq is read again with the cluster tab's own command (`qq jobs -e`), and a window whose folder holds qq's files of a job that hasn't ended counts as running.
- **Minimal code.** `planSystem`'s window steps, `rebuild`, `linkIn`, the writing rule and the build record exist; an action on one window runs those steps for that window.

---

## 2. Scope limits

- Umbrella windows only. **A single walker can't be rerun, added or removed after the run:** the walkers share one bias (`awh-share-multisim`), so each one's data depends on all the others. Say so on the page where I would look for it. Other stages are session 9.
- No replica exchange, no automatic choice of windows, no submitting beyond today's *submit them for me*.
- `matrix/` stays unchanged.

---

## 3. What was verified for this spec

| Claim | Found |
|---|---|
| A window has a number | **Only a place.** Window n is the n-th by centre, in the planner, the server, the scripts, the summary, progress, the cluster tab and WHAM's offer. One added in the middle renumbers all after it. Since session 1 a build stops instead of doing that to windows that ran. |
| Who counts by place | `windowsInOrder` in `src/lib/build/windows.ts` and every caller: `steps.ts` (folders, labels, `{uN}`), `text.ts` (`windowFrames`), `server/build-run.ts` (the record's windows, the rebuild, the `us-mdp` text, grompp's reference), `server/build-report.ts`, `qq.ts` (script names), `jobs.ts` (a cluster job's window, from its folder's number), `windows.ts`'s own rows and words, `Windows.tsx`, `Summary.tsx`. The overview and WHAM's offer take **every numbered folder on disk**, also one the plan no longer has. |
| What a rerun meets on the cluster | A window's qq script runs `mdrun -deffnm 9.us -cpi 9.us.cpt …` and **stops being resubmitted as soon as `9.us.gro` exists** (`src/lib/build/qq.ts`). qq refuses a folder that holds another job's runtime files. So a rerun needs a clean folder, and a longer run needs the finished `9.us.gro` out of the way, or the job ends at once with nothing done. |
| Going back to an old value | **Not noticed.** Steps are matched by number and label against everything ever done, so a centre changed from 0.8 to 0.9 and back runs nothing the third time: the files stay at 0.9, `build.json` says 0.8. Reproduced. |
| Running longer | `gmx convert-tpr` takes `-extend <ps>`, `-until <ps>` or `-nsteps` and writes a new run input (GROMACS's source, 2025.4). gmx-cypher doesn't start it today: it isn't among the build's gmx tools. |
| Changing k | A start frame may stay, but the run is another one: its histogram belongs to the old k. |

---

## 4. R1: A window's number never changes

### Requirements
- Each window in the plan has a number `n` of its own, given once. A new window takes the next number never used in this plan **or this system's folder**. The page lists windows by centre and shows their number; a folder is always `9.us/<n>`.
- The plan's format goes up by one, with versions 1 and 2 read: an old plan's windows get the numbers their places gave them, which is what their folders have. Freeze a version-2 plan and a `build.json` holding one, made with unchanged code, before anything else.
- Every place in section 3 uses the number. The overview and WHAM name a folder the plan doesn't have, "not in the plan", and leave it out unless I tick it.
- Steps are matched by what they do, not by their place: adding window 9 runs window 9's steps and nothing else. A value changed back is noticed.

### Tests
- The frozen files; numbers after add, remove, add again; the A → B → A case; session 1's guard cases, now carried out properly.

---

## 5. R2: Rerun one window

### Requirements
- On each window, in progress, the summary and the overview: *run again…*. It asks why in one of four ways, since each prepares something else: *as it was* (same start, centre and k) · *from another start frame* (the pull's frame nearest its centre again, or a neighbour's last frame) · *with another k or centre* · *after I changed the mdp template*.
- It shows, before I press: what is moved, what is prepared, the new mdp's differences from the old one, the new predicted overlaps, and the submit line.
- Then the window's folder moves to `9.us/replaced/<n>_<stamp>/`, and the window is prepared and gets its script as in a build. The record says what was replaced, when and why.
- Refused, in words: a window whose job is queued or running at the fresh read of qq; a folder gmx-cypher didn't make. When qq can't be read, nothing is moved unless I say, for that window, that it isn't running.
- Armed on the first press and done on the second, as every action that moves files.

### Tests
- Each of the four, a refused one each, a job submitted since the last read, qq not answering, a link in the way, a failure half-way (the old folder is back, or named), the other windows' files untouched by SHA-256.

---

## 6. R3: Run one window longer

### Requirements
- *run longer…*: how many ns more. It keeps the run: a new run input from `gmx convert-tpr -extend`, the finished `9.us.gro` moved aside with the old run input, `9.us.cpt` kept, and the script submitted again, so mdrun goes on from the checkpoint into the same files. The finished job's own qq files are in that folder too, and qq may refuse it for them: sample 3 decides what has to move or what I do first.
- Refused in words: no checkpoint; a job queued or running; a run input that isn't the one the checkpoint belongs to.
- Several windows at once: all, or those with low overlap or poor sampling.
- The page says that more time narrows the error but doesn't widen a window: low overlap needs a window between, or a smaller k.
- **A new program,** so its exact arguments and `gmx convert-tpr -h` come to me in Phase 0. Whether mdrun appends to its files after `convert-tpr`, what a real folder holds after a finished run, and what qq says to a second submit need *samples 1, 2 and 3*; without them the fake answers nothing it hasn't seen, and this item waits.
- **`9.us.mdp` still holds the old `nsteps` afterwards.** The record keeps each extension with its date, and every length shown or sent to the Matrix comes from the run input.

### Tests
- The arguments; what moves and what stays; the script's end condition with the old `9.us.gro` gone.

---

## 7. R4: Add a window, take one out

### Requirements
- *add a window…*: a centre and a k, with the predicted overlap with both neighbours as I type. **Where overlap is low, it offers one:** the centre between the two (or where both predicted overlaps are equal, for different k), from the sampled histograms when WHAM has run, and says why.
- Its start is the pull's frame nearest its centre, as for every window. If the pull's trajectory is gone, a neighbour's frame, said so.
- *take out…*: the window's folder moves to `9.us/removed/<n>_<stamp>/`, and its number isn't used again. Or *leave it out of WHAM only*, which moves nothing. *put back* undoes either.
- The plan in `build.json` follows; a saved build plan doesn't change.

### Tests
- Add between two finished windows; add at both ends; take out the first, the last and a middle one; put back; the summary, the cluster tab, the overview and WHAM's offer after each.

---

## 8. R5: WHAM again

### Requirements
- After any of these, the summary says that the PMF is older than its windows (which changed, and when), and offers *WHAM in set-up* with the windows as they are now, those that haven't finished named and left out.
- **Compare the two profiles,** before and after, in compare's one graph, in one press. The old result stays.
- The record lists the windows WHAM used by number, centre, k and run input SHA-256, so a profile can always be traced to its runs.

### Tests
- A rerun window, an added one, one taken out, one still running.

---

## 9. Decisions to put to me in Phase 0

1. **Where the actions sit.** *Recommendation: a menu on each window in the summary and progress; the overview links there.*
2. **A rerun from a neighbour's last frame** starts better equilibrated, but the windows are then no longer independent starts. *Recommendation: offered, with that sentence.*
3. **Equilibration of a new or rerun window.** My template starts production from the frame (T235). *Recommendation: as my template says, and WHAM's* `-b` *is suggested per result, not changed.*
4. **Running longer:** `-extend` with the same files, or a second part in new files (`-noappend`). *Recommendation: the same files, if the sample shows that it appends.*
5. **How many replaced runs to keep.** *Recommendation: all. The page shows their size, and I delete them myself.*

---

## 10. Samples I'll send

1. `ls -la` of a finished window's folder on the cluster, with qq's runtime files, and the last 60 lines of its `9.us.log`.
2. The same after one manual `gmx convert-tpr -extend` and a restart, and `gmx convert-tpr -h` of my GROMACS.
3. What `qq submit` prints in a folder that holds an earlier job's files.

---

## 11. Roadmap

- [ ] Phase 0: baseline; section 3 confirmed; the numbers' migration; mock-ups (a window's menu, *run again*, *add a window* with its overlaps); questions answered
- [ ] R1a Frozen files · R1b The plan's new format, the number everywhere · R1c Steps matched by what they do — **stop**
- [ ] R2 Run again · R4 Add, take out, put back — **stop**
- [ ] R3 Run longer (needs samples 1 to 3) · R5 WHAM again — **stop**
- [ ] README (*Umbrella windows*, *Where files go*, *Safety*: what may now be moved), the contract's words, a fresh-context review told to look first for a run beside a run input that isn't its own, the report extended — **stop**

---

## 12. Acceptance criteria

- With eight finished windows I rerun window 5 with another k, add one at 0.9 nm and take out window 8. The other six windows' files are the same by SHA-256, every folder holds one run with its own run input, and WHAM uses exactly the windows I chose.
- Old plans, drafts and built systems open, and their windows keep their folders.
- A window that is running, or was submitted a minute ago, can't be changed from the page.
- A finished window runs 100 ns longer into its own files, and its new length is shown everywhere; or the item says which sample it waits for.
- Every replaced or removed run can be found, with why.
- Lint, build, Vitest and Playwright pass; no console errors; light and dark at 1024 px.
