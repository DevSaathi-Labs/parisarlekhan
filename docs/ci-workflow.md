# GitHub Actions CI Workflow Guide

This repository splits GitHub Actions into two workflows so pull requests stay fast while full cross-browser and Lighthouse checks still run regularly.

## 1. When a Pull Request Is Opened Against `main`
Workflow **`CI — ParisarLekhan Reliability & Performance`** (`.github/workflows/ci.yml`) runs two required checks:
1. **`SAST (CodeQL)` (`codeql`):** JavaScript/TypeScript `security-extended` static analysis.
2. **`verify`:** Shallow checkout -> Gitleaks secret scan (`--no-git --config .gitleaks.toml`) -> Node 22 with `npm` cache -> `npm ci` -> `npm audit --audit-level=high` -> `npm run typecheck` -> `npm test` -> `npm run lint` -> `npm run build` -> `npm run seo:check` -> Playwright Chromium install -> `SMOKE_BROWSERS=chromium SMOKE_MOBILE=0 npm run smoke` -> `npm run smoke:vidcompressor` -> Step Summary timing table.

## 2. When a New Commit Is Pushed to a PR
Concurrency is keyed by `${{ github.workflow }}-${{ github.event.pull_request.number || github.ref }}` with `cancel-in-progress: ${{ github.event_name == 'pull_request' }}`. New commits to the same PR cancel its outdated run; other PRs and `main` push runs are never canceled by PR commits.

## 3. Required Checks Before Merging
- `SAST (CodeQL)` (`codeql`)
- `verify`

No workflow-level `paths` or `paths-ignore` filters are used, so required checks are always reported and never left pending.

## 4. Checks Deferred to Extended CI (`.github/workflows/extended-quality.yml`)
- Installing Firefox and WebKit Playwright browsers
- Cross-browser 24-tool smoke (`SMOKE_BROWSERS=chromium,firefox,webkit`) and mobile emulation (`SMOKE_MOBILE=1`)
- Lighthouse CI & Web Vitals gate (`npm run lhci`)
- CycloneDX SBOM generation (`npm sbom --sbom-format cyclonedx`) and artifact upload (`sbom-cyclonedx`)

## 5. Scheduled & Manual Extended CI
- **Scheduled:** Runs nightly at `02:00 UTC` (`cron: '0 2 * * *'`).
- **Manual:** In GitHub → **Actions** → **Extended Quality — Cross-Browser, Mobile & Performance** → **Run workflow** (`workflow_dispatch`).
- Extended concurrency uses `${{ github.workflow }}-${{ github.event_name }}-${{ github.ref }}` with `cancel-in-progress: false` so nightly and manual runs do not cancel each other.

## 6. Debugging Failed Checks & Timing Reports
- Inspect the failed step in the `verify` or `extended-quality` log, reproduce locally with the exact `npm run ...` command from `package.json`, and check the **Job Summary** (`CI_TIMINGS.md` written by `scripts/smoke-test.mjs`) for per-tool latency.
