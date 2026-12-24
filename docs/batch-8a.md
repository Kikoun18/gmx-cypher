# Task: gmx-cypher batch 8a — everything sent to the Matrix in one go (session 7 of 11)

**gmx-cypher** (`cypher/`) makes my PMFs: AWH, multiwalker AWH and umbrella sampling, with their histograms, windows and mdp files. **The Matrix** (`matrix/`) can now keep and compare all of that (sessions 4–6). Today I can hand over one `.xvg` at a time, and never WHAM's profile. **This session connects the two:** one send carries a free-energy result with everything behind it, and gmx-cypher draws and computes with the Matrix's own code again, so both show the same picture and the same numbers.

| # | Request | Kind | Section |
|---|---|---|---|
| R1 | One copy of every shared rule: gmx-cypher uses the Matrix's | code | 4 |
| R2 | Figures: bands, marks, legends and grid in SVG, PDF and PNG | exports | 5 |
| R3 | A free-energy result sent as a set | vault | 6 |
| R4 | All methods of a system, or of many systems, sent at once | vault | 7 |

Take your time with each request. A small, correct, tested change is worth more than a fast one. Where this spec says **verified**, it was read in the code of batch 7a or run on it. Where this spec and the code disagree, the code wins; tell me when that happens.

---

## The sessions

This work is split into eleven sessions, each a fresh Claude Code session with its own prompt and its own stops. This is **session 7**. Don't start another session's work, even when it looks small; write what you find for it into the hand-over.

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
- Work on a new branch, **`cypher-batch-8`**, from the main branch with batch 7 and `matrix-batch-4-tests` merged; if session 8 ran first, continue on the branch it made. The Matrix beside it must have feature batch 4 merged. If something is missing, stop and tell me. Record both hashes.
- Playwright: the repository pins `@playwright/test` 1.56.1, whose Chromium your container may not have; then use a scratch config outside the repository that sets `executablePath`.

### 0.2 Documents (in `docs/`)

- Save this spec as `batch-8a.md`; add **Batch 8a** to `roadmap.md` with the checklist in section 9; keep the backlogs.
- Continue `decisions.md` from the next free **T** number, one line of rationale each.
- Save the Phase 0 report as `batch-8a-phase0.md`, and write `batch-8-report.md` (or extend it, if session 8 ran first), which sessions 8 to 10 extend.

### 0.3 Start: check, then plan, then STOP

Scratch scripts are fine, outside the repository. Commit only the Phase 0 documents and small screenshots in `docs/img/batch-8/`.

1. **Baseline.** Run lint, build, Vitest and Playwright, and record the numbers. If anything fails, stop and tell me.
2. **Check section 3 against the code as it is now,** claim by claim, with files and lines. Run again what this spec says was run.
3. **For each request:** what the code does today, the smallest change with every file you will touch, a budget in lines, **writes** (every new place on disk) and **programs** (every new program or argument), tests by name, risks.
4. **Mock-ups** as the roadmap lists them, in light and dark, at 1280 and 1024 px.
5. **The shared functions,** one table: name, where it is here, where it is in the Matrix, who calls it, how the HTML export gets it.
6. **Questions:** one numbered list, starting from section 8, each with options and your recommendation.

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

- **Minimal code.** This session should delete more in `src/core/` and `src/lib/` than it adds there.
- **The set's format is the Matrix's** (`matrix/docs/set-format.md`, with its frozen example). gmx-cypher writes it, and its tests read it back **with the Matrix's own reader**.
- **What gmx-cypher may write in a vault stays small and named** in the README's *Safety*: a project's `_inbox/` and its own `gmx-cypher/` folder. A set is a folder in `_inbox/`. Every file is created exclusively; nothing in a vault is changed or deleted, and the only rename is a finished set's own folder, from `<name>.part` to `<name>`.
- **A vault may be shared or put in Git.** No file gmx-cypher writes there names my user, host or folders. An xvg is sent as gmx wrote it, header included, as today; say in the dialog that its header carries the working folder and the command.

---

## 2. Scope limits

- `matrix/` stays unchanged. If the Matrix needs a fix, write it down and ask me.
- No new analysis, no new program.
- Rerunning windows and the variants are sessions 8 to 10.

---

## 3. What was verified for this spec

| Claim | Found |
|---|---|
| WHAM's profile reaches the Matrix | **No.** Only the histograms are sent; the page says so (`src/views/Wham.tsx`), because the Matrix typed the profile as a Histogram. Session 5 changed that. |
| A send carries the setup | **No.** One `.xvg` goes into `_inbox/`, and the job's record is copied into `<vault>/gmx-cypher/records/`, which the Matrix never reads. No mdp text is in a run record, the inbox or the vault space. |
| gmx-cypher knows the setup | **In pieces.** `build.json`: the plan, each window's centre, k, start frame and grompp's reference, the names of the mdp files. The WHAM record: each window's centre, k and rate from its run input. On disk: `9.us/<n>/9.us.mdp` for each window it prepared. The walkers' mdp is `inputs/hmr_multi.mdp` in the base folder, which I may have edited since; what they really ran with is in `9.multiwalker/<n>/9.multiwalker_mdout.mdp` and in the run input. |
| What gmx-cypher takes from the Matrix | 91 names from 21 modules (most from `src/lib/seq.ts`, `src/lib/export.ts` and `src/lib/storage/`), and its tests read fixtures under `matrix/test/fixtures/`. |
| Compare with the vault | It lists only RDFs; any other vault result is refused (`server/decypher.ts`). |

---

## 4. R1: One copy of every shared rule

### Requirements
- The tick rule, legend names, title template, corrections, formula, zero and shared range, bands, integrals, window overlaps, poor intervals and the mdp reader now live in the Matrix. gmx-cypher imports them and deletes its own. The hand-overs of sessions 4 to 6 list them.
- Where the kit's code runs from text (the HTML export), the functions it needs still reach it as text: `decypherKit.toString()` carries only what is inside the kit. Say in Phase 0 how each shared function gets there. This is the part most likely to be got wrong.
- **No number changes.** For every fixture, each number on a result page, in compare and in the summary is compared before and after.

### Tests
- `core.test.ts`'s scanner for "one copy" learns the new names; an HTML export with a correction, a formula, a band and a shaded interval opens offline and shows them.

---

## 5. R2: Figures

- `graphData` passes what the Matrix now draws: the band instead of a note (T291), no legend for one curve (T292), minor lines, axis names, shaded intervals with their word, and a shared x range. The notes that stood in for them go.
- The WHAM result exports its profile and histograms as one figure with one x axis.
- Page and figure side by side, for each chart in the report's table: they show the same thing, or the report says what differs.

### Tests
- `graphData` with a band, one curve, a shaded interval and a shared x range; the SVG read back; T291's and T292's notes gone.

---

## 6. R3: A free-energy result sent as a set

### Requirements
- *send to vault* on an AWH, multiwalker or WHAM result makes a set: the PMF, its error (`_bsres.xvg`) when there is one, the histograms when there are some, the setup (one mdp per window or walker), the windows or walkers, the method, the temperature, the GROMACS version, and notes (low overlaps, empty bins, a WHAM range I set).
- **Which mdp:** a window's own `9.us.mdp`. For walkers, the plan's mdp in `inputs/`, only if every setting in it has the same value in the run's own `9.multiwalker_mdout.mdp`. The build doesn't record that file's SHA-256, so a file edited since can't be told any other way. Else the run's own `mdout.mdp` without its user, host and date lines; else no mdp, and the values from the run input. The set says which.
- A PMF of a system gmx-cypher didn't build: what the run inputs say, and any `.mdp` beside them that I tick.
- **The dialog** shows what the set holds, where it will land (row, column, run, method: planned with the Matrix's own code, as the landing preview does today), what is already in the project by its SHA-256, and the size. Nothing is written before I press send.
- Written into `<name>.part/`, `set.json` last, then renamed. A send that fails half-way leaves the `.part` folder, which the Matrix shows as not finished, and gmx-cypher says so.
- The length of each window or walker comes from its run input, not from the mdp.
- The record copy in the vault space stays, now with each window's centre and k (session 3, L3).
- A plain result (an RDF, H-bonds) is sent as today.

### Tests
- An umbrella set, an AWH set, a multiwalker set and a WHAM result without histograms, each read back and attached with the Matrix's code into a test vault: the right row, column, run, method, temperature and members, every file identical by SHA-256.
- No file of a set but the xvg headers holds the test's user, host or absolute paths.
- A full inbox name, a send twice, a vault that can't be written.

---

## 7. R4: All methods, many systems

### Requirements
- The free-energy card: *send all methods*, one set each.
- The overview: *send PMFs* for the systems shown, the newest of each method, in one table before anything is written: system, method, what the set holds, where it lands, already there, or why not. Boxes to leave some out.
- Afterwards: how many were sent, and what to press in the Matrix.

### Tests
- Three systems, one with two methods, one already sent, one without a PMF.

---

## 8. Decisions to put to me in Phase 0

1. **The set's folder name.** *Recommendation:* `<group>_<column>_<sequence>_<method>`*, made safe and free, without* `--`*, which the Matrix reads as its own IDs.*
2. **A PMF sent again after a rerun.** *Recommendation: a new set; the Matrix asks whether it replaces the run or becomes the next one (session 6). gmx-cypher never touches what it sent.*
3. **PMFs from the vault in compare.** Compare could now read the vault's PMFs too. *Recommendation: yes, if it stays under about 80 lines; else the backlog.*
4. **Pushing and the pin.** *Recommendation: as at the end of batch 7: you write the steps, I say when.*

---

## 9. Roadmap

- [ ] Phase 0: baseline beside the merged Matrix; section 3 confirmed; where each shared function goes; the dialog as a mock-up; questions answered
- [ ] R1 One copy · R2 Figures — **stop**
- [ ] R3a The set's files · R3b The dialog and the landing — **stop**
- [ ] R4 Many at once
- [ ] README (*Safety*, *Where files go*, *The vault space*), the contract, a fresh-context review, `docs/batch-8-report.md` — **stop**

---

## 10. Acceptance criteria

- From a finished umbrella result to an umbrella PMF in the Matrix, with its band, histograms, marks and all eight mdp files: one send in gmx-cypher, one attach in the Matrix.
- The same system's AWH and umbrella PMFs show the same curves, numbers and marks in both apps.
- gmx-cypher holds no second copy of a rule the Matrix has.
- A PDF of a WHAM result shows its band, its marks and its histograms as the page does.
- The PMFs of several systems go out in one send, each to its own row and column.
- Nothing in a vault names my user, host or folders, except the header of an xvg gmx wrote.
- Lint, build, Vitest and Playwright pass; no console errors; light and dark at 1024 px.
