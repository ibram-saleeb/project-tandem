# Changelog

All notable changes to **Tandem** (Project Tandem) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased] — v2.0.0 Staging (Live on `main` Behind Feature Flags)

### Added & Changed (Phase A — Design System & Read-Only UI Audit)
- **Design System & Product Context (`DESIGN.md`, `PRODUCT.md`, `.oxlintrc.json`)**: Added canonical Editorial Warm Paper / Forest-Obsidian `DESIGN.md` (`@google/design.md` lint `errors: 0`) and `PRODUCT.md`, plus updated `.oxlintrc.json` config.
- **Design & Review Skills (`.agents/skills/impeccable/`, `.agents/skills/hallmark/`, `.agents/skills/agent-1-cto/SKILL.md`, `.agents/skills/agent-2-reviewer/SKILL.md`)**: Installed Impeccable and Hallmark skills and wired them into Agent 1 (CTO) and Agent 2 (Reviewer) workflows.
- **Read-Only UI & Accessibility Audit (`docs/UI_DESIGN_AUDIT.md`)**: Documented validation baseline (`oxlint` `0` warnings/`0` errors on 135 files, `0` `transition: all` rules, `6` `prefers-reduced-motion` blocks) and prioritized Phase B findings: **50** `<input>`/`<select>` controls missing `id`/`name`, **164** hardcoded CSS color literals outside `src/styles/tokens.css`, `overflow-x: hidden` + `max-width: 100vw` vs. `overflow-x: clip`, global reduced-motion coverage (`fadeIn`, `.ring-bar`), `sloplint.mjs` findings on `public/privacy.html` & `public/terms.html`, and **11** remaining config/domain em-dash string literals (`0` modifications to `src/` or `public/`).

## [1.10.8] - 2026-12-24

### Fixed
- **Dependency Security Fix (`package-lock.json`)**: Updated `es-toolkit` to `>=1.53.1` via `npm audit fix` to resolve `GHSA-mc5p-3gj7-h877` (`0` vulnerabilities) and cut `v1.10.8` (`appVersionCode: 13`) for the signed Android TWA `.aab` and Cloudflare Pages OTA deployment.

## [1.10.7] - 2026-12-24

### Added & Changed
- **Live Stripe Lifetime Pro Payment Link & CI Env Pass-Through (`src/config/proBillingConfig.ts`, `.github/workflows/ci-cd-pipeline.yml`)**:
  - Wired the Live Stripe Payment Link (`https://buy.stripe.com/3cI00icDL3ZIdeB4Pt3sI02` for `Project Tandem — Lifetime Pro`, A$19.99 AUD one-time, redirecting to `https://projecttandem.app/?pro=activated`) as `DEFAULT_STRIPE_PAYMENT_LINK_URL` (`isTestMode: false`) while keeping `DEFAULT_FEATURE_FLAGS` (`labsAi: false`, `proCheckout: false`) off during Google Play Production review.
  - Added `VITE_STRIPE_PAYMENT_LINK_URL` build-time env pass-through across the web build jobs in `.github/workflows/ci-cd-pipeline.yml`.
- **Day-14 Google Play Production Submission & `v1.10.7 (12)` TWA Release (`package.json`, `package-lock.json`, `src/config/version.ts`, `twa-manifest.json`, `docs/LAUNCH_AND_V2_ROADMAP.md`)**:
  - Submitted Google Play Production Access application and updated Main Store Listing (`Project Tandem: Budget Calc`) for review; bumped release metadata to `1.10.7` (`appVersionCode: 12`) to package dark system/navigation bar colors (`#111614`) into a fresh signed `.aab`.

### Previous Staging Updates

### Added & Changed
- **Editorial Dark Mode (`System` | `Light` | `Dark`) & Theme Sync (`src/state/theme.ts`, `src/styles/*.css`, `AboutModal.tsx`, `DesktopSidebar.tsx`, `HeroDashboard.tsx`, `public/privacy.html`, `public/terms.html`, `twa-manifest.json`)**:
  - Added WCAG AA Editorial Forest-Obsidian Dark Mode tokens across `tokens.css`, `layout.css`, `expenses.css`, `overview.css`, `primitives.css` (plus dark-mode `@media print` light reset), `CashflowDonutChart.tsx`, `PartnerTaxBarChart.tsx`, and `FeedbackModal.tsx`.
  - Wired synchronous pre-mount theme application in `src/main.tsx` (zero inline `<script>` tags), `<meta name="theme-color">` syncing (`#111614` / `#F6F4EF`), OS `prefers-color-scheme` tracking, an **Appearance** segmented control in `AboutModal`, and 1-tap theme cycle controls in `DesktopSidebar` and the mobile Tools menu.
- **Single-Sentinel Android/Browser Back Navigation & Prose Cleanup (`src/state/backNavigation.ts`, `src/features/modals/ExitConfirmModal.tsx`, `src/App.tsx`)**:
  - Added single-sentinel `popstate` handling closing dialogs/tools menu and returning non-overview tabs to **Month** before prompting **`Leave Project Tandem?`** on Android TWA / standalone PWA root (with `Tab`/`Shift+Tab` focus wrap, focus restore, and clean double-back / `"Exit app"` termination without sentinel re-arm).
  - Cleaned conversational body prose em-dashes across `AboutModal.tsx`, `DesktopSidebar.tsx`, `ExportModal.tsx`, `PartnerShareImportModal.tsx`, `NlScenarioBar.tsx`, `NlExpensePasteCard.tsx`, and `PropertyPlanner.tsx`.
- **Vite 8 Bundle Splitting & Offline SW Asset Precaching (`vite.config.js`, `src/App.tsx`)**:
  - Configured Rolldown `codeSplitting` (`vendor-react`, `vendor-icons`), lazy-loaded non-initial tabs and secondary modals via `React.lazy` + `<Suspense>`, and updated `stampServiceWorkerPlugin()` to inject all **22/22** built `/assets/*.{js,css}` files into `dist/sw.js` `APP_SHELL_ASSETS` — cutting the entry JS chunk from `505.68 kB` (`144.21 kB` gzip) down to **`101.27 kB`** (`27.79 kB` gzip) with zero `>500 kB` chunk warnings.
- **Stripe Live Env Plumbing & Validation (`src/vite-env.d.ts`, `src/config/proBillingConfig.ts`)**:
  - Added `VITE_STRIPE_PAYMENT_LINK_URL` build-time override support with strict HTTPS `buy.stripe.com` URL validation (no creds, default port only, `>= 6` chars after optional `test_`), automatic `isTestMode` derivation, and safe test-link fallback while keeping `DEFAULT_FEATURE_FLAGS` default-off during Closed Testing.
- **Play Store ASO Upgrade, 10-Question Production Access Form & 6-Endpoint Edge Smoke (`docs/PLAY_STORE_LISTING.md`, `docs/LAUNCH_AND_V2_ROADMAP.md`, `scripts/smoke-check-edge.js`)**:
  - Actioned all 3 TestersCommunity reports (`Title` 27/30, `Short` 77/80, `Full` 3,604 chars, `"budget calculator"` 4x, `"tax"` 2.78%, `What's New` 445/500, 0 emojis / `!` / em-dashes / Stripe mentions; refreshed Play Store & PWA screenshots; documented all 10 Play Production Access Q&A `<= 263` chars each + 5-step Stripe Live guide + Day-14 checklist).
  - Extended `scripts/smoke-check-edge.js` to verify `/privacy.html` and `/terms.html` (HTTP 200, zero `<script>`, ACL/non-advice notices), and added `<!--email_off-->` + `Cache-Control: no-transform` on both legal pages so Cloudflare Edge never injects `email-decode.min.js` — **545/545** Vitest + **98/98** Playwright passing.
- **Launch & Store Documentation Refresh (`docs/LAUNCH_AND_V2_ROADMAP.md`, `docs/LAUNCH_COPY.md`, `docs/PLAY_STORE_LISTING.md`)**:
  - Updated `LAUNCH_AND_V2_ROADMAP.md` for `v1.10.6 (11)` Closed Testing Alpha (Day 11/14), separated always-on free `v2.0` features from flagged Pro/AI Labs, and added `≤300`-char Google Play Production Access questionnaire answers.
  - Updated `LAUNCH_COPY.md` (`r/AusFinance`, `r/AusProperty`, Product Hunt / Show HN) to highlight the Offset Simulator, Scenario Comparison Matrix, Encrypted Partner Share Links, Local App Lock, and On-Device NL/Voice + 1-Page PDF Summary, and refreshed `PLAY_STORE_LISTING.md` with a `<500`-char `What's New` release notes template.
- **Dependency Hygiene (`#14`–`#18`)**:
  - Merged Dependabot updates (`vite 8.4.4`, `typescript 7.1.2`, `lucide-react 1.94.0`, `@playwright/test 1.66.0`, `@types/react 19.3.4`) — **464/464** Vitest + **93/93** Playwright passing with `0` vulnerabilities.

## [1.10.6] - 2026-12-20

### Added & Changed
- **Terms of Service & User Agreement (`public/terms.html`, `public/privacy.html`, `AboutModal.tsx`, `DesktopSidebar.tsx`, `public/sitemap.xml`)**:
  - Added a standalone, zero-script Editorial Warm Paper **Terms of Service & User Agreement** (`https://projecttandem.app/terms.html`) covering ASIC/TPB general-information non-advice disclosures, local-first storage / backup / App Lock PIN & `#share=` encrypted link responsibilities, MIT code vs. Project Tandem brand IP, optional Web-only Lifetime Pro (14-day refund + receipt restore via `support@projecttandem.app`), and explicit preservation of non-excludable **Australian Consumer Law** (*Competition and Consumer Act 2010 (Cth)*, Schedule 2) rights under NSW & Australian law.
  - Cross-linked `/terms.html` and `/privacy.html` (updating `privacy.html` with local App Lock & `#share=` fragment disclosures and `support@projecttandem.app`), surfaced **Terms of Service** in `AboutModal` (header links + optional Web Pro note) and **Privacy** / **Terms** in `DesktopSidebar`, and added `/terms.html` to `public/sitemap.xml`.
- **Android 15/16 Edge-to-Edge TWA Cleanup & Web Safe-Area Insets (`scripts/patch-twa-edge-to-edge.js`, `.github/workflows/ci-cd-pipeline.yml`, `index.html`, `src/styles/layout.css`, `src/styles/primitives.css`)**:
  - Added deterministic Bubblewrap post-update patcher (`scripts/patch-twa-edge-to-edge.js`) wired into CI (`@bubblewrap/cli@1.28.1` / `targetSdkVersion 36` / `androidbrowserhelper:2.8.0`) to declare `androidx.core:core:1.17.0`, inject `WindowCompat.enableEdgeToEdge(getWindow())` in `LauncherActivity.onCreate`, and strip redundant unlocked `setRequestedOrientation(SCREEN_ORIENTATION_UNSPECIFIED)` blocks.
  - Added `viewport-fit=cover` to `index.html`, `public/privacy.html`, and `public/terms.html`, added `env(safe-area-inset-*)` padding across `.desktop-sidebar`, `.main-content-layout`, `.mobile-bottom-nav`, `.modal-backdrop`, and `.app-lock-overlay` (fixing `.app-lock-overlay` background token to `var(--bg-main)`), and bumped `package.json`, `src/config/version.ts`, and `twa-manifest.json` to **`1.10.6` (`appVersionCode: 11`)** — **464/464** Vitest unit tests + **93/93** Playwright E2E specs passing.
- **Agent 5 Shipper Subagent & 5-Agent Convention (`.agents/skills/agent-5-shipper/SKILL.md`, `.agents/AGENTS.md`, `.agents/rules/agent-roles.md`)**:
  - Upgraded the workspace operational convention to a **5-Agent Framework**, adding **Agent 5 (`agent-5-shipper`)** as an isolated fresh-context release & deployment engineer responsible for pre-ship keystore/governance verification, Conventional Commits & SemVer tags, GitHub Actions CI/CD monitoring, signed `.aab` artifact retrieval, and live Cloudflare Edge smoke checks.

## [Unreleased] — Earlier v2.0.0 Staging (Live on `main` Behind Feature Flags)

### Added
- **Local-First App Lock (PIN & Biometrics) & 2-Factor Partner Share (`src/services/appLock.ts`, `src/features/modals/AppLockOverlay.tsx`, `src/services/partnerShare.ts`)**:
  - Added opt-in **App Lock** in `AboutModal` using a salted PBKDF2-SHA256 (`120,000` iterations) 4–6 digit local PIN + optional WebAuthn platform biometrics (Face ID, Touch ID, Android Fingerprint, Windows Hello), 5-minute background auto-lock, full UI unmount while locked (`AppLockOverlay`), and a 2-step **Forgot PIN** local reset escape hatch — zero accounts, zero servers.
  - Upgraded Partner Share links with optional **2-Factor Passphrase (`#share=v2.<salt>.<iv>.<ciphertext>`)** deriving the AES-256-GCM key via PBKDF2-SHA256 (zero key stored in the URL), with inline passphrase prompt and retry in `PartnerShareImportModal` while keeping 1-tap `v1` links 100% supported.
- **1-Tap Encrypted Partner Share Link (`src/services/partnerShare.ts`, `src/features/modals/PartnerShareImportModal.tsx`, `ExportModal.tsx`, `App.tsx`)**:
  - Added zero-backend **AES-256-GCM** encrypted household snapshot sharing embedded strictly in the URL hash fragment (`#share=v1.<key>.<iv>.<ciphertext>` — never sent to HTTP servers or Cloudflare logs), with strict byte/length/UTF-8/prototype-pollution guards.
  - Added **Share Snapshot with Partner** card (100% Free Forever) inside `ExportModal` and an accessible **Review-Before-Import** confirmation modal (`PartnerShareImportModal`) that strips `#share=...` immediately from history, prevents onboarding focus collisions, and never overwrites local data without explicit confirmation.
- **Offset Account & Redraw Simulator (`src/domain/offsetCalculator.ts`, `src/features/scenarios/OffsetSimulator.tsx`)**:
  - Added deterministic month-by-month Australian 100% offset account & extra monthly repayment simulation computing exact **Total Interest Saved**, **Years & Months Shaved Off Loan**, **Year-1 Interest Saved**, and **Equivalent Pre-Tax Savings Rate** derived live from `ATO_TAX_CONFIG` brackets + Medicare levy (`getHighestMarginalTaxRatePercent`).
  - Added **Offset** tab to the What-If 4-tool playground switcher (`Life & Income` | `Rate Hike` | `Offset` | `Property Planner`) with quick presets (`$25k`–`$150k` offset, `+$0`–`+$1,000/mo` extra) and 1-click **Apply Extra Repayment as What-If**.
- **Side-by-Side Scenario Comparison Matrix (`src/features/scenarios/ScenarioComparisonTable.tsx`)**:
  - Added a horizontally scrollable comparison table inside What-If (`Normal Month` vs. all saved scenarios: Take-Home/mo, Expenses/mo, Net Surplus/mo with live signed Δ, and Super/mo) with clickable column headers to switch active scenarios.
- **On-Device AI Schema Upgrade (`src/services/localAiAdapter.ts`)**:
  - Updated `SCENARIO_SYSTEM_PROMPT` so Chrome Built-in AI (`LanguageModel`) natively outputs optional `salarySacrificeAnnual` and `hasHecsHelpDebt` fields on `incomePatches`.
- **Deeper Australian Natural-Language Scenarios & `en-AU` Voice Input (`?labs=ai`, Default-Off)**:
  - Extended `src/domain/calculator.ts`, `src/domain/scenarios.ts`, and `src/domain/types.ts` with optional scenario tax overrides (`salarySacrificeAnnual`, `hasHecsHelpDebt`), preserving ATO reportable-super HECS repayment income (`taxableIncome + salarySacrificeAnnual`).
  - Extended `src/domain/nlScenarioParser.ts` with deterministic **Mortgage Rate Hike**, **8-State AU Property Purchase**, **Super Salary Sacrifice**, and **HECS/HELP** clauses plus multi-clause partner inheritance (`"Sam salary sacrifices $10k to super and pays off HECS"`).
  - Added zero-dependency `en-AU` Web Speech API dictation (`src/utils/voiceInput.ts`) wired into `NlScenarioBar.tsx` and `NlExpensePasteCard.tsx`, plus a 1-tap 8-second **Undo Banner** for Quick Paste Expenses in `ExpenseSection.tsx`.
- **1-Page Printable / PDF Household Clarity Summary (`src/domain/summaryReport.ts`, `src/features/modals/HouseholdSummaryPrintSheet.tsx`, `ExportModal.tsx`)**:
  - Added a clean A4 `@media print` household snapshot summarizing take-home pay, ATO tax & super, expense breakdown, and active What-If scenario (100% client-side, zero cloud upload).
- **Web-Only Lifetime Pro (A\$19.99) Power Outputs & AI Pack Plumbing (`?labs=pro`, Default-Off)**:
  - Added `src/config/proBillingConfig.ts` (`FREE_SCENARIO_LIMIT = 2`, `isAndroidTwaContext`, `canShowWebStripeCheckout`, `hasProFeatureAccess`) and `src/state/proEntitlement.ts` (`?pro=activated` local persistence + URL cleanup).
  - Wired Web-only Pro gating across `ExportModal.tsx` (1-Page PDF Summary), `AboutModal.tsx` (On-Device AI Labs + `support@projecttandem.app` receipt-restore note), and `ScenarioEngine.tsx` (unlimited saved scenarios beyond 2 free), while strictly hiding Stripe and keeping 100% of features unlocked inside Android TWA (`android-app://`) and default `proCheckout: false`.
- **Editorial Open Graph Card, Sitemap & Edge Polish**:
  - Generated `public/og-card.png` (`1200×630` PNG), wired `og:image`/`twitter:image` in `index.html`, added `public/sitemap.xml` linked from `public/robots.txt`, narrowed `Permissions-Policy` in `public/_headers` to `microphone=(self)` for same-origin voice input, and added the newly-reset Android Upload Key SHA-256 to `public/.well-known/assetlinks.json`.

### Changed & Fixed
- Specified `expectedInputs`/`expectedOutputs` (`languages: ['en']`) in `src/services/localAiAdapter.ts` and aligned exact-dollar `totalMonthlySpend` rounding in `CashflowDonutChart.tsx`.
- Merged Dependabot dependency updates (`vite 8.4.2`, `@types/node 26.6.12`, `recharts 3.11.3`, `lucide-react 1.89.0`, `oxlint 1.97.0`) — **401/401** Vitest unit tests + **82/82** Playwright E2E specs passing with `0` vulnerabilities.

---

## [1.10.5] - 2026-12-08

### Added & Changed
- **Custom Production Domain Migration (`https://projecttandem.app`)**:
  - Registered `projecttandem.app` on Cloudflare Registrar and bound both `projecttandem.app` and `www.projecttandem.app` to Cloudflare Pages (`project-tandem`) with automatic HTTPS/CNAME.
  - Updated canonical/Open Graph/Twitter metadata (`index.html`), `AboutModal.tsx` share URL, `public/privacy.html`, `twa-manifest.json` (`host: "projecttandem.app"`, `appVersionName: "1.10.5"`, `appVersionCode: 10`), `scripts/smoke-check-edge.js`, `.github/workflows/ci-cd-pipeline.yml`, `e2e/v170-launch-readiness.spec.js`, and launch/store docs.
- **v2.0 Local-First AI Inference Layer Preview (PR #8 — Default-Off Behind `labsAi` Flag)**:
  - Added opt-in feature flag config (`src/config/featureFlags.ts`, `?labs=ai` or **About → Natural-Language Input Helper**, default `false`).
  - Added pure deterministic NL-to-JSON Scenario & Expense parser + strict AI patch validator (`src/domain/nlParserTypes.ts`, `src/domain/nlScenarioParser.ts`, +60 Vitest tests).
  - Added Chrome Built-in AI (`LanguageModel` / Gemini Nano) on-device adapter with automatic deterministic fallback (`src/services/localAiAdapter.ts`, +15 Vitest tests, zero external runtime APIs / `$0/mo` runtime cost).
  - Added review-before-apply Labs UI in Scenarios (`NlScenarioBar.tsx`) and Expenses (`NlExpensePasteCard.tsx`), plus 4 Playwright E2E specs (`e2e/v200-labs-ai.spec.js`) — **313/313** Vitest + **72/72** Playwright.

---

## [1.10.4] - 2026-12-08

### Added & Changed
- **Auto-Open 60-Second First-Run Onboarding (`src/App.tsx`, `scripts/generate-play-store-assets.js`, `twa-manifest.json`)**:
  - Updated `App.tsx` to auto-open the 3-step **60-Second Onboarding Reveal** immediately on brand-new visits (`() => !appState.onboardingCompleted`) so first-time users see a calm, focused 2-field welcome instead of the full demo dashboard.
  - Clicking `"Skip & explore demo"` or completing onboarding persists `onboardingCompleted: true` so it never auto-opens again; pressing `Escape` or `×` closes the modal while leaving the non-blocking welcome banner available; returning users with existing `localStorage` data are never interrupted.
  - Synced `package.json`, `src/config/version.ts`, and `twa-manifest.json` (`1.10.4` / `appVersionCode: 9`), and updated `e2e/v1100-calm-onboarding.spec.js` + shared `e2e/helpers/onboarding.js` across all 15 E2E specs (238/238 Vitest + 68/68 Playwright).

---

## [1.10.3] - 2026-12-08

### Added & Changed
- **Editorial Privacy Policy & General Information Notice (`public/privacy.html`)**: Restyled `privacy.html` to match the Editorial Warm Paper palette (`#F6F4EF` / `#165B46`), added a prominent **Section 4: General Information & Non-Advice Disclaimer** (covering personal financial, superannuation, credit, and tax advice), added a back link to `/`, updated effective date to December 8, 2026, and kept zero scripts / zero external assets for strict CSP compliance.
- **Android TWA Version Sync (`twa-manifest.json`, `package.json`, `src/config/version.ts`)**: Synced `appVersionName` to `1.10.3` and bumped `appVersionCode` from `7` to `8` ready for Google Play Console `.aab` packaging.
- **Infrastructure E2E Coverage (`e2e/infra-security.spec.js`, `e2e/v170-launch-readiness.spec.js`)**: Added `INFRA-07` verifying `/privacy.html` HTTP 200, zero `<script>` tags, Editorial Warm Paper `#F6F4EF` theme, non-advice disclaimer, mobile `390×844` zero overflow, and working back navigation (68/68 Playwright E2E + 238/238 Vitest).

---

## [1.10.2] - 2026-12-08

### Added & Changed
- **Neutral Calculator & Australian Compliance Hardening (ASIC Generic Calculators / TPB Hygiene)**:
  - Replaced the gamified `"Tax-Smart Super"` milestone in `src/domain/momentum.ts` with a neutral `"Household Setup"` milestone (`id: 'household_setup'`, unlocked via `onboardingCompleted` with `"Personalise in 60s"` CTA) so the app never nudges or gamifies superannuation/tax strategies.
  - Neutralized prescriptive UI labels across `SuperOptimizer.tsx`, `IncomeSection.tsx`, `HeroDashboard.tsx`, `AboutModal.tsx`, and `App.tsx` (`"Super Optimizer"` → `"Super Estimator"`, `"Boost Super"` → `"Super Cap"`, `"Max Cap"` → `"Cap Limit"`, `"5-Yr Super Boost"` → `"5-Yr Illustrative Super"`, `"Super boost applied"` → `"Super estimate updated"`).
  - Exported `GENERAL_INFO_DISCLAIMER` from `src/config/atoTaxConfig.ts` and surfaced inline `.compliance-estimate-note` (`role="note"`) general-information / non-advice notices across Calm Home, Income (`Salaries & Tax` + `Super Estimator`), and `PropertyPlanner`, and synced [docs/PLAY_STORE_LISTING.md](docs/PLAY_STORE_LISTING.md) & [docs/LAUNCH_COPY.md](docs/LAUNCH_COPY.md).
  - Updated `src/domain/momentum.test.ts` and E2E suites (`v160`, `v180`, `v181`, `v190`) to verify the neutral milestone and inline compliance notices (238/238 Vitest + 67/67 Playwright).

---

## [1.10.1] - 2026-12-07

### Added & Changed
- **Valid `robots.txt` (`public/robots.txt`)**: Added canonical `User-agent: *` / `Allow: /` so Cloudflare Pages serves a valid `robots.txt` instead of falling back to `index.html`, lifting Lighthouse SEO from 92 to 100.
- **CSP-Safe Non-Blocking Google Fonts (`index.html`, `src/main.tsx`)**: Deferred the Google Fonts stylesheet via `media="print"` (with `<noscript>` fallback) and activated it in `src/main.tsx` with zero inline scripts/event handlers—eliminating ~1,089 ms of mobile render-blocking time while keeping strict `script-src 'self'` CSP intact.
- **Infrastructure E2E Coverage (`e2e/infra-security.spec.js`)**: Added `INFRA-06` verifying `GET /robots.txt` returns non-HTML HTTP 200 and `#google-fonts-stylesheet` loads non-blockingly without inline `onload` handlers (67/67 Playwright E2E + 238/238 Vitest).

---

## [1.10.0] - 2026-12-07

### Added & Changed
- **3-Step 60-Second First-Run Onboarding Reveal (`src/domain/onboarding.ts`, `src/features/onboarding/OnboardingRevealModal.tsx`, `src/state/schema.ts`, `src/state/householdReducer.ts`, `src/state/useHouseholdStore.ts`)**:
  - Added a guided 3-step onboarding flow (`Partner names` → `Gross annual salaries` → `Monthly savings goal` → `Freedom-Number Reveal`) with live ATO FY 2026–27 calculations, monogram avatar previews, keyboard focus trapping, and a `"Skip & explore demo"` button on both the non-blocking first-run banner and inside the modal.
  - Added safe `onboardingCompleted` persistence (`false` on fresh installs, automatically normalized to `true` for existing users & legacy backups so returning households and automated tests are never interrupted) plus anytime re-entry via `"60s Setup"` in the Desktop Sidebar and Mobile Tools menu.
- **3-Layer Calm Home Dashboard (`src/features/overview/HeroDashboard.tsx`, `src/styles/overview.css`)**:
  - Decluttered the Month Overview into a breathable, centered 3-layer Editorial Warm Paper layout: **Layer 1** (Hero Freedom Card with plain-language `buildCalmSummaryText()` summary, interactive savings slider/chips, and cashflow proportion bar) → **Layer 2** (1-Tap Quick Play strip, Interactive 2×2 KPI Bento Tiles, and Close Out Month CTA) → **Layer 3** (progressive-disclosure drawer `Household Intelligence & Couple Momentum` collapsed by default with live wins/streak summary pills).
- **`v1.10.0` Automated Test Coverage (`src/domain/onboarding.test.ts`, `src/state/schema.test.ts`, `src/state/householdReducer.test.ts`, `e2e/v1100-calm-onboarding.spec.js`)**: Added 15 new Vitest unit tests (238/238 total) and 3 new Playwright E2E specs (66/66 total) verifying onboarding completion, skip/legacy persistence, 3-layer Calm Home progressive disclosure, and zero horizontal overflow on desktop & mobile.

---

## [1.9.1] - 2026-12-07

### Added & Changed
- **Interactive 2×2 KPI Bento Tiles (`src/features/overview/HeroDashboard.tsx`, `src/styles/overview.css`)**: Replaced the passive 4-row cashflow list with tappable Bento tiles (`Coming in` → Income `Salaries & Tax`, `Going out` → Expenses, `Super building` → Income `Super Optimizer`, and `Monthly savings target` with live `%` funded badge), complete with hover lift, animated directional arrow, and tactile press physics.
- **1-Tap Quick Play Impulse Strip (`src/features/overview/HeroDashboard.tsx`, `src/features/scenarios/ScenarioEngine.tsx`, `src/App.tsx`)**: Added a 3-card Quick Play strip inside the Hero Cockpit (`Rate Hike`, `Buy a Home`, `Boost Super`) that deep-links directly into each interactive playground (`activeToolTab` / `incomeSubView`).
- **Tactile Slider, Clickable Milestone Pills & Motion Craft (`src/features/overview/HeroDashboard.tsx`, `src/styles/overview.css`)**: Crafted a custom-filled savings slider (`--slider-fill` track + bespoke 20px thumb), subtle editorial radial hero surface depth, directly clickable Couple Momentum milestone pills, and smooth entrance/press motion (all honoring `prefers-reduced-motion: reduce`).
- **`v1.9.1` Automated Test Coverage (`e2e/v190-cockpit.spec.js`)**: Added `V191-01` (Desktop `1280×800`) and `V191-02` (Mobile `390×844`) verifying dynamic `--slider-fill`, Quick Play deep-links, 2×2 KPI Bento geometry & navigation, clickable milestone pills, and zero horizontal overflow across 63 Playwright E2E tests and 223 Vitest unit tests.

---

## [1.9.0] - 2026-12-07

### Added & Changed
- **Tactile Month Cockpit (`src/features/overview/HeroDashboard.tsx`, `src/styles/layout.css`, `src/styles/overview.css`)**:
  - Upgraded desktop (`>= 960px`, `max-width: 1120px`) to a **2-column Bento cockpit** placing the Hero Ring, Savings Slider, Cashflow Breakdown, and Close Month on the left alongside Couple Momentum and Household Intelligence on the right — eliminating long vertical scrolling.
  - Added an interactive **Monthly Savings Goal Slider** (`aria-valuetext`) and quick-set chips (`$500`, `$1k`, `$1.5k`, `Max`) inside the Hero Cockpit card that animate the progress ring, proportion bar, and `"Savings goal funded"` badge live.
  - Added a mobile (`< 960px`) 3-pill view switcher (**`Cashflow`** | **`Insights`** | **`Wins`**) so each mobile panel fits cleanly in ~1 screen with zero document-scroll fatigue.
- **Focused Tool Switchers on What-If & Income (`src/features/scenarios/ScenarioEngine.tsx`, `src/features/income/IncomeSection.tsx`, `src/App.tsx`)**:
  - Replaced the 2,500px vertical stack on What-If with a 3-tool segmented switcher (**`Life & Income`** | **`Rate Hike`** | **`Property Planner`**) that auto-returns to `Life & Income` when applying a rate hike or property plan so couples immediately see their live comparison delta.
  - Added a 2-view switcher on Income (**`Salaries & Tax`** | **`Super Optimizer`**) and wired Couple Momentum's `Open Super Optimizer` CTA to jump directly into the Super Optimizer view.
- **`v1.9.0` Automated Test Coverage (`e2e/v190-cockpit.spec.js`, updated `v140`/`v160`/`v180`/`v181` E2E suites)**: Verified desktop 2-column Bento geometry, live slider/chip sync, focused tool switchers, mobile `< 1250px` compact scroll height, and zero horizontal overflow across 61 Playwright E2E tests and 223 Vitest unit tests.

---

## [1.8.1] - 2026-12-07

### Added
- **Couple Momentum, Streaks & Progress Milestones (`src/domain/momentum.ts`, `src/features/overview/HeroDashboard.tsx`, `src/styles/overview.css`)**: Pure, zero-migration progress engine derived from live household state tracking 5 meaningful couple milestones (*In the Green*, *Savings Funded*, *Tax-Smart Super*, *Future-Proofed*, *Month Closed*), editorial momentum levels (*Getting Started* → *Building Momentum* → *Strong Stride* → *Financial Clarity*), consecutive on-target calendar month streaks (handling year rollovers and deduplication), and a 1-click **Next win** action CTA.
- **Tactile Editorial Progress Celebrations (`src/ui/CelebrationToast.tsx`, `src/App.tsx`, `src/features/overview/HeroDashboard.tsx`, `src/styles/overview.css`)**:
  - **Savings Target Funded Celebration**: Progress ring subtle emerald glow (`ring-bar-complete`) + `Savings goal funded` / streak badge when monthly savings target hits 100%+.
  - **Month Closed Editorial Sparkle Burst**: Pure-CSS 8-spark warm forest/amber/brass celebration burst and streak counter inside the Month Closed modal (respecting `prefers-reduced-motion`).
  - **Quantified Win Toasts**: Accessible (`role="status"`, `aria-live="polite"`) editorial toasts rewarding concrete progress moves (saving What-If scenarios, boosting pre-tax Super salary sacrifice, and closing a month on target).
- **`v1.8.1` Automated Test Coverage (`src/domain/momentum.test.ts`, `e2e/v181-engagement.spec.js`)**: Added 10 Vitest unit tests covering streak rollovers, gaps, deduplication, and all 5 milestones, plus 2 Playwright E2E specs verifying desktop (`1280×800`) and mobile (`390×844`) engagement flows with zero external requests and zero horizontal overflow.

---

## [1.8.0] - 2026-12-07

### Added
- **Australian Property Purchase & Stamp Duty Planner (`src/config/stampDutyConfig.ts`, `src/domain/propertyPlanner.ts`, `src/features/scenarios/PropertyPlanner.tsx`, `src/domain/types.ts`)**: Interactive property acquisition modeler inside What-If Scenarios covering all **8 Australian states & territories** (`NSW`, `VIC`, `QLD`, `WA`, `SA`, `TAS`, `ACT`, `NT`) for **FY 2026–27** across **First Home Buyer**, **Owner-Occupier**, and **Investor** profiles and **Established**, **New Home**, and **Vacant Land** property types:
  - Isolated statutory duty scales, owner-occupier concessions (`VIC` PPR `<= $550k`, `QLD` Home Concession, `ACT` Owner-Occupier), and FHB exemptions/tapers (`NSW` FHBAS `$800k/$1M` & vacant land `$350k/$450k`, `VIC` `$600k/$750k`, `QLD` established `$700k/$800k` rebate + uncapped new-home/land exemption, `WA` post-7 May 2026 FHOR `$600k/$800k` & land `$450k/$550k`, `SA` uncapped new-home/land relief, `ACT` uncapped HBCS, `NT` quadratic + flat tiers, `TAS` general + `$20k` FHOG note).
  - Deposit readiness, indicative LMI tiers above `80%` LVR, conditional **First Home Guarantee (LMI Waiver)** toggle up to `95%` LVR, APRA `+3.0%` serviceability stress repayment, upfront cash gap & estimated months-to-save projection, and 1-click **Apply Purchase as What-If Scenario** (replacing existing rent/mortgage while keeping utilities for owner-occupiers/FHB, or adding investment debt for investors).
- **`v1.8.0` Automated Test Coverage (`src/domain/propertyPlanner.test.ts`, `e2e/v180-property-planner.spec.js`)**: Added 23 Vitest unit tests verifying all 8 statutory jurisdictions, exact boundaries, LMI/FHG waivers, APRA buffer, replaced housing math, and adversarial inputs, plus 2 Playwright E2E specs verifying Desktop (`1280×800`) and Mobile (`390×844` & `412×915`) flows.

### Changed & Improved
- **Editorial Warm Paper UI & Mobile-First Optimization (`index.html`, `src/styles/*.css`, `public/manifest.json`, `twa-manifest.json`, `CashflowDonutChart.tsx`, `PartnerTaxBarChart.tsx`, `PropertyPlanner.tsx`, `IncomeSection.tsx`, `ExpenseSection.tsx`, `ScenarioEngine.tsx`, `FinancialCopilot.tsx`)**: Replaced dark neon-on-obsidian styling with an Editorial Warm Paper (`#F6F4EF` canvas / `#FFFFFF` ledger cards / `#151A17` ink / `#165B46` forest accent) system pairing `Newsreader` display headings with `Plus Jakarta Sans` tabular numerals, accessible `>= 4.5:1` muted ink & disabled CTA contrast, complete `:focus-visible` keyboard coverage, and mobile-optimized grids (`2×4` state keypad, `3`-way segmented controls, scrollable single-row tab/preset strips, `44px` tap inputs, `$12k` Y-axis ticks, and `2`-column donut legends).
- **Dynamic Stamp Duty & Roadmap Updates (`AssumptionsModal.tsx`, `AboutModal.tsx`, `FeedbackModal.tsx`, `feedback.ts`, `version.ts`, `package.json`, `twa-manifest.json`, docs)**: Added Section 5 with all 8 Revenue Office verification links in `AssumptionsModal`, updated `AboutModal`, swapped shipped `property_planner` for `offset_redraw` in `ROADMAP_FEATURE_OPTIONS` with `APP_VERSION` (`1.8.0`) fallback, and bumped Android TWA to `1.8.0` (`appVersionCode: 7`).

---

## [1.7.0] - 2026-12-07

### Added
- **Free & Local-First Launch Modal (`src/features/modals/AboutModal.tsx`, `src/styles/primitives.css`)**: Replaced legacy trial-gate modal with an always-dismissible `AboutModal` featuring a Web Share / clipboard fallback CTA, Privacy Policy & GitHub repository links, dynamic FY 2026–27 ATO feature highlights, and a direct handoff button to roadmap feedback voting.
- **Zero-Backend GitHub Feedback Builder (`src/utils/feedback.ts`, `src/utils/feedback.test.ts`)**: Added pure helpers (`ROADMAP_FEATURE_OPTIONS`, `clampUsefulnessRating`, `buildFeedbackSummary`, `buildGitHubFeedbackUrl`) with a 1,500-character body cap and UTF-16 high-surrogate boundary protection alongside 12 Vitest unit tests.
- **Social Previews, iOS PWA Polish & Launch Readiness E2E Suite (`index.html`, `e2e/v170-launch-readiness.spec.js`)**: Added Open Graph (`og:*`), Twitter Card (`twitter:*`), `canonical`, `apple-touch-icon`, and `apple-mobile-web-app-title` metadata targeting `https://project-tandem.pages.dev/store-assets/feature-graphic-1024x500.png` with zero inline `<script>` tags, plus 5 Playwright E2E specs verifying metadata, PNG assets, and desktop/mobile `AboutModal` & `FeedbackModal` flows.

### Changed & Removed
- **Removed 14-Day Trial Lockout & Dev Override Bar (`src/state/useTrialState.ts`, `src/features/modals/PaywallModal.tsx`, `src/domain/types.ts`, `src/App.tsx`, `src/ui/DesktopSidebar.tsx`, `src/features/overview/HeroDashboard.tsx`, `src/styles/layout.css`)**: Deleted trial-lockout hook, paywall modal, and `Developer / Testing Override` UI controls; replaced sidebar status pill with `"Free · 100% Local-First"` (`onOpenAbout`).
- **Updated Feedback Modal & Roadmap (`src/features/modals/FeedbackModal.tsx`)**: Removed already-shipped features from roadmap options, added `aria-pressed` states on rating stars, persisted optional local history, and added an explicit user-clicked pre-filled GitHub Issue link alongside clipboard copy.
- **Refreshed Store Graphics, Privacy Policy, Docs & Version (`public/privacy.html`, `scripts/generate-play-store-assets.js`, `public/store-assets/*`, `public/screenshots/*`, `public/manifest.json`, `README.md`, `ARCHITECTURE.md`, `package.json`, `twa-manifest.json`)**: Updated Privacy Policy effective date (`December 7, 2026`) and user-initiated external link disclosure, regenerated Play Store & PWA install screenshots cleanly for `v1.7.0` (`appVersionCode: 6`, `1082x2402` manifest alignment), and updated `ADV-02`, `ARCH-02`, and `V131-01`/`02`/`09` E2E specs.

---

## [1.6.0] - 2026-12-07

### Added
- **Superannuation Salary Sacrifice Optimizer (`src/domain/superOptimizer.ts`, `src/features/income/SuperOptimizer.tsx`, `src/styles/income.css`)**: Interactive pre-tax contribution simulator modeled against the FY 2026–27 ATO `$32,500/yr` concessional cap (`ATO_TAX_CONFIG.superConcessionalCapAnnual`), showing SG vs. sacrifice cap meter, `Max Cap` & preset chips, take-home cost, net super added after 15% fund tax, annual net tax saved, 5-year compounded super wealth boost, reportable-super HECS/HELP invariance notice, cap breach warnings, and 1-click Apply to either partner.
- **Dual-Partner Stress-Test Toggle (`src/features/scenarios/ScenarioEngine.tsx`, `src/styles/scenarios.css`)**: Added partner switcher (`p1` / `p2`, defaulting to `p2`) so couples can stress-test salary drops, parental leave, or single-income scenarios for either partner.
- **`v1.6.0` Automated Test Coverage**: Created `src/domain/superOptimizer.test.ts` (19 Vitest unit tests), expanded `src/domain/calculator.test.ts` (31 unit tests total), and added `e2e/v160-super-optimizer.spec.js` (3 desktop & `390×844` mobile Playwright E2E specs).

### Changed & Hardened
- **ATO Concessional Cap Config & Math Guards (`src/config/atoTaxConfig.ts`, `src/domain/calculator.ts`, `src/features/modals/AssumptionsModal.tsx`)**: Added `superConcessionalCapAnnual: 32500` and `superCapSourceUrl` to `ATO_TAX_CONFIG`, surfaced the cap & verification link in `AssumptionsModal`, and added `Number.isFinite` input guards across `annualiseAmount`, `deannualiseToMonthly`, `calculateTaxAndLevy`, `calculateHecsHelpRepayment`, and `calculatePartnerPosition`.
- **GTM Launch & Store Docs (`docs/PLAY_STORE_LISTING.md`, `docs/LAUNCH_COPY.md`)**: Updated Play Store listing and community launch copy to FY 2026–27 tax/super features and live `https://project-tandem.pages.dev` links.

---

## [1.5.0] - 2026-12-07

### Changed
- **ATO FY 2026–27 Resident Tax Brackets (`src/config/atoTaxConfig.ts`, `README.md`)**: Updated resident tax brackets effective 1 July 2026 (`15%` second bracket for `$18,201–$45,000`, with corresponding base taxes `$4,020`, `$31,020`, `$51,370`; 2% Medicare levy and 12% Super Guarantee unchanged).
- **Marginal HECS / HELP Compulsory Repayment Engine (`src/domain/types.ts`, `src/domain/calculator.ts`, `src/config/atoTaxConfig.ts`)**: Upgraded `calculateHecsHelpRepayment` to support FY 2026–27 marginal HELP tiers (`$0–$69,528` Nil; `$69,529–$129,717` 15c per `$1` over `$69,528`; `$129,718–$186,050` `$9,028` + 17c per `$1` over `$129,717`; `$186,051+` 10% total repayment income) and computed `hecsRepaymentIncomeAnnual = Math.max(0, taxableIncomeAnnual + salarySacrificeAnnual)`.
- **Dynamic ATO Config-Driven Assumptions UI (`src/features/modals/AssumptionsModal.tsx`, `src/features/income/IncomeSection.tsx`)**: Replaced hardcoded tax/HECS figures with dynamic rendering directly from `ATO_TAX_CONFIG`, added official HELP verification link (`hecsSourceUrl`), refined threshold readouts, and added `aria-pressed` states on Super/HECS pill toggles.
- **Derived Trial State Hook (`src/state/useTrialState.ts`)**: Replaced `useEffect` + `setState` synchronization with pure derived calculation so `oxlint` 1.96 React Compiler rules pass with zero warnings.
- **Dependency & CI Modernization (`package.json`, `.github/workflows/ci-cd-pipeline.yml`, `twa-manifest.json`, `src/config/version.ts`)**: Updated `react`/`react-dom` (`19.3.1`), `@types/react-dom` (`19.3.0`), `@playwright/test` (`1.65.1`), `@vitejs/plugin-react` (`6.3.0`), `oxlint` (`1.96.0`), `vitest` (`5.1.2`), and `actions/setup-java@v6`; bumped version to `1.5.0` (`appVersionCode: 4`).

### Added
- **`v1.5.0` FY 2026–27 Automated Test Coverage**: Expanded `src/domain/calculator.test.ts` (28 unit tests covering exact FY 2026–27 bracket & marginal HELP boundaries, partner HECS/deduction/salary-sacrifice interactions, and invalid input resilience) and added `e2e/v150-fy2627-tax.spec.js` (3 Playwright E2E specs verifying desktop and `390×844` mobile views).

---

## [1.4.0] - 2026-12-06

### Added
- **Mortgage Rate Hike Stress-Tester (`src/domain/mortgage.ts`, `MortgageStressTester.tsx`, `ScenarioEngine.tsx`)**: Pure monthly P&I amortization calculator and interactive `+0.25%` to `+3.00%` interest rate rise stress-tester inside What-If Scenarios, showing base vs. stressed repayments, monthly shock, annual cost impact, household savings-target headroom, and 1-click scenario creation (`Apply +X% Hike as Scenario`).
- **`v1.4.0` Automated Test Coverage**: Added 14 Vitest unit tests (`src/domain/mortgage.test.ts`) and 2 Playwright E2E tests (`e2e/v140-mortgage-stress.spec.js`), and parameterized `V131-02` version assertion via `APP_VERSION`.

### Changed
- **Android TWA `v1.4.0` Prep & CI Hardening (`twa-manifest.json`, `.github/workflows/ci-cd-pipeline.yml`, `public/manifest.json`, `index.html`)**: Bumped app version to `1.4.0` (`appVersionCode: 3`), aligned Nordic Obsidian (`#0e100f`) browser/TWA theme colors, provisioned `ANDROID_KEYSTORE_BASE64` in GitHub Secrets, and updated `build-android` CI checks and non-interactive Bubblewrap configuration.
- **Docs (`docs/CI_CD_GUIDE.md`)**: Updated v1.4.0 release commands and documented `CLOUDFLARE_ACCOUNT_ID` and `ANDROID_KEYSTORE_PASSWORD` secrets.

---

## [1.3.2] - 2026-12-04

### Added
- **Live Contextual Intelligence Banner (`src/domain/insights.ts`, `HeroDashboard.tsx`, `App.tsx`)**: Computes the household's highest monthly outgoing share and stress-tests a `+$500/mo` rise dynamically against actual net cashflow and savings target; clicking `"Model it →"` creates and activates a real what-if stress-test scenario.
- **Inline Monthly Savings Target Control (`HeroDashboard.tsx`, `App.tsx`)**: Interactive monthly target editor right on Overview syncing cleanly to baseline or active what-if scenario.
- **Persistent Month Close-Out History (`schema.ts`, `householdReducer.ts`, `HeroDashboard.tsx`)**: Added `closedMonths` persistence (`HOUSEHOLD_ACTIONS.CLOSE_MONTH` with `YYYY-MM` validation and deduplication) driving real calendar month pills, on-target streaks, and YTD savings totals.
- **Track 2 Automated Coverage**: Expanded Vitest unit tests (`insights.test.ts`, `schema.test.ts`, `householdReducer.test.ts`) and added `e2e/v132-live-overview.spec.js`.

### Changed
- Updated legacy file/path references across `INFRASTRUCTURE.md`, `docs/ENGINEERING_STANDARDS.md`, and `README.md` to reflect Phase B TypeScript and feature-sliced layout.

---

## [1.3.1] - 2026-12-03

### Fixed
- **Mobile 4-Tab Navigation & Utility Modal Access (`NavTabs.jsx`, `HeroDashboard.jsx`, `DesktopSidebar.jsx`, `App.jsx`)**: Expanded the floating mobile bottom pill bar to 4 tabs (`Month`, `Income`, `Spending`, `What-if`), added a mobile `Tools & settings` (`⋯`) menu in `HeroDashboard` for `Backup & Export`, `ATO Rates & Math`, `Feedback & Ideas`, and trial status, wired matching `ATO Rates & Math` and `Feedback & Ideas` links into `DesktopSidebar`, and passed `calculatedData` to `ExportModal` for CSV exports.
- **Paywall Modal Dismissal Trap (`PaywallModal.jsx`, `App.jsx`)**: Cleared `isPaywallExplicitlyOpen` on close, enabled `X` / backdrop / `Escape` dismissal with accurate remaining-days copy during an active trial, and preserved strict hard-gating when the 14-day trial expires.
- **What-If Scenario Saving & Switching (`ScenarioEngine.jsx`, `App.jsx`)**: Wired `Save scenario` to snapshot overrides into `appState.scenarios` via an inline naming form with `"Saved ✓"` confirmation, and added a horizontal saved-scenarios switcher strip with per-scenario selection and deletion.
- **Nordic Obsidian Modal Styles (`src/index.css`)**: Restored missing fixed-overlay modal, button, input, export, feedback, and paywall stylesheet rules aligned to the Nordic Obsidian palette.

### Added
- **v1.3.1 UX Hardening E2E Suite (`e2e/v131-ux-hardening.spec.js`)**: Automated Playwright coverage for mobile 4-tab navigation + tools menu, desktop utility modals + paywall dismissal semantics (active vs expired), and scenario save/switch/delete flows.

---

## [1.3.0] - 2026-09-08

### Added
- **3-Agent Architectural & Operational Convention (`.agents/`)**: Master rules and skills for Agent 1 (CTO & Lead Architect), Agent 2 (Code Reviewer & Development Hygiene Engineer), and Agent 3 (QA & Test Automation Engineer).
- **5-Year Household Net Worth Trajectory (`FinancialCopilot.jsx`)**: New interactive intelligence tab forecasting 5-year combined liquid surplus and compounded Super Guarantee wealth (~6% p.a. net growth).
- **HECS/HELP Debt & Pre-Tax Salary Sacrifice Integration (`IncomeSection.jsx`)**: Dedicated controls per partner for compulsory HECS repayment tracking and salary sacrifice packaging.
- **v1.3.0 Playwright E2E Spec Suite (`e2e/v130-features.spec.js`)**: Playwright automation verifying 5-year wealth forecast card rendering and HECS debt toggle interactions.

---

## [1.2.0] - 2026-08-19

### Changed & Improved
- **Luxury FinTech Design Overhaul**: Eradicated "AI slop" clutter, emojis, and boxy containers in favor of a sleek, Linear/Monzo/Apple Wallet aesthetic.
- **Strict 4-Color Luxury FinTech Palette**: Unified design tokens into Obsidian Canvas (`#060913`), Slate Surfaces (`#0D1322`), Sapphire Indigo (`#6366F1`), Vibrant Emerald (`#10B981`), and Coral Crimson (`#F43F5E`).
- **Streamlined Header Toolbar**: Replaced 6 developer icon buttons with a clean, focused action bar and a sleek `•••` Tools & Settings popover dropdown.
- **Refined Household Intelligence**: Modernized Copilot into clean, vector-driven financial intelligence cards.
- **Autonomous Visual Preview Pipeline (`scripts/capture-preview.js`)**: Playwright-driven autonomous visual inspection across mobile and desktop viewports.

### Fixed
- **ATO Stage 3 Tax Top Bracket ($190,000+ at 45%)**: Added missing 45% top bracket to `atoTaxConfig.js` ensuring high-earner incomes are accurately calculated.
- **Fixed Expense Normalisation in Copilot**: Normalised frequency conversions so fixed commitment percentages are mathematically bounded.

### Added
- **Pure Unit & Property-Based Test Suite (Vitest)**: 14 sub-millisecond mathematical and tax tests (`src/logic/calculator.test.js`).
- **Adversarial & Security Test Suite (Playwright)**: 5-vector red-team tests for $0/negative division-by-zero resilience, XSS resistance, 14-day paywall defense, and corrupt data rejection.
- **Total Test Suite**: 26/26 automated tests passing in CI/CD quality gates.

---

## [1.1.0] - 2026-08-19

### Added
- **14-Day Free Trial Engine (`useTrialState.js`)**: Automatic first-install tracking, elapsed day calculation, remaining days counter, and auto-expiration after 14 days.
- **Top Header Status Pill (`Header.jsx`)**: Real-time trial days indicator (`✨ 14 days left` / `🔒 Trial Expired`) with instant preview modal trigger.
- **"Full App Launching Soon" Paywall Modal (`PaywallModal.jsx`)**: High-converting early-access paywall screen with VIP launch list email capture (50% launch discount), premium roadmap feature highlights, data safety reassurance, and developer test overrides.
- **Google Play Store Asset Pipeline (`generate-play-store-assets.js`)**: Playwright-driven generation of 512x512 PNG app icon, 1024x500 feature graphic, and high-resolution mobile store screenshots in `public/store-assets/`.
- **PWA Web Manifest Store Compliance (`manifest.json`)**: 100% compliant web manifest with multi-resolution PNG icons (`192x192` & `512x512` with `any` + `maskable` tags), desktop and mobile screenshots, and shortcut intent routing.
- **Android Digital Asset Links (`.well-known/assetlinks.json`)**: Deployed domain ownership certificate fingerprint (`BA:FC:E0:F6...`) enabling full-screen native Android Trusted Web Activity execution without browser URL chrome.
- **Google Play Store Internal Testing Deployment**: Packaged, signed, and published Android App Bundle (`Tandem.aab`) with package ID `app.pages.project_tandem.twa` and original signing key (`SHA1: 24:D6:68:B1...`) to Google Play Internal Testing.
- **Cloudflare Pages Production Deployment & Tooling**: Direct Cloudflare Pages production deployments via Wrangler CLI, and Cloudflare agent environment integration (13 skills & 5 MCP servers).

---

## [1.0.0] - 2026-07-28

### Added
- **Initial Production Release (v1.0.0)** of **Tandem — Household Financial Clarity**.
- **Tandem Financial Copilot Engine (`FinancialCopilot.jsx`)**: Real-time tax bracket proximity, fixed vs flexible expense ratios, emergency runway buffer calculations, and partner equity parity tabs.
- **Recharts Financial Visualizations**:
  - Interactive Donut Chart (`CashflowDonutChart.jsx`) for visual expense category distribution.
  - Stacked Bar Chart (`PartnerTaxBarChart.jsx`) for Partner 1 vs Partner 2 gross income, ATO tax, Medicare levy, and spendable take-Home pay.
- **What-If Live Scenario Engine (`ScenarioEngine.jsx`)**:
  - Scenario Impact Comparison Cards (replacing desktop HTML tables).
  - Quick stress-test presets (Parental Leave, Single Income, Mortgage Surge).
- **Data Portability & Backup Engine (`ExportModal.jsx`)**: Complete CSV export, JSON backup, and state restore capabilities.
- **Mobile-First FinTech Layout & Design Tokens**:
  - Monzo-style floating mobile bottom navigation bar (`NavTabs.jsx`).
  - Strict 3-tone Deep Midnight Obsidian design system with custom dark select dropdowns and SVG chevrons.
- **ATO Stage 3 FY 24-25/25-26 Tax Engine (`calculator.js`)**: Pure mathematical model for resident income tax, 2% Medicare levy, and employer Super Guarantee (12%).
