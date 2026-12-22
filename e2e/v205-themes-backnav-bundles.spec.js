import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { skipOnboardingIfOpen } from './helpers/onboarding.js';

const MAX_JS_CHUNK_BYTES = 500 * 1024;
const LIGHT_THEME_COLOR = '#F6F4EF';
const DARK_THEME_COLOR = '#111614';

test.describe('Project Tandem v2.0.5 — Themes, Back Navigation & Bundle/SW Invariants', () => {
  test('V205-01: Theme switching (System/Light/Dark), OS dark emulation, reload persistence & sidebar 1-tap cycle', async ({
    page
  }) => {
    const pageErrors = [];
    const consoleErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await skipOnboardingIfOpen(page);

    const html = page.locator('html');
    const themeColorMeta = page.locator('meta[name="theme-color"]');

    // Default System mode under light OS scheme
    await expect(html).toHaveAttribute('data-theme', 'light');
    await expect(html).toHaveAttribute('data-theme-preference', 'system');
    await expect(themeColorMeta).toHaveAttribute('content', LIGHT_THEME_COLOR);

    // Emulate OS dark mode while in System preference -> resolves automatically to dark
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(html).toHaveAttribute('data-theme-preference', 'system');
    await expect(themeColorMeta).toHaveAttribute('content', DARK_THEME_COLOR);

    // Switch OS back to light -> auto resolves back to light
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(html).toHaveAttribute('data-theme', 'light');
    await expect(html).toHaveAttribute('data-theme-preference', 'system');
    await expect(themeColorMeta).toHaveAttribute('content', LIGHT_THEME_COLOR);

    // Open AboutModal and switch segmented control to Dark
    await page.locator('button.sidebar-status-btn').click();
    const aboutDialog = page.locator('[role="dialog"][aria-labelledby="about-modal-title"]');
    await expect(aboutDialog).toBeVisible();

    const themeGroup = aboutDialog.locator('[role="group"][aria-label="Theme mode"]');
    const systemBtn = themeGroup.locator('button', { hasText: 'System' });
    const lightBtn = themeGroup.locator('button', { hasText: 'Light' });
    const darkBtn = themeGroup.locator('button', { hasText: 'Dark' });

    await expect(systemBtn).toHaveAttribute('aria-pressed', 'true');
    await darkBtn.click();
    await expect(darkBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(html).toHaveAttribute('data-theme-preference', 'dark');
    await expect(themeColorMeta).toHaveAttribute('content', DARK_THEME_COLOR);
    expect(
      await page.evaluate(() => localStorage.getItem('project_tandem_theme_v1'))
    ).toBe('dark');

    // Reload while OS is still light -> explicit Dark preference persists
    await page.reload();
    await skipOnboardingIfOpen(page);
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(html).toHaveAttribute('data-theme-preference', 'dark');
    await expect(themeColorMeta).toHaveAttribute('content', DARK_THEME_COLOR);

    // Switch to Light inside AboutModal
    await page.locator('button.sidebar-status-btn').click();
    await expect(aboutDialog).toBeVisible();
    await lightBtn.click();
    await expect(lightBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(html).toHaveAttribute('data-theme', 'light');
    await expect(html).toHaveAttribute('data-theme-preference', 'light');
    await expect(themeColorMeta).toHaveAttribute('content', LIGHT_THEME_COLOR);
    await aboutDialog.locator('button[aria-label="Close modal"]').click();
    await expect(aboutDialog).toHaveCount(0);

    // Sidebar 1-tap theme cycle: light -> system -> dark -> light
    const sidebarThemeBtn = page.locator('button.sidebar-meta-btn', { hasText: /^Theme:/ });
    await expect(sidebarThemeBtn).toHaveText('Theme: Light');

    await sidebarThemeBtn.click();
    await expect(sidebarThemeBtn).toHaveText('Theme: Auto');
    await expect(html).toHaveAttribute('data-theme-preference', 'system');

    await sidebarThemeBtn.click();
    await expect(sidebarThemeBtn).toHaveText('Theme: Dark');
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(themeColorMeta).toHaveAttribute('content', DARK_THEME_COLOR);

    await sidebarThemeBtn.click();
    await expect(sidebarThemeBtn).toHaveText('Theme: Light');
    await expect(html).toHaveAttribute('data-theme', 'light');
    await expect(themeColorMeta).toHaveAttribute('content', LIGHT_THEME_COLOR);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('V205-02: Mobile (390x844) tools 1-tap theme cycle and zero horizontal overflow in Dark Mode', async ({
    page
  }) => {
    const pageErrors = [];
    const consoleErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await skipOnboardingIfOpen(page);

    const html = page.locator('html');
    const themeColorMeta = page.locator('meta[name="theme-color"]');

    // Open mobile tools menu and tap theme cycle (Auto -> Dark)
    const toolsBtn = page.locator('button.mobile-tools-btn[aria-label="Tools & settings"]');
    await toolsBtn.click();
    const toolsMenu = page.locator('.mobile-tools-menu[role="menu"]');
    await expect(toolsMenu).toBeVisible();

    const mobileThemeItem = toolsMenu.locator('[role="menuitem"]', { hasText: /^Theme:/ });
    await expect(mobileThemeItem).toHaveText('Theme: Auto');
    await mobileThemeItem.click();
    await expect(mobileThemeItem).toHaveText('Theme: Dark');
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(themeColorMeta).toHaveAttribute('content', DARK_THEME_COLOR);

    // Browser Back closes the mobile tools menu
    await page.goBack();
    await expect(toolsMenu).toHaveCount(0);
    await expect(page).toHaveURL(/\/$/);

    // Assert zero horizontal overflow across all mobile tabs in Dark Mode
    const mobileTabs = ['Month', 'Income', 'Spending', 'What-if'];
    for (const label of mobileTabs) {
      await page.locator('.mobile-nav-item', { hasText: label }).click();
      await expect(page.locator('.mobile-nav-item[aria-current="page"]')).toHaveText(label);
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth
      }));
      expect(overflow.scrollWidth, `overflow on ${label} tab`).toBeLessThanOrEqual(
        overflow.clientWidth
      );
    }

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('V205-03: Browser Back closes AboutModal and returns from What-if tab to Month (overview)', async ({
    page
  }) => {
    const pageErrors = [];
    const consoleErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await skipOnboardingIfOpen(page);

    // 1. Open AboutModal ("Free & Local-First") and close it via page.goBack()
    await page.locator('button.mobile-tools-btn[aria-label="Tools & settings"]').click();
    await page.locator('.mobile-tools-menu [role="menuitem"]', { hasText: 'Free & Local-First' }).click();

    const aboutDialog = page.locator('[role="dialog"][aria-labelledby="about-modal-title"]');
    await expect(aboutDialog).toBeVisible();

    await page.goBack();
    await expect(aboutDialog).toHaveCount(0);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('.hero-dashboard-section')).toBeVisible();

    // 2. Navigate to What-if tab and return to Month via page.goBack()
    await page.locator('.mobile-nav-item', { hasText: 'What-if' }).click();
    await expect(page.locator('.mobile-nav-item[aria-current="page"]')).toHaveText('What-if');

    await page.goBack();
    await expect(page.locator('.mobile-nav-item[aria-current="page"]')).toHaveText('Month');
    await expect(page.locator('.hero-dashboard-section')).toBeVisible();
    await expect(page).toHaveURL(/\/$/);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('V205-04: Android TWA Back exit confirmation, Tab focus wrap, Stay re-arm & Exit without re-arming sentinel', async ({
    page
  }) => {
    const pageErrors = [];
    const consoleErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.addInitScript(() => {
      Object.defineProperty(Document.prototype, 'referrer', {
        configurable: true,
        get: () => 'android-app://app.pages.project_tandem.twa'
      });

      const originalPushState = window.history.pushState.bind(window.history);
      const originalBack = window.history.back.bind(window.history);

      window.__tandemGuardPushes = 0;
      window.__historyBackCalls = 0;

      window.history.pushState = function patchedPushState(state, unused, url) {
        if (state && state.tandemGuard === true) {
          window.__tandemGuardPushes += 1;
          if (sessionStorage.getItem('tandem_test_exit_clicked') === '1') {
            const count = Number(sessionStorage.getItem('tandem_test_guard_after_exit') || '0');
            sessionStorage.setItem('tandem_test_guard_after_exit', String(count + 1));
          }
        }
        return originalPushState(state, unused, url);
      };

      window.history.back = function patchedBack() {
        window.__historyBackCalls += 1;
        sessionStorage.setItem(
          'tandem_test_history_back_calls',
          String(Number(sessionStorage.getItem('tandem_test_history_back_calls') || '0') + 1)
        );
        return originalBack();
      };
    });

    await page.setViewportSize({ width: 390, height: 844 });
    // Seed a prior history entry so real history.back() on Exit is clearly observable
    await page.goto('/privacy.html');
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.reload();
    await skipOnboardingIfOpen(page);

    // Ensure at least one user interaction has fired to arm the TWA root sentinel
    await page.locator('.month-pill-label').click();
    await page.waitForFunction(() => window.history.state?.tandemGuard === true);
    const guardPushesAfterArm = await page.evaluate(() => window.__tandemGuardPushes);
    expect(guardPushesAfterArm).toBeGreaterThanOrEqual(1);

    // First Back press opens ExitConfirmModal without re-arming sentinel
    await page.goBack();
    const exitDialog = page.locator('[role="dialog"][aria-labelledby="exit-confirm-title"]');
    await expect(exitDialog).toBeVisible();
    await expect(exitDialog.locator('#exit-confirm-title')).toHaveText('Leave Project Tandem?');
    expect(await page.evaluate(() => window.history.state?.tandemGuard ?? false)).toBe(false);
    expect(await page.evaluate(() => window.__tandemGuardPushes)).toBe(guardPushesAfterArm);

    // Verify initial focus & bidirectional Tab focus trap inside ExitConfirmModal
    const stayBtn = exitDialog.locator('button', { hasText: 'Stay in app' });
    const exitBtn = exitDialog.locator('button', { hasText: 'Exit app' });
    await expect(stayBtn).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(exitBtn).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(stayBtn).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(exitBtn).toBeFocused();

    // Click "Stay in app" -> closes modal, stays on Month, re-arms sentinel
    await stayBtn.click();
    await expect(exitDialog).toHaveCount(0);
    await expect(page.locator('.mobile-nav-item[aria-current="page"]')).toHaveText('Month');
    await page.waitForFunction(() => window.history.state?.tandemGuard === true);
    const guardPushesAfterStay = await page.evaluate(() => window.__tandemGuardPushes);
    expect(guardPushesAfterStay).toBe(guardPushesAfterArm + 1);

    // Press Back again -> ExitConfirmModal opens without re-arming sentinel
    await page.goBack();
    await expect(exitDialog).toBeVisible();
    expect(await page.evaluate(() => window.history.state?.tandemGuard ?? false)).toBe(false);
    expect(await page.evaluate(() => window.__tandemGuardPushes)).toBe(guardPushesAfterStay);

    // Click "Exit app" -> invokes history.back() and does NOT re-arm sentinel
    await page.evaluate(() => {
      sessionStorage.setItem('tandem_test_exit_clicked', '1');
      sessionStorage.setItem('tandem_test_guard_after_exit', '0');
    });
    await exitBtn.click();
    await expect(page).toHaveURL(/\/privacy\.html$/);

    const exitStats = await page.evaluate(() => ({
      backCalls: Number(sessionStorage.getItem('tandem_test_history_back_calls') || '0'),
      guardAfterExit: Number(sessionStorage.getItem('tandem_test_guard_after_exit') || '0')
    }));
    expect(exitStats.backCalls).toBe(1);
    expect(exitStats.guardAfterExit).toBe(0);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('V205-05: Every built JS chunk is < 500 kB and every /assets/*.{js,css} is precached in dist/sw.js', async () => {
    const distDir = path.resolve(process.cwd(), 'dist');
    const assetsDir = path.join(distDir, 'assets');
    const swPath = path.join(distDir, 'sw.js');

    if (!fs.existsSync(swPath) || !fs.existsSync(assetsDir)) {
      execSync('npm run build', { cwd: process.cwd(), stdio: 'pipe' });
    }

    const assetEntries = fs
      .readdirSync(assetsDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && /\.(?:js|css)$/i.test(entry.name))
      .map((entry) => entry.name)
      .sort();

    const jsFiles = assetEntries.filter((name) => name.endsWith('.js'));
    expect(jsFiles.length).toBeGreaterThan(0);

    for (const fileName of jsFiles) {
      const byteSize = fs.statSync(path.join(assetsDir, fileName)).size;
      expect(
        byteSize,
        `JS chunk ${fileName} is ${byteSize} bytes (limit < ${MAX_JS_CHUNK_BYTES})`
      ).toBeLessThan(MAX_JS_CHUNK_BYTES);
    }

    const swContent = fs.readFileSync(swPath, 'utf8');
    expect(swContent).not.toContain('__BUILD_HASH__');
    expect(swContent).toMatch(/const CACHE_NAME = 'tandem-cache-\d+\.\d+\.\d+-[a-z0-9]+';/i);

    const arrayMatch = swContent.match(/const APP_SHELL_ASSETS = \[([\s\S]*?)\];/);
    expect(arrayMatch, 'APP_SHELL_ASSETS array present in dist/sw.js').not.toBeNull();
    const precachedAssets = Array.from(arrayMatch[1].matchAll(/'([^']+)'/g), (m) => m[1]);

    for (const fileName of assetEntries) {
      const assetUrl = `/assets/${fileName}`;
      expect(precachedAssets, `${assetUrl} missing from dist/sw.js APP_SHELL_ASSETS`).toContain(
        assetUrl
      );
    }

    const precachedBundleUrls = precachedAssets.filter((p) => p.startsWith('/assets/'));
    expect(precachedBundleUrls.sort()).toEqual(assetEntries.map((n) => `/assets/${n}`).sort());
  });
});
