# Batch 8 — report

Started in session 8 (batch 8b): session 7 (batch 8a) isn't on the remote yet. The spec of 8b is [`batch-8b.md`](batch-8b.md), its plan, trials and questions are in [`batch-8b-phase0.md`](batch-8b-phase0.md), and its decisions start at T356 in [`decisions.md`](decisions.md).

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
| R5 WHAM again | done | this commit | +170 −74 | +165 −6 | Vitest 1983, 1 skipped; Playwright 35 | T391–T395 |

R1 in code: +229 −139 lines, of a budget of 260. R2: +581 −109, of 480, so 21 % over: the page's part (the card in three places, the panel) is larger than planned. R4: +477 −162, of 330, so 45 % over: about 100 of its lines are R2's, split into pieces both use; the rest is the panel, and what WHAM sampled. R5: +170 −74, of 190.

## 2. Not run

- Your GROMACS, the cluster, qq and your data. The trials in the Phase 0 report used GROMACS 2025.4 from conda-forge on the repository's own fixture; what qq does comes from the source of qq 0.10.1.

## 3. Not as the plan had it

- **A window's menu** opens as lines under its row, not as the mock-up's floating box (T384).
- **gmx-cypher stopped in the middle of a rerun** isn't recovered from: the old folder is whole in `9.us/replaced/`, `build.json` names it, and *continue* prepares the window from the template (backlog).
- **A number never given again in the system's folder** (R1) came with R4 (T385), where a window is added on the page.
- **One browser test failed once** in R4's first full run (compare, *one graph*; roadmap, backlog). It passed 6 of 6 alone and in the next full run. No code of compare changed in this batch.
