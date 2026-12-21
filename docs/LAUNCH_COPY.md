# Go-To-Market & Community Launch Copy

**Project**: Project Tandem — Household Financial Clarity  
**Target Audience**: Australian dual-income couples, property buyers, & personal finance enthusiasts  
**Privacy Positioning**: 100% Local-First (No backend, no bank connections, zero data tracking)  
**Compliance Posture**: General information & illustrative mathematical estimates only (no personal financial, superannuation, credit, or tax advice)

---

## 1. Reddit `r/AusFinance` Post Template

**Title**:  
`[Tool] Built a free, privacy-first cashflow, offset & scenario calculator for Australian dual-income couples (ATO FY 2026–27 tax, marginal HELP & 8-state stamp duty)`

**Body**:  
> Hey r/AusFinance,
> 
> My partner and I struggled to model our *true* usable monthly cashflow after ATO resident income tax cuts, Medicare levies, and marginal HECS/HELP repayments. Traditional budgeting apps either force you to link bank accounts, conflate gross pay with spendable liquidity, or lock scenario stress-testing behind monthly subscriptions.
> 
> So I built **Project Tandem** — a 100% local-first web & Android app for Australian dual-income households:
> 
> 🔗 **Live App**: https://projecttandem.app  
> 💻 **GitHub (MIT Open-Source)**: https://github.com/ibram-saleeb/project-tandem
> 
> ### Key Features:
> 1. **ATO FY 2026–27 Cashflow & Super Salary Sacrifice Estimator**: Computes spendable take-home pay for both partners after resident tax brackets (including the 15% second bracket), 2.0% Medicare levy, marginal HECS/HELP repayments ($69,528+ thresholds), 12% employer Super Guarantee, and pre-tax salary sacrifice estimates against the $32,500 concessional cap.
> 2. **Offset & Redraw Simulator + 8-State Property & Rate-Hike Stress-Tester**: Model 100% offset accounts & extra monthly repayments (exact interest saved, years/months shaved off your loan, and equivalent pre-tax savings return derived from your ATO marginal rate + Medicare), estimate FY 2026–27 stamp duty / FHB concessions / LMI across all 8 states & territories with APRA +3% serviceability checks, and compare all saved scenarios side-by-side.
> 3. **Zero-Account Encrypted Partner Share Links (`#share=`) & Local App Lock**: Share a household snapshot with your partner via a 1-tap AES-256-GCM encrypted link inside the `#` URL fragment (with optional 2-factor passphrase) — nothing ever touches a server — plus opt-in local PIN / Face ID / Fingerprint app lock.
> 4. **On-Device Plain-English Scenarios, `en-AU` Voice & 1-Page Printable PDF Summary**: Describe what-if scenarios or paste expense lists in plain English (translated 100% locally on your device into deterministic ATO math) and print a clean 1-page A4 Household Clarity Summary for money dates or broker meetings.
>
> **Pricing**: The core calculator, Offset Simulator, 8-State Property Planner, Encrypted Partner Share links, Local App Lock, and JSON/CSV backups are **free forever** (MIT open-source). There is an optional one-time A$19.99 Web Lifetime Pro pack (no subscriptions) for unlimited saved scenarios, the 1-page PDF print sheet, and on-device AI/voice helpers.
>
> *Disclaimer: Illustrative mathematical estimates for general information only — not personal financial, superannuation, credit, or tax advice.*
> 
> Would love your honest feedback! What Australian household scenarios or cashflow tools would be most useful to model next?

---

## 2. Reddit `r/AusProperty` Post Template

**Title**:  
`Built a free 8-state stamp duty, 100% offset & mortgage buffer simulator for Australian couples (100% local-first, zero logins)`

**Body**:  
> Hey r/AusProperty,
> 
> With shifting rate expectations and FY 2026–27 tax brackets in effect, we wanted a fast way to model how a property purchase, an offset balance, or a +0.25% to +3.00% rate hike would actually hit our post-tax household surplus — without handing our data to a lead-gen site or linking bank feeds.
> 
> I built **Project Tandem**, a free local-first household cashflow & property stress-tester for Australian couples:
> 🔗 **Live Tool**: https://projecttandem.app
> 
> ### Built-in 4-Tool Property & Mortgage Playground:
> - **8-State Property Planner**: Models FY 2026–27 stamp duty, First Home Buyer concessions, deposit readiness, indicative LMI / First Home Guarantee, and APRA +3% serviceability buffer across NSW, VIC, QLD, WA, SA, TAS, ACT, and NT.
> - **100% Offset & Redraw Simulator**: Calculates exact total interest saved, years & months shaved off your loan, Year-1 interest saved, and the equivalent pre-tax savings rate at your ATO marginal tax bracket + 2% Medicare levy.
> - **Rate Hike Shock**: Stress-tests +0.25% to +3.00% interest rate increases against your real post-tax monthly surplus.
> - **Side-by-Side Scenario Matrix & Partner Share Links**: Compare normal month vs. parental leave vs. property scenarios side-by-side, and send an AES-256-GCM encrypted `#share=` snapshot link directly to your partner's phone with zero accounts.
>
> *Disclaimer: Illustrative mathematical estimates for general information only — not personal financial, credit, or tax advice.*
> 
> Hope this helps anyone stress-testing borrowing headroom vs. real lifestyle buffer!

---

## 3. Product Hunt & Show HN Template

**Title**:  
`Project Tandem — Privacy-first household financial clarity for Australian couples`

**Tagline**:  
`Shared financial clarity. Less money stress. 100% local-first.`

**Description**:  
> Most budgeting tools only look backward at line-item transactions or require bank credentials and cloud accounts. **Project Tandem** is a local-first PWA and Android app that treats a dual-income household like a business — modeling combined post-tax spendable cashflow and letting couples stress-test life, property, and mortgage scenarios side-by-side with zero backend servers.
> 
> **Technical & Privacy Architecture:**
> - **Zero-Backend (`$0/mo` runtime)**: All calculations run 100% client-side with strict `script-src 'self'` CSP (`connect-src 'self'`), zero analytics trackers, and local JSON/CSV export & restore.
> - **Zero-Server Encrypted Partner Sync**: Generates AES-256-GCM encrypted household snapshot links strictly inside the `#share=` URL hash fragment (with optional 2-factor PBKDF2 passphrase) so decryption keys never hit HTTP logs or servers.
> - **Opt-In Local App Lock**: Salted PBKDF2-SHA256 (`120,000` iterations) 4–6 digit PIN + WebAuthn platform biometrics (Face ID, Touch ID, Fingerprint, Windows Hello).
> - **On-Device NL-to-JSON Translator**: Uses Chrome Built-in AI (`LanguageModel` / Gemini Nano) with a deterministic local parser fallback so natural-language inputs and `en-AU` voice dictation translate strictly into validated JSON patches — never LLM-generated financial math.
> 
> Built with React 19, TypeScript 7, Vite 8, Recharts, and ATO FY 2026–27 statutory schedules (MIT Open-Source).

---

## 4. Launch Day Pre-Flight Checklist (`v2.0.0`)

1. Confirm Google Play Production approval is live for `app.pages.project_tandem.twa`.
2. Swap live Stripe Payment Link (`stripePaymentLinkUrl` + `isTestMode: false`) in `src/config/proBillingConfig.ts`.
3. Enable `labsAi: true` and `proCheckout: true` in `src/config/featureFlags.ts` (Web-only — verify `PRO-04` Android TWA non-paywall E2E spec stays green).
4. Run full 5-Agent verification, tag `v2.0.0`, and verify live `https://projecttandem.app` smoke checks (`/`, `/privacy.html`, `/terms.html`, `og-card.png`).
5. Validate `public/og-card.png` (`1200×630`) social preview and publish community posts above.
