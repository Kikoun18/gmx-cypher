# Task: gmx-cypher batch 8c — change, reproduce and rerun anything that finished (session 9 of 11)

**gmx-cypher** (`cypher/`) builds my systems and runs their analyses. Once something is finished it is hard to change: a finished system can only be *continued*, and *continue* doesn't notice most changes. **This session makes finished work something I can go back to:** see exactly what made it, change one thing and rerun only what depends on it, make the same system again, and find the analyses that are out of date.

| # | Request | Kind | Section |
|---|---|---|---|
| R1 | A build remembers what each step was made from | builder | 4 |
| R2 | *What would change*: a plan against a built system, before anything runs | builder | 5 |
| R3 | Change a finished system, or build the change beside it | builder | 6 |
| R4 | Reproduce a system | builder | 7 |
| R5 | Analyses: out of date, and run again | analysis | 8 |

Take your time with each request. A small, correct, tested change is worth more than a fast one. Where this spec says **verified**, it was read in the code of batch 7a or run with the repository's fakes. Session 8 has changed how steps are matched. Where this spec and the code disagree, the code wins; tell me when that happens.

---

## The sessions

This work is split into eleven sessions, each a fresh Claude Code session with its own prompt and its own stops. This is **session 9**. Don't start another session's work, even when it looks small; write what you find for it into the hand-over.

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
- Continue on the branch **`cypher-batch-8`**, from where session 8 ended. Record the hashes.
- Playwright: the repository pins `@playwright/test` 1.56.1, whose Chromium your container may not have; then use a scratch config outside the repository that sets `executablePath`.

### 0.2 Documents (in `docs/`)

- Save this spec as `batch-8c.md`; add **Batch 8c** to `roadmap.md` with the checklist in section 10; keep the backlogs.
- Continue `decisions.md` from the next free **T** number, one line of rationale each.
- Save the Phase 0 report as `batch-8c-phase0.md`, and extend `batch-8-report.md`.

### 0.3 Start: check, then plan, then STOP

Scratch scripts are fine, outside the repository. Commit only the Phase 0 documents and small screenshots in `docs/img/batch-8/`.

1. **Baseline.** Run lint, build, Vitest and Playwright, and record the numbers. If anything fails, stop and tell me.
2. **Check section 3 against the code as it is now,** claim by claim, with files and lines. Run again what this spec says was run.
3. **For each request:** what the code does today, the smallest change with every file you will touch, a budget in lines, **writes** (every new place on disk) and **programs** (every new program or argument), tests by name, risks.
4. **Mock-ups** as the roadmap lists them, in light and dark, at 1280 and 1024 px.
5. **The record's new fields,** and how each older record reads.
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

- **`build.json` tells the truth:** what it says a system was made with is what it was made with.
- **Results that exist are never overwritten.** What a change replaces is moved to `replaced/` inside the system's folder, with why; the default for a system with results is to build the change beside it.
- **Say it before doing it.** Every rerun shows first what stays, what runs again, and what is set aside.
- **Minimal code.** `planSystem` already gives every step with its arguments, answers and files, and the build record already keeps each step's arguments; compare those.

---

## 2. Scope limits

- Umbrella windows have their own actions (session 8). The four variants are session 10.
- No undo; no deleting; no killing or submitting beyond today's setting.
- `matrix/` stays unchanged.

---

## 3. What was verified for this spec

| Claim | Found |
|---|---|
| *continue* reruns what I changed | **Mostly not. Reproduced with the repository's fakes** on a finished system: `salt` 0.15 → 0.30 reran 0 steps, and `build.json` then said 0.3 with the ions still 30 and 30; `eq_nvt.mdp` → `eq_nvt2.mdp` reran 0 steps, and `build.json` named the new file; every walker's distance + 0.1 nm reran 0 steps. A changed box does rerun, because the box is written in that step's label. |
| Why | Steps were matched by number and label (`resumeAt`, `src/lib/build/retry.ts`), and the record's `plan` was replaced by the new plan. Arguments, answers and input files were not compared. Session 8 changed the matching for the windows; check what is left. |
| The record knows the inputs | **No.** `files` has the SHA-256 of every file a build wrote or replaced. Of the files it only read (your mdp files in `inputs/`, the force field, the saccharide's `.gro` and `.itp`) it keeps the names. If I edit an mdp file, nothing can tell. |
| What I can do with a finished system | *continue*, *skip* or *repeat* when building again. *Resume* and *rebuild* are for failed or cancelled ones only. No action on one stage. |
| An added walker | Its steps run, but the walkers' script in `scripts/` is kept, so its `-multidir` list still names only the old walkers. |
| Analyses | A finished job has *open in set-up*, *compare with…* and a run diff. Its record keeps each input's path, size, time and, but for trajectories, its SHA-256. Nothing says that an input has changed since. |

---

## 4. R1: What each step was made from

### Requirements
- The record keeps, for each step, the SHA-256 of every file it read, those in the base folder included (an mdp file and the files it includes; the force field as one hash of its folder's files, taken once per build).
- It also keeps the **text of each mdp file used**, in the system's own folder, so I can still read it after I change the original. Where, and under which names, is question 1.
- `plan` in the record is the plan the steps really ran with. A step that ran under an older plan says so.
- Older records read as they are: what they don't know is "not recorded", never guessed.

### Tests
- An edited mdp file, an edited `#include`, a touched but equal file (the same); a record from before this session.

---

## 5. R2: What would change

### Requirements
- For any system gmx-cypher built, *compare with the plan*: each difference in words ("salt 0.15 → 0.30 M · `eq_nvt.mdp` edited since · 5 → 6 walkers"), the first step it touches, and everything after it that would run again, stage by stage, with the results that would be set aside and, for cluster stages, how long they ran.
- It writes and runs nothing. The overview gets the same in one word per system: *as the plan*, *differs*, *not known*.

### Tests
- The three cases of section 3, a changed box, a changed answer for one sequence, a changed qq profile (nothing to rerun), a changed name of the plan (nothing).

---

## 6. R3: Change it, or build it beside

### Requirements
- From R2, two ways on: **build beside** (default when there are results): a new repeat or a name I give, with the change; or **change here**: from the first touched step on, with the stages it replaces moved to `replaced/<stage>_<stamp>/` first, armed and then confirmed.
- One stage again without any change ("nvt again") is the same path.
- A changed list of walkers makes a new walkers' script; the old one is kept beside it.
- A stage whose job is queued or running is refused, in words, by a fresh read of qq as in session 8.
- **Run a stage longer** (awh, the pull, the walkers together), if session 8's R3 was built: the same way.

### Tests
- Each way, a failure half-way, everything before the first touched step unchanged by SHA-256.

---

## 7. R4: Reproduce a system

### Requirements
- *build it again exactly*: a new repeat from the system's own record, with a check first: which inputs are the same as then, which changed, which are gone. Changed inputs can be taken from the kept copies (R1), if I say so.
- **A file that says how it was made:** *export how it was built* writes one readable text for a system: the versions (gmx, python, gromologist where known), every command with its answers in order, every value worked out on the way (ions, frames), each input's SHA-256. For a paper's methods section or a colleague. Question 3 decides whether it is also a script that runs.

### Tests
- An exact repeat of the fixture system: the same arguments, step for step; an input gone; the export read back against the record.

---

## 8. R5: Analyses, out of date and run again

### Requirements
- A result whose input changed since (size and time, then SHA-256 where the record has one) says so in the list and on its page: "out of date: its trajectory is newer, 41 GB → 96 GB". The same for a PMF whose windows or walkers were rerun or ran longer.
- *run again* opens set-up with the same command, groups and options on the inputs as they are now; several out-of-date results go to one batch. The old results stay, and *compare* shows old and new.
- A filter *out of date* in results.
- Reading sizes and times of many files must not slow the list down: what is on screen first, the rest in the background, at most a few hundred files a second. The filter says how many it has checked so far.

### Tests
- A longer trajectory, a touched one, a moved one (the same by SHA-256, as the run diff has it), one that is gone; 2,000 jobs in the list.

---

## 9. Decisions to put to me in Phase 0

1. **Where the mdp copies go** (a new place gmx-cypher writes). *Recommendation:* `<system>/inputs/<name>`*, once per different text; an edited one gets the next free name.*
2. **The default for a finished system.** *Recommendation: build beside. Changing in place always takes the second press.*
3. **The exported file.** (a) A readable text. (b) A bash script that runs. (c) Both in one: a script with its explanations as comments. *Recommendation: (a) first; a script that runs would be a promise I can't test without your tools.*
4. **Hashing the force field** once per build. *Recommendation: yes; it is a few hundred small files. Measure it.*
5. **Out of date** for results from before this session. *Recommendation: by size and time only, said so.*

---

## 10. Roadmap

- [ ] Phase 0: baseline; section 3 confirmed after session 8; the record's new fields and how old records read; mock-ups (*what would change*, *change it*); questions answered
- [ ] R1 What each step was made from · R2 What would change — **stop**
- [ ] R3 Change it, or beside · R4 Reproduce — **stop**
- [ ] R5 Analyses
- [ ] README, contract, a fresh-context review told to look first for a record that says something other than what ran, the report extended — **stop**

---

## 11. Acceptance criteria

- I change the salt of a finished system: gmx-cypher says what that touches, builds it beside by default, and both records are true.
- I edit `eq_nvt.mdp`: every system built with the old one can be found, and the old text can still be read.
- A system can be built again exactly, and its making exported as a text I could give a colleague.
- Out-of-date analyses are marked, and run again in one batch.
- Nothing finished was overwritten: every replaced file is in `replaced/`.
- Lint, build, Vitest and Playwright pass; no console errors; light and dark at 1024 px.
