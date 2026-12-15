# Project Tandem — User Guide

**Live App**: [https://projecttandem.app](https://projecttandem.app)  
**Support**: `support@projecttandem.app`  
**Privacy**: 100% local-first — all numbers stay strictly on your device (zero accounts, zero bank logins, zero cloud uploads).

---

## 1. 60-Second First-Run Setup

When you first open **Project Tandem**, a 3-step onboarding flow lets you personalise your household in under a minute:
1. **Partner Names**: Enter both partners' names (used across dashboards, tax bars, and natural-language scenarios).
2. **Gross Annual Salaries**: Enter both gross salaries to immediately preview your combined FY 2026–27 post-tax take-home pay.
3. **Monthly Savings Goal**: Set a monthly savings target to reveal your real **Monthly Freedom Number** (surplus or deficit after essentials and savings).

Prefer to browse first? Click **Skip & explore demo** — you can re-open **60s Setup** anytime from the left sidebar (desktop) or Tools menu (mobile).

---

## 2. Calm Home (Month Overview)

Your **Month** tab is organised in three calm layers:
- **Layer 1 — Hero Freedom Card**: Shows your net monthly cashflow after ATO tax, Medicare levy, compulsory HECS/HELP repayments, and expenses, alongside an interactive **Monthly Savings Goal** slider and quick chips (`$500`, `$1k`, `$1.5k`, `Max`).
- **Layer 2 — Quick Play & 2×2 KPI Bento Tiles**: Jump straight into **Rate Hike**, **Buy a Home**, or **Super Estimator**, or tap any KPI tile (**Coming in**, **Going out**, **Super building**, **Monthly savings target**) to edit the underlying numbers.
- **Layer 3 — Household Intelligence & Couple Momentum**: Collapsed by default to keep your home screen calm. Expand to view bracket runway, income parity, 5-year illustrative wealth projection, and monthly close-out streaks.

---

## 3. Income, Tax, HECS/HELP & Superannuation

Open the **Income** tab to configure each partner individually:
- **Salaries & Tax**: Enter primary salary (`weekly`, `fortnightly`, `monthly`, or `annual`), toggle **HECS/HELP debt** (calculated using FY 2026–27 marginal repayment tiers starting at `$69,528`), add work-related tax deductions, and add extra income streams (rental, dividends, side income).
- **Super Estimator**: Switch to **Super** to adjust employer Super Guarantee (`12.0%` default or fixed dollar contribution) and model pre-tax **Super Salary Sacrifice** against the FY 2026–27 `$32,500` concessional cap. Superannuation is tracked separately as long-term retirement wealth and never mixed into spendable cashflow.

---

## 4. Expenses & Fair-Split Tracking

Open the **Spending** tab to manage shared and individual outgoings:
- Assign every expense to **Shared**, **Partner 1**, or **Partner 2**, across 8 categories (`Housing`, `Living`, `Transport`, `Personal`, `Insurance`, `Debt`, `Childcare`, `General`) and any frequency (`weekly`, `fortnightly`, `monthly`, `annual`).
- Project Tandem automatically normalises all frequencies to monthly equivalents and displays a category donut chart plus fixed vs. flexible breakdown.
- **Quick Paste Expenses (`?labs=ai`)**: Paste or dictate a plain-English list (e.g., `"Rent 850/wk, groceries 320/wk, car rego 900/yr"`) to preview and add multiple expenses at once — with an 8-second **1-tap Undo** banner if you change your mind.

---

## 5. Live What-If Scenarios, Mortgage Stress & 8-State Property Planner

Open the **What-If** tab to compare your normal month against major life changes without altering your baseline:
- **Life & Income**: Test parental leave, part-time schedules, single-income periods, or pay rises/cuts, and save named scenarios to compare side-by-side with live monthly delta ($\Delta$) pills.
- **Rate Hike**: Stress-test mortgage interest rate increases (`+0.25%` to `+3.00%`) and apply the monthly shock directly as a saved scenario.
- **Property Planner (All 8 Australian States & Territories)**: Model **First Home Buyer**, **Owner-Occupier**, and **Investor** purchases across `NSW`, `VIC`, `QLD`, `WA`, `SA`, `TAS`, `ACT`, and `NT` — including FY 2026–27 stamp duty, FHB concessions, deposit readiness, indicative LMI / First Home Guarantee waiver, and APRA `+3.0%` serviceability buffer.
- **Natural-Language & `en-AU` Voice Scenarios (`?labs=ai`)**: Type or speak plain-English scenarios such as:
  - *"What if Alex drops to 3 days a week and childcare costs $140/day for 3 days?"*
  - *"Interest rates jump 1.5% on our $750k mortgage"*
  - *"Buy a $950k house in NSW with 15% deposit"*
  - *"Sam salary sacrifices $10k to super and pays off HECS"*
  
  All natural-language input runs **100% locally on your device** (Chrome Built-in AI + deterministic fallback) and feeds directly into Project Tandem's deterministic ATO engine.

---

## 6. Backup, CSV Export, 1-Page PDF Summary & Restore

Open **Backup & Export** from the sidebar or Tools menu:
- **Share Snapshot with Partner (Encrypted Link)** *(Always Free)*: Generates a 1-tap **AES-256-GCM encrypted link** (`#share=v1...`) — or add an **optional passphrase** (`#share=v2...`) for true **2-factor sharing** where no decryption key is stored in the URL. Because URL fragments (`#...`) are never sent to a server, your numbers stay 100% private and your partner gets a review-before-import preview before replacing their local data.
- **Local App Lock (PIN & Biometrics)** *(Always Free, Opt-In)*: Open **About → App Lock** to set a 4–6 digit local PIN (PBKDF2-SHA256 salted) and optionally add Face ID / Touch ID / Android Fingerprint / Windows Hello. The app hides your numbers behind a calm lock screen on reload or after 5 minutes in the background — zero accounts or servers required.
- **JSON State Backup** *(Always Free)*: Downloads a complete `.json` snapshot of both partners, expenses, scenarios, and closed-month history. Use **Restore From Backup (.json)** to transfer your setup between devices or browsers.
- **CSV Spreadsheet Report** *(Always Free)*: Downloads a multi-section `.csv` report formatted for Excel or Google Sheets.
- **1-Page PDF / Print Summary**: Opens your browser's print dialog with a clean A4 household clarity layout (take-home pay, ATO tax & super, top expense categories, and active What-If scenario) — ideal for couple money dates or mortgage broker meetings.

---

## 7. Offline PWA & Lifetime Pro (Web)

- **Installable Offline PWA**: On desktop Chrome/Edge or mobile Safari/Chrome, choose **Install App** / **Add to Home Screen** to use Project Tandem completely offline.
- **Web Lifetime Pro (When Enabled)**: Core ATO calculations, 2 saved scenarios, Mortgage Rate Hike, 8-State Property Planner, and JSON/CSV backups remain **free forever**. Lifetime Pro (one-time payment on Web, no subscription) unlocks the **1-Page PDF Summary**, **On-Device AI Labs & Voice**, and **Unlimited Saved Scenarios**.
- **Restoring Pro on Another Device**: Because Project Tandem stores zero user accounts on a server, if you switch devices or clear browser storage, email **`support@projecttandem.app`** with your Stripe receipt for a free re-activation link.

---

*General Information Disclaimer: All tax, superannuation, HECS/HELP, stamp duty, and mortgage figures in Project Tandem are illustrative mathematical estimates based on official FY 2026–27 rates and user inputs. They do not constitute personal financial, superannuation, credit, or tax advice.*
