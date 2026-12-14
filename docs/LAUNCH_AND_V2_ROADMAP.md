# Project Tandem — Launch Plan & v2.0 Roadmap

**Live Android TWA Release**: `v1.10.5` (`appVersionCode: 10`, Closed Testing — Alpha)  
**Latest `main` Staging Commit**: `0cd7df7` (`v2.0` features live behind default-off feature flags)  
**Live Production URL**: https://projecttandem.app (primary custom domain; Cloudflare Pages fallback `project-tandem.pages.dev`)  
**Support Email**: `support@projecttandem.app` (Cloudflare Email Routing)  
**Last Updated**: 2026-12-14

---

## Strategic Decision Logged

**Decision**: Launch **Project Tandem `v1.10.5`** publicly at **https://projecttandem.app** (100% local-first, zero-backend, ASIC/TPB-hardened neutral calculator) with the **Tier 1 On-Device AI Inference Layer** shipped behind a default-off opt-in Labs flag (`?labs=ai` / **About → Natural-Language Input Helper**), while deferring any cloud fallback (Tier 2) until post-launch feedback.

### Rationale
1. **Cleanest Play Store & Regulatory Path**: Zero personal data collected, zero external runtime APIs, and zero LLM-generated financial advice risk—keeping Google Play Data Safety, Financial Features Declaration, and ASIC Generic Calculator safe-harbor posture maximally clean.
2. **Immediate Closed-Testing Clock**: Submitting `v1.10.5` (`appVersionCode: 10`) now starts Google Play's 14-day / 12-tester closed testing requirement immediately on the permanent `projecttandem.app` domain.
3. **Already AI-Ready Architecture**: Pure domain engines (`src/domain/scenarios.ts`, `src/domain/calculator.ts`) and reducer actions (`actions.addScenario`, `actions.updateExpenses`) are cleanly decoupled from UI—a future NL-to-JSON layer plugs directly in with zero refactoring.
4. **Real User Signal & Second Launch Moment**: Early feedback from `r/AusFinance`, `r/AusProperty`, and closed-beta couples will reveal the exact real-world scenarios people ask for, making `v2.0` dramatically stronger and creating a second launch milestone.

---

## Step-by-Step Launch Plan (v1.10.5)

### Step 1 — 2-Minute Mobile Smoke Test — DONE (4/4 PASS)
Verified on `390×844` touch viewport: auto-opened 60-Second Onboarding Reveal, Service Worker activation, JSON/CSV Backup & Export, and `?labs=ai` NL What-If + Quick Paste Expenses with 0 console errors and 0 external API calls.

### Step 2 — Custom Domain Bound (`projecttandem.app`) — DONE
- Registered `projecttandem.app` on Cloudflare Registrar and bound to Cloudflare Pages (`project-tandem`), with canonical URLs, `twa-manifest.json` (`appVersionCode: 10`), `privacy.html`, and launch docs updated.

### Step 3 — Google Play Store Closed Testing (Android TWA) — LIVE & IN PROGRESS (Day 5 of 14)
- **Approved & Published**: `v1.10.5 (10)` live on **Closed Testing — Alpha** across 178 countries with **0 policy warnings** and **0 crashes / 0 ANRs**.
- **Tester Requirement Met**: `25 / 25` active testers via TestersCommunity (`Feedback`, `Production Access`, and `ASO` reports expected Days 7–10: **Dec 16–19, 2026**) and **≥12 opted-in testers ✅** confirmed in Google Play Console.
- **Target Production Apply Date**: **~Dec 25–26, 2026** (click **Apply for production** once the 14-day clock completes).
- **IP & Brand Hygiene**: IP Australia trademark check confirmed `0` conflicts for **"Project Tandem"** across all classes (always use `"Project Tandem"` publicly; avoid standalone `"Tandem"`).

### Step 4 — Two-Step `v2.0.0` Rollout & Web Public Launch (~Dec 26, 2026)
1. **Wait for Play Store Production Approval**: Keep `DEFAULT_FEATURE_FLAGS.proCheckout = false` and `labsAi = false` during Closed Testing so Play Store reviewers and testers see a 100% free, zero-checkout experience.
2. **Stripe Live Mode Swap**: Complete Stripe business/bank KYC and swap `stripePaymentLinkUrl` + `isTestMode: false` in `src/config/proBillingConfig.ts`.
3. **Flip `v2.0.0` Live via Instant OTA**: Enable `labsAi: true` and `proCheckout: true` (Web-only — Android TWA remains **100% free** for `v2.0` via `isAndroidTwaContext()` to stay strictly Google Play Billing compliant), tag `v2.0.0`, and verify live edge smoke checks.
4. **Community Launch**: Launch publicly on Product Hunt, Show HN, `r/AusFinance`, and `r/AusProperty` using [`docs/LAUNCH_COPY.md`](./LAUNCH_COPY.md) and the `1200×630` editorial `public/og-card.png`.

---

## Post-Launch Roadmap: v2.0 AI Inference Layer

### Core Design Guardrails
- **Translator, Not Adviser**: The AI layer **never gives financial, tax, or superannuation advice** and **never performs financial math**. It strictly translates natural language into validated JSON patches consumed by Project Tandem's deterministic ATO engine.
- **Zero-Math-Hallucination Guarantee**: Every dollar figure shown to users continues to come 100% from `src/domain/calculator.ts` and `src/domain/propertyPlanner.ts`.

### Shipped v2.0 Capabilities on `main` (Behind Feature Flags)
1. **Natural-Language "What-If" Scenario Builder & `en-AU` Voice Input** (`?labs=ai`, `src/features/scenarios/NlScenarioBar.tsx`, `src/utils/voiceInput.ts`):
   - Supports part-time/parental leave, raises/cuts, childcare, **Mortgage Rate Hikes**, **8-State AU Property Purchases**, **Super Salary Sacrifice**, and **HECS/HELP** toggles with multi-clause partner inheritance → live deterministic ATO delta preview → one-tap `actions.addScenario(...)`.
2. **Quick Expense Paste Parser + 1-Tap Undo** (`?labs=ai`, `src/features/expenses/NlExpensePasteCard.tsx`, `src/features/expenses/ExpenseSection.tsx`):
   - Parses pasted/dictated lists (*"Rent 850/wk, groceries 320/wk, car rego 900/yr"*) into validated `Expense[]` with an 8-second Undo banner.
3. **1-Page Printable / PDF Household Clarity Summary** (`src/domain/summaryReport.ts`, `src/features/modals/HouseholdSummaryPrintSheet.tsx`):
   - Clean A4 `@media print` snapshot for money dates and mortgage broker meetings.
4. **Web-Only Lifetime Pro (A\$19.99 One-Time) Power Outputs & AI Pack** (`?labs=pro`, `src/config/proBillingConfig.ts`, `src/state/proEntitlement.ts`):
   - **Pro Pack (Web-only)**: 1-Page PDF Summary + On-Device AI Labs & Voice + Unlimited Saved Scenarios (beyond `FREE_SCENARIO_LIMIT = 2`).
   - **Free Forever**: Core ATO FY 2026–27 calculator, Calm Home, 60-second onboarding, up to 2 saved scenarios, Mortgage Rate Hike, 8-State Property Planner, and JSON/CSV backups.
   - **Android TWA**: 100% Free for `v2.0` (`isAndroidTwaContext()` hides Stripe everywhere). Local-first cross-device restore via `support@projecttandem.app` receipt link (`$0/mo` backend).

### Architecture & Post-Launch Graduation
- **Tier 1 (Shipped Behind `labsAi: false` — $0/mo, Zero Cloud Data)**: Chrome Built-in AI (`LanguageModel` / Gemini Nano via `src/services/localAiAdapter.ts`) + deterministic local NLP parser fallback (`src/domain/nlScenarioParser.ts`), preserving the 100% local-first privacy posture. Graduate to default-on (`v2.0.0`) after real launch feedback.
- **Tier 2 (Optional Post-Launch Cloud Fallback — Deferred)**: Only if real iOS/Safari users consistently need cloud-level reasoning, add an opt-in stateless Cloudflare Pages Function (`/api/parse-scenario`) backed by Gemini Flash-Lite or Workers AI with strict JSON schema output, Cloudflare Turnstile bot protection, rate limiting, zero request logging, and updated Privacy Policy / Play Data Safety disclosures.
