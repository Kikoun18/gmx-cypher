# Task: gmx-cypher batch 7c, second half — the interaction matrix, and batch 7 closed (session 3 of 11)

**gmx-cypher** (`cypher/`) runs my GROMACS analyses, compares them and builds my peptide × saccharide systems. **This session finishes batch 7:** R6 (the interaction matrix and fingerprints), then what sessions 1 and 2 and batch 7a left open, then the batch's closing work. After it, batch 7 has nothing left that isn't written down with a reason.

The spec, the plan and my answers are in the repository, and they decide:
- the spec: `docs/batch-7.md`, sections 13, 14 and 16 (criterion E);
- the plan: `docs/batch-7-phase0.md`, section 6 (R6), and `docs/img/batch-7/mock-r6-matrix-*`;
- my answers: T285–T290 in `docs/decisions.md`, and T294 for the *check*;
- the hand-overs in `docs/batch-7-report.md`.

| # | Request | Kind | Section |
|---|---|---|---|
| R6a | The matrix of references × selections, from the RDFs being compared | compare | 2 |
| R6b | A cell: its atoms ringed in 3D, its RDF, its H-bond occupancy | compare | 2 |
| R6c | Fingerprints: matrices side by side, and their difference | compare | 2 |
| L1–L4 | What batch 7 left open | various | 3 |
| Z | Closing batch 7 | process | 4 |

Take your time with each item. A small, correct, tested change is worth more than a fast one. Where this prompt says **verified**, it was read in the code of 7a or run on it. Where this prompt and the code disagree, the code wins; tell me when that happens.

---

## The sessions

This work is split into eleven sessions, each a fresh Claude Code session with its own prompt and its own stops. This is **session 3**. Don't start another session's work, even when it looks small; write what you find for it into the hand-over.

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
- Continue on the branch **`cypher-batch-7`**, from where session 2 ended. Record the hash you start from, and the-matrix's.
- **Baseline:** the numbers at the end of session 2's report. Playwright: the repository pins `@playwright/test` 1.56.1, whose Chromium your container may not have; then use a scratch config outside the repository that sets `executablePath`.

### 0.2 Documents (in `docs/`)

- Save this prompt as `batch-7c-2.md`.
- Continue `decisions.md` from the next free **T** number, one line of rationale each.
- Finish `batch-7-report.md`.

### 0.3 Start: check, then ask only if something doesn't fit

1. **Baseline.** Run lint, build, Vitest and Playwright, and record the numbers in the report. If anything fails, stop and tell me.
2. **Re-check the plan** against the code as it is now: every file, function and line that `docs/batch-7-phase0.md` section 6 (R6) and sections 2 and 3 below name. Write a short note into the report.
3. My answers for R6 are all given (T285–T290). If the note changes none of them and no number, send it to me and go on. Otherwise ask, and wait.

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

## 1. Samples

- **Sample 5:** one RDF comparison I actually look at (its records), and whether the S file's reference should be `S_Met`. Both fixtures name it `H_Met`, with different atoms (T290 tells them apart).
- **Sample 7:** the last 100 or so lines of an mdrun `.log` from a run that finished and from one that was cut short, with the stage each belongs to.
- If one isn't attached, build what the fixtures allow, mark the rest *waiting for sample N* in the roadmap and the report, and go on. Don't invent a log line.

---

## 2. R6: The interaction matrix

Do R6a, R6b and R6c as `docs/batch-7-phase0.md` section 6 plans them and T285–T290 decide, and:

- **Start from what compare already knows:** `peakOf` and `shellOf` (`src/decypher/parse.ts:44`, `:38`, verified after 7a) give the values, and the RDF charts show the same ones. A cell and its RDF never disagree.
- **A comparison of vault RDFs too.** Compare lists only RDFs from the vault (verified: `server/decypher.ts` refuses anything else), each with its groups when a record is known. A vault RDF without groups still fills its cells; its 3D ring says why it isn't there.
- **The batch a cell offers** (H-bond occupancy) opens in set-up's batch mode with the cell's two groups and the trajectories of the RDFs compared. Nothing runs until I press run. One matrix of 2 × 13 cells is 26 `gmx hbond` runs for each trajectory: say the number of runs before I press.
- A matrix exports like any chart: SVG, PDF, PNG, CSV with every value and its r, and in the HTML page. If the Matrix's figure code can't draw it without a change in `matrix/`, say so, export CSV and HTML now, and put the rest in *For the Matrix*, marked for session 11.

### Tests and manual checks
- Those the plan names. The matrix with the two real RDF records: two rows told apart, 13 columns; a cell opened, its atoms ringed; two matrices and their difference; light and dark, 1024 px.

---

## 3. What batch 7 left open

- **L1. The *check* says how far each trajectory got** (R2b, T294): read the end of each run's `.log`, compare it with the length the run input gives, "9.multiwalker/3: 212 of 250 ns". Needs sample 7. It reads at most the last 64 kB of a log, and only inside the allowed folders.
- **L2. Batch's own preview takes any path template,** so tokens that touch (`{method}{column}`), or more than three in one folder name, can make it match for minutes (the review of 7a, finding 2). Refuse those two in the overview's words (`overviewTemplateProblem`). Batch's templates may still use `**` and leave tokens out, as they do today.
- **L3. The vault copy of a WHAM record drops each window's centre and k** (verified: `portableRecord` in `src/lib/space.ts` keeps only `tpr` and `pull`). They are numbers and name nothing of my machine, so keep them. Copies already in a vault stay as they are; a reader without them says so.
- **L4. `test/vault-read.test.ts` has the Matrix's schema number written into it** (verified: `schema: 4` in lines 35 and 84, and 5 as "newer", with the words "schemas 1–4", in lines 62 and 63). Session 5 raises the schema to 5, and these tests would then fail for no real reason. Write all three from `SCHEMA_VERSION`, which `server/vault.ts` already takes from the Matrix.

L1 to L3 each have a test that fails first; L4 is a change to tests only.

---

## 4. Closing batch 7

1. **README, contract, roadmap:** every 7b and 7c item ticked, or listed with why it isn't done.
2. **A fresh-context review** of sessions 1–3's whole diff against `docs/batch-7.md` section 16 and the contract, by an agent that didn't write it. Each finding is fixed with a test, or recorded.
3. **The final report,** all ten sections of `docs/batch-7.md` section 18. **For the Matrix** is the brief for sessions 4 to 6, so make it exact. For each request: what gmx-cypher shows, what the Matrix can't draw or store today, and the function that could move. Start from section 10 of `docs/batch-7-phase0.md`, and add what sessions 1 and 2 handed over.
4. **Merging.** `cypher-batch-6` was an open pull request when batch 7 began (Kikoun18/gmx-cypher#5), and `cypher-batch-7` sits on top of it. Look at both, then write me the exact steps to bring them to the main branch and to pin the result in the-matrix (`git add cypher`, one commit), with what each step changes. **Don't merge, push or pin until I say so.** Session 4 needs that pin.

---

## 5. Roadmap

Order: the start, R6a, R6b, **stop**, R6c, **stop**, L1–L4, the closing work, **stop**. Add L1–L4 to `docs/roadmap.md` under *7c Phase 5*.

**Not in this session:** distances and lifetimes per cell (T286, backlog); matching rows by position (T288: ask me once I have seen it on sample 5); `matrix/`.

---

## 6. Acceptance criteria

- Criterion E of `docs/batch-7.md` section 16.
- Every item of batch 7 in `docs/roadmap.md` is ticked, or says which sample or decision it waits for.
- L2–L4 done, and L1 done or waiting for its sample.
- The report's *For the Matrix* can be read on its own.
- Lint, build, Vitest and Playwright pass; no console errors; light and dark at 1024 px.
