# Automated checks for pull requests

Every pull request starts two GitHub Actions workflows, regardless of changed paths or target branch:

- **Build / build** installs dependencies, builds the web app, runs ESLint, and runs the full Vitest suite once with focused tests forbidden. The JUnit result is uploaded as `unit-test-results`.
- **Playwright Tests / test** runs the full browser suite in the existing Linux Docker environment and uploads `playwright-report`, including failure details and known-bug annotations.

Both workflows can also be started manually. A newer update to the same PR cancels its older run. Application changes are not needed to activate these checks after the branch is pushed.

Automatic execution and merge enforcement are separate. To require green tests before merging, configure the repository rules for `develop` and `master` to require the `build` and `test` status checks. This change only updates the workflows; it does not modify remote branch protection. The checks must have run before selecting them as required checks.

## Local commands

From `web`:

```sh
npm ci
npm run build
npm run lint
npm run test:ci
```

From `web/e2e-tests`, `npm test` builds and starts a local preview automatically. Set `BASE_URL` to test an already running app, or `E2E_BROWSER` to select an installed Chromium executable. Docker supplies its own `BASE_URL` and browser.

## Known application bugs

Cases tagged `@known-bug` still run. Their setup and working prerequisites use ordinary assertions. Only the specific documented failing assertion is passed to `expectKnownBug(description, assertion)`. Unexpected exceptions propagate, and browser page errors fail the normal fixture teardown. Do not mark an entire test with `it.fails` or `test.fail`, because that also accepts unrelated failures.

When a known assertion starts passing, the helper fails with `Known bug no longer reproduces`. Remove the helper and bug tag, keeping the correct assertion. One case that currently throws specifies its exact exception type and message rather than allowing arbitrary errors.

The suite includes ordinary tests for erasing strokes, independently known Sobel edges, physical NIfTI units, and the failure boundary itself. These must remain green even while Undo, Save, slice redraw, and other tagged application bugs are awaiting fixes. An annotation documents a bug; it does not prove that the feature works.

The reference checklist is broader than this PR. HDR loading, drag/drop and folders, URL/access errors, mixed DICOM series, transfer-function/isosurface adjustments, and clipping still need coverage. New PRs should add a regression test for changed behavior and identify any checklist gaps explicitly.
