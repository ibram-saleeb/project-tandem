# Project Tandem — Launch Plan & v2.0 Roadmap

**Live Android TWA Release**: `v1.10.6` (`appVersionCode: 11`, Target SDK 36, Closed Testing — Alpha, 100% rollout across 178 countries)  
**Latest `main` Staging Commit**: `e3ea661` (`v2.0` always-on free capabilities live + Pro/AI Labs staged behind default-off flags; Vite `8.4.4`, TypeScript `7.1.2`, Playwright `1.66.0`, **464/464** Vitest + **93/93** Playwright)  
**Live Production URL**: https://projecttandem.app (primary custom domain; Cloudflare Pages fallback `project-tandem.pages.dev`)  
**Legal & Support**: https://projecttandem.app/privacy.html · https://projecttandem.app/terms.html · `support@projecttandem.app`  
**Last Updated**: 2026-12-21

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

### Step 3 — Google Play Store Closed Testing (Android TWA) — LIVE & IN PROGRESS (Day 11 of 14)
- **Active Release**: `v1.10.6 (11)` live on **Closed Testing — Alpha** (`100%` rollout across 178 countries, `19,816` supported devices, Target SDK 36) following initial `v1.10.5 (10)` release — **0 policy issues** and **0 crashes / 0 ANRs**.
- **14-Day Continuous Progress**: **"12 testers have currently been opted in for 11 days continuously"** (3 days remaining → **Projected Production Unlock: Dec 24, 2026**).
- **TestersCommunity**: `25 / 25` active testers (**Day 12 of 16**, `70%` complete; 16–25 daily active installed devices).
- **IP & Brand Hygiene**: IP Australia trademark check confirmed `0` conflicts for **"Project Tandem"** across all classes (always use `"Project Tandem"` publicly; avoid standalone `"Tandem"`).

#### Ready-to-Paste Google Play Production Access Questionnaire Answers (All 10 Questions, `<= 300 chars` each)
1. **How did you recruit users for your closed test?**
   > `We recruited 25 testers via TestersCommunity Google Group alongside Australian dual-income couples and prospective property buyers from our target audience, maintaining 12+ opted-in testers continuously across the 14-day closed testing period.`
2. **How easy was it to recruit testers for your app?**
   > `Easy` *(radio option)*
3. **Describe the engagement you received from testers during your closed test:**
   > `Testers actively tested onboarding, FY 2026-27 ATO calculations, What-If scenarios, Dark Mode, and Android navigation across 16-25 daily active devices. We received structured usability, ASO, and compatibility reports with zero crashes or ANRs.`
4. **Provide a summary of the feedback that you received from testers. Include how you collected the feedback.**
   > `Feedback was collected via TestersCommunity reports, direct messages, and our in-app feedback form. Testers recommended expanding the Play description, adding Dark Mode/theme options, fixing Android Back navigation with an exit prompt, and smoothing em-dash copy.`
5. **Who is the intended audience for your app?**
   > `Australian dual-income couples, families, and property buyers who want a private, local-first household budget calculator to understand post-tax cashflow, super estimates, mortgage offsets, and what-if life scenarios without bank logins.`
6. **Describe how your app provides value to the users.**
   > `Project Tandem calculates true post-tax monthly surplus using FY 2026-27 ATO rules, models 8-state stamp duty and offset savings, and enables encrypted local-only partner sharing, helping couples make informed decisions while keeping 100% of their data private.`
7. **How many installs do you expect your app to have in your first year?**
   > `10k - 100k` *(radio option; adjust conservatively if preferred)*
8. **What changes did you make to your app based on what you learned during your closed test?**
   > `We shipped System/Light/Dark themes, Android Back navigation for dialogs and tabs, an exit confirmation prompt on TWA root, cleaner punctuation copy, code-split offline bundles, and an expanded ASO-compliant Play Store listing, plus edge-to-edge safe-area polish.`
9. **How did you decide that your app is ready for production?**
   > `Android Vitals showed 0 crashes and 0 ANRs across 12+ continuous tester days. We verified full automated coverage (Vitest unit + Playwright E2E + edge smoke checks), local-first privacy with zero data collection, and clear general-information disclaimers.`
10. **What did you do differently this time?**
    > `We ran a structured 14-day multi-device closed test, audited our Play listing via ASO scoring, and resolved every UX finding (themes, Android Back behavior, exit prompt, typography) through automated code review, QA, FinOps, and edge checks before release.`

#### Day-14 Google Play Production Promotion Checklist
- [ ] Confirm Play Console shows `"12 testers have currently been opted in for 14 days continuously"` (~Dec 24, 2026).
- [ ] Paste the updated `App Name` (`Project Tandem: Budget Calc`), `Short Description`, `Full Description`, and `What's New` from [`docs/PLAY_STORE_LISTING.md`](./PLAY_STORE_LISTING.md) into Main Store Listing.
- [ ] Verify Privacy Policy (`https://projecttandem.app/privacy.html`), Terms of Service (`https://projecttandem.app/terms.html`), and `support@projecttandem.app`.
- [ ] Upload the latest refreshed Play Store phone screenshots (`public/store-assets/screenshot-1-overview.png` to `screenshot-6-onboarding.png`) if updated after UI changes.
- [ ] Submit the 10 Production Access answers above and promote `v1.10.6 (11)` (or next signed `vX.Y.Z` `.aab`) after Google Play approval.

### Step 4 — Two-Step `v2.0.0` Rollout, Stripe Live Setup & Web Public Launch (~Dec 26, 2026)
1. **Wait for Play Store Production Approval**: Keep `DEFAULT_FEATURE_FLAGS.proCheckout = false` and `labsAi = false` during Closed Testing so Play Store reviewers and testers see a 100% free, zero-checkout experience.
2. **Stripe Live Payment Link Setup (5 Steps)**:
   1. Complete Stripe business, ABN/sole-trader, and bank payout verification in **Live mode** (`dashboard.stripe.com`).
   2. Create a one-time Product: **`Project Tandem — Lifetime Pro`**, price **`A$19.99 AUD`** (one-time payment, GST posture verified with your accountant).
   3. Create a **Payment Link** for that product and set **After payment -> Redirect to your website**: `https://projecttandem.app/?pro=activated` (enable customer receipt emails).
   4. Configure the public `https://buy.stripe.com/...` URL either as build-time env var `VITE_STRIPE_PAYMENT_LINK_URL` in Cloudflare Pages / GitHub Actions OR by updating `DEFAULT_STRIPE_TEST_PAYMENT_LINK_URL` in `src/config/proBillingConfig.ts`. (`resolveProBillingConfig()` validates `https://buy.stripe.com/...` and flips `isTestMode: false` automatically, removing the `"Stripe Test Mode"` badge.)
   5. Smoke-test checkout at `https://projecttandem.app/?labs=pro`, confirm redirect strips `?pro=activated` and unlocks Pro locally, and verify `PRO-04` keeps Android TWA 100% free.
3. **Flip `v2.0.0` Live via Instant OTA**: Enable `labsAi: true` and `proCheckout: true` (Web-only — Android TWA remains **100% free** for `v2.0` via `isAndroidTwaContext()` to stay strictly Google Play Billing compliant), tag `v2.0.0`, and verify live edge smoke checks.
4. **Community Launch**: Launch publicly on Product Hunt, Show HN, `r/AusFinance`, and `r/AusProperty` using [`docs/LAUNCH_COPY.md`](./LAUNCH_COPY.md) and the `1200×630` editorial `public/og-card.png`.

---

## Post-Launch Roadmap: v2.0 AI Inference Layer

### Core Design Guardrails
- **Translator, Not Adviser**: The AI layer **never gives financial, tax, or superannuation advice** and **never performs financial math**. It strictly translates natural language into validated JSON patches consumed by Project Tandem's deterministic ATO engine.
- **Zero-Math-Hallucination Guarantee**: Every dollar figure shown to users continues to come 100% from `src/domain/calculator.ts` and `src/domain/propertyPlanner.ts`.

### Shipped `v2.0` Capabilities on `main`

#### Always-On Free Features Already Live on `main`
1. **Offset Account & Redraw Simulator** (`src/domain/offsetCalculator.ts`, `src/features/scenarios/OffsetSimulator.tsx`):
   - Deterministic month-by-month 100% offset + extra repayment simulation showing total interest saved, years/months shaved off loan, Year-1 interest saved, and `ATO_TAX_CONFIG`-derived equivalent pre-tax savings return.
2. **Side-by-Side Scenario Comparison Matrix** (`src/features/scenarios/ScenarioComparisonTable.tsx`):
   - Responsive comparison table across Baseline and all saved What-If scenarios (Take-Home/mo, Expenses/mo, Net Surplus/mo with signed Δ, and Super/mo).
3. **1-Tap & 2-Factor Encrypted Partner Share Links** (`src/services/partnerShare.ts`, `src/features/modals/PartnerShareImportModal.tsx`):
   - Client-side AES-256-GCM snapshot links embedded strictly in `#share=v1` / `#share=v2` (optional PBKDF2 passphrase) URL hash fragments — never transmitted to HTTP servers — with review-before-import protection.
4. **Opt-In Local App Lock (PIN & WebAuthn Biometrics)** (`src/services/appLock.ts`, `src/features/modals/AppLockOverlay.tsx`):
   - Salted PBKDF2-SHA256 (`120,000` iterations) 4–6 digit local PIN + optional Face ID / Touch ID / Fingerprint / Windows Hello, 5-minute hidden auto-lock, and 2-step Forgot PIN reset.
5. **Terms of Service & Privacy Policy** (`public/terms.html`, `public/privacy.html`):
   - Zero-script Editorial Warm Paper legal pages with Australian Consumer Law & ASIC/TPB general-information disclosures.

#### Staged Behind Default-Off Flags (`?labs=ai` & `?labs=pro`) Until Play Store Production Approval (~Dec 24–26)
1. **Natural-Language "What-If" Scenario Builder, Quick Expense Paste + Undo & `en-AU` Voice Input** (`?labs=ai`, `src/features/scenarios/NlScenarioBar.tsx`, `src/features/expenses/NlExpensePasteCard.tsx`, `src/utils/voiceInput.ts`):
   - Supports part-time/parental leave, raises/cuts, childcare, **Mortgage Rate Hikes**, **8-State AU Property Purchases**, **Super Salary Sacrifice**, and **HECS/HELP** toggles with multi-clause partner inheritance → live deterministic ATO delta preview → one-tap `actions.addScenario(...)`, plus pasted/dictated `Expense[]` with an 8-second Undo banner.
2. **1-Page Printable / PDF Household Clarity Summary** (`src/domain/summaryReport.ts`, `src/features/modals/HouseholdSummaryPrintSheet.tsx`):
   - Clean A4 `@media print` snapshot for money dates and mortgage broker meetings.
3. **Web-Only Lifetime Pro (A\$19.99 One-Time) Power Outputs & AI Pack** (`?labs=pro`, `src/config/proBillingConfig.ts`, `src/state/proEntitlement.ts`):
   - **Pro Pack (Web-only)**: 1-Page PDF Summary + On-Device AI Labs & Voice + Unlimited Saved Scenarios (beyond `FREE_SCENARIO_LIMIT = 2`).
   - **Free Forever**: Core ATO FY 2026–27 calculator, Calm Home, 60-second onboarding, up to 2 saved scenarios, Offset Simulator, Scenario Comparison Matrix, Mortgage Rate Hike, 8-State Property Planner, Encrypted Partner Share Links, Local App Lock, and JSON/CSV backups.
   - **Android TWA**: 100% Free for `v2.0` (`isAndroidTwaContext()` hides Stripe everywhere). Local-first cross-device restore via `support@projecttandem.app` receipt link (`$0/mo` backend).

### Architecture & Post-Launch Graduation
- **Tier 1 (Shipped Behind `labsAi: false` — $0/mo, Zero Cloud Data)**: Chrome Built-in AI (`LanguageModel` / Gemini Nano via `src/services/localAiAdapter.ts`) + deterministic local NLP parser fallback (`src/domain/nlScenarioParser.ts`), preserving the 100% local-first privacy posture. Graduate to default-on (`v2.0.0`) after real launch feedback.
- **Tier 2 (Optional Post-Launch Cloud Fallback — Deferred)**: Only if real iOS/Safari users consistently need cloud-level reasoning, add an opt-in stateless Cloudflare Pages Function (`/api/parse-scenario`) backed by Gemini Flash-Lite or Workers AI with strict JSON schema output, Cloudflare Turnstile bot protection, rate limiting, zero request logging, and updated Privacy Policy / Play Data Safety disclosures.
