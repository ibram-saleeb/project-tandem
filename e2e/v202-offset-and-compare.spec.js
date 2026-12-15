import { test, expect } from '@playwright/test';
import { skipOnboardingIfOpen } from './helpers/onboarding.js';

function parseCurrency(text) {
  const cleaned = text.replace(/[^0-9-]/g, '');
  return Number(cleaned);
}

test.describe('Project Tandem v2.0.2 — Offset Simulator & Side-by-Side Scenario Comparison E2E Suite', () => {
  test('V202-01: Desktop (1280x800) OffsetSimulator presets, Apply to What-If, Compare Scenarios Side-by-Side switching, and zero external requests', async ({
    page
  }) => {
    const pageErrors = [];
    const consoleErrors = [];
    const recordedRequests = [];
    const requestsDuringOffsetFlow = [];
    let trackingFlowRequests = false;

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('request', (req) => {
      const entry = {
        url: req.url(),
        resourceType: req.resourceType()
      };
      recordedRequests.push(entry);
      if (trackingFlowRequests) {
        requestsDuringOffsetFlow.push(entry);
      }
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await skipOnboardingIfOpen(page);

    const localOrigin = new URL(page.url()).origin;
    trackingFlowRequests = true;

    // 1. Navigate to What-if and verify 4-tool switcher
    await page.locator('.sidebar-nav-item:has-text("What-if")').click();
    const whatIfSection = page.locator('section[aria-label="What-If Scenario Stress Test"]');
    await expect(whatIfSection).toBeVisible();

    const toolTablist = whatIfSection.locator('[role="tablist"][aria-label="What-If scenario tools"]');
    const toolTabs = toolTablist.locator('button[role="tab"]');
    await expect(toolTabs).toHaveCount(4);
    await expect(toolTabs.nth(0)).toHaveText('Life & Income');
    await expect(toolTabs.nth(1)).toHaveText('Rate Hike');
    await expect(toolTabs.nth(2)).toHaveText('Offset');
    await expect(toolTabs.nth(3)).toHaveText('Property Planner');

    // 2. Switch to Offset tab and verify default KPI metrics
    await toolTabs.nth(2).click();
    await expect(toolTabs.nth(2)).toHaveAttribute('aria-selected', 'true');
    await expect(whatIfSection.locator('.expenses-main-title')).toHaveText(
      'Offset & Redraw Simulator'
    );

    const offsetCard = whatIfSection.locator(
      'section.mortgage-stress-card[aria-label="Offset Account and Redraw Simulator"]'
    );
    await expect(offsetCard).toBeVisible();
    await expect(offsetCard.locator('input[aria-label="Offset loan balance"]')).toHaveValue('650000');
    await expect(offsetCard.locator('input[aria-label="Offset account balance"]')).toHaveValue('50000');
    await expect(
      offsetCard.locator('input[aria-label="Extra monthly mortgage repayment"]')
    ).toHaveValue('500');

    const metricBoxes = offsetCard.locator('.mortgage-metric-box');
    await expect(metricBoxes).toHaveCount(4);
    await expect(metricBoxes.nth(0)).toContainText('Total Interest Saved');
    await expect(metricBoxes.nth(1)).toContainText('Time Shaved Off');
    await expect(metricBoxes.nth(2)).toContainText('Year-1 Interest Saved');
    await expect(metricBoxes.nth(3)).toContainText('Equiv. Taxable Savings (32% tax)');
    await expect(metricBoxes.nth(3)).toContainText('9.19% p.a.');

    const defaultInterestSaved = parseCurrency(
      await metricBoxes.nth(0).locator('.mortgage-metric-value').innerText()
    );
    const defaultYear1Saved = parseCurrency(
      await metricBoxes.nth(2).locator('.mortgage-metric-value').innerText()
    );
    const defaultTimeSaved = await metricBoxes.nth(1).locator('.mortgage-metric-value').innerText();
    expect(defaultInterestSaved).toBeGreaterThan(100_000);
    expect(defaultYear1Saved).toBeGreaterThan(3000);
    expect(defaultTimeSaved).not.toBe('0 mos');

    // 3. Click $100k offset and +$1,000/mo preset chips and verify live KPI updates
    const chip100k = offsetCard.locator(
      '[aria-label="Offset balance presets"] button:has-text("$100k offset")'
    );
    await chip100k.click();
    await expect(chip100k).toHaveAttribute('aria-pressed', 'true');
    await expect(offsetCard.locator('input[aria-label="Offset account balance"]')).toHaveValue(
      '100000'
    );

    const after100kInterestSaved = parseCurrency(
      await metricBoxes.nth(0).locator('.mortgage-metric-value').innerText()
    );
    const after100kYear1Saved = parseCurrency(
      await metricBoxes.nth(2).locator('.mortgage-metric-value').innerText()
    );
    expect(after100kInterestSaved).toBeGreaterThan(defaultInterestSaved);
    expect(after100kYear1Saved).toBeGreaterThan(defaultYear1Saved);

    const chipExtra1000 = offsetCard.locator(
      '[aria-label="Extra repayment presets"] button:has-text("+$1,000/mo")'
    );
    await chipExtra1000.click();
    await expect(chipExtra1000).toHaveAttribute('aria-pressed', 'true');
    await expect(
      offsetCard.locator('input[aria-label="Extra monthly mortgage repayment"]')
    ).toHaveValue('1000');

    const after1000ExtraInterestSaved = parseCurrency(
      await metricBoxes.nth(0).locator('.mortgage-metric-value').innerText()
    );
    const after1000ExtraTimeSaved = await metricBoxes
      .nth(1)
      .locator('.mortgage-metric-value')
      .innerText();
    expect(after1000ExtraInterestSaved).toBeGreaterThan(after100kInterestSaved);
    expect(after1000ExtraTimeSaved).not.toBe(defaultTimeSaved);

    // Probe $0 extra boundary: disables Apply button cleanly without breaking metrics
    const applyBtn = offsetCard.locator('button:has-text("Apply Extra Repayment as What-If")');
    await offsetCard.locator('[aria-label="Extra repayment presets"] button:has-text("$0 extra")').click();
    await expect(applyBtn).toBeDisabled();
    await expect(offsetCard.locator('.mortgage-buffer-banner')).toContainText('Baseline repayment:');

    // Restore +$1,000/mo and apply as What-If scenario
    await chipExtra1000.click();
    await expect(applyBtn).toBeEnabled();
    await applyBtn.click();

    // 4. Verify switch back to Life & Income, saved scenario pill, and Compare Scenarios Side-by-Side table
    await expect(toolTabs.nth(0)).toHaveAttribute('aria-selected', 'true');
    const offsetPill = whatIfSection.locator(
      '.saved-scenario-pill:has-text("Offset +$1000/mo Extra")'
    );
    await expect(offsetPill).toBeVisible();
    await expect(offsetPill).toHaveClass(/active/);
    await expect(offsetPill.locator('.saved-scenario-select')).toHaveAttribute('aria-pressed', 'true');
    await expect(whatIfSection).toContainText('−$1,000 vs your normal month');

    const compareCard = whatIfSection.locator(
      'section.scenario-compare-card[aria-label="Side-by-side scenario comparison"]'
    );
    await expect(compareCard).toBeVisible();
    await expect(compareCard.locator('.scenario-compare-title')).toHaveText(
      'Compare Scenarios Side-by-Side'
    );
    await expect(compareCard.locator('.scenario-compare-count')).toHaveText('Baseline + 3 scenarios');

    const compareTable = compareCard.locator('table.scenario-compare-table');
    await expect(compareTable.locator('thead th', { hasText: 'Normal Month' })).toBeVisible();

    const offsetColBtn = compareTable.locator(
      'thead button.scenario-compare-col-btn:has-text("Offset +$1000/mo Extra")'
    );
    await expect(offsetColBtn).toBeVisible();
    await expect(offsetColBtn).toHaveAttribute('aria-pressed', 'true');

    // Verify all 4 metric rows and Net Surplus /mo exact -$1,000 delta for the Offset scenario
    await expect(compareTable.locator('tbody th', { hasText: 'Take-Home /mo' })).toBeVisible();
    await expect(compareTable.locator('tbody th', { hasText: 'Expenses /mo' })).toBeVisible();
    await expect(compareTable.locator('tbody th', { hasText: 'Net Surplus /mo' })).toBeVisible();
    await expect(compareTable.locator('tbody th', { hasText: 'Super /mo' })).toBeVisible();
    const netSurplusRow = compareTable.locator('tbody tr', { hasText: 'Net Surplus /mo' });
    await expect(netSurplusRow).toContainText('−$1,000');

    // 5. Save a 2nd scenario via "Save scenario" and verify both scenarios appear + header click switches active
    await whatIfSection.locator('button.scenario-save-btn:has-text("Save scenario")').click();
    const saveForm = whatIfSection.locator('form.scenario-save-form');
    await expect(saveForm).toBeVisible();
    await saveForm.locator('input.scenario-save-input').fill('Custom Buffer Check');
    await saveForm.locator('button[type="submit"]:has-text("Confirm")').click();

    await expect(whatIfSection.locator('.saved-scenario-pill')).toHaveCount(4);
    await expect(compareCard.locator('.scenario-compare-count')).toHaveText('Baseline + 4 scenarios');

    const customColBtn = compareTable.locator(
      'thead button.scenario-compare-col-btn:has-text("Custom Buffer Check")'
    );
    await expect(customColBtn).toBeVisible();
    await expect(customColBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(offsetColBtn).toHaveAttribute('aria-pressed', 'false');

    // Click the Offset scenario column header button to switch active scenario back
    await offsetColBtn.click();
    await expect(offsetColBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(customColBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(offsetPill.locator('.saved-scenario-select')).toHaveAttribute('aria-pressed', 'true');
    await expect(whatIfSection).toContainText('−$1,000 vs your normal month');

    // 6. Zero external network requests and zero runtime errors
    const externalDataRequests = recordedRequests.filter(
      (req) =>
        (req.resourceType === 'fetch' ||
          req.resourceType === 'xhr' ||
          req.resourceType === 'websocket' ||
          req.resourceType === 'eventsource') &&
        !req.url.startsWith(localOrigin)
    );
    expect(externalDataRequests).toEqual([]);

    const externalDuringOffsetFlow = requestsDuringOffsetFlow.filter(
      (req) =>
        !req.url.startsWith(localOrigin) &&
        !req.url.startsWith('data:') &&
        !req.url.startsWith('blob:')
    );
    expect(externalDuringOffsetFlow).toEqual([]);

    const bodyText = await page.innerText('body');
    expect(bodyText).not.toContain('NaN');
    expect(bodyText).not.toContain('Infinity');
    expect(bodyText).not.toContain('undefined');
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('V202-02: Mobile (390x844) 4-tab switcher, OffsetSimulator, and ScenarioComparisonTable (with 2+ scenarios) render with zero horizontal overflow', async ({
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

    await page.locator('.mobile-bottom-nav .mobile-nav-item:has-text("What-if")').click();
    const whatIfSection = page.locator('section[aria-label="What-If Scenario Stress Test"]');
    await expect(whatIfSection).toBeVisible();

    // 1. Verify 4-tab switcher fits inside 390px viewport with zero clipping or page overflow
    const toolTablist = whatIfSection.locator('[role="tablist"][aria-label="What-If scenario tools"]');
    const toolTabs = toolTablist.locator('button[role="tab"]');
    await expect(toolTabs).toHaveCount(4);

    for (const label of ['Life & Income', 'Rate Hike', 'Offset', 'Property Planner']) {
      const tab = toolTablist.locator(`button[role="tab"]:has-text("${label}")`);
      await expect(tab).toBeVisible();
      const box = await tab.boundingBox();
      expect(box).not.toBeNull();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(390);
    }

    // 2. Verify OffsetSimulator on mobile with preset click and zero page overflow
    await toolTabs.nth(2).click();
    const offsetCard = whatIfSection.locator(
      'section.mortgage-stress-card[aria-label="Offset Account and Redraw Simulator"]'
    );
    await expect(offsetCard).toBeVisible();
    await offsetCard
      .locator('[aria-label="Offset balance presets"] button:has-text("$150k offset")')
      .click();
    await offsetCard
      .locator('[aria-label="Extra repayment presets"] button:has-text("+$1,000/mo")')
      .click();

    const offsetOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(offsetOverflow).toBe(false);

    // 3. Apply Offset scenario -> switches to Life & Income with 3 scenarios in ScenarioComparisonTable
    await offsetCard.locator('button:has-text("Apply Extra Repayment as What-If")').click();
    await expect(toolTabs.nth(0)).toHaveAttribute('aria-selected', 'true');

    const compareCard = whatIfSection.locator(
      'section.scenario-compare-card[aria-label="Side-by-side scenario comparison"]'
    );
    await expect(compareCard).toBeVisible();
    await expect(compareCard.locator('.scenario-compare-count')).toHaveText('Baseline + 3 scenarios');

    const compareCardBox = await compareCard.boundingBox();
    expect(compareCardBox).not.toBeNull();
    expect(compareCardBox.width).toBeLessThanOrEqual(390);

    const compareOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(compareOverflow).toBe(false);

    // Switch active scenario via comparison table header button on mobile
    const parentalColBtn = compareCard.locator(
      'thead button.scenario-compare-col-btn:has-text("Parental Leave")'
    );
    await parentalColBtn.click();
    await expect(parentalColBtn).toHaveAttribute('aria-pressed', 'true');

    const finalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(finalOverflow).toBe(false);

    const bodyText = await page.innerText('body');
    expect(bodyText).not.toContain('NaN');
    expect(bodyText).not.toContain('Infinity');
    expect(bodyText).not.toContain('undefined');
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
