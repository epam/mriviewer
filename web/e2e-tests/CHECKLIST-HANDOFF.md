# MRIViewer checklist handoff

**Only goal** — Finish the [functional checklist](https://docs.google.com/spreadsheets/d/1AbBbMXWe1ttYNaMj9CnnX_1UJRd4MLrhTg8_mJqhO5M/edit?gid=0#gid=0). Fix application defects as needed, enable skipped cases and get the Docker suite green. No performance tests, rebase, push or PR. Keep output minimal. Never send screenshots to chat. Local comparisons only. Follow current AGENTS.md restrictions.

## Where the work is

- Work only in `/Volumes/Works/3D/mriviewer`. Earlier checklist work is on branch `fix/e2e-file-opening-race`, commit `4736fac`. This checkout also holds unrelated uncommitted Rust work. Do not touch it.
- Commit covers file-opening races, DICOM extensions and 3D setup. Three untracked `checklist-*.spec.ts` files and `CHECKLIST.md` contain the initial checklist work. Preserve them.
- The latest source and test fixes are in this checkout. Do not use temporary directories. Docker containers were named `mri-green-app` and `mri-green-browser`.
- Draft covers IMA, mixed uploads, final DICOM slice, series selection, spacing, 16-bit padding/export, truncated KTX, stale viewer state, drag/clear and V/T buttons. Row 112 decision confirmed by user — local scans stay in memory only. Reload must clear the scan and selection.

## Resume here

Branch `refactor/e2e-checklist-tests` (from `develop`) holds tests only, no app changes. Candidate app fixes are on `fix/web-checklist-defects` (`a512754`). Do not use git worktrees.

Open:

- Decide the rows in `CHECKLIST-GAPS.md` and the last table of `FIX-LIST.md`.
- Fix the defects in `FIX-LIST.md` on a separate branch.
- NIfTI open clears border voxels; not investigated.
