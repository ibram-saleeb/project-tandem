# Architecture — Project Tandem (`household-clarity`)

**Project Tandem** is a zero-backend, local-first household financial modeling Progressive Web App tailored to Australian couples (ATO FY 2026–27 tax brackets, 2% Medicare Levy, marginal HECS/HELP compulsory repayments, 12% Superannuation Guarantee & concessional cap optimizer, and what-if scenario planning).

---

## Core Architectural Principles

1. **Strict TypeScript Throughout (`strict: true`)**:
   - Enforced via `tsconfig.json` (`noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`) and `npm run typecheck` (`tsc --noEmit`).
   - All domain models, state schemas, action unions, and UI props are defined in `src/domain/types.ts` and feature modules.
   - `npm run typecheck` runs in both local governance (`scripts/verify-governance.js`) and CI (`.github/workflows/ci-cd-pipeline.yml`).

2. **Pure Domain & State Isolation**:
   - `src/domain/`, `src/config/`, `src/utils/`, and `src/state/` (`defaults.ts`, `schema.ts`, `householdReducer.ts`) have **zero** React, DOM, `window`, or `localStorage` dependencies.
   - Browser storage (`localStorage` + `matchMedia`) is encapsulated cleanly inside custom hooks (`src/state/useHouseholdStore.ts`), modals (`AboutModal.tsx`, `FeedbackModal.tsx`), and DOM downloads (`src/services/exporter.ts`).

3. **Versioned State Schema & Deterministic Reducer**:
   - Canonical state schema v2 (`CURRENT_SCHEMA_VERSION = 2`) with automatic migration from legacy v1 payloads via `migrateAndNormalizeAppState`.
   - Centralized transitions in `householdReducer.ts` across `HOUSEHOLD_ACTIONS`.
   - Single canonical scenario resolver `resolveActiveScenario` shared by calculation, UI, and export layers.

4. **Feature-Sliced UI & Code-Split Visualizations**:
   - UI components are grouped by feature domain rather than flat lists:
     - `src/ui/`: Shared primitives (`DesktopSidebar.tsx`, `NavTabs.tsx`, `Tooltip.tsx`, `ErrorBoundary.tsx`, `CelebrationToast.tsx`)
     - `src/features/onboarding/`: `OnboardingRevealModal.tsx`
     - `src/features/overview/`: `HeroDashboard.tsx`, `FinancialCopilot.tsx`
     - `src/features/income/`: `IncomeSection.tsx`, `SuperOptimizer.tsx`, `PartnerTaxBarChart.tsx`
     - `src/features/expenses/`: `ExpenseSection.tsx`, `CashflowDonutChart.tsx`, `NlExpensePasteCard.tsx`
     - `src/features/scenarios/`: `ScenarioEngine.tsx`, `NlScenarioBar.tsx`, `MortgageStressTester.tsx`, `PropertyPlanner.tsx`
     - `src/features/modals/`: `AboutModal.tsx`, `AssumptionsModal.tsx`, `ExportModal.tsx`, `FeedbackModal.tsx`, `HouseholdSummaryPrintSheet.tsx`
   - Heavy Recharts visualizations (`PartnerTaxBarChart.tsx`, `CashflowDonutChart.tsx`) load lazily inside widget-level `<ErrorBoundary>` boundaries.

5. **Feature Flags, Play Billing Compliance & Print Architecture**:
   - **Feature Flags (`src/config/featureFlags.ts`)**: `labsAi` and `proCheckout` default to `false` in production and can be toggled via query string (`?labs=ai`, `?labs=pro`) or `localStorage`.
   - **Web-Only Lifetime Pro Compliance (`src/config/proBillingConfig.ts`, `src/state/proEntitlement.ts`)**: `isAndroidTwaContext()` detects `android-app://` referrers so Google Play-distributed Android TWA builds strictly hide Stripe checkout and keep all capabilities unlocked (`hasProFeatureAccess` returns `true` whenever `proCheckout` is `false` OR inside Android TWA). When enabled on Web, Lifetime Pro (A\$19.99 one-time) unlocks the Power Outputs & AI Pack (1-Page PDF Summary, On-Device AI Labs, and Unlimited Saved Scenarios beyond `FREE_SCENARIO_LIMIT = 2`), while core ATO calculations, Property Planner, and JSON/CSV backups remain free forever.
   - **1-Page A4 Print / PDF Sheet (`src/domain/summaryReport.ts`, `src/features/modals/HouseholdSummaryPrintSheet.tsx`)**: Pure report projection rendered off-screen and formatted exclusively via `@media print` rules in `src/styles/primitives.css`.
   - **On-Device Voice & AI (`src/utils/voiceInput.ts`, `src/services/localAiAdapter.ts`)**: Zero-dependency `en-AU` Web Speech API wrapper and Chrome Built-in AI (`LanguageModel`) adapter with `<1ms` deterministic fallback (`src/domain/nlScenarioParser.ts`), supporting salary, leave, childcare, mortgage rate hike, 8-state property purchase, super salary sacrifice, and HECS/HELP scenario overrides.

6. **Modular Editorial Warm Paper Design System**:
   - `src/index.css` imports 7 focused stylesheets from `src/styles/` in cascade order:
     1. `tokens.css` — palette variables, reset, base typography, utilities
     2. `layout.css` — app shell, desktop sidebar rail, mobile floating nav
     3. `primitives.css` — cards, buttons, inputs, progress tracks, tooltips, modals, error boundaries
     4. `overview.css` — hero dashboard, close-out overlay, Financial Copilot intelligence card
     5. `income.css` — partner income forms, super setup, take-home tax bars
     6. `expenses.css` — category filters, expense cards, donut chart container
     7. `scenarios.css` — saved scenarios strip & switcher controls

---

## Directory Map

```text
src/
├── App.tsx                       # Root shell & modal coordinator
├── main.tsx                      # React 19 entry point + PWA SW registration
├── index.css                     # Ordered stylesheet aggregator
├── vite-env.d.ts                 # Vite client & asset module types
├── config/
│   ├── atoTaxConfig.ts           # Isolated ATO FY 2026–27 tax, Super cap, Medicare Levy & HELP brackets
│   ├── featureFlags.ts           # Opt-in Labs & Web Pro feature flag resolver (?labs=ai, ?labs=pro)
│   ├── proBillingConfig.ts       # Web-only Lifetime Pro (A$19.99) config, FREE_SCENARIO_LIMIT & TWA guard
│   ├── stampDutyConfig.ts        # Isolated FY 2026–27 8-state stamp duty, LMI & APRA buffer config
│   └── version.ts                # App version & build metadata
├── domain/
│   ├── types.ts                  # Canonical TypeScript interfaces & unions (incl. scenario tax overrides)
│   ├── calculator.ts             # Household & partner tax/cashflow/super/HECS math
│   ├── categories.ts             # Fixed vs. flexible expense classification
│   ├── insights.ts               # Bracket runway, parity & 5-yr wealth math
│   ├── momentum.ts               # Neutral household progress milestones
│   ├── mortgage.ts               # P&I amortization & rate hike stress math
│   ├── nlParserTypes.ts          # Strict JSON patch types for NL scenario/expense helpers
│   ├── nlScenarioParser.ts       # Deterministic local NL-to-JSON translator & AI validator
│   ├── onboarding.ts             # 60-second onboarding preview & calm summary helpers
│   ├── propertyPlanner.ts        # 8-state stamp duty, FHB concessions, LMI & deposit planner
│   ├── scenarios.ts              # Snapshot creation, clamping & resolver
│   ├── summaryReport.ts          # Pure 1-page printable / PDF summary data builder
│   └── superOptimizer.ts         # Super salary sacrifice & concessional cap estimator
├── state/
│   ├── defaults.ts               # Default household & preset state fixtures
│   ├── schema.ts                 # Schema v2 validation, backup check & migration
│   ├── householdReducer.ts       # Pure reducer & action constants
│   ├── proEntitlement.ts         # Local-first Lifetime Pro entitlement storage & URL cleanup
│   └── useHouseholdStore.ts      # localStorage-backed reducer store hook
├── services/
│   ├── exporter.ts               # JSON/CSV backup export & validation import
│   └── localAiAdapter.ts         # Chrome Built-in AI (Gemini Nano) on-device adapter + fallback
├── utils/
│   ├── feedback.ts               # Roadmap options & pre-filled GitHub feedback URL builder
│   ├── formatters.ts             # Currency & percentage formatters
│   └── voiceInput.ts             # Zero-dependency en-AU Web Speech API dictation helper
├── ui/
│   ├── DesktopSidebar.tsx        # Desktop navigation & quick actions rail
│   ├── NavTabs.tsx               # Mobile bottom navigation pill bar
│   ├── Tooltip.tsx               # Accessible hover/focus info bubble
│   ├── ErrorBoundary.tsx         # App & widget recovery boundaries
│   └── CelebrationToast.tsx      # Quantified progress toast notifications
├── features/
│   ├── onboarding/               # OnboardingRevealModal.tsx
│   ├── overview/                 # HeroDashboard.tsx, FinancialCopilot.tsx
│   ├── income/                   # IncomeSection.tsx, SuperOptimizer.tsx, PartnerTaxBarChart.tsx
│   ├── expenses/                 # ExpenseSection.tsx, CashflowDonutChart.tsx, NlExpensePasteCard.tsx
│   ├── scenarios/                # ScenarioEngine.tsx, NlScenarioBar.tsx, MortgageStressTester.tsx, PropertyPlanner.tsx
│   └── modals/                   # About, Assumptions, Export, Feedback, HouseholdSummaryPrintSheet
└── styles/
    ├── tokens.css
    ├── layout.css
    ├── primitives.css
    ├── overview.css
    ├── income.css
    ├── expenses.css
    └── scenarios.css
```

---

## Runtime & Edge Security Posture

- **Zero External Runtime APIs**: No `fetch`, `axios`, `XMLHttpRequest`, or `WebSocket` calls in `src/`. Verified automatically by Agent 4 (`scripts/finops-core.js`).
- **Strict Content Security Policy**: Enforced via Cloudflare Pages `public/_headers` with zero inline `<script>` tags in `dist/index.html` and hashed Vite asset builds.
- **PWA Offline Cache Integrity**: `vite.config.js` stamps a deterministic `__BUILD_HASH__` into `dist/sw.js` during `vite build`.
