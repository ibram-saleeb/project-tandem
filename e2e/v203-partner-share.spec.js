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

async function createPartnerShareUrlViaDesktopModal(page) {
  await page.locator('.sidebar-meta-btn:has-text("Export")').click();
  const exportDialog = page.locator('[role="dialog"][aria-labelledby="export-modal-title"]');
  await expect(exportDialog).toBeVisible();

  await expect(exportDialog.locator('h4:has-text("Share Snapshot with Partner")')).toBeVisible();
  await exportDialog.locator('button:has-text("Copy Encrypted Partner Link")').click();

  const shareInput = exportDialog.locator('input[aria-label="Encrypted partner share link"]');
  await expect(shareInput).toBeVisible();
  const shareUrl = await shareInput.inputValue();
  expect(shareUrl).toMatch(/^https?:\/\/[^#]+#share=v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);

  return { exportDialog, shareUrl };
}

test.describe('Project Tandem v2.0.3 — 1-Tap Encrypted Partner Share Link E2E Suite', () => {
  test('V203-01: Desktop (1280x800) end-to-end encrypted share link generation, fresh StrictMode import without onboarding collision, live state sync, and zero external requests', async ({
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

    // 1. Personalise sender household ("Jordan", $155k, $2.5k monthly goal)
    await completeOnboardingWithValues(page, {
      p1Name: 'Jordan',
      p1Salary: 155000,
      goalChipText: '$2.5k'
    });

    await expect(page.locator('.sidebar-brand-sub')).toHaveText('Jordan & Sam');
    await expect(page.locator('.avatar-circle.avatar-primary')).toHaveText('JO');
    const senderHeroNumber = (await page.locator('.hero-hero-number').innerText()).trim();

    // 2. Generate encrypted #share=v1... link from ExportModal
    const { shareUrl } = await createPartnerShareUrlViaDesktopModal(page);

    // 3. Open link in a brand-new isolated browser context (fresh user, StrictMode active)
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

      // PartnerShareImportModal opens cleanly without OnboardingRevealModal collision
      const importDialog = partnerPage.locator(
        '[role="dialog"][aria-labelledby="partner-share-import-title"]'
      );
      await expect(importDialog).toBeVisible();
      await expect(
        partnerPage.locator('[role="dialog"][aria-labelledby="onboarding-reveal-title"]')
      ).toHaveCount(0);

      await expect(importDialog.locator('#partner-share-import-title')).toHaveText(
        'Import Partner Snapshot?'
      );
      await expect(importDialog).toContainText('Jordan & Sam');
      await expect(importDialog).toContainText('2 partners');
      await expect(importDialog).toContainText('6 expenses');
      await expect(importDialog).toContainText('2 saved scenarios');

      // 4. Confirm import and verify toast + live updated numbers + persistence
      await importDialog.locator('button:has-text("Import Partner Snapshot")').click();
      await expect(importDialog).toHaveCount(0);
      await expect(
        partnerPage.locator('[role="dialog"][aria-labelledby="onboarding-reveal-title"]')
      ).toHaveCount(0);

      const toast = partnerPage.locator('.celebration-toast-wrap[role="status"]');
      await expect(toast).toBeVisible();
      await expect(toast).toContainText('Partner snapshot imported');

      await expect(partnerPage.locator('.sidebar-brand-sub')).toHaveText('Jordan & Sam');
      await expect(partnerPage.locator('.avatar-circle.avatar-primary')).toHaveText('JO');
      await expect(partnerPage.locator('.hero-hero-number')).toHaveText(senderHeroNumber);
      await expect(partnerPage.locator('input[aria-label="Monthly savings target"]')).toHaveValue(
        '2500'
      );

      // Reload confirms state persisted and onboarding does not reappear
      await partnerPage.reload();
      await expect(
        partnerPage.locator('[role="dialog"][aria-labelledby="onboarding-reveal-title"]')
      ).toHaveCount(0);
      await expect(partnerPage.locator('.sidebar-brand-sub')).toHaveText('Jordan & Sam');
      await expect(partnerPage.locator('.hero-hero-number')).toHaveText(senderHeroNumber);

      const importedStorage = await partnerPage.evaluate(() => {
        const raw = localStorage.getItem('project_tandem_app_v1');
        return raw ? JSON.parse(raw) : null;
      });
      expect(importedStorage).not.toBeNull();
      expect(importedStorage.onboardingCompleted).toBe(true);
      expect(importedStorage.partners[0].name).toBe('Jordan');
      expect(importedStorage.partners[0].salary).toBe(155000);
      expect(importedStorage.savingsTargetMonthly).toBe(2500);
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

  test('V203-02: Cancelling PartnerShareImportModal preserves existing local household data untouched', async ({
    browser,
    page
  }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // 1. Create a valid share link from a separate sender context ("Jordan")
    const senderContext = await browser.newContext({
      viewport: { width: 1280, height: 800 }
    });
    const senderPage = await senderContext.newPage();
    let shareUrl = '';
    try {
      await senderPage.goto('/');
      await senderPage.evaluate(() => localStorage.clear());
      await senderPage.reload();
      await completeOnboardingWithValues(senderPage, {
        p1Name: 'Jordan',
        p1Salary: 165000,
        goalChipText: '$2.5k'
      });
      const result = await createPartnerShareUrlViaDesktopModal(senderPage);
      shareUrl = result.shareUrl;
    } finally {
      await senderContext.close();
    }

    // 2. Establish existing local data on receiver page ("Casey")
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await completeOnboardingWithValues(page, {
      p1Name: 'Casey',
      p1Salary: 132000,
      goalChipText: '$1k'
    });

    await expect(page.locator('.sidebar-brand-sub')).toHaveText('Casey & Sam');
    const existingHeroNumber = (await page.locator('.hero-hero-number').innerText()).trim();
    const storedBefore = await page.evaluate(() => localStorage.getItem('project_tandem_app_v1'));
    expect(storedBefore).toBeTruthy();

    // 3. Open the valid #share= link on the existing-data page and click Cancel
    await page.goto('about:blank');
    await page.goto(shareUrl);

    await expect.poll(async () => page.evaluate(() => window.location.hash)).toBe('');

    const importDialog = page.locator(
      '[role="dialog"][aria-labelledby="partner-share-import-title"]'
    );
    await expect(importDialog).toBeVisible();
    await expect(importDialog).toContainText('Jordan & Sam');

    await importDialog.locator('button:has-text("Cancel")').click();
    await expect(importDialog).toHaveCount(0);
    await expect(page.locator('.celebration-toast-wrap')).toHaveCount(0);

    // 4. Verify existing local household data is 100% preserved
    await expect(page.locator('.sidebar-brand-sub')).toHaveText('Casey & Sam');
    await expect(page.locator('.avatar-circle.avatar-primary')).toHaveText('CA');
    await expect(page.locator('.hero-hero-number')).toHaveText(existingHeroNumber);
    await expect(page.locator('input[aria-label="Monthly savings target"]')).toHaveValue('1000');

    const storedAfter = await page.evaluate(() => localStorage.getItem('project_tandem_app_v1'));
    expect(storedAfter).toBe(storedBefore);
    expect(pageErrors).toEqual([]);
  });

  test('V203-03: Corrupted #share=v1.bad.hash.data displays accessible error alert cleanly, preserves query params, and closes cleanly', async ({
    page
  }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());

    // Load corrupted share link as a new user
    await page.goto('about:blank');
    await page.goto('/#share=v1.bad.hash.data');

    await expect.poll(async () => page.evaluate(() => window.location.hash)).toBe('');

    const importDialog = page.locator(
      '[role="dialog"][aria-labelledby="partner-share-import-title"]'
    );
    await expect(importDialog).toBeVisible();
    await expect(
      page.locator('[role="dialog"][aria-labelledby="onboarding-reveal-title"]')
    ).toHaveCount(0);
    await expect(importDialog.locator('#partner-share-import-title')).toHaveText(
      'Partner Share Link Error'
    );

    const errorAlert = importDialog.locator('[role="alert"]');
    await expect(errorAlert).toBeVisible();
    await expect(errorAlert).toContainText(/format|malformed|invalid|decrypt/i);
    await expect(importDialog.locator('button:has-text("Import Partner Snapshot")')).toHaveCount(0);

    await importDialog.locator('button:has-text("Close")').click();
    await expect(importDialog).toHaveCount(0);

    // Also verify query params (?labs=ai) are preserved and real AES-GCM rejection + Escape dismissal work cleanly
    await skipOnboardingIfOpen(page);
    await page.goto('about:blank');
    const tamperedAesGcmHash = `#share=v1.${'A'.repeat(43)}.${'A'.repeat(16)}.${'A'.repeat(27)}`;
    await page.goto(`/?labs=ai${tamperedAesGcmHash}`);

    await expect.poll(async () => page.evaluate(() => window.location.hash)).toBe('');
    await expect.poll(async () => page.evaluate(() => window.location.search)).toBe('?labs=ai');
    await expect(importDialog).toBeVisible();
    await expect(importDialog.locator('[role="alert"]')).toContainText(/could not decrypt/i);
    await page.keyboard.press('Escape');
    await expect(importDialog).toHaveCount(0);

    expect(pageErrors).toEqual([]);
  });

  test('V203-04: Mobile (390x844) ExportModal Partner Share card and PartnerShareImportModal render cleanly with zero horizontal overflow', async ({
    browser,
    page
  }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await skipOnboardingIfOpen(page);

    // 1. Open ExportModal via mobile overflow tools menu
    await page.locator('button.mobile-tools-btn').click();
    await page.locator('.mobile-tools-item:has-text("Backup & Export")').click();

    const exportDialog = page.locator('[role="dialog"][aria-labelledby="export-modal-title"]');
    await expect(exportDialog).toBeVisible();
    await expect(exportDialog.locator('h4:has-text("Share Snapshot with Partner")')).toBeVisible();

    await exportDialog.locator('button:has-text("Copy Encrypted Partner Link")').click();
    const shareInput = exportDialog.locator('input[aria-label="Encrypted partner share link"]');
    await expect(shareInput).toBeVisible();
    const shareUrl = await shareInput.inputValue();
    expect(shareUrl).toMatch(/#share=v1\./);

    // Verify zero horizontal overflow and input stays within 390px viewport
    const exportHasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(exportHasOverflow).toBe(false);

    const exportDialogBox = await exportDialog.boundingBox();
    const shareInputBox = await shareInput.boundingBox();
    expect(exportDialogBox).not.toBeNull();
    expect(shareInputBox).not.toBeNull();
    expect(exportDialogBox.x).toBeGreaterThanOrEqual(0);
    expect(exportDialogBox.x + exportDialogBox.width).toBeLessThanOrEqual(391);
    expect(shareInputBox.x + shareInputBox.width).toBeLessThanOrEqual(391);

    await exportDialog.locator('button[aria-label="Close modal"]').click();
    await expect(exportDialog).toHaveCount(0);

    // 2. Open generated share link on a fresh 390x844 mobile context
    const mobilePartnerContext = await browser.newContext({
      viewport: { width: 390, height: 844 }
    });
    const mobilePartnerPage = await mobilePartnerContext.newPage();
    mobilePartnerPage.on('pageerror', (err) => pageErrors.push(err.message));

    try {
      await mobilePartnerPage.goto(shareUrl);
      const importDialog = mobilePartnerPage.locator(
        '[role="dialog"][aria-labelledby="partner-share-import-title"]'
      );
      await expect(importDialog).toBeVisible();
      await expect(importDialog.locator('button:has-text("Cancel")')).toBeVisible();
      await expect(importDialog.locator('button:has-text("Import Partner Snapshot")')).toBeVisible();

      const importHasOverflow = await mobilePartnerPage.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(importHasOverflow).toBe(false);

      const importDialogBox = await importDialog.boundingBox();
      expect(importDialogBox).not.toBeNull();
      expect(importDialogBox.x).toBeGreaterThanOrEqual(0);
      expect(importDialogBox.x + importDialogBox.width).toBeLessThanOrEqual(391);
    } finally {
      await mobilePartnerContext.close();
    }

    expect(pageErrors).toEqual([]);
  });
});
