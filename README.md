# Project Tandem

[![React](https://img.shields.io/badge/React-19.3-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8.4-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![ATO Tax Compliant](https://img.shields.io/badge/ATO_Tax_Rules-FY_2026--27-008080)](https://www.ato.gov.au/tax-rates-and-codes/tax-rates-australian-residents)
[![Tests](https://img.shields.io/badge/Tests-452_Unit_%2B_92_E2E-brightgreen)]()
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> **Shared Clarity. Less Money Stress.**  
> **Project Tandem** ([projecttandem.app](https://projecttandem.app)) is a 100% local-first household financial clarity PWA + Android TWA designed for Australian dual-income couples to establish their true spendable position, run live "what-if" scenarios, and print a 1-page A4 household summary. Opt-in on-device Natural-Language AI & `en-AU` voice preview is available at `https://projecttandem.app/?labs=ai`.

---

## 🧭 Problem & Core Value Proposition

Budgeting applications historically look backward at past line-item transactions. **Household Financial Clarity** treats a dual-income household like a business:

1. **Combined True Position**: Computes true spendable income for both partners after ATO resident income tax (FY 2026–27 rates), 2% Medicare levy, marginal compulsory HECS/HELP repayments, and pre-tax superannuation salary sacrifice. Excludes superannuation from spendable cash (treating it strictly as retirement wealth accumulation).
2. **Calm Home & 60-Second Onboarding**: Leads immediately with a guided 60-second setup and a 3-layer Calm Home showing net monthly freedom cashflow (Surplus or Deficit), interactive savings goal controls, and progressive-disclosure insights.
3. **Live What-If, Offset, Property & Rate-Hike Planning**: Lets couples model salary changes, parental leave, super salary sacrifice, HECS payoff, mortgage rate hikes, a 100% **Offset Account & Redraw Simulator**, and an 8-state Australian Property Purchase & Stamp Duty Planner — and compare all saved scenarios side-by-side with instant delta calculations ($\Delta$).
4. **Data Portability, Local App Lock & 2-Factor Partner Share**: Export JSON backups, CSV spreadsheet reports, a clean 1-page A4 printable/PDF Household Clarity Summary, or an **AES-256-GCM encrypted Partner Share link** (`#share=...`, with optional 2-factor passphrase) — plus opt-in **Local App Lock** (PBKDF2 PIN + Face ID/Fingerprint via WebAuthn, zero servers).
5. **Opt-In On-Device AI Labs (`?labs=ai`)**: Plain-English What-If scenario parsing (including rate hikes, property purchases, super salary sacrifice, and HECS toggles), Quick Paste Expenses with 1-tap Undo, and `en-AU` Web Speech voice input — powered by Chrome Built-in AI (`LanguageModel`) + a deterministic local fallback with zero cloud tracking.

---

## 🧮 ATO Financial Logic & Formulae

All tax rates, thresholds, and super guarantee rules are kept in an isolated, easily-editable configuration block (`src/config/atoTaxConfig.ts`).

### Tax Brackets (FY 2026–27 Resident Rates effective 1 July 2026)
| Taxable Income Bracket | Marginal Rate | Base Tax |
| :--- | :--- | :--- |
| **$0 – $18,200** | 0% | Nil |
| **$18,201 – $45,000** | 15% | $0 |
| **$45,001 – $135,000** | 30% | $4,020 |
| **$135,001 – $190,000** | 37% | $31,020 |
| **$190,001+** | 45% | $51,370 |

*(Note: Compulsory HECS/HELP repayments use the FY 2026–27 marginal repayment system starting at **$69,528**.)*

### Calculation Engine Pipeline
```
Gross Taxable Income = Primary Salary + Sum(Extra Incomes)
Superannuation      = Primary Salary × Super Guarantee Rate (12.0%)  [Tracked separately; excluded from cashflow]
ATO Tax & Levy       = Bracket Base Tax + [(Taxable Income - Bracket Min) × Rate] + (Taxable Income × 2% Medicare)
Spendable Cashflow   = Gross Taxable Income - ATO Tax & Levy
Net Cashflow (Hero)  = Combined Spendable Cashflow - Total Outgoings (Normalised to Monthly)
```

---

## 🏗️ Architecture & Project Structure

```
project-tandem/
├── docs/                        # Scoping, CI/CD, governance, launch & FinOps docs
│   ├── CI_CD_GUIDE.md          # Cloudflare Pages OTA & Android TWA release pipeline
│   ├── ENGINEERING_STANDARDS.md# Architecture, coding rules, and module standards
│   ├── FINOPS_LEDGER.md        # Persistent session & runtime cost telemetry ledger
│   ├── GIT_GOVERNANCE.md       # Local git hooks & branch hygiene rules
│   ├── LAUNCH_AND_V2_ROADMAP.md# Launch checklist & v2.0 local-first AI roadmap
│   ├── LAUNCH_COPY.md          # Community launch copy (r/AusFinance, Product Hunt)
│   ├── PLAY_STORE_LISTING.md   # Google Play Store metadata & asset checklist
│   ├── QUALITY_GATES.md        # Quality budgets, lint targets, and release rules
│   ├── SCOPING.md              # Historical v1.0.0 baseline product scope
│   └── USER_GUIDE.md           # End-user guide for couples, exports & restore
├── public/
│   ├── og-card.png             # 1200×630 Editorial Open Graph / social banner
│   ├── robots.txt              # Search crawler policy + sitemap pointer
│   ├── sitemap.xml             # Canonical XML sitemap for projecttandem.app
│   ├── privacy.html            # CSP-safe Editorial privacy policy & disclaimer
│   ├── terms.html              # CSP-safe Editorial Terms of Service & User Agreement
│   ├── _headers                # Cloudflare Pages strict CSP & security headers
│   └── .well-known/            # Android TWA Digital Asset Links (assetlinks.json)
├── index.html                  # Entry point with SEO, OG (1200×630) & Twitter Card meta tags
├── package.json                # Project dependencies & npm scripts
├── ARCHITECTURE.md             # System architecture & security posture
├── BUILD_LOG.md                # Continuous build & 5-Agent quality validation log
├── CHANGELOG.md                # Semantic versioning release log
├── INFRASTRUCTURE.md           # Cloudflare Pages edge, CSP & TWA deployment spec
├── LICENSE                     # MIT open-source license
├── src/
│   ├── main.tsx                # React 19 entry point + PWA SW registration
│   ├── App.tsx                 # Main application shell & modal/tab coordinator
│   ├── index.css               # Ordered 7-stylesheet aggregator
│   ├── config/
│   │   ├── atoTaxConfig.ts     # Isolated ATO FY 2026–27 tax brackets & citations
│   │   ├── featureFlags.ts     # Opt-in Labs & Web Pro feature flags (?labs=ai / ?labs=pro)
│   │   ├── proBillingConfig.ts # Web-only Lifetime Pro (A$19.99) & TWA Play Billing guards
│   │   ├── stampDutyConfig.ts  # Isolated FY 2026–27 8-state stamp duty & LMI config
│   │   └── version.ts          # App version & build metadata
│   ├── domain/
│   │   ├── types.ts            # Canonical strict TypeScript domain types
│   │   ├── calculator.ts       # Pure financial calculation engine (incl. scenario tax overrides)
│   │   ├── categories.ts       # Fixed vs. flexible expense classifier
│   │   ├── insights.ts         # Runway, parity, contextual insight & close-out math
│   │   ├── momentum.ts         # Household progress milestones (neutral calculator)
│   │   ├── mortgage.ts         # P&I mortgage amortization & rate hike stress math
│   │   ├── nlParserTypes.ts    # Strict schema types for NL scenario/expense patches
│   │   ├── nlScenarioParser.ts # Deterministic local NL-to-JSON translator & AI validator
│   │   ├── onboarding.ts       # 60-second onboarding preview & summary helpers
│   │   ├── propertyPlanner.ts  # 8-state stamp duty, FHB concessions & deposit planner
│   │   ├── scenarios.ts        # Snapshot cloning & canonical scenario resolver
│   │   ├── summaryReport.ts    # Pure 1-page printable / PDF household summary builder
│   │   └── superOptimizer.ts   # Super salary sacrifice & concessional cap estimator
│   ├── features/
│   │   ├── onboarding/         # OnboardingRevealModal (auto-open 60-second setup)
│   │   ├── overview/           # HeroDashboard (Calm Home), FinancialCopilot
│   │   ├── income/             # IncomeSection, SuperOptimizer, PartnerTaxBarChart
│   │   ├── expenses/           # ExpenseSection (with Quick Paste Undo), CashflowDonutChart, NlExpensePasteCard
│   │   ├── scenarios/          # ScenarioEngine, NlScenarioBar, MortgageStressTester, PropertyPlanner
│   │   └── modals/             # AboutModal, AssumptionsModal, ExportModal, FeedbackModal, HouseholdSummaryPrintSheet
│   ├── services/
│   │   ├── exporter.ts         # JSON/CSV backup export & validation import
│   │   └── localAiAdapter.ts   # On-device Chrome Prompt API (Gemini Nano) + fallback
│   ├── state/
│   │   ├── defaults.ts         # Initial dual-income sample data state
│   │   ├── schema.ts           # Schema v2 validation & migrations
│   │   ├── householdReducer.ts # Pure reducer & action constants
│   │   ├── proEntitlement.ts   # Local-first Lifetime Pro entitlement persistence
│   │   └── useHouseholdStore.ts# Client-side state persistence hook
│   ├── styles/                 # Modular Editorial Warm Paper CSS stylesheets (+ @media print)
│   ├── ui/                     # DesktopSidebar, NavTabs, Tooltip, ErrorBoundary, CelebrationToast
│   └── utils/                  # Currency/percentage formatters, voiceInput (en-AU) & feedback builder
```

---

## 🚀 Getting Started

### Prerequisites
- **Node.js**: `v22.0.0` or higher (matches CI/CD)
- **npm**: `v10.0.0` or higher

### Local Installation & Running

```bash
# 1. Clone the repository
git clone https://github.com/ibram-saleeb/project-tandem.git
cd project-tandem

# 2. Install dependencies
npm install

# 3. Start local development server
npm run dev
```

Open your browser at `http://localhost:5173`.

### Verification, Build & Preview

```bash
# TypeScript strict check + Oxlint
npm run typecheck
npm run lint

# Full test suite (452 Vitest unit tests + 92 Playwright E2E specs)
npm test

# Build production bundle
npm run build

# Preview production build locally
npm run preview

# Verify live Cloudflare Pages edge deployment
npm run smoke:edge -- --url https://projecttandem.app --retries 3
```

For end-user feature walkthroughs, backups, and restore instructions, see [docs/USER_GUIDE.md](docs/USER_GUIDE.md).

---

## 📄 License & Framing Constraint

Distributed under the **MIT License**. See `LICENSE` for details.

*Framing Disclaimer*: This software provides mathematical clarity based on user inputs and official tax rates. It does not recommend financial products or constitute financial advice.
