# Batch 8 — report

Started in session 8 (batch 8b): session 7 (batch 8a) isn't on the remote yet. The spec of 8b is [`batch-8b.md`](batch-8b.md), its plan, trials and questions are in [`batch-8b-phase0.md`](batch-8b-phase0.md), and its decisions start at T356 in [`decisions.md`](decisions.md).

## 1. Summary (8b)

| Item | Status | Commit | Code lines (src, server) | Test lines (test, e2e) | Tests passing after it | Decisions |
|---|---|---|---|---|---|---|
| The baseline's failing browser test | fixed | `40deeec` | 0 | +2 | Vitest 1906, 1 skipped; Playwright 35 | T359 |
| Phase 0 | done; answered on 2026-12-23 | `fa87e14` | 0 | 0 | the same | T356–T358, T360–T372 |
| R1a Frozen files | done | `0c6d108` | 0 | +36 | Vitest 1908, 1 skipped | — |
| R1b The plan's new format, the number everywhere | done | this commit | +147 −102 | +190 −76 | Vitest 1922, 1 skipped; Playwright 35 | T373–T375 |

## 2. Not run

- Your GROMACS, the cluster, qq and your data. The trials in the Phase 0 report used GROMACS 2025.4 from conda-forge on the repository's own fixture; what qq does comes from the source of qq 0.10.1.
