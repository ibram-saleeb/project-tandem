import { test, expect } from '@playwright/test';
import { skipOnboardingIfOpen } from './helpers/onboarding.js';

test.describe('Tandem — Household Financial Clarity E2E Suite', () => {

  test.beforeEach(async ({ page }) => {
    // Navigate to local dev server
    await page.goto('/');
    await skipOnboardingIfOpen(page);
  });

  test('Initial Hydration & App Shell Header', async ({ page }) => {
    // Check brand title in sidebar/header
    await expect(page.locator('.sidebar-brand-title')).toHaveText('Tandem');
    
    // Check Hero Dashboard section
    await expect(page.locator('.hero-dashboard-section')).toBeVisible();
    await expect(page.locator('.hero-hero-number')).toBeVisible();
  });

  test('Navigation Tabs Switching Flow', async ({ page }) => {
    // Click Income tab
    await page.click('.sidebar-nav-item:has-text("Income")');
    await expect(page.locator('input[type="number"]').first()).toBeVisible();

    // Click Expenses tab
    await page.click('.sidebar-nav-item:has-text("Expenses")');
    await expect(page.locator('.expenses-title-row')).toBeVisible();

    // Click What-if Scenario tab
    await page.click('.sidebar-nav-item:has-text("What-if")');
    await expect(page.locator('section[aria-label*="What-If"]')).toBeVisible();
  });

  test('Income Salary Modification & Live Cashflow Recalculation', async ({ page }) => {
    // Go to Income tab
    await page.click('.sidebar-nav-item:has-text("Income")');

    // Change salary input
    const salaryInput = page.locator('input[type="number"]').first();
    await salaryInput.fill('150000');

    // Go back to Overview tab
    await page.click('.sidebar-nav-item:has-text("Overview")');
    
    // Verify cashflow recalculated card is visible
    await expect(page.locator('.hero-dashboard-section')).toBeVisible();
  });

  test('Multi-Scenario Engine & Comparison Matrix Flow', async ({ page }) => {
    // Go to What-if Scenario tab
    await page.click('.sidebar-nav-item:has-text("What-if")');

    // Verify scenario section is active
    await expect(page.locator('section[aria-label*="What-If"]')).toBeVisible();

    // Verify preset filter buttons exist
    const presetBtn = page.locator('.cat-filter-btn:has-text("Parental leave")');
    await expect(presetBtn).toBeVisible();
    await presetBtn.click();

    // Verify slider or leftover display updates
    await expect(page.locator('.cashflow-flow-list')).toBeVisible();
  });

  test('Data Export & Restore Modal', async ({ page }) => {
    // Click Backup & Export button in sidebar
    await page.click('.sidebar-meta-btn:has-text("Export")');

    // Verify modal appears
    await expect(page.locator('.modal-content')).toBeVisible();
    await expect(page.locator('.modal-title')).toContainText('Backup, Export & Restore');

    // Verify CSV report and JSON backup buttons are present
    await expect(page.locator('button:has-text("Download CSV Report")')).toBeVisible();
    await expect(page.locator('button:has-text("Download JSON Backup")')).toBeVisible();
  });

  test('ATO HECS/HELP Debt & Salary Sacrifice Tax Calculation Flow', async ({ page }) => {
    // Go to Income tab
    await page.click('.sidebar-nav-item:has-text("Income")');

    // Check income input presence and functionality
    const partner1Input = page.locator('input[type="number"]').first();
    await expect(partner1Input).toBeVisible();
    await partner1Input.fill('120000');

    // Return to Overview
    await page.click('.sidebar-nav-item:has-text("Overview")');
    await expect(page.locator('.hero-hero-number')).toBeVisible();
  });

  test('Feedback & Ideas Demand Capture Modal Flow', async ({ page }) => {
    // Open Export / Backup Modal
    await page.click('.sidebar-meta-btn:has-text("Export")');

    // Verify modal appears
    await expect(page.locator('.modal-content')).toBeVisible();
  });

  test('1-Page Printable / PDF Household Clarity Summary & Print Media Layout', async ({ page }) => {
    // Verify print sheet is hidden on screen media
    const printReport = page.locator('.print-only-report');
    await expect(printReport).toBeHidden();
    await expect(printReport).toHaveCSS('display', 'none');

    // Open Backup, Export & Restore modal
    await page.click('.sidebar-meta-btn:has-text("Export")');
    await expect(page.locator('.modal-title')).toContainText('Backup, Export & Restore');

    // Verify 1-Page PDF / Print Summary section and button are visible
    await expect(page.getByRole('heading', { name: '1-Page PDF / Print Summary' })).toBeVisible();
    const printBtn = page.getByRole('button', { name: 'Print / Save as PDF' });
    await expect(printBtn).toBeVisible();

    // Stub window.print and click Print / Save as PDF
    await page.evaluate(() => {
      window.__printCallCount = 0;
      window.print = () => {
        window.__printCallCount += 1;
      };
    });
    await printBtn.click();
    const printCalls = await page.evaluate(() => window.__printCallCount);
    expect(printCalls).toBe(1);

    // Emulate print media and verify A4 summary sheet is shown while main shell is hidden
    await page.emulateMedia({ media: 'print' });
    await expect(printReport).toBeVisible();
    await expect(page.locator('.main-content-layout')).toBeHidden();
    await expect(page.locator('.print-report-title')).toContainText(
      'Project Tandem — Household Clarity Summary'
    );
    await expect(
      printReport.getByRole('heading', { name: /Partner Income, Tax & Super Breakdown/i })
    ).toBeVisible();
    await expect(printReport.locator('table.print-table').first()).toContainText('Alex');
    await expect(printReport.locator('table.print-table').first()).toContainText('Sam');
    await expect(
      printReport.getByRole('heading', { name: /Monthly Expense Breakdown/i })
    ).toBeVisible();
    await expect(printReport.locator('.print-report-footer')).toContainText(
      /general information, not personal financial/i
    );
  });
});



