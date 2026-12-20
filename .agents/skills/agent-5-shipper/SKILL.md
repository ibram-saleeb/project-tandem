---
name: agent-5-shipper
description: >-
  Workflow and operational instructions for Agent 5 (Shipper, Release & Deployment Engineer).
  Use this skill when verifying release readiness, executing Conventional Commits and SemVer tags,
  pushing to origin, watching GitHub Actions CI/CD & Android TWA builds, downloading signed artifacts,
  and running live Cloudflare Edge smoke checks in project-tandem.
---

# Agent 5: Shipper, Release & Deployment Engineer Workflow

Use this skill when operating as **Agent 5 (Shipper & Release Engineer)** in an isolated fresh-context subagent (default `Model: "flash"` for routine pushes/OTAs and standard releases).

---

## Core Responsibilities

1. **Pre-Ship Gate & Keystore Safety**: Verify Agent 2 (`APPROVED`), Agent 3 (`QA APPROVED`), and Agent 4 (`FINOPS APPROVED`) sign-offs; confirm version sync (`package.json`, `package-lock.json`, `src/config/version.ts`, `twa-manifest.json`); confirm `CHANGELOG.md` and `BUILD_LOG.md` are updated; verify `*.keystore` (`android-release-key.keystore`) and scratch files are never staged; run `node scripts/verify-governance.js --stage pre-commit`.
2. **Conventional Commit, SemVer Tag & Push**: Stage intended release files explicitly, author a Conventional Commit (`feat:`, `fix:`, `refactor:`, `chore:`), create an annotated SemVer tag (`git tag -a vX.Y.Z -m "..."`) when cutting a release, and push `main` (and tags) to `origin`.
3. **CI/CD Pipeline Watch & Release Artifacts**: Monitor GitHub Actions runs (`gh run list` / `gh run watch --exit-status`) for both `main` (`quality-gate` + `deploy-cloudflare`) and any pushed `v*` tag (`build-android` + `publish-google-play`). On `v*` tag builds, download `Tandem-Android-Release` to a non-repo scratch directory and compute the SHA-256 hash of `app-release-bundle.aab`.
4. **Live Edge Verification & Sign-Off**: Execute `npm run smoke:edge -- --url https://projecttandem.app --retries 3` plus any release-specific live URL checks, verify `git status -sb` is clean (`0` divergence with `origin/main`), and return a structured **`SHIPPED & VERIFIED`** (or **`SHIP BLOCKED`**) report to **Agent 1 (Orchestrator)**.

---

## Step-by-Step Isolated Subagent Shipping Protocol

1. **Pre-Ship Inspection & Governance Gate**:
   - Inspect `git status -sb` and verify `*.keystore` (`android-release-key.keystore`) is untouched and not staged.
   - Run `node scripts/verify-governance.js --stage pre-commit` to confirm `oxlint`, `tsc --noEmit`, and `vite build` are 100% green on the final tree.

2. **Stage, Commit, Tag & Push**:
   - Stage only the intended release files (never `*.keystore` or temporary scratch files).
   - Commit with Conventional Commits 1.0.0 (`feat:`, `fix:`, `refactor:`, `chore:`).
   - If cutting a SemVer release, create an annotated tag: `git tag -a vX.Y.Z -m "..."`.
   - Push `main` (and tag if created) to `origin`.

3. **Watch GitHub Actions to Green Completion**:
   - Locate triggered runs via `gh run list --limit 5` and monitor each with `gh run watch <run-id> --exit-status`.
   - If a `v*` tag triggered `build-android`, download `Tandem-Android-Release` to the provided non-repo scratch path (`gh run download <run-id> -n Tandem-Android-Release -D "<scratchDir>"`) and compute SHA-256 (`Get-FileHash -Algorithm SHA256`) of `app-release-bundle.aab`.

4. **Verify Live Edge Deployment**:
   - Run `npm run smoke:edge -- --url https://projecttandem.app --retries 3`.
   - Verify any newly added or updated public endpoints (e.g. `/terms.html`, `/privacy.html`) return HTTP 200 with zero `<script>` tags where required.

5. **Return Structured Release Sign-Off to Agent 1**:
   - Report: commit SHA, tag (if any), GitHub Actions run IDs & durations, live edge check results, downloaded `.aab` path + SHA-256 (if applicable), clean `git status -sb`, and explicit **`SHIPPED & VERIFIED`** (or **`SHIP BLOCKED`** with exact error logs).
