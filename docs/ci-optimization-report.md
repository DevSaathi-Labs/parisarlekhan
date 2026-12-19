# GitHub Actions CI Optimization Report

**Branch:** `chore/optimize-github-actions`  
**Honest Verdict:** **`PARTIALLY COMPLETE`** (Workflow split, YAML validation, and local verification checks are complete; live GitHub Actions PR timing comparison could not be measured locally because pushing/opening a PR is disabled and `gh` CLI is not installed.)

---

## 1. Original CI Architecture & Identified Delay Causes
Originally `.github/workflows/ci.yml` (`CI — ParisarLekhan Reliability & Performance`) ran `codeql` and a monolithic `verify` job on every PR and push (`main`, `parisarlekhan-n`, `studo`, `vidcompressor`) taking ~4m 41s per PR because every routine PR installed all three Playwright browsers (`chromium`, `firefox`, `webkit`), ran full 3-browser + mobile 24-tool smoke tests, ran Lighthouse CI (`npm run lhci`), fetched full git history (`fetch-depth: 0`), and generated/uploaded CycloneDX SBOMs.

## 2. New CI Architecture
- **Level 1 — PR & Push Fast Gate (`.github/workflows/ci.yml`):**
  - Preserves workflow name `CI — ParisarLekhan Reliability & Performance` and required check IDs `codeql` (`SAST (CodeQL)`) and `verify`.
  - Uses shallow checkout (since Gitleaks already runs with `--no-git`), retains `actions/setup-node` `cache: npm`, keeps `npm ci`, `npm audit --audit-level=high`, `typecheck`, `npm test`, `npm run lint`, `npm run build`, `npm run seo:check`, installs **Chromium only**, runs `SMOKE_BROWSERS=chromium SMOKE_MOBILE=0 npm run smoke`, and runs `npm run smoke:vidcompressor`.
- **Level 2 — Extended Quality (`.github/workflows/extended-quality.yml`):**
  - Runs nightly (`0 2 * * *`) and manually (`workflow_dispatch`) for Firefox/WebKit install, full 3-browser + mobile 24-tool smoke (`SMOKE_BROWSERS=chromium,firefox,webkit`, `SMOKE_MOBILE=1`), VidCompressor smoke, Lighthouse CI (`npm run lhci`), CycloneDX SBOM generation & upload, and `CI_TIMINGS.md` summary.

## 3. Files Modified / Added
- `.github/workflows/ci.yml` (modified)
- `.github/workflows/extended-quality.yml` (created)
- `docs/ci-workflow.md` (created)
- `docs/ci-optimization-report.md` (created)

## 4. Trigger & Concurrency Justification
- Because `gh` CLI is absent and `main` branch protection rules could not be verified programmatically, `push` triggers on `[main, parisarlekhan-n, studo, vidcompressor]` are retained using the **fast** Level 1 `verify` path (avoiding expensive post-merge Firefox/WebKit/Lighthouse runs while protecting direct pushes).
- `merge_group:` added to `ci.yml`; `cancel-in-progress: ${{ github.event_name == 'pull_request' }}` ensures PR commits cancel outdated runs on that PR only without canceling `main` push checks. Zero `paths` filters are used so required checks never hang pending.

## 5. Validation & Local Results
- **YAML syntax (`js-yaml`):** Valid (`CI — ParisarLekhan Reliability & Performance` `["codeql", "verify"]`, `Extended Quality — Cross-Browser, Mobile & Performance` `["extended-quality"]`).
- **`npm run typecheck`:** PASS (`0` errors).
- **`npm test`:** PASS (`56/56` files, `424/424` tests).
- **`npm run lint`:** PASS (`0` errors, `9` pre-existing warnings).
- **`npm run build`:** PASS (`52/52` static routes).
- **`npm run seo:check`:** PASS (`40` indexable + `4` noindex pages).
- **`npm run smoke:vidcompressor`:** PASS (`downloadedBytes: 8272`).
- **`SMOKE_BROWSERS=chromium SMOKE_MOBILE=0 npm run smoke`:** Ran in `24s` local (`23/24` tools passed; `crop-pdf` reported a console `404` resource error in static `smoke-test.mjs` — untouched per audit/CI-only scope).

## 6. Actual PR Timing Comparison & Remaining Tasks
- **Previous PR duration:** ~4m 41s (user-reported baseline).
- **New PR / Extended CI durations:** **NOT MEASURED** (no test PR was pushed to GitHub Actions from this workspace).
- **Outstanding tasks:** Push `chore/optimize-github-actions`, open a test PR against `main` to record real GitHub Actions Level 1 PR duration, trigger `Extended Quality` via `workflow_dispatch` to verify nightly/manual execution, and investigate the `crop-pdf` 404 console error seen in `smoke-test.mjs`.
