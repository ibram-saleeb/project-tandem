# Google Play Store Listing Package

This document contains all mandatory metadata, copy, graphics checklist, and ASO-audited store text required for **Project Tandem** in the Google Play Console.

---

## 1. Store Metadata

* **App Name**: `Project Tandem: Budget Calc` (27 chars / max 30)
* **Short Description**: `Plan couple cashflow with a post-tax budget calculator and what-if scenarios.` (77 chars / max 80)
* **Application Category**: `Finance`
* **Tags**: `Budgeting`, `Personal Finance`, `Tax Calculator`, `Household Planning`
* **Target ASO Primary Keyword**: `budget calculator` (secondary: `couples budget app`, `household budget planner`, `Australia tax calculator`)

---

## 2. Full Description (Copy-paste into Play Console)

```text
Plan your shared life with a private budget calculator built for Australian dual-income couples. Project Tandem helps you stay organized, reduce money stress, and see your real post-tax cashflow each month without bank logins or online accounts.

Why Couples Choose Project Tandem
Traditional budgeting apps only look backward at receipts or require bank credentials. Project Tandem is a couples budget app, household budget planner, and post-tax budget calculator focused on forward clarity. Enter both salaries once, list regular expenses, and watch your spendable surplus update live so you save time, avoid budget shocks, and plan ahead with confidence.

Australian Tax Engine (FY 2026-27)
Use an up-to-date Australia tax calculator tuned for resident households:
- Computes FY 2026-27 income tax brackets, including the 15% second tax bracket, per partner.
- Models the 2.0% Medicare levy and marginal HECS/HELP repayments ($69,528+ thresholds) on taxable income.
- Tracks 12% employer Super Guarantee outside spendable cashflow.
- Illustrates pre-tax salary sacrifice against the $32,500 concessional cap with tax-saving and 5-year estimates.

Calm Monthly Household Budget Planner
- Complete the 60-second setup to reveal your freedom number, or explore the sample household.
- Adjust your savings goal with a live slider across fixed costs, flexible bills, savings, and buffer.
- Group housing, utilities, groceries, childcare, and lifestyle bills by weekly, fortnightly, monthly, or annual cycle.
- Close out completed months to track progress together and build steady money habits.

What-If Scenarios, Offset, and Property Tools
Make informed financial decisions before big life transitions:
- Model salary raises, part-time work, career breaks, or parental leave for either partner with live post-tax impacts.
- Run a 100% mortgage offset and extra repayment simulation showing interest saved, loan time shaved, Year-1 savings, and equivalent pre-tax return.
- Estimate purchases across all 8 Australian states and territories (NSW, VIC, QLD, WA, SA, TAS, ACT, NT), including FY 2026-27 stamp duty, First Home Buyer concessions, deposit readiness, LMI or waiver, and APRA +3% checks.
- Test mortgage rate hikes from +0.25% to +3.00% against your post-tax monthly surplus.
- Compare saved what-if scenarios side-by-side against your normal month with dollar deltas.

Local-First Privacy, Partner Share, and Themes
Protect your privacy while staying comfortable on every screen:
- Runs 100% locally with zero servers, zero accounts, zero bank logins, and zero trackers.
- Pick Light, Dark, or System default themes for comfortable day or night reading.
- Share snapshots via 1-tap AES-256-GCM encrypted links, or add a 2-factor passphrase. Shared data stays inside the link fragment and never reaches a server.
- Lock shared devices with an optional local PIN and device biometrics.
- Navigate cleanly on Android with Back support for dialogs and tabs, plus an exit prompt.

Data Portability and Offline Use
- Export CSV summary reports from your household budget calculator for spreadsheets and tax-time record keeping.
- Save and restore full local JSON backups anytime to keep control of your data.
- Works offline once loaded, with clear typography for phones and tablets.

General Information Disclaimer
All tax, super, stamp duty, offset, and mortgage figures from this budget calculator are illustrative estimates for general information only and do not constitute personal financial, superannuation, credit, or tax advice. Consider consulting a licensed adviser or registered tax agent.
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
| **App Icon** | 512 x 512 px PNG (32-bit, Deep Forest Ink bookcloth) | Ready at `public/store-assets/app-icon-512x512.png` (`public/icons/icon-512x512.png` & `icon-192x192.png`) |
| **Feature Graphic** | 1024 x 500 px PNG (Play Store) + 1200 x 630 px PNG (Web Open Graph) | Ready at `public/store-assets/feature-graphic-1024x500.png` and `public/og-card.png` |
| **Phone Screenshots** | 6 screenshots (`1082 x 2402` px PNG, Pixel 10 Pro / `412×915 @ 2.625x`) | Ready at `public/store-assets/screenshot-1-overview.png` through `screenshot-6-onboarding.png` |

---

## 6. Release Notes / What's New Template (`<= 500 chars`)

```text
- Added Light, Dark, and System theme options in Settings and the Tools menu for comfortable day or night viewing.
- Improved Android Back navigation to close dialogs and return to Overview before showing an exit confirmation prompt.
- Added 100% Offset & Redraw Simulator, Side-by-Side Scenario Matrix, and encrypted Partner Share links.
- Added optional local PIN and biometric App Lock plus cleaned punctuation across screens for readability.
```

---

## 7. Google Play Store Localization & Growth Advisory Notes

* **Statutory Scope**: Project Tandem models Australian FY 2026-27 ATO tax, Medicare, HECS/HELP, Super Guarantee, and 8-state stamp duty rules, so **Australia (`en-AU`)** is the primary store locale.
* **English Variant Listings**: Optionally add `en-GB` / `en-US` Play Console metadata variants strictly clarifying `"for Australian dual-income couples"` for expats and prospective movers, without implying non-AU tax rules.
* **Post-Launch Optimization**: Monitor Play Console Search Conversion Rate (target `>= 25%`), run native Play Console Store Listing Experiments on the first 3 screenshots and short description, and ship small maintenance updates every 6 to 8 weeks.
