# Autonomous Git Commit, Push & Deploy Rule

**Directive**: The user has granted full autonomous permission to commit, push, tag, and deploy code changes whenever appropriate during development sessions.

## Instructions:
1. **Sync Workstation on Catch-Up & Start**: Run `git fetch --all --prune` and inspect `git status -sb` before starting work or summarizing repo state. Whenever instructed to "catch up" (or when behind `origin/main` with a clean working tree), automatically fast-forward the current workstation (`git pull --ff-only origin main`) and run `npm ci` if `package-lock.json` changed.
2. **Enforce Quality Gates**: Ensure Agent 2, Agent 3, and Agent 4 sign-offs plus `npm run typecheck`, `npm run lint`, `npm test`, and `npm run check:governance` (or `.githooks`) pass with zero warnings/errors before committing or pushing.
3. **Commit, Tag & Deploy Autonomously (via Agent 5 Shipper)**: After Agent 2, Agent 3, and Agent 4 sign off, dispatch `agent-5-shipper` (`Model: "flash"`) without pausing to ask permission to execute Conventional Commits 1.0.0 (`feat:`, `fix:`, `refactor:`, `chore:`), push `main`, push release tags (`vX.Y.Z`), and monitor Cloudflare Pages OTA & Android TWA CI deployments.
4. **Verify Live & Protect Signing Keys**: Confirm CI completion (`gh run watch` / `gh run list`) and edge health (`npm run smoke:edge -- --url https://projecttandem.app --retries 3`). Never track/commit `*.keystore` files, and back up + SHA256-verify `android-release-key.keystore` before any hard reset.
