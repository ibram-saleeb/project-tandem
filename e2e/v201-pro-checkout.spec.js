import { test, expect } from '@playwright/test';
import { skipOnboardingIfOpen } from './helpers/onboarding.js';

const STRIPE_TEST_PAYMENT_LINK = 'https://buy.stripe.com/test_4gM6oz57m1jfeAhcjqfw401';

async function openAboutModal(page) {
  await page.locator('button.sidebar-status-btn').click();
  const aboutDialog = page.locator('[role="dialog"][aria-labelledby="about-modal-title"]');
  await expect(aboutDialog).toBeVisible();
  return aboutDialog;
}

test.describe('Project Tandem v2.0.1 — Feature-Flagged Web-Only Lifetime Pro Checkout', () => {
  test('PRO-01: Lifetime Pro card is hidden by default in AboutModal', async ({ page }) => {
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

    expect(pageErrors).toEqual([]);
  });

  test('PRO-02: Visiting /?labs=pro shows Lifetime Pro card with Stripe Test Mode payment link', async ({
    page
  }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.goto('/?labs=pro');
    await skipOnboardingIfOpen(page);

    const aboutDialog = await openAboutModal(page);
    const proCard = aboutDialog.locator(
      '[role="region"][aria-label="Lifetime Pro web upgrade"]'
    );
    await expect(proCard).toBeVisible();
    await expect(proCard.locator('.about-pro-price-pill')).toHaveText('A$19.99 one-time');
    await expect(proCard.locator('.nl-labs-badge')).toHaveText('Stripe Test Mode');

    const ctaLink = proCard.locator('a.about-pro-cta');
    await expect(ctaLink).toBeVisible();
    await expect(ctaLink).toHaveAttribute('href', STRIPE_TEST_PAYMENT_LINK);
    await expect(ctaLink).toHaveAttribute('target', '_blank');
    await expect(ctaLink).toHaveAttribute('rel', 'noopener noreferrer');

    expect(pageErrors).toEqual([]);
  });

  test('PRO-03: Visiting /?labs=pro&pro=activated unlocks Pro locally, strips URL param, and persists across reload', async ({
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

    // AboutModal shows Unlocked state
    const aboutDialog = await openAboutModal(page);
    const proCard = aboutDialog.locator(
      '[role="region"][aria-label="Lifetime Pro web upgrade"]'
    );
    await expect(proCard).toBeVisible();
    await expect(proCard.locator('.about-pro-price-pill')).toHaveText('Unlocked');
    await expect(proCard.locator('.about-pro-active-note')).toContainText(
      'Lifetime Pro is active on this device'
    );
    await expect(proCard.locator('a.about-pro-cta')).toHaveCount(0);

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

  test('PRO-04: Mocked Android TWA referrer strictly hides Stripe checkout card even with /?labs=pro', async ({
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

    const aboutDialog = await openAboutModal(page);
    await expect(aboutDialog.locator('.about-pro-card')).toHaveCount(0);
    await expect(
      aboutDialog.locator('[role="region"][aria-label="Lifetime Pro web upgrade"]')
    ).toHaveCount(0);
    await expect(aboutDialog.locator(`a[href="${STRIPE_TEST_PAYMENT_LINK}"]`)).toHaveCount(0);

    expect(pageErrors).toEqual([]);
  });
});
