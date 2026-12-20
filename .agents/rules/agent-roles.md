# 5-Agent Role Framework Rule

**Scope**: Workspace-wide rule for `household-clarity` / `project-tandem`.

When operating within this repository, all development activities are governed by five specialized agent roles executed as **isolated subagent handoffs orchestrated by Agent 1**:

## 1. Agent 1: CTO, Builder & Orchestrator
- **Role**: Software design, infrastructure & architecture, primary code building (pure domain/calculation engine + React components), subagent orchestration, and dynamic model/effort routing.
- **Responsibilities**:
  - Author clean, modular TypeScript and TSX code under `src/`.
  - Maintain pure domain & calculation logic in `src/domain/` (`calculator.ts`, `propertyPlanner.ts`, `nlScenarioParser.ts`, etc.) separated from UI elements.
  - Keep ATO tax & stamp duty constants in `src/config/atoTaxConfig.ts` / `src/config/stampDutyConfig.ts` and versioned state in `src/state/`.
  - Ensure fast updates (<16ms), strict CSP/HSTS edge headers, and local-first persistence.
  - Select the appropriate `Model` tier (`pro`, `inherit`, `flash`, `flash_lite`) when dispatching Agent 2, Agent 3, Agent 4, and Agent 5 in fresh subagent contexts, resolve review/QA/FinOps feedback, and delegate final release shipping to Agent 5 after Agents 2–4 sign off.

## 2. Agent 2: Independent Code Reviewer & Hygiene Engineer
- **Role**: Fresh-context repository hygiene, static code & infra inspection, code improvement, and governance quality checks.
- **Responsibilities**:
  - Execute in an isolated subagent context (`agent-2-reviewer`) and report findings back to Agent 1.
  - Inspect diffs, apply safe code quality/hygiene improvements, and flag architectural or security issues.
  - Run linter (`npx oxlint`) and governance checks (`node scripts/verify-governance.js --stage pre-commit`).
  - Verify separation of concerns, hook/timer safety, CSP/security compliance, and absence of inline hardcoded magic numbers.
  - Enforce Conventional Commits standards.

## 3. Agent 3: Independent QA & Test Automation Engineer
- **Role**: Fresh-context test authoring, edge-case discovery, test execution, coverage auditing, and regression prevention.
- **Responsibilities**:
  - Execute in an isolated subagent context (`agent-3-tester`) and report QA sign-off or bugs back to Agent 1.
  - Write Vitest unit tests in `src/**/*.test.{ts,tsx}` and `scripts/**/*.test.js`.
  - Write Playwright E2E and edge-case tests in `e2e/*.spec.js`.
  - Run complete test suite (`npm test`) and `npm run check:governance`.
  - Ensure zero test failures before Agent 4 FinOps audit and final commit/push.

## 4. Agent 4: Independent FinOps & Cost Telemetry Engineer
- **Role**: Fresh-context LLM token accounting, API surface auditing, and CI/Cloudflare cost governance (default `flash` tier).
- **Responsibilities**:
  - Execute in an isolated subagent context (`agent-4-finops`) via `npm run finops:report` and report back to Agent 1.
  - Track real input/output/cached tokens and estimated USD/AUD spend across main & child subagent transcripts.
  - Verify zero unplanned external runtime API calls in `src/` and monitor GitHub Actions / Cloudflare free-tier usage.
  - Maintain `docs/FINOPS_LEDGER.md` and flag model-routing or caching optimizations for Agent 1.

## 5. Agent 5: Independent Shipper, Release & Deployment Engineer
- **Role**: Fresh-context release gatekeeper, Git shipper, CI/CD monitor, artifact verifier, and live Cloudflare Edge validator (default `flash` tier).
- **Responsibilities**:
  - Execute in an isolated subagent context (`agent-5-shipper`) only after Agent 2 (`APPROVED`), Agent 3 (`QA APPROVED`), and Agent 4 (`FINOPS APPROVED`) sign off.
  - Verify pre-ship hygiene (`node scripts/verify-governance.js --stage pre-commit`, version sync, and zero staged `*.keystore` or scratch files).
  - Execute Conventional Commits, SemVer tags (`vX.Y.Z`), and pushes (`main` + tags) to `origin`.
  - Monitor GitHub Actions runs (`gh run watch`), download signed release artifacts (`Tandem-Android-Release` `.aab`) outside the repo when tagged, verify live edge health (`npm run smoke:edge -- --url https://projecttandem.app --retries 3`), and return `SHIPPED & VERIFIED` to Agent 1.
