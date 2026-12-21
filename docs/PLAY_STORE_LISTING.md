# Google Play Store Listing Package

This document contains all mandatory metadata, copy, graphics checklist, and questionnaire responses required to submit **Project Tandem** to the Google Play Console.

---

## 1. Store Metadata

* **App Name**: `Project Tandem — Cashflow` (25 chars / max 30)
* **Short Description**: `True post-tax cashflow & what-if scenario calculator for dual-income couples.` (77 chars / max 80)
* **Application Category**: `Finance`
* **Tags**: `Budgeting`, `Personal Finance`, `Tax Calculator`, `Household Planning`

---

## 2. Full Description (Copy-paste into Play Console)

```text
Shared Financial Clarity. Less Money Stress. 100% Local-First.

Project Tandem is a modern household financial clarity application designed for dual-income couples and property buyers to calculate their true usable spendable position and run live "what-if" stress-test scenarios.

Why Project Tandem?
Traditional budgeting apps look backward at line-item transactions or force you to link bank accounts. Project Tandem treats your dual-income household like a business — calculating your exact post-tax net surplus and letting you stress-test major life changes side-by-side.

Key Features:

🇦🇺 ATO Tax Calculation Engine (FY 2026–27)
- Accurately computes resident income tax across FY 2026–27 brackets (including the 15% second bracket).
- Deducts 2.0% Medicare levy and marginal compulsory HECS/HELP repayments ($69,528+ thresholds).
- Tracks 12% employer Super Guarantee separately and models pre-tax salary sacrifice against the $32,500 concessional cap.

📊 Calm Home Cash Flow Dashboard & Super Estimator
- 60-second first-run setup to reveal your monthly freedom number (or skip & explore demo).
- Breathable 3-layer Calm Home with plain-language summary, interactive savings slider, and 2x2 KPI tiles.
- Super Salary Sacrifice Estimator illustrating take-home difference, estimated tax difference, cap headroom, and 5-year illustrative projection.

🔀 Live "What-If" Scenario, Offset, Property & Mortgage Stress-Testing
- Test salary changes, career breaks, or parental leave for either partner.
- Model 100% mortgage offset accounts and extra monthly repayments to see exact interest saved, years shaved off your loan, and equivalent pre-tax savings return.
- Plan home purchases across all 8 Australian states & territories (FY 2026–27 stamp duty, FHB concessions, deposit readiness, indicative LMI / First Home Guarantee waiver, and APRA +3% serviceability buffer).
- Model mortgage interest rate hikes (+0.25% to +3.00%) with instant monthly/annual shock metrics.
- Compare saved scenarios side-by-side against your normal month with real-time delta (Δ) impacts.

🔒 100% Local-First Privacy, Encrypted Partner Share & App Lock
- All calculations execute 100% locally on your device — zero backend servers, zero accounts, zero bank logins, and zero third-party tracking.
- Share household snapshots with your partner via 1-tap AES-256-GCM encrypted links (or optional 2-factor passphrase) without creating an account.
- Protect your numbers on shared devices with an optional local PIN and device biometrics (Fingerprint / Face unlock).

📁 Data Export & Portability
- Export professional CSV financial summary reports.
- Full JSON backup and restore capabilities for total data ownership.

Built for Australian dual-earner households, couples planning property purchases, and families evaluating life trade-offs.

Disclaimer: All tax, superannuation, stamp duty, and mortgage figures are illustrative mathematical estimates for general information only and do not constitute personal financial, superannuation, credit, or tax advice. Consider consulting a licensed financial adviser or registered tax agent.
```

---

## 3. Mandatory Play Console URL Inputs

* **Privacy Policy URL**: `https://projecttandem.app/privacy.html`
* **Terms of Service URL**: `https://projecttandem.app/terms.html`
* **Website URL**: `https://projecttandem.app`
* **Support Email**: `support@projecttandem.app` (routed via Cloudflare Email Routing)

---

## 4. Content Rating Questionnaire Answers

* **Category**: Utility / Financial Calculator
* **Does the app contain violence or sexual content?**: `No`
* **Does the app share user location?**: `No`
* **Does the app allow users to interact or communicate with each other?**: `No`
* **Does the app collect personal information?**: `No` (App operates 100% client-side)
* **Resulting Rating**: `PEGI 3` / `USK 0` / `Everyone`

---

## 5. Required Store Assets Checklist

| Asset | Specs | Status |
| :--- | :--- | :--- |
| **App Icon** | 512 x 512 px PNG (32-bit, Deep Forest Ink bookcloth) | ✅ Ready at `public/store-assets/app-icon-512x512.png` (`public/icons/icon-512x512.png` & `icon-192x192.png`, v1.10.3 refreshed) |
| **Feature Graphic** | 1024 x 500 px PNG (Play Store) + 1200 x 630 px PNG (Web Open Graph) | ✅ Ready at `public/store-assets/feature-graphic-1024x500.png` and `public/og-card.png` |
| **Phone Screenshots** | 6 screenshots (`1082 x 2402` px PNG, Pixel 10 Pro / `412×915 @ 2.625x`) | ✅ Ready at `public/store-assets/screenshot-1-overview.png` through `screenshot-6-onboarding.png` (Overview, Income, Spending, Scenarios, Property Planner, 60-Second Onboarding — v1.10.3 Editorial Warm Paper refreshed) |

---

## 6. Release Notes / What's New Template (`≤ 500 chars`)

```text
• Added 100% Offset & Redraw Simulator with exact interest saved, time shaved off your loan, and equivalent pre-tax return.
• Added Side-by-Side Scenario Comparison Matrix across your normal month and saved What-Ifs.
• Added 1-tap & 2-factor AES-256-GCM encrypted Partner Share links (zero servers).
• Added optional Local App Lock (4–6 digit PIN & device biometrics).
• Added Android 15/16 edge-to-edge safe-area polish and Terms of Service.
```
