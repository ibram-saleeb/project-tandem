import { test, expect } from '@playwright/test';
import { skipOnboardingIfOpen } from './helpers/onboarding.js';

async function completeOnboardingWithValues(page, { p1Name, p1Salary, goalChipText }) {
  const dialog = page.locator('[role="dialog"][aria-labelledby="onboarding-reveal-title"]');
  await expect(dialog).toBeVisible();

  await dialog.locator('input[aria-label="Partner 1 name"]').fill(p1Name);
  await dialog.locator('button.onboarding-primary-btn:has-text("Continue")').click();

  await dialog.locator('input[aria-label="Partner 1 gross annual salary"]').fill(String(p1Salary));
  await dialog.locator('button.onboarding-primary-btn:has-text("Continue")').click();

  await dialog.locator(`.hero-goal-chips button:has-text("${goalChipText}")`).click();
  await dialog.locator('button.onboarding-primary-btn:has-text("Reveal my freedom number")').click();

  await dialog.locator('button.onboarding-primary-btn:has-text("Enter Calm Home")').click();
  await expect(dialog).toHaveCount(0);
}

test.describe('Project Tandem v2.0.4 — Local App Lock & 2-Factor Passphrase Share E2E Suite', () => {
  test('V204-01: Desktop (1280x800) Local App Lock lifecycle (enable, Lock Now, wrong/right PIN, cold reload auto-lock, disable)', async ({
    page
  }) => {
    const pageErrors = [];
    const consoleErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await skipOnboardingIfOpen(page);

    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.locator('.hero-hero-number')).toBeVisible();

    // 1. Open AboutModal and verify initial App Lock state + mismatch rejection
    await page.locator('button.sidebar-status-btn').click();
    const aboutDialog = page.locator('[role="dialog"][aria-labelledby="about-modal-title"]');
    await expect(aboutDialog).toBeVisible();

    const appLockRegion = aboutDialog.locator('[role="region"][aria-label="Local App Lock settings"]');
    await expect(appLockRegion).toBeVisible();
    await expect(appLockRegion.locator('.nl-labs-badge')).toHaveText('Optional · Local-First');

    const newPinInput = appLockRegion.locator('input[aria-label="New 4 to 6 digit App Lock PIN"]');
    const confirmPinInput = appLockRegion.locator('input[aria-label="Confirm App Lock PIN"]');

    await newPinInput.fill('2468');
    await confirmPinInput.fill('1111');
    await appLockRegion.locator('button:has-text("Enable App Lock")').click();
    await expect(appLockRegion.locator('[role="alert"]')).toContainText('PINs do not match');
    await expect(appLockRegion.locator('.nl-labs-badge')).toHaveText('Optional · Local-First');

    // 2. Set matching 4-digit PIN (2468) and verify Active badge + no plaintext PIN stored
    await confirmPinInput.fill('2468');
    await appLockRegion.locator('button:has-text("Enable App Lock")').click();
    await expect(appLockRegion.locator('.nl-labs-badge')).toHaveText('Active');
    await expect(appLockRegion.locator('[role="status"]')).toContainText(
      'Local App Lock enabled on this device.'
    );

    const rawLockConfig = await page.evaluate(() =>
      localStorage.getItem('project_tandem_app_lock_v1')
    );
    expect(rawLockConfig).toBeTruthy();
    expect(rawLockConfig).not.toContain('2468');

    // 3. Click Lock Now -> AppLockOverlay appears and dashboard is completely unmounted
    await appLockRegion.locator('button:has-text("Lock Now")').click();
    await expect(aboutDialog).toHaveCount(0);

    const lockOverlay = page.locator('[role="dialog"][aria-labelledby="app-lock-title"]');
    await expect(lockOverlay).toBeVisible();
    await expect(lockOverlay.locator('#app-lock-title')).toHaveText('Project Tandem Locked');
    await expect(page.locator('.app-shell')).toHaveCount(0);
    await expect(page.locator('.hero-hero-number')).toHaveCount(0);
    await expect(page.locator('.desktop-sidebar')).toHaveCount(0);

    // 4. Wrong PIN (9999) shows role="alert" error and keeps app locked
    await lockOverlay.locator('#app-lock-pin-input').fill('9999');
    await lockOverlay.locator('button[type="submit"]:has-text("Unlock")').click();
    await expect(lockOverlay.locator('[role="alert"]')).toContainText('Incorrect PIN');
    await expect(lockOverlay).toBeVisible();
    await expect(page.locator('.app-shell')).toHaveCount(0);

    // 5. Correct PIN (2468) unlocks and mounts dashboard
    await lockOverlay.locator('#app-lock-pin-input').fill('2468');
    await lockOverlay.locator('button[type="submit"]:has-text("Unlock")').click();
    await expect(lockOverlay).toHaveCount(0);
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.locator('.hero-hero-number')).toBeVisible();

    // 6. Cold reload automatically locks the app
    await page.reload();
    await expect(lockOverlay).toBeVisible();
    await expect(lockOverlay.locator('#app-lock-title')).toHaveText('Project Tandem Locked');
    await expect(page.locator('.app-shell')).toHaveCount(0);

    // 7. Unlock with 2468, open AboutModal, test wrong/correct PIN disable, then reload unlocked
    await lockOverlay.locator('#app-lock-pin-input').fill('2468');
    await lockOverlay.locator('button[type="submit"]:has-text("Unlock")').click();
    await expect(lockOverlay).toHaveCount(0);
    await expect(page.locator('.hero-hero-number')).toBeVisible();

    await page.locator('button.sidebar-status-btn').click();
    await expect(aboutDialog).toBeVisible();
    await expect(appLockRegion.locator('.nl-labs-badge')).toHaveText('Active');

    const disableInput = appLockRegion.locator('input[aria-label="Current PIN to disable App Lock"]');
    await disableInput.fill('9999');
    await appLockRegion.locator('button:has-text("Disable App Lock")').click();
    await expect(appLockRegion.locator('[role="alert"]')).toContainText('Incorrect PIN');
    await expect(appLockRegion.locator('.nl-labs-badge')).toHaveText('Active');

    await disableInput.fill('2468');
    await appLockRegion.locator('button:has-text("Disable App Lock")').click();
    await expect(appLockRegion.locator('.nl-labs-badge')).toHaveText('Optional · Local-First');
    await expect(appLockRegion.locator('[role="status"]')).toContainText('App Lock disabled.');

    await page.reload();
    await expect(page.locator('[role="dialog"][aria-labelledby="app-lock-title"]')).toHaveCount(0);
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.locator('.hero-hero-number')).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('V204-02: Desktop (1280x800) Forgot PIN reset clears App Lock & local household data cleanly', async ({
    page
  }) => {
    const pageErrors = [];
    const consoleErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();

    await completeOnboardingWithValues(page, {
      p1Name: 'Jordan',
      p1Salary: 150000,
      goalChipText: '$2.5k'
    });
    await expect(page.locator('.sidebar-brand-sub')).toHaveText('Jordan & Sam');

    // Enable App Lock (1357) and lock immediately
    await page.locator('button.sidebar-status-btn').click();
    const aboutDialog = page.locator('[role="dialog"][aria-labelledby="about-modal-title"]');
    const appLockRegion = aboutDialog.locator('[role="region"][aria-label="Local App Lock settings"]');

    await appLockRegion.locator('input[aria-label="New 4 to 6 digit App Lock PIN"]').fill('1357');
    await appLockRegion.locator('input[aria-label="Confirm App Lock PIN"]').fill('1357');
    await appLockRegion.locator('button:has-text("Enable App Lock")').click();
    await expect(appLockRegion.locator('.nl-labs-badge')).toHaveText('Active');

    await appLockRegion.locator('button:has-text("Lock Now")').click();
    const lockOverlay = page.locator('[role="dialog"][aria-labelledby="app-lock-title"]');
    await expect(lockOverlay).toBeVisible();
    await expect(page.locator('.app-shell')).toHaveCount(0);

    // Trigger Forgot PIN -> Reset App Lock & Data
    await lockOverlay.locator('button:has-text("Forgot PIN?")').click();
    await expect(lockOverlay.locator('.app-lock-reset-box')).toBeVisible();
    await lockOverlay.locator('button:has-text("Reset App Lock & Data")').click();

    await expect(lockOverlay).toHaveCount(0);
    await expect(page.locator('.app-shell')).toBeVisible();

    const lockStorageAfterReset = await page.evaluate(() =>
      localStorage.getItem('project_tandem_app_lock_v1')
    );
    expect(lockStorageAfterReset).toBeNull();

    // Onboarding reopens cleanly because local household data was reset
    await skipOnboardingIfOpen(page);
    await expect(page.locator('.sidebar-brand-sub')).toHaveText('Alex & Sam');

    // Reopen AboutModal -> App Lock badge must be reset to Optional · Local-First (not stale Active)
    await page.locator('button.sidebar-status-btn').click();
    await expect(aboutDialog).toBeVisible();
    await expect(appLockRegion.locator('.nl-labs-badge')).toHaveText('Optional · Local-First');
    await expect(appLockRegion.locator('button:has-text("Lock Now")')).toHaveCount(0);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('V204-03: Desktop (1280x800) 2-factor passphrase #share=v2 link creation, fresh StrictMode import, wrong/right passphrase retry, and zero external requests', async ({
    browser,
    page
  }) => {
    const pageErrors = [];
    const consoleErrors = [];
    const recordedRequests = [];

    const attachObservers = (targetPage) => {
      targetPage.on('pageerror', (err) => pageErrors.push(err.message));
      targetPage.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });
      targetPage.on('request', (req) => {
        recordedRequests.push({
          url: req.url(),
          resourceType: req.resourceType()
        });
      });
    };

    attachObservers(page);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();

    const localOrigin = new URL(page.url()).origin;

    // 1. Personalise sender household ("Morgan", $160k, $2.5k monthly goal)
    await completeOnboardingWithValues(page, {
      p1Name: 'Morgan',
      p1Salary: 160000,
      goalChipText: '$2.5k'
    });

    await expect(page.locator('.sidebar-brand-sub')).toHaveText('Morgan & Sam');
    await expect(page.locator('.avatar-circle.avatar-primary')).toHaveText('MO');
    const senderHeroNumber = (await page.locator('.hero-hero-number').innerText()).trim();

    // 2. Open ExportModal, verify too-short passphrase rejection, then generate 2-factor #share=v2 link with "tandem-2026"
    await page.locator('.sidebar-meta-btn:has-text("Export")').click();
    const exportDialog = page.locator('[role="dialog"][aria-labelledby="export-modal-title"]');
    await expect(exportDialog).toBeVisible();

    await exportDialog.locator('#export-share-passphrase').fill('ab');
    await exportDialog.locator('button:has-text("Copy Encrypted Partner Link")').click();
    await expect(exportDialog.locator('[role="alert"]')).toContainText('4 to 64 characters');
    await expect(exportDialog.locator('input[aria-label="Encrypted partner share link"]')).toHaveCount(
      0
    );

    await exportDialog.locator('#export-share-passphrase').fill('tandem-2026');
    await exportDialog.locator('button:has-text("Copy Encrypted Partner Link")').click();

    const shareInput = exportDialog.locator('input[aria-label="Encrypted partner share link"]');
    await expect(shareInput).toBeVisible();
    const shareUrl = await shareInput.inputValue();
    expect(shareUrl).toMatch(
      /^https?:\/\/[^#]+#share=v2\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/
    );
    expect(shareUrl).not.toContain('#share=v1.');

    // 3. Open URL in fresh isolated browser context (StrictMode active, brand-new user)
    const partnerContext = await browser.newContext({
      viewport: { width: 1280, height: 800 }
    });
    const partnerPage = await partnerContext.newPage();
    attachObservers(partnerPage);

    try {
      await partnerPage.goto(shareUrl);

      // Hash fragment must be stripped from URL immediately
      await expect
        .poll(async () => partnerPage.evaluate(() => window.location.hash))
        .toBe('');

      // PartnerShareImportModal shows passphrase prompt without OnboardingRevealModal collision
      const importDialog = partnerPage.locator(
        '[role="dialog"][aria-labelledby="partner-share-import-title"]'
      );
      await expect(importDialog).toBeVisible();
      await expect(
        partnerPage.locator('[role="dialog"][aria-labelledby="onboarding-reveal-title"]')
      ).toHaveCount(0);
      await expect(importDialog.locator('#partner-share-import-title')).toHaveText(
        'Enter Partner Passphrase'
      );

      const passphraseInput = importDialog.locator('#partner-share-passphrase-input');
      await expect(passphraseInput).toBeVisible();

      // 4. Submit wrong passphrase -> inline alert and prompt stays open for retry
      await passphraseInput.fill('wrong-pass');
      await importDialog.locator('button[type="submit"]:has-text("Unlock Snapshot")').click();
      await expect(importDialog.locator('[role="alert"]')).toContainText(/incorrect passphrase/i);
      await expect(importDialog.locator('#partner-share-import-title')).toHaveText(
        'Enter Partner Passphrase'
      );
      await expect(passphraseInput).toBeVisible();

      // 5. Submit correct passphrase -> preview shows Morgan -> Import Partner Snapshot
      await passphraseInput.fill('tandem-2026');
      await importDialog.locator('button[type="submit"]:has-text("Unlock Snapshot")').click();

      await expect(importDialog.locator('#partner-share-import-title')).toHaveText(
        'Import Partner Snapshot?'
      );
      await expect(importDialog).toContainText('Morgan & Sam');
      await expect(importDialog.locator('[role="alert"]')).toHaveCount(0);

      await importDialog.locator('button:has-text("Import Partner Snapshot")').click();
      await expect(importDialog).toHaveCount(0);
      await expect(
        partnerPage.locator('[role="dialog"][aria-labelledby="onboarding-reveal-title"]')
      ).toHaveCount(0);

      const toast = partnerPage.locator('.celebration-toast-wrap[role="status"]');
      await expect(toast).toBeVisible();
      await expect(toast).toContainText('Partner snapshot imported');

      await expect(partnerPage.locator('.sidebar-brand-sub')).toHaveText('Morgan & Sam');
      await expect(partnerPage.locator('.avatar-circle.avatar-primary')).toHaveText('MO');
      await expect(partnerPage.locator('.hero-hero-number')).toHaveText(senderHeroNumber);
      await expect(partnerPage.locator('input[aria-label="Monthly savings target"]')).toHaveValue(
        '2500'
      );

      // Reload verifies persistence without onboarding collision
      await partnerPage.reload();
      await expect(
        partnerPage.locator('[role="dialog"][aria-labelledby="onboarding-reveal-title"]')
      ).toHaveCount(0);
      await expect(partnerPage.locator('.sidebar-brand-sub')).toHaveText('Morgan & Sam');
      await expect(partnerPage.locator('.hero-hero-number')).toHaveText(senderHeroNumber);

      // Malformed v2 link must show Partner Share Link Error immediately without prompting for passphrase
      await partnerPage.goto('about:blank');
      await partnerPage.goto(`${localOrigin}/#share=v2.bad.salt.data`);
      await expect
        .poll(async () => partnerPage.evaluate(() => window.location.hash))
        .toBe('');
      await expect(importDialog).toBeVisible();
      await expect(importDialog.locator('#partner-share-import-title')).toHaveText(
        'Partner Share Link Error'
      );
      await expect(importDialog.locator('#partner-share-passphrase-input')).toHaveCount(0);
      await importDialog.locator('button:has-text("Close")').click();
      await expect(importDialog).toHaveCount(0);
    } finally {
      await partnerContext.close();
    }

    const externalRequests = recordedRequests.filter(
      (req) =>
        (req.resourceType === 'fetch' || req.resourceType === 'xhr') &&
        new URL(req.url).origin !== localOrigin
    );
    expect(externalRequests).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('V204-04: Mobile (390x844) AppLockOverlay, AboutModal App Lock section, and PartnerShareImportModal passphrase prompt render with zero horizontal overflow', async ({
    browser,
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

    // 1. Mobile AboutModal -> Local App Lock section
    await page.locator('button.mobile-tools-btn').click();
    await page.locator('.mobile-tools-item:has-text("Free & Local-First")').click();

    const aboutDialog = page.locator('[role="dialog"][aria-labelledby="about-modal-title"]');
    await expect(aboutDialog).toBeVisible();
    const appLockRegion = aboutDialog.locator('[role="region"][aria-label="Local App Lock settings"]');
    await expect(appLockRegion).toBeVisible();

    const aboutHasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(aboutHasOverflow).toBe(false);

    const aboutBox = await aboutDialog.boundingBox();
    const lockRegionBox = await appLockRegion.boundingBox();
    expect(aboutBox).not.toBeNull();
    expect(lockRegionBox).not.toBeNull();
    expect(aboutBox.x).toBeGreaterThanOrEqual(0);
    expect(aboutBox.x + aboutBox.width).toBeLessThanOrEqual(391);
    expect(lockRegionBox.x + lockRegionBox.width).toBeLessThanOrEqual(391);

    // Enable App Lock & Lock Now on mobile
    await appLockRegion.locator('input[aria-label="New 4 to 6 digit App Lock PIN"]').fill('2468');
    await appLockRegion.locator('input[aria-label="Confirm App Lock PIN"]').fill('2468');
    await appLockRegion.locator('button:has-text("Enable App Lock")').click();
    await expect(appLockRegion.locator('.nl-labs-badge')).toHaveText('Active');
    await appLockRegion.locator('button:has-text("Lock Now")').click();

    // 2. Mobile AppLockOverlay zero horizontal overflow
    const lockOverlay = page.locator('[role="dialog"][aria-labelledby="app-lock-title"]');
    await expect(lockOverlay).toBeVisible();
    const lockCard = lockOverlay.locator('.app-lock-card');
    await expect(lockCard).toBeVisible();

    const lockOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(lockOverflow).toBe(false);

    const lockCardBox = await lockCard.boundingBox();
    expect(lockCardBox).not.toBeNull();
    expect(lockCardBox.x).toBeGreaterThanOrEqual(0);
    expect(lockCardBox.x + lockCardBox.width).toBeLessThanOrEqual(391);

    // Unlock on mobile
    await lockOverlay.locator('#app-lock-pin-input').fill('2468');
    await lockOverlay.locator('button[type="submit"]:has-text("Unlock")').click();
    await expect(lockOverlay).toHaveCount(0);

    // 3. Create v2 passphrase link from mobile ExportModal
    await page.locator('button.mobile-tools-btn').click();
    await page.locator('.mobile-tools-item:has-text("Backup & Export")').click();

    const exportDialog = page.locator('[role="dialog"][aria-labelledby="export-modal-title"]');
    await expect(exportDialog).toBeVisible();
    await exportDialog.locator('#export-share-passphrase').fill('mobile-2026');
    await exportDialog.locator('button:has-text("Copy Encrypted Partner Link")').click();

    const shareInput = exportDialog.locator('input[aria-label="Encrypted partner share link"]');
    await expect(shareInput).toBeVisible();
    const v2ShareUrl = await shareInput.inputValue();
    expect(v2ShareUrl).toContain('#share=v2.');

    // 4. Open v2 link on fresh 390x844 mobile context -> verify PartnerShareImportModal passphrase prompt
    const mobilePartnerContext = await browser.newContext({
      viewport: { width: 390, height: 844 }
    });
    const mobilePartnerPage = await mobilePartnerContext.newPage();
    mobilePartnerPage.on('pageerror', (err) => pageErrors.push(err.message));
    mobilePartnerPage.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    try {
      await mobilePartnerPage.goto(v2ShareUrl);
      const importDialog = mobilePartnerPage.locator(
        '[role="dialog"][aria-labelledby="partner-share-import-title"]'
      );
      await expect(importDialog).toBeVisible();
      await expect(importDialog.locator('#partner-share-import-title')).toHaveText(
        'Enter Partner Passphrase'
      );

      const passInput = importDialog.locator('#partner-share-passphrase-input');
      const unlockBtn = importDialog.locator('button[type="submit"]:has-text("Unlock Snapshot")');
      const cancelBtn = importDialog.locator('button:has-text("Cancel")');
      await expect(passInput).toBeVisible();
      await expect(unlockBtn).toBeVisible();
      await expect(cancelBtn).toBeVisible();

      const importHasOverflow = await mobilePartnerPage.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(importHasOverflow).toBe(false);

      const importDialogBox = await importDialog.boundingBox();
      const passInputBox = await passInput.boundingBox();
      expect(importDialogBox).not.toBeNull();
      expect(passInputBox).not.toBeNull();
      expect(importDialogBox.x).toBeGreaterThanOrEqual(0);
      expect(importDialogBox.x + importDialogBox.width).toBeLessThanOrEqual(391);
      expect(passInputBox.x + passInputBox.width).toBeLessThanOrEqual(391);
    } finally {
      await mobilePartnerContext.close();
    }

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
