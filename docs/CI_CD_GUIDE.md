# Project Tandem — Automated CI/CD & Release Pipeline

This guide documents the automated delivery pipeline for **Project Tandem** hosted on **Cloudflare Pages** and published to **Google Play Store**.

---

## 🏗️ Pipeline Architecture

```mermaid
flowchart TD
    A["Developer pushes code to GitHub"] --> B["GitHub Actions (Tandem CI/CD Pipeline)"]
    
    subgraph Gate ["1. Quality Gate"]
        B --> C["Oxlint + TypeScript Check"]
        B --> D["Vitest Unit + Playwright E2E + Vite Build"]
    end
    
    subgraph OTA ["2. Instant Over-The-Air (OTA) Delivery"]
        C & D --> E["Deploy to Cloudflare Pages"]
        E --> F["⚡ Live on Web & Mobile PWA in < 45 seconds"]
    end

    subgraph Store ["3. Google Play Store Release (On Tag / Manual Trigger)"]
        C & D --> G["Decode Original Signing Keystore"]
        G --> H["Build Android App Bundle (.aab)"]
        H --> I["Google Play Developer API Upload"]
        I --> J["📲 Internal / Closed Testing Rollout"]
    end
```

---

## ⚡ 1. Daily Feature Delivery (Instant OTA Updates)

Whenever you make code changes (React components, tax calculation algorithms, CSS styling, onboarding copy, or new features):

```bash
git add .
git commit -m "feat(calculator): update stage 3 tax bracket calculations"
git push origin main
```

### What Happens Automatically:
1. **Lint, Typecheck & Test Suite**: Runs `oxlint`, `tsc --noEmit`, Vitest unit tests (401 tests), and Playwright E2E tests (82 tests).
2. **Web Production Bundle**: Compiles optimized production bundle (`dist/`).
3. **Cloudflare Deployment & Edge Smoke Check**: Pushes production build directly to [`projecttandem.app`](https://projecttandem.app) (with `project-tandem.pages.dev` fallback) and runs `npm run smoke:edge -- --url https://projecttandem.app --retries 3`.
4. **Live on Phones**: Users receive the update instantly the next time they open the app. **Zero Google Play review wait time**.

---

## 📦 2. Releasing a Native Android Update (`.aab` to Google Play)

When you need to update native properties (e.g. app launcher icon, splash screen background, or version bump in the Play Store):

### Method A: Via Git Release Tag (Automated)

```bash
# 1. Update version in package.json & src/config/version.ts (e.g. 1.10.5)
# 2. Update appVersionCode & appVersionName in twa-manifest.json (e.g. 10)
git commit -am "chore(release): bump version to v1.10.5"

# 3. Create and push tag
git tag v1.10.5
git push origin v1.10.5
```

### Method B: Via GitHub Actions UI (Manual Trigger)

1. Go to **[GitHub Repository Actions](https://github.com/ibram-saleeb/project-tandem/actions/workflows/ci-cd-pipeline.yml)**.
2. Select **Tandem CI/CD Pipeline** $\rightarrow$ Click **Run workflow**.
3. Check **"Publish .aab to Google Play Internal Testing?"**.
4. Select the target track (`internal`, `alpha`, `beta`, or `production`).
5. Click **Run workflow**.

---

## 🔐 3. Required GitHub Repository Secrets

Configure these secrets in **[GitHub Secrets Settings](https://github.com/ibram-saleeb/project-tandem/settings/secrets/actions)**:

| Secret Name | Description | Source |
| :--- | :--- | :--- |
| `ANDROID_KEYSTORE_BASE64` | Base64 string of `android-release-key.keystore` (SHA256 verified against `public/.well-known/assetlinks.json`) | Generated from project keystore |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore passphrase mapped to `BUBBLEWRAP_KEYSTORE_PASSWORD` | Keystore owner |
| `CLOUDFLARE_API_TOKEN` | Cloudflare API Token with Account Cloudflare Pages Edit permission | Cloudflare Dashboard $\rightarrow$ API Tokens |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare Account ID paired with least-privilege Pages API token | Cloudflare Dashboard $\rightarrow$ Account Home |
| `GOOGLE_PLAY_KEY_JSON` | Google Play Developer API Service Account JSON key | Google Play Console $\rightarrow$ API access |

---

## 📊 4. Monitoring & Logs

- **GitHub Action Workflow Runs**: [`github.com/ibram-saleeb/project-tandem/actions`](https://github.com/ibram-saleeb/project-tandem/actions)
- **Live Production App**: [`projecttandem.app`](https://projecttandem.app) (Pages fallback: `project-tandem.pages.dev`)
- **Google Play Closed Testing Track**: Google Play Console $\rightarrow$ Project Tandem $\rightarrow$ Testing $\rightarrow$ Closed testing (`Alpha`, `v1.10.5 (10)`)
