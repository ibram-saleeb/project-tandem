# Project Tandem — Launch Plan & v2.0 AI Inference Roadmap

**Baseline Release**: `v1.10.5` (`main` @ `83ccc05`)  
**Live Production URL**: https://projecttandem.app (primary custom domain; Cloudflare Pages fallback `project-tandem.pages.dev`)  
**Last Updated**: 2026-12-08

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

### Step 3 — Web Soft Launch (Today / This Week)
- Share on `r/AusFinance`, `r/AusProperty`, and Product Hunt / Show HN using the refreshed copy in [`docs/LAUNCH_COPY.md`](./LAUNCH_COPY.md).
- Collect real household feedback and scenario requests via the in-app **Feedback & Ideas** modal (pre-filled GitHub Issues).

### Step 4 — Google Play Store Submission (Android TWA)
1. Download the signed `v1.10.5` (`appVersionCode: 10`) `.aab` from the `v1.10.5` GitHub Actions release run (or build locally via `npm run build:twa`).
2. Keep a verified offline backup of `android-release-key.keystore` (never committed to git).
3. In Google Play Console:
   - Upload the `.aab` to the **Closed Testing** track.
   - Paste metadata and description from [`docs/PLAY_STORE_LISTING.md`](./PLAY_STORE_LISTING.md).
   - Upload graphics from `public/store-assets/` (`app-icon-512x512.png`, `feature-graphic-1024x500.png`, `screenshot-1-overview.png` through `screenshot-6-onboarding.png`).
   - Set Privacy Policy URL to `https://projecttandem.app/privacy.html`.
   - Complete **Data Safety** (zero data collected/shared), **Content Rating**, and **Financial Features Declaration** (local educational calculator/estimator).
4. Invite **12+ testers** to opt in and run the **14-day closed testing** window, then apply for Production release.

---

## Post-Launch Roadmap: v2.0 AI Inference Layer

### Core Design Guardrails
- **Translator, Not Adviser**: The AI layer **never gives financial, tax, or superannuation advice** and **never performs financial math**. It strictly translates natural language into validated JSON patches consumed by Tandem's deterministic ATO engine.
- **Zero-Math-Hallucination Guarantee**: Every dollar figure shown to users continues to come 100% from `src/domain/calculator.ts` and `src/domain/propertyPlanner.ts`.

### Shipped Tier 1 Labs Capabilities (`?labs=ai` — Default Off)
1. **Natural-Language "What-If" Scenario Builder** (`src/features/scenarios/NlScenarioBar.tsx`):
   - Example: *"What if Alex drops to 3 days a week and childcare costs $140/day for 3 days?"* → structured `{ incomeOverrides, expensesOverride }` → live deterministic ATO delta preview → one-tap `actions.addScenario(...)`.
2. **Quick Expense Paste Parser** (`src/features/expenses/NlExpensePasteCard.tsx`):
   - Example: *"Rent 850/wk, groceries 320/wk, car rego 900/yr"* → editable `Expense[]` preview with one-tap confirmation.

### Architecture & Post-Launch Graduation
- **Tier 1 (Shipped Behind `labsAi: false` — $0/mo, Zero Cloud Data)**: Chrome Built-in AI (`LanguageModel` / Gemini Nano via `src/services/localAiAdapter.ts`) + deterministic local NLP parser fallback (`src/domain/nlScenarioParser.ts`), preserving the 100% local-first privacy posture. Graduate to default-on (`v2.0.0`) after real launch feedback.
- **Tier 2 (Optional Post-Launch Cloud Fallback — Deferred)**: Only if real iOS/Safari users consistently need cloud-level reasoning, add an opt-in stateless Cloudflare Pages Function (`/api/parse-scenario`) backed by Gemini Flash-Lite or Workers AI with strict JSON schema output, Cloudflare Turnstile bot protection, rate limiting, zero request logging, and updated Privacy Policy / Play Data Safety disclosures.
