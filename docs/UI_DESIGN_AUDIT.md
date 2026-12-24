# Project Tandem — UI & Design System Audit (Phase A Read-Only)

**Date:** 2026-12-24
**Scope:** Read-only audit of `src/styles/*.css`, `src/features/**/*.tsx`, `src/config/*.ts`, `src/domain/*.ts`, `public/privacy.html`, and `public/terms.html` against [`DESIGN.md`](../DESIGN.md), [`PRODUCT.md`](../PRODUCT.md), Impeccable, and Hallmark standards.
**Status:** Findings documented for Phase B remediation — **0 files modified under `src/` or `public/`**.

---

## 1. Validation Baseline

| Check | Result | Notes |
| :--- | :--- | :--- |
| `DESIGN.md` (`@google/design.md` lint) | `errors: 0` | Valid frontmatter, Light/Dark tokens, typography, spacing, motion, and component mappings. |
| `npm run lint` (`oxlint`) | `0 warnings, 0 errors` | Verified on **135 files** (104 rules, 197ms). |
| `transition: all` rules (`src/styles/*.css`) | `0` | All transitions list explicit properties. |
| `@media (prefers-reduced-motion: reduce)` blocks | `6` | `overview.css:1220`, `overview.css:1709`, `overview.css:2441`, `primitives.css:1331`, `primitives.css:1391`, `scenarios.css:1191`. |
| Legal HTML (`sloplint.mjs`) | Non-blocking warnings/fails | See [Section 5](#5-p3--legal-html-sloplintmjs--remaining-config-em-dashes); 450-word cap intentionally waived for statutory legal policies. |

---

## 2. P1 — Form Control `id` / `name` Accessibility Hardening

**Finding:** **50** `<input>` and `<select>` controls inside `src/features/**/*.tsx` have neither an `id` nor a `name` attribute. While they rely on `aria-label` (or wrapping labels) for screen readers, missing `id`/`name` attributes trigger Chrome DevTools Issues ("A form field element should have an `id` or `name` attribute") and weaken browser autofill, password-manager heuristics, and explicit `<label htmlFor="...">` associations.

### Affected Files & Line Numbers (50 controls across 12 files)

| File | Count | Control:Line |
| :--- | :---: | :--- |
| `src/features/income/IncomeSection.tsx` | 12 | `input:171`, `input:189`, `select:202`, `input:252`, `select:267`, `input:282`, `input:327`, `input:353`, `select:369`, `input:412`, `select:428`, `input:453` |
| `src/features/onboarding/OnboardingRevealModal.tsx` | 6 | `input:217`, `input:233`, `input:269`, `input:294`, `input:338`, `input:357` |
| `src/features/scenarios/PropertyPlanner.tsx` | 6 | `input:301`, `input:321`, `input:343`, `input:361`, `input:382`, `input:406` |
| `src/features/scenarios/OffsetSimulator.tsx` | 5 | `input:114`, `input:132`, `input:153`, `input:180`, `input:201` |
| `src/features/expenses/ExpenseSection.tsx` | 4 | `input:276`, `input:290`, `select:305`, `select:317` |
| `src/features/scenarios/MortgageStressTester.tsx` | 4 | `input:101`, `input:119`, `input:140`, `input:176` |
| `src/features/modals/AboutModal.tsx` | 3 | `input:509`, `input:521`, `input:571` |
| `src/features/expenses/NlExpensePasteCard.tsx` | 2 | `select:254`, `select:268` |
| `src/features/income/SuperOptimizer.tsx` | 2 | `input:228`, `input:241` |
| `src/features/modals/ExportModal.tsx` | 2 | `input:335`, `input:367` |
| `src/features/overview/HeroDashboard.tsx` | 2 | `input:482`, `input:621` |
| `src/features/scenarios/ScenarioEngine.tsx` | 2 | `input:518`, `input:622` |

**Recommended Fix (Phase B):** Add deterministic, unique `id` and `name` attributes (using `useId()` prefixes where components render repeating rows) and pair adjacent labels with `htmlFor` where appropriate. Add `autoComplete="off"` only on non-personal financial scenario sliders/calculators if DevTools flags unintended autofill.

---

## 3. P1 — Hardcoded Color Literals Outside `tokens.css` (Hallmark Floor #1)

**Finding:** **164** `#hex` / `rgb()` / `rgba()` color literals appear across `src/styles/*.css` outside `src/styles/tokens.css` (comment-stripped regex scan). Hardcoded light-mode rgba borders and hex fills risk subtle dark-mode contrast drift and bypass the single source of truth defined in `DESIGN.md`.

### Per-File Breakdown

| Stylesheet | Count | Representative Examples |
| :--- | :---: | :--- |
| `src/styles/primitives.css` | 68 | `primitives.css:16` (`border-color: rgba(20, 25, 22, 0.14)`), `primitives.css:17` (`box-shadow: 0 4px 16px rgba(20, 25, 22, 0.06)`), `primitives.css:249` (`box-shadow: 0 24px 56px rgba(20, 25, 22, 0.18), ...`) |
| `src/styles/overview.css` | 51 | Hardcoded surface/badge/shadow literals across hero and overview cards |
| `src/styles/scenarios.css` | 20 | Scenario cards, stress-tester, and comparison table accents/borders |
| `src/styles/expenses.css` | 11 | `expenses.css:68` (`border-color: rgba(20, 25, 22, 0.18)` on `.cat-filter-btn:hover`), `expenses.css:75` (`color: #FFFFFF` on `.cat-filter-btn.active`) |
| `src/styles/income.css` | 11 | Income card borders, badges, and interactive state fills |
| `src/styles/layout.css` | 3 | `layout.css:48` (`box-shadow: 0 1px 2px rgba(20, 25, 22, 0.14)`), `layout.css:55` (`background: #F6F4EF` on `.sidebar-dot`) |
| **Total** | **164** | Excludes `src/styles/tokens.css` |

**Recommended Fix (Phase B):** Introduce semantic tokens in `src/styles/tokens.css` (for example `--border-hover`, `--shadow-hover`, `--shadow-elevated`, `--on-primary`, and `--bg-brand-dot`) with paired Light and Dark values, then replace the 164 literals incrementally while verifying Light/Dark WCAG AA contrast and `@media print` reset behavior.

---

## 4. P2 — Overflow Clipping & Reduced-Motion Completeness (Hallmark Floor #4 & #7)

### 4.1 `overflow-x: hidden` + `max-width: 100vw` vs. `overflow-x: clip`
- `src/styles/tokens.css:164-165` (`html, body`): `overflow-x: hidden; max-width: 100vw;`
- `src/styles/layout.css:6-7` (`.app-shell`): `overflow-x: hidden; max-width: 100vw;`
- `src/styles/primitives.css:244` (`.modal-content`): `overflow-x: hidden;`

**Impact:** `overflow-x: hidden` creates a scroll container that can interfere with `position: sticky` behavior on the desktop sidebar rail and mobile navigation bar, and `max-width: 100vw` can cause slight horizontal overshoot when vertical scrollbars occupy layout width on Windows desktop browsers.

**Recommended Fix (Phase B):** Migrate `html, body` and `.app-shell` from `overflow-x: hidden; max-width: 100vw;` to `overflow-x: clip;`, and re-verify `390×844` mobile and `1280×800` desktop Playwright overflow assertions (keeping `overflow-x: auto` on `ScenarioComparisonTable`).

### 4.2 Global `@media (prefers-reduced-motion: reduce)` Coverage
Six localized `@media (prefers-reduced-motion: reduce)` blocks already exist, but key baseline animations are not yet covered:
- `src/styles/overview.css:12` — `@keyframes fadeIn`
- `src/styles/expenses.css:9` — `animation: fadeIn 0.3s ease-out;`
- `src/styles/overview.css:88-94` — `.ring-bar` (`transition: stroke-dashoffset 0.9s cubic-bezier(0.32, 0.72, 0, 1);`)

**Recommended Fix (Phase B):** Add a single global reduced-motion rule in `src/styles/tokens.css` (or `primitives.css`) collapsing `fadeIn`, `.ring-bar` stroke transition, and non-essential entrance animations under `@media (prefers-reduced-motion: reduce)`.

---

## 5. P3 — Legal HTML (`sloplint.mjs`) & Remaining Config Em Dashes

### 5.1 Hallmark `sloplint.mjs` Summary on Legal Pages

Commands executed (read-only):
- `node .agents/skills/hallmark/scripts/sloplint.mjs public/privacy.html` — **6 FAIL, 3 REFLEX, 6 WARN**
- `node .agents/skills/hallmark/scripts/sloplint.mjs public/terms.html` — **7 FAIL, 3 REFLEX, 5 WARN**

| Finding | Location(s) | Actionability |
| :--- | :--- | :--- |
| Colour literal `rgba(22, 91, 70, 0.22)` outside tokens (`border` on `.badge`) | `privacy.html:112`, `terms.html:112` | Lift into `--badge-border` CSS custom property in `<style>` token block. |
| Missing `text-wrap: balance` on display headings (`h1`/`h2`) | `privacy.html:123`, `terms.html:123` | Add `text-wrap: balance;` to heading rules. |
| Off-4px spacing `gap: 6px` on `.back-link` | `privacy.html:89`, `terms.html:89` | Change to `8px` (`--space-sm`). |
| Straight quotes in prose (`'` / `"`) | `privacy.html:252` (×2), `terms.html:257` (×15) | Replace with typographic quotes (`“ ” ’`). |
| Em dash (`—`) in `<title>`/copy | `privacy.html:6`, `terms.html:6` | Replace with colon or separator pipe where natural. |
| Arrow glued to link label (`Terms of Service →` / `Privacy Policy →`) | `privacy.html:235`, `terms.html:243` | Use clean link label or icon/pseudo-element. |
| No `overflow-x: clip` on `html`/`body` | `privacy.html:1`, `terms.html:1` | Add `overflow-x: clip;` on `html, body`. |
| `.badge` uppercase tracked monospace label | `privacy.html:108,115`, `terms.html:108,115` | Optional polish: align to body face, sentence case. |
| Side stripe `border-left: 3px solid ...` on `.highlight-box` / `.disclaimer-box` | `privacy.html:176,189`, `terms.html:176,189` | Optional polish: evaluate hairline border all round. |
| Missing `:active` state & Hallmark CSS stamp | `privacy.html:1`, `terms.html:1` | Optional polish for standalone legal pages. |
| Eyebrow `"User Agreement · Australia"` before `<h1>` | `terms.html:247` | Optional polish. |
| Word count (`623` on `privacy.html`, `1220` on `terms.html` vs. `450` cap) | `privacy.html:1`, `terms.html:1` | **Intentionally waived** — statutory Privacy Policy, ASIC/TPB general-information notice, and Australian Consumer Law disclosures require full legal precision. |

> **CSP Constraint:** Keep both `public/privacy.html` and `public/terms.html` zero-script (`<!--email_off-->` + `Cache-Control: no-transform`) and dark-mode aware.

### 5.2 Remaining Config & Domain Em-Dash (`—`) String Literals

11 occurrences across 5 files under `src/config/` and `src/domain/`:

| File | Count | Exact Lines & Excerpts |
| :--- | :---: | :--- |
| `src/config/atoTaxConfig.ts` | 2 | `L59` (`FY 2026–27` en dash check), `L63` (`Illustrative estimate only — general information...`) |
| `src/config/proBillingConfig.ts` | 2 | `L71` (`productName: 'Project Tandem — Lifetime Pro'`), `L79` (`'One-time payment — no monthly subscription'`) |
| `src/config/stampDutyConfig.ts` | 5 | `L244` (`SA First Home Buyer Relief (New Home — No Cap)`), `L248` (`Vacant Land — No Cap`), `L321`, `L325`, `L329` (`ACT Home Buyer Concession Scheme (HBCS — No Cap)`) |
| `src/domain/onboarding.ts` | 1 | `L78` (`...left — ${formatMoney(gap)}/mo shy...`) |
| `src/domain/summaryReport.ts` | 1 | `L153` (`title: 'Project Tandem — Household Clarity Summary'`) |

**Note:** `src/config/atoTaxConfig.ts:59` contains an en dash (`–`) in `FY 2026–27` (or a statutory em dash on the same line) and `L63` contains a user-visible em dash (`—`). Any Phase B copy cleanup should coordinate with unit test snapshots asserting exact strings (e.g., `proBillingConfig.test.ts`, `summaryReport.test.ts`, `onboarding.test.ts`).
