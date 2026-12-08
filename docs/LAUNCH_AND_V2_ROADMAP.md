# Project Tandem — Launch Plan & v2.0 AI Inference Roadmap

**Baseline Release**: `v1.10.4` (`main` @ `2cb7d0f`)  
**Live Production URL**: https://projecttandem.app (primary custom domain; Cloudflare Pages fallback `project-tandem.pages.dev`)  
**Last Updated**: 2026-12-08

---

## Strategic Decision Logged

**Decision**: Launch **Project Tandem `v1.10.4`** publicly **as-is** (100% local-first, zero-backend, ASIC/TPB-hardened neutral calculator) and defer the **AI Inference Layer** to **`v2.0` post-launch**.

### Rationale
1. **Cleanest Play Store & Regulatory Path**: Zero personal data collected, zero external runtime APIs, and zero LLM-generated financial advice risk—keeping Google Play Data Safety, Financial Features Declaration, and ASIC Generic Calculator safe-harbor posture maximally clean.
2. **Immediate Closed-Testing Clock**: Submitting `v1.10.4` now starts Google Play's 14-day / 12-tester closed testing requirement immediately without delaying launch.
3. **Already AI-Ready Architecture**: Pure domain engines (`src/domain/scenarios.ts`, `src/domain/calculator.ts`) and reducer actions (`actions.addScenario`, `actions.updateExpenses`) are cleanly decoupled from UI—a future NL-to-JSON layer plugs directly in with zero refactoring.
4. **Real User Signal & Second Launch Moment**: Early feedback from `r/AusFinance`, `r/AusProperty`, and closed-beta couples will reveal the exact real-world scenarios people ask for, making `v2.0` dramatically stronger and creating a second launch milestone.

---

## Step-by-Step Launch Plan (v1.10.4)

### Step 1 — 2-Minute Real-Phone Smoke Test (You)
Open https://projecttandem.app on a physical iPhone (Safari) and/or Android phone (Chrome):
- Complete the auto-opened **60-Second Onboarding Reveal** (verify mobile keyboard doesn't obscure inputs or buttons).
- Test **Add to Home Screen / PWA Install**, then toggle Airplane Mode and reload to confirm offline Service Worker caching.
- Export a **CSV report** and **JSON backup**, then restore the JSON backup to confirm portability.

### Step 2 — Custom Domain Bound (`projecttandem.app`) — DONE
- Registered `projecttandem.app` on Cloudflare Registrar and bound to Cloudflare Pages (`project-tandem`), with canonical URLs, `twa-manifest.json` (`appVersionCode: 10`), `privacy.html`, and launch docs updated.

### Step 3 — Web Soft Launch (Today / This Week)
- Share on `r/AusFinance`, `r/AusProperty`, and Product Hunt / Show HN using the refreshed copy in [`docs/LAUNCH_COPY.md`](./LAUNCH_COPY.md).
- Collect real household feedback and scenario requests via the in-app **Feedback & Ideas** modal (pre-filled GitHub Issues).

### Step 4 — Google Play Store Submission (Android TWA)
1. Download the signed `v1.10.4` (`appVersionCode: 9`) `.aab` from the `v1.10.4` GitHub Actions release run (or build locally via `npm run build:twa`).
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

### Planned v2.0 Capabilities
1. **Natural-Language "What-If" Scenario Builder**:
   - Example: *"What if Sam drops to 3 days a week for 12 months and childcare costs $140/day?"* → structured `{ incomeOverrides, expensesOverride }` → instant side-by-side delta via `actions.addScenario(...)`.
2. **Quick Expense Paste Parser**:
   - Example: *"Rent 850/wk, groceries 320/wk, car rego 900/yr"* → structured `Expense[]` preview with one-tap confirmation.

### Target Architecture (Evaluate After Launch Feedback)
- **Tier 1 (Local-First Default — $0/mo, Zero Cloud Data)**: Chrome Built-in AI (`Prompt API` / Gemini Nano) where supported + deterministic local NLP parser fallback across all browsers, preserving the 100% local-first privacy posture.
- **Tier 2 (Optional Opt-In Cloud Fallback)**: Stateless Cloudflare Pages Function (`/api/parse-scenario`) backed by Workers AI or Gemini Flash-Lite with strict JSON schema output, Cloudflare Turnstile bot protection, rate limiting, zero request logging, and explicit user opt-in + updated Privacy Policy / Play Data Safety disclosures.
