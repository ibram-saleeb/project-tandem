import { test, expect } from '@playwright/test';
import { skipOnboardingIfOpen } from './helpers/onboarding.js';

const STRIPE_TEST_PAYMENT_LINK = 'https://buy.stripe.com/test_4gM6oz57m1jfeAhcjqfw401';

async function openAboutModal(page) {
  await page.locator('button.sidebar-status-btn').click();
  const aboutDialog = page.locator('[role="dialog"][aria-labelledby="about-modal-title"]');
  await expect(aboutDialog).toBeVisible();
  return aboutDialog;
}

async function openExportModal(page) {
  await page.locator('.sidebar-meta-btn:has-text("Export")').click();
  const exportDialog = page.locator('[role="dialog"][aria-labelledby="export-modal-title"]');
  await expect(exportDialog).toBeVisible();
  return exportDialog;
}

test.describe('Project Tandem v2.0.1 — Feature-Flagged Web-Only Lifetime Pro Checkout', () => {
  test('PRO-01: Lifetime Pro card is hidden by default in AboutModal and all Pro capabilities remain free', async ({
    page
  }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await skipOnboardingIfOpen(page);

    const aboutDialog = await openAboutModal(page);
    await expect(aboutDialog.locator('.about-pro-card')).toHaveCount(0);
    await expect(
      aboutDialog.locator('[role="region"][aria-label="Lifetime Pro web upgrade"]')
    ).toHaveCount(0);
    await expect(aboutDialog.locator(`a[href="${STRIPE_TEST_PAYMENT_LINK}"]`)).toHaveCount(0);
    await expect(
      aboutDialog.locator('button[role="switch"][aria-label="Enable Natural-Language Input Helper (Labs)"]')
    ).toBeVisible();
    await aboutDialog.locator('button[aria-label="Close modal"]').click();
    await expect(aboutDialog).toHaveCount(0);

    // ExportModal keeps 1-Page PDF print unlocked when proCheckout flag is off
    const exportDialog = await openExportModal(page);
    await expect(exportDialog.locator('button:has-text("Print / Save as PDF")')).toBeVisible();
    await expect(exportDialog.locator(`a[href="${STRIPE_TEST_PAYMENT_LINK}"]`)).toHaveCount(0);

    expect(pageErrors).toEqual([]);
  });

  test('PRO-02: Visiting /?labs=pro shows Lifetime Pro gating across AboutModal, ExportModal (PDF only), and ScenarioEngine (2 free limit)', async ({
    page
  }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.goto('/?labs=pro');
    await skipOnboardingIfOpen(page);

    // 1. AboutModal: Pro card, support@projecttandem.app restore note, and Labs AI Unlock link (no switch)
    const aboutDialog = await openAboutModal(page);
    const proCard = aboutDialog.locator(
      '[role="region"][aria-label="Lifetime Pro web upgrade"]'
    );
    await expect(proCard).toBeVisible();
    await expect(proCard.locator('.about-pro-price-pill')).toHaveText('A$19.99 one-time');
    await expect(proCard.locator('.nl-labs-badge')).toHaveText('Stripe Test Mode');
    await expect(proCard.locator('.about-pro-active-note')).toContainText(
      'support@projecttandem.app'
    );

    const ctaLink = proCard.locator('a.about-pro-cta');
    await expect(ctaLink).toBeVisible();
    await expect(ctaLink).toHaveAttribute('href', STRIPE_TEST_PAYMENT_LINK);
    await expect(ctaLink).toHaveAttribute('target', '_blank');
    await expect(ctaLink).toHaveAttribute('rel', 'noopener noreferrer');

    const labsCard = aboutDialog.locator('[role="region"][aria-label="Labs preview settings"]');
    await expect(labsCard).toBeVisible();
    await expect(labsCard.locator('.nl-labs-badge')).toHaveText('Lifetime Pro');
    await expect(
      labsCard.locator('button[role="switch"][aria-label="Enable Natural-Language Input Helper (Labs)"]')
    ).toHaveCount(0);
    const labsUnlockLink = labsCard.locator('a.about-pro-cta');
    await expect(labsUnlockLink).toHaveText('Unlock');
    await expect(labsUnlockLink).toHaveAttribute('href', STRIPE_TEST_PAYMENT_LINK);
    await expect(labsUnlockLink).toHaveAttribute('target', '_blank');
    await expect(labsUnlockLink).toHaveAttribute('rel', 'noopener noreferrer');

    await aboutDialog.locator('button[aria-label="Close modal"]').click();
    await expect(aboutDialog).toHaveCount(0);

    // 2. ExportModal: JSON & CSV stay free buttons; 1-Page PDF shows Unlock CTA
    const exportDialog = await openExportModal(page);
    await expect(exportDialog.locator('button:has-text("Download JSON Backup")')).toBeVisible();
    await expect(exportDialog.locator('button:has-text("Download CSV Report")')).toBeVisible();

    const printCard = exportDialog.locator('.export-print-card');
    await expect(printCard.locator('.about-pro-price-pill')).toHaveText('A$19.99 one-time');
    await expect(printCard.locator('button:has-text("Print / Save as PDF")')).toHaveCount(0);
    const pdfUnlockLink = printCard.locator(
      'a:has-text("Unlock 1-Page PDF Summary (A$19.99 one-time)")'
    );
    await expect(pdfUnlockLink).toBeVisible();
    await expect(pdfUnlockLink).toHaveAttribute('href', STRIPE_TEST_PAYMENT_LINK);
    await expect(pdfUnlockLink).toHaveAttribute('target', '_blank');
    await expect(pdfUnlockLink).toHaveAttribute('rel', 'noopener noreferrer');

    await exportDialog.locator('button[aria-label="Close modal"]').click();
    await expect(exportDialog).toHaveCount(0);

    // 3. ScenarioEngine: Free tier allows up to 2 saved scenarios, then replaces Save with Unlock CTA
    await page.locator('.sidebar-nav-item:has-text("What-if")').click();
    await expect(page.locator('.saved-scenario-pill')).toHaveCount(2);
    const limitUnlockLink = page.locator(
      'a.scenario-save-btn:has-text("Unlock Unlimited Scenarios (A$19.99 one-time)")'
    );
    await expect(limitUnlockLink).toBeVisible();
    await expect(limitUnlockLink).toHaveAttribute('href', STRIPE_TEST_PAYMENT_LINK);
    await expect(page.locator('button.scenario-save-btn')).toHaveCount(0);

    // Delete 1 scenario -> drops to 1 saved scenario -> Save scenario becomes available
    await page.locator('.saved-scenario-delete').first().click();
    await expect(page.locator('.saved-scenario-pill')).toHaveCount(1);
    const saveBtn = page.locator('button.scenario-save-btn:has-text("Save scenario")');
    await expect(saveBtn).toBeVisible();
    await saveBtn.click();
    await page.locator('.scenario-save-form input.scenario-save-input').fill('Second Free Scenario');
    await page.locator('.scenario-save-form button:has-text("Confirm")').click();

    // Reaching 2 saved scenarios again re-engages the Upgrade CTA
    await expect(page.locator('.saved-scenario-pill')).toHaveCount(2);
    await expect(limitUnlockLink).toBeVisible();
    await expect(page.locator('button.scenario-save-btn')).toHaveCount(0);

    expect(pageErrors).toEqual([]);
  });

  test('PRO-03: Visiting /?labs=pro&pro=activated unlocks Pro locally (PDF, Labs AI switch, 3rd+ scenarios), strips URL param, and persists across reload', async ({
    page
  }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.goto('/?labs=pro&pro=activated');

    // Celebration toast renders immediately on activation
    await expect(page.locator('.celebration-toast-title')).toHaveText('Lifetime Pro unlocked');

    // Transient pro=activated param is stripped while preserving labs=pro
    await expect
      .poll(() => {
        const currentUrl = new URL(page.url());
        return {
          hasPro: currentUrl.searchParams.has('pro'),
          labs: currentUrl.searchParams.get('labs')
        };
      })
      .toEqual({ hasPro: false, labs: 'pro' });

    await skipOnboardingIfOpen(page);

    // Local entitlement persisted in localStorage
    const storedEntitlement = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('project_tandem_pro_v1') || 'null')
    );
    expect(storedEntitlement).toMatchObject({
      isPro: true,
      source: 'stripe_web'
    });

    // AboutModal shows Unlocked state + restore note + interactive Labs AI switch
    const aboutDialog = await openAboutModal(page);
    const proCard = aboutDialog.locator(
      '[role="region"][aria-label="Lifetime Pro web upgrade"]'
    );
    await expect(proCard).toBeVisible();
    await expect(proCard.locator('.about-pro-price-pill')).toHaveText('Unlocked');
    await expect(proCard.locator('.about-pro-active-note')).toContainText(
      'Lifetime Pro is active on this device'
    );
    await expect(proCard.locator('.about-pro-active-note')).toContainText(
      'support@projecttandem.app'
    );
    await expect(proCard.locator('a.about-pro-cta')).toHaveCount(0);

    const labsCard = aboutDialog.locator('[role="region"][aria-label="Labs preview settings"]');
    await expect(labsCard.locator('.nl-labs-badge')).toHaveText('Labs · On-Device');
    const labsSwitch = labsCard.locator(
      'button[role="switch"][aria-label="Enable Natural-Language Input Helper (Labs)"]'
    );
    await expect(labsSwitch).toBeVisible();
    await labsSwitch.click();
    await expect(labsSwitch).toHaveAttribute('aria-checked', 'true');
    await aboutDialog.locator('button[aria-label="Close modal"]').click();
    await expect(aboutDialog).toHaveCount(0);

    // ExportModal shows Print / Save as PDF button directly with zero Stripe links
    const exportDialog = await openExportModal(page);
    const printCard = exportDialog.locator('.export-print-card');
    await expect(printCard.locator('.about-pro-price-pill')).toHaveText('Lifetime Pro');
    await expect(printCard.locator('button:has-text("Print / Save as PDF")')).toBeVisible();
    await expect(exportDialog.locator(`a[href="${STRIPE_TEST_PAYMENT_LINK}"]`)).toHaveCount(0);
    await exportDialog.locator('button[aria-label="Close modal"]').click();
    await expect(exportDialog).toHaveCount(0);

    // ScenarioEngine allows saving a 3rd+ scenario AND unlocks NlScenarioBar
    await page.locator('.sidebar-nav-item:has-text("What-if")').click();
    await expect(page.locator('.nl-scenario-card')).toBeVisible();
    await expect(page.locator('.saved-scenario-pill')).toHaveCount(2);

    const saveBtn = page.locator('button.scenario-save-btn:has-text("Save scenario")');
    await expect(saveBtn).toBeVisible();
    await saveBtn.click();
    await page.locator('.scenario-save-form input.scenario-save-input').fill('Third Pro Scenario');
    await page.locator('.scenario-save-form button:has-text("Confirm")').click();
    await expect(page.locator('.saved-scenario-pill')).toHaveCount(3);
    await expect(page.locator(`a[href="${STRIPE_TEST_PAYMENT_LINK}"]`)).toHaveCount(0);

    // Reload preserves Unlocked state (URL still has ?labs=pro)
    await page.reload();
    await skipOnboardingIfOpen(page);

    const reloadedAboutDialog = await openAboutModal(page);
    const reloadedProCard = reloadedAboutDialog.locator(
      '[role="region"][aria-label="Lifetime Pro web upgrade"]'
    );
    await expect(reloadedProCard).toBeVisible();
    await expect(reloadedProCard.locator('.about-pro-price-pill')).toHaveText('Unlocked');
    await expect(reloadedProCard.locator('.about-pro-active-note')).toContainText(
      'Lifetime Pro is active on this device'
    );

    expect(pageErrors).toEqual([]);
  });

  test('PRO-04: Mocked Android TWA referrer strictly hides Stripe checkout everywhere and keeps PDF, Labs AI, and unlimited scenarios unlocked under /?labs=pro', async ({
    page
  }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      Object.defineProperty(document, 'referrer', {
        get: () => 'android-app://app.pages.project_tandem.twa',
        configurable: true
      });
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/?labs=pro');
    await page.evaluate(() => localStorage.clear());
    await page.goto('/?labs=pro');
    await skipOnboardingIfOpen(page);

    const referrer = await page.evaluate(() => document.referrer);
    expect(referrer).toBe('android-app://app.pages.project_tandem.twa');

    // AboutModal: Zero Stripe links, no Pro card, Labs AI switch unlocked
    const aboutDialog = await openAboutModal(page);
    await expect(aboutDialog.locator('.about-pro-card')).toHaveCount(0);
    await expect(
      aboutDialog.locator('[role="region"][aria-label="Lifetime Pro web upgrade"]')
    ).toHaveCount(0);
    await expect(aboutDialog.locator(`a[href="${STRIPE_TEST_PAYMENT_LINK}"]`)).toHaveCount(0);
    const labsSwitch = aboutDialog.locator(
      'button[role="switch"][aria-label="Enable Natural-Language Input Helper (Labs)"]'
    );
    await expect(labsSwitch).toBeVisible();
    await labsSwitch.click();
    await expect(labsSwitch).toHaveAttribute('aria-checked', 'true');
    await aboutDialog.locator('button[aria-label="Close modal"]').click();
    await expect(aboutDialog).toHaveCount(0);

    // ExportModal: Print / Save as PDF unlocked, zero Stripe links
    const exportDialog = await openExportModal(page);
    await expect(exportDialog.locator('button:has-text("Print / Save as PDF")')).toBeVisible();
    await expect(exportDialog.locator(`a[href="${STRIPE_TEST_PAYMENT_LINK}"]`)).toHaveCount(0);
    await exportDialog.locator('button[aria-label="Close modal"]').click();
    await expect(exportDialog).toHaveCount(0);

    // ScenarioEngine: Can save 3rd+ scenarios with zero Stripe links and NlScenarioBar unlocked
    await page.locator('.sidebar-nav-item:has-text("What-if")').click();
    await expect(page.locator('.nl-scenario-card')).toBeVisible();
    await expect(page.locator(`a[href="${STRIPE_TEST_PAYMENT_LINK}"]`)).toHaveCount(0);
    await page.locator('button.scenario-save-btn:has-text("Save scenario")').click();
    await page.locator('.scenario-save-form input.scenario-save-input').fill('TWA Third Scenario');
    await page.locator('.scenario-save-form button:has-text("Confirm")').click();
    await expect(page.locator('.saved-scenario-pill')).toHaveCount(3);
    await expect(page.locator(`a[href="${STRIPE_TEST_PAYMENT_LINK}"]`)).toHaveCount(0);

    expect(pageErrors).toEqual([]);
  });

  test('PRO-05: Mobile (390x844) /?labs=pro gated CTAs render cleanly with zero horizontal overflow', async ({
    page
  }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.goto('/?labs=pro');
    await skipOnboardingIfOpen(page);

    // 1. AboutModal fits cleanly without overflow
    await page.locator('button.mobile-tools-btn').click();
    await page.locator('.mobile-tools-item:has-text("Free & Local-First")').click();
    const aboutDialog = page.locator('[role="dialog"][aria-labelledby="about-modal-title"]');
    await expect(aboutDialog).toBeVisible();
    await expect(aboutDialog.locator('a.about-pro-cta')).toHaveCount(2);

    const aboutOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(aboutOverflow).toBe(false);
    await aboutDialog.locator('button[aria-label="Close modal"]').click();
    await expect(aboutDialog).toHaveCount(0);

    // 2. ExportModal PDF Unlock CTA fits cleanly without overflow
    await page.locator('button.mobile-tools-btn').click();
    await page.locator('.mobile-tools-item:has-text("Backup & Export")').click();
    const exportDialog = page.locator('[role="dialog"][aria-labelledby="export-modal-title"]');
    await expect(exportDialog).toBeVisible();
    await expect(
      exportDialog.locator('.export-print-card a:has-text("Unlock 1-Page PDF Summary")')
    ).toBeVisible();

    const exportOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(exportOverflow).toBe(false);
    await exportDialog.locator('button[aria-label="Close modal"]').click();
    await expect(exportDialog).toHaveCount(0);

    // 3. What-if scenario CTA fits cleanly without overflow
    await page.locator('nav.mobile-bottom-nav button:has-text("What-if")').click();
    await expect(
      page.locator('a.scenario-save-btn:has-text("Unlock Unlimited Scenarios")')
    ).toBeVisible();

    const scenarioOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(scenarioOverflow).toBe(false);

    expect(pageErrors).toEqual([]);
  });
});
