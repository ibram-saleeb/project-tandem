import { expect } from '@playwright/test';

const ONBOARDING_DIALOG_SELECTOR = '[role="dialog"][aria-labelledby="onboarding-reveal-title"]';

/**
 * Dismisses the auto-opened 60-Second Onboarding modal by clicking
 * "Skip & explore demo", persisting `onboardingCompleted: true` and
 * hiding both the modal and the non-blocking welcome banner.
 */
export async function skipOnboardingIfOpen(page) {
  await page.locator('main').first().waitFor({ state: 'visible' });
  const dialog = page.locator(ONBOARDING_DIALOG_SELECTOR);
  if (await dialog.isVisible()) {
    await dialog.locator('button.onboarding-skip-btn').click();
    await expect(dialog).toHaveCount(0);
  }
}

/**
 * Closes the auto-opened 60-Second Onboarding modal without marking
 * `onboardingCompleted: true`, preserving the initial uncompleted
 * household setup state and revealing the non-blocking welcome banner.
 */
export async function closeOnboardingIfOpen(page) {
  await page.locator('main').first().waitFor({ state: 'visible' });
  const dialog = page.locator(ONBOARDING_DIALOG_SELECTOR);
  if (await dialog.isVisible()) {
    await dialog.locator('button.onboarding-close-btn').click();
    await expect(dialog).toHaveCount(0);
  }
}
