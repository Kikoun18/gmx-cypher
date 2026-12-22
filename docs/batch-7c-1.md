# Task: gmx-cypher batch 7c, first half — free-energy methods side by side (session 2 of 11)

**gmx-cypher** (`cypher/`) now builds my systems, runs AWH, multiwalker AWH and umbrella sampling for them, and since session 1 draws clear charts. **This session does R5 of batch 7:** a system's AWH, multiwalker and umbrella PMFs on one graph, with corrections, my own formula, bands and integrals. It is also where the rules are decided that the Matrix will use in session 5, so the numbers have to be right here first.

The spec, the plan and my answers are in the repository, and they decide:
- the spec: `docs/batch-7.md`, sections 12, 14 and 16 (criterion D);
- the plan: `docs/batch-7-phase0.md`, section 6 (R5), and `docs/img/batch-7/mock-r5-methods-*`;
- my answers: T279–T284 in `docs/decisions.md` (R5d, the umbrella PMF over time, stays in the backlog: T283);
- session 1's hand-over in `docs/batch-7-report.md`.

| # | Request | Kind | Section |
|---|---|---|---|
| R5a | AWH, multiwalker AWH and WHAM on one graph; the free-energy card | analysis | 3 |
| R5b | Corrections and my formula | analysis | 4 |
| R5c | Bands and integrals | analysis | 5 |

Take your time with each item. A small, correct, tested change is worth more than a fast one. Where this prompt says **verified**, it was read in the code of 7a or run on it. Where this prompt and the code disagree, the code wins; tell me when that happens.

---

## The sessions

This work is split into eleven sessions, each a fresh Claude Code session with its own prompt and its own stops. This is **session 2**. Don't start another session's work, even when it looks small; write what you find for it into the hand-over.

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
- Continue on the branch **`cypher-batch-7`**, from where session 1 ended. Record the hash you start from, and the-matrix's.
- **Baseline:** the numbers at the end of session 1's report. Playwright: the repository pins `@playwright/test` 1.56.1, whose Chromium your container may not have; then use a scratch config outside the repository that sets `executablePath`.

### 0.2 Documents (in `docs/`)

- Save this prompt as `batch-7c-1.md`.
- Continue `decisions.md` from the next free **T** number, one line of rationale each.
- Extend `batch-7-report.md`; don't start a new report.

### 0.3 Start: check, then ask

1. **Baseline.** Run lint, build, Vitest and Playwright, and record the numbers in the report. If anything fails, stop and tell me.
2. **Re-check the plan** against the code as it is now: every file, function and line that `docs/batch-7-phase0.md` section 6 (R5) and section 1 below name. Write a short note (what holds, what moved, what no longer fits) into the report.
3. Send me the note and the questions of section 2 in one message, each with options and your recommendation, and **wait for my answers.** No code before that.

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

## 1. What was checked

| Claim | Found |
|---|---|
| The names R5's plan rests on | **Verified after 7a:** `unlike` and `quantityOf` (`src/core/cards.ts:38`, `:29`), `awhUnits` in the record, `pmfNumbers` (`src/lib/build/pmf.ts:31`), the overview's *PMFs* column with the kinds `awh`, `multiwalker awh` and `wham` (`FoundPmf`, `src/lib/build/overview.ts:16`). `src/lib/correct.ts` doesn't exist yet. |
| The repository has a real pair to compare | **Yes.** `test/fixtures/awh/` and `test/fixtures/wham/` are the same water box and the same distance, one by AWH, one by nine umbrella windows (0.30–0.70 nm). They are short toy runs: good for tests, not for physics. |
| A WHAM profile's minimum can be trusted | **No. This is the most important fact here.** An empty bin isn't a gap: gmx wham writes an ordinary number there (−2.854 in all 10 empty bins of the fixture), and at the ends a bin with one sample swings by several kJ/mol. `pmfNumbers`, which the summary's *PMF · umbrella* shows today, reads the whole profile, and takes its zero from the last 10 % of the points, 8 of which are empty bins here (question 1). |

**Reference values** (computed twice, by gmx-cypher's `pmfNumbers` and by an independent script), at 300 K with +2kT ln r and the tail at zero:

| PMF | Points | Minimum (kJ/mol) | At (nm) | Area (kJ mol⁻¹ nm) |
|---|---|---|---|---|
| WHAM, the whole profile (today's numbers) | 200, 0.257–0.795 nm | −5.760 | 0.2763 | −0.7671 |
| WHAM, between the first and last window's centre (0.30–0.70 nm) | 148 | −2.142 | 0.3006 | −0.0941 |
| AWH at 20 ps | 115, 0.300–0.800 nm | −5.653 | 0.3000 (its first point) | −0.9671 |

WHAM − AWH over their shared range (0.3000–0.7946 nm), aligned by the mean, on AWH's points: RMS 1.578, largest 3.926 kJ/mol at 0.3614 nm. On WHAM's points: 1.769 and 5.453 at 0.3762 nm. With only the umbrella points between the window centres (0.3006–0.6974 nm; question 1, b): 1.571 and 3.712 on AWH's points, 1.693 and 5.216 on WHAM's. **The range and the grid change the number, so every difference names both.** The correction doesn't change it: the same term is added to both.

---

## 2. Questions to settle at the start

1. **Which points count for a PMF's numbers.** (a) The whole profile, as today. (b) For umbrella sampling, the points between the first and last window's centre; the tail that sets the zero comes from those points too. (c) The whole profile without its empty bins. *Recommendation: (b), with the range beside every number ("0.30–0.70 nm, between the windows' centres"). It changes the numbers in the summary's* PMF · umbrella *for systems I have already looked at: show me old and new for the fixture, and say so in the README. AWH's numbers don't change.*
2. **What "zero" means on a graph of several methods.** Each file has its own: AWH's lowest point is 0, WHAM's first bin is 0 (or `-zprof0`), and a correction puts the tail at 0. Drawn as written, the curves sit apart by an amount that means nothing (−5.11 kJ/mol on the fixture pair). (a) As written. (b) Offered: *as written · minimum at 0 · tail at 0, over the shared range · equal at a vertical line I place*, always named in the title or caption. *Recommendation: (b), "tail at 0" when a correction is on, else "minimum at 0"; "as written" one press away.*
3. **Numbers on the shared range.** An area depends on how far each method's coordinate reaches. *Recommendation: the card has a switch,* each on its own range *or* all on the shared range*, and says which.*
4. **Any other method.** I want to be able to put a PMF from something else (metadynamics, for example) beside these. (a) A file dropped into compare can be called a PMF, with a name, nm and kJ/mol. (b) Only in the Matrix (session 5). *Recommendation: (a), if it costs under about 40 lines, since compare already takes dropped files; else (b).*

---

## 3. R5a: On one graph, and the free-energy card

As `docs/batch-7-phase0.md` section 6 and T284 say, and:

- **One name per method, everywhere:** *AWH*, *multiwalker AWH*, *umbrella*. The overview says `wham` today; the code may keep its value. The Matrix takes the same three in session 5.
- The card lists every PMF found for the system, the newest of each method chosen, older ones a press away. Each: its method, when it was made, its temperature (from the run input), its range, minimum, where, area, and its band's meaning.
- PMFs at different temperatures are drawn together only with a word saying so.
- Low overlap and poor sampling (session 1's `poorIntervals`) stay marked on the umbrella curve here too.
- *Differences*: one method chosen as the reference, the others minus it, over the shared range, on the reference's own points, said so.

### Tests
- Those the plan names; the reference values above, to 4 digits, each naming its grid; the four ways of setting zero on the fixture pair.

---

## 4. R5b: Corrections and my formula

As T279 and T280 say. R5a already starts this section's module; and:

- **Keep it able to move.** The corrections, the formula's parser and evaluator, the integral, the band, the zero, the shared range, the difference and the rule for which points count are one module of pure functions (`src/lib/correct.ts`) that imports nothing but the Matrix's `pmf.ts` and `seq.ts`. Session 5 takes it into the Matrix, and session 7 makes gmx-cypher import it from there.
- The formula's limits: at most 200 characters and 50 levels of parentheses, and a result that isn't finite at a point leaves that point out, counted in words. A formula from a saved view or an HTML export goes through the same parser as one I type.
- *Sample 6* (the `pull-coord` lines of one of my run inputs) decides which correction is suggested for my systems. The fixture's run input (geometry *distance*, `dim` Y Y Y) covers the code path.

### Tests
- Those the plan names, the limits, and a view saved before this session, read first.

---

## 5. R5c: Bands and integrals

As T281 and T282 say. Bands from repeats wait for *sample 4* (two repeats of one system): without it, build `bandOf` on two made-up curves with a known mean and SD, keep it off the page, and say so in the report.

### Tests
- An integral on a straight line; on the fixture's profile; with the lines outside the data (refused in words); with a and b swapped.
- WHAM's bootstrap band stays named *bootstrap*, and a band from repeats never is.

---

## 6. Manual checks

- The fixture pair on one graph: as written, minimum at 0, tail at 0; none, +2kT ln r, +kT ln r and my formula `y - 2.5`; with an integral. The card in the overview with one, two and three methods. An HTML export and a PDF of the graph: each says the correction, the zero and the range. Light and dark, 1280 and 1024 px.

---

## 7. Roadmap

The items are in `docs/roadmap.md` under *7c Phase 3*. Order: the start, R5a, **stop**, R5b, R5c, the finish, **stop**.

**The finish of this half:** README, the contract (the three method names; what *zero*, *range* and *area* mean), a fresh-context review of this session's diff (told to look first for a number whose range, grid, temperature or correction isn't said, and for a way past the formula's parser), and the report extended.

**Not in this session:** R6; the umbrella PMF over time; a Boltzmann-weighted integral (ask before adding one); `matrix/`.

---

## 8. Acceptance criteria

- Criterion D of `docs/batch-7.md` section 16, without the PMF over time.
- Every number shown for a PMF comes with its range, temperature and correction, on the page and in every export.
- The reference values of section 1 are in the tests.
- Nothing from a formula ever runs as code.
- Lint, build, Vitest and Playwright pass; no console errors; light and dark at 1024 px.

---

## 9. Report and hand-over

Extend `docs/batch-7-report.md`, and add **Hand-over to sessions 3 and 5**: `correct.ts`'s functions (name, arguments, result); the rules I chose in section 2, in words the Matrix can copy; the reference values as the tests now hold them, each with its range, grid, temperature and correction; the numbers that changed for existing results, old and new; the samples still waiting.
