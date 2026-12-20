# Infrastructure, Security & FinOps Topology

**Project**: Project Tandem  
**Hosting**: Cloudflare Pages (`projecttandem.app`)  
**Distribution**: Web PWA + Android Trusted Web Activity (`app.pages.project_tandem.twa`)  
**Backend**: Zero-backend (100% client-side `localStorage`)

---

## 1. Environment & Deployment Topology

```mermaid
flowchart LR
    Local[Local Dev + Git Hooks] -->|Pull Request| CI[GitHub Actions: quality-gate]
    CI -->|Same-repo PR + Token| Preview[Cloudflare Pages Preview Branch]
    CI -->|Merge to main + Token| Prod[Cloudflare Pages Production]
    Prod --> Smoke[npm run smoke:edge]
    CI -->|v* Tag + Signing Secrets| Play[Google Play Store Internal/Prod]
```

| Environment | Trigger | URL / Artifact | Verification Gate |
| :--- | :--- | :--- | :--- |
| **Local Dev** | `npm run dev` / `.githooks` | `http://localhost:5173` | `pre-commit` (`oxlint`, `tsc --noEmit`, `vite build`), `pre-push` (+ Playwright) |
| **PR Preview** | `pull_request` -> `main` | Cloudflare branch preview URL | `npm audit`, `oxlint`, `tsc --noEmit`, `vitest`, `vite build`, `playwright` |
| **Production** | `push` -> `main` | `https://projecttandem.app` | Full `quality-gate` + `npm run smoke:edge` |
| **Android TWA** | `v*` tag / `workflow_dispatch` | `.aab` via Bubblewrap | `quality-gate` + Google Play upload |

---

## 2. Edge Security Headers & Strict CSP (`public/_headers`)

- **HSTS**: `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`
- **Strict Script Policy**: `script-src 'self'` (zero `'unsafe-inline'` scripts; Service Worker registration moved from `index.html` into bundled `src/main.tsx`).
- **Frame & MIME Protection**: `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `object-src 'none'`, `base-uri 'self'`.
- **Zero-Telemetry Privacy & Same-Origin Voice**: `connect-src 'self'`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(self), geolocation=()` (enabling opt-in `en-AU` Web Speech dictation strictly on same-origin while keeping camera & geolocation blocked).
- **SEO & Social Edge Assets**: Dedicated `1200×630` Open Graph/Twitter card (`public/og-card.png`), canonical `public/sitemap.xml` (indexing `/`, `/privacy.html`, and `/terms.html`), and `public/robots.txt` referencing `https://projecttandem.app/sitemap.xml`.
- **Android TWA Digital Asset Links & Edge-to-Edge**: `public/.well-known/assetlinks.json` declares `app.pages.project_tandem.twa` with all 4 verified Google Play App Signing & Upload Key SHA-256 certificate fingerprints; CI (`build-android`) runs `@bubblewrap/cli@1.28.1` (`targetSdkVersion 36`, `androidbrowserhelper:2.8.0`) + `scripts/patch-twa-edge-to-edge.js` (`WindowCompat.enableEdgeToEdge(getWindow())`).
- **Support Email Routing**: `support@projecttandem.app` routed via Cloudflare Email Routing (verified MX/SPF/DKIM records, `$0/mo`).
- **Caching**: `/assets/*` cached `public, max-age=31536000, immutable`; `/sw.js` applies Network-First for HTML navigations and auto-stamps cache names per build.

---

## 3. Required GitHub Actions Secrets

| Secret | Used By | Purpose |
| :--- | :--- | :--- |
| `CLOUDFLARE_API_TOKEN` | `deploy-cloudflare-preview`, `deploy-cloudflare` | Pages deployment (Pages Edit scope) |
| `CLOUDFLARE_ACCOUNT_ID` | `deploy-cloudflare-preview`, `deploy-cloudflare` | Required for least-privilege scoped API tokens (Wrangler Pages deploy) |
| `ANDROID_KEYSTORE_BASE64` | `build-android` | Base64-encoded upload keystore |
| `ANDROID_KEYSTORE_PASSWORD` | `build-android` | Keystore password mapped to `BUBBLEWRAP_KEYSTORE_PASSWORD` |
| `ANDROID_KEY_PASSWORD` | `build-android` | Optional key alias password mapped to `BUBBLEWRAP_KEY_PASSWORD` |
| `GOOGLE_PLAY_KEY_JSON` | `publish-google-play` | Play Console service account JSON |

---

## 4. Dependency Maintenance & FinOps Guardrails

- **Automated Updates**: `.github/dependabot.yml` runs weekly Mondays (Sydney) for `npm` and `github-actions`.
- **Vulnerability Gate**: CI enforces `npm audit --omit=dev --audit-level=high` and `npm audit --audit-level=critical`.
- **Zero-Cost Hosting Ceiling**:
  - Cloudflare Pages Free Plan: unlimited static bandwidth/requests, 500 builds/month.
  - GitHub Actions: unlimited minutes on public repositories (2,000 min/mo if switched private).
- **Agent 4 (FinOps)**: Tracks real Antigravity transcript token usage & USD/AUD spend, scans `src/` for external runtime API calls, and monitors CI runner minutes via `npm run finops:report` -> `docs/FINOPS_LEDGER.md`.

---

## 5. Disaster Recovery

- **Frontend Rollback**: Instant rollback in Cloudflare Pages Dashboard (Deployments → Rollback) or `git revert` + push to `main`.
- **User Data Recovery**: Client-side JSON backup/restore via `ExportModal` + automatic safety JSON recovery in `ErrorBoundary`.
