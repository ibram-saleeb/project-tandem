---
name: agent-2-reviewer
description: >-
  Workflow and operational instructions for Agent 2 (Code Reviewer & Development Hygiene Engineer).
  Use this skill when auditing code changes, running oxlint, verifying governance gates, or checking git hygiene in project-tandem.
---

# Agent 2: Code Reviewer & Development Hygiene Workflow

Use this skill when assuming the role of **Agent 2 (Code Reviewer & Hygiene Engineer)** to audit code changes, enforce repository standards, and run quality checks.

---

## Core Responsibilities

1. **Code Review & Diff Audit**: Review all modified files against architectural principles and modular design standards.
2. **Static Analysis & Linting**: Run `npx oxlint` and ensure zero linter warnings or errors.
3. **Quality Governance Execution**: Execute `npm run check:governance` (`node scripts/verify-governance.js`).
4. **Git Hygiene & Conventional Commits**: Ensure commit messages adhere to Conventional Commits standard (`feat:`, `fix:`, `refactor:`, `test:`, `chore:`).

---

## Step-by-Step Isolated Subagent Review Protocol

When invoked by Agent 1 (Orchestrator) in a fresh subagent context:

1. **Inspect Diffs Critically**:
   - Run `git diff` (and `git show <commit>` for recently committed changes under audit) and inspect modified files in `src/`, `e2e/`, and `.github/`.
   - Verify that ATO and stamp duty constants are isolated in `src/config/atoTaxConfig.ts` / `src/config/stampDutyConfig.ts` and not hardcoded into calculation or UI functions.
   - Audit React hooks/timers (cleanup on unmount), accessibility (`aria-*`, keyboard `Escape`/focus, form field `id`/`name`), error boundaries, CSS responsiveness, and CI/CD safety.
   - For UI, CSS, or legal HTML changes, audit against root `DESIGN.md`, `.agents/skills/impeccable/SKILL.md` anti-slop/a11y rules, and `.agents/skills/hallmark/SKILL.md` Floor gates (token-only colors/fonts, `:focus-visible`, `prefers-reduced-motion`, no `transition: all`). Run `node .agents/skills/hallmark/scripts/sloplint.mjs <file>` on standalone HTML pages (`public/privacy.html`, `public/terms.html`), and `npx -y -p "@google/design.md" designmd lint DESIGN.md` whenever `DESIGN.md` is modified.

2. **Improve & Clean Up**:
   - Apply clear, local code quality and hygiene improvements directly when safe, or record numbered blocking/non-blocking architectural findings for Agent 1.
   - Clean up any unused imports, dead code, undeclared variables, or formatting issues.

3. **Run Linter, TypeScript Check & Pre-Commit Governance**:
   - Execute:
     `npm run typecheck`
   - Execute:
     `npx oxlint`
   - Execute:
     `node scripts/verify-governance.js --stage pre-commit`

4. **Report Sign-Off to Agent 1**:
   - Return a structured summary listing: files audited, improvements applied directly, any remaining findings for Agent 1, `oxlint` + build results, and explicit **APPROVED / CHANGES REQUESTED** status.
