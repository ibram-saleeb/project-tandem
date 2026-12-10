import { test, expect } from '@playwright/test';
import { skipOnboardingIfOpen } from './helpers/onboarding.js';

function parseOutgoingCount(text) {
  const match = /(\d+)\s+outgoings?/i.exec(text || '');
  return match ? Number(match[1]) : -1;
}

test.describe('Project Tandem v2.0.0 — On-Device Natural-Language Labs E2E Suite', () => {
  test('V200-01: Labs UI is hidden by default, enabled via AboutModal switch, and persists across reload', async ({
    page
  }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await skipOnboardingIfOpen(page);

    // Default state: Labs UI hidden in What-if and Expenses
    await page.locator('.sidebar-nav-item:has-text("What-if")').click();
    await expect(page.locator('.nl-scenario-card')).toHaveCount(0);

    await page.locator('.sidebar-nav-item:has-text("Expenses")').click();
    await expect(page.locator('.nl-paste-trigger-btn')).toHaveCount(0);

    // Open AboutModal and toggle Labs switch on
    await page.locator('button.sidebar-status-btn').click();
    const aboutDialog = page.locator('[role="dialog"][aria-labelledby="about-modal-title"]');
    await expect(aboutDialog).toBeVisible();

    const labsSwitch = aboutDialog.locator(
      'button[role="switch"][aria-label="Enable Natural-Language Input Helper (Labs)"]'
    );
    await expect(labsSwitch).toBeVisible();
    await expect(labsSwitch).toHaveAttribute('aria-checked', 'false');
    await labsSwitch.click();
    await expect(labsSwitch).toHaveAttribute('aria-checked', 'true');

    await aboutDialog.locator('button:has-text("Back to App")').click();
    await expect(aboutDialog).toHaveCount(0);

    // Labs UI now visible in Expenses and What-if
    await expect(page.locator('.nl-paste-trigger-btn')).toBeVisible();
    await page.locator('.sidebar-nav-item:has-text("What-if")').click();
    await expect(page.locator('.nl-scenario-card')).toBeVisible();

    // Persists across full page reload
    await page.reload();
    await skipOnboardingIfOpen(page);

    await page.locator('.sidebar-nav-item:has-text("What-if")').click();
    await expect(page.locator('.nl-scenario-card')).toBeVisible();

    await page.locator('.sidebar-nav-item:has-text("Expenses")').click();
    await expect(page.locator('.nl-paste-trigger-btn')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('V200-02: Desktop ?labs=ai full flow (NL What-If Scenario + Quick Expense Paste) with zero external network requests', async ({
    page
  }) => {
    const pageErrors = [];
    const consoleErrors = [];
    const recordedRequests = [];

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('request', (req) => {
      recordedRequests.push({
        url: req.url(),
        resourceType: req.resourceType()
      });
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/?labs=ai');
    await page.evaluate(() => localStorage.clear());
    await page.goto('/?labs=ai');
    await skipOnboardingIfOpen(page);

    const localOrigin = new URL(page.url()).origin;
    const requestsDuringLabsFlow = [];
    page.on('request', (req) => {
      requestsDuringLabsFlow.push({
        url: req.url(),
        resourceType: req.resourceType()
      });
    });

    // 1. Natural-Language What-If Scenario Bar
    await page.locator('.sidebar-nav-item:has-text("What-if")').click();
    const scenarioCard = page.locator('.nl-scenario-card');
    await expect(scenarioCard).toBeVisible();

    await scenarioCard
      .locator('#nl-scenario-input')
      .fill('What if Alex drops to 3 days a week and childcare costs $140/day for 3 days?');
    await scenarioCard.locator('button.nl-submit-btn').click();

    const previewBox = scenarioCard.locator('.nl-preview-box');
    await expect(previewBox).toBeVisible();
    const chipCount = await previewBox.locator('.nl-detected-chip').count();
    expect(chipCount).toBeGreaterThanOrEqual(2);
    await expect(previewBox.locator('.nl-preview-delta')).toContainText('$');
    await expect(previewBox.locator('.nl-preview-delta')).toContainText('/mo');
    await expect(scenarioCard.locator('.compliance-estimate-note')).toContainText(
      '100% locally on your device'
    );

    await previewBox.locator('button:has-text("Add Scenario")').click();

    const activeScenarioPill = page.locator('.saved-scenario-pill.active .saved-scenario-select');
    await expect(activeScenarioPill).toHaveAttribute('aria-pressed', 'true');
    await expect(activeScenarioPill).toContainText(/Alex|Childcare/i);

    // 2. Quick Expense Paste Helper
    await page.locator('.sidebar-nav-item:has-text("Expenses")').click();
    const countTag = page.locator('.expenses-count-tag');
    await expect(countTag).toBeVisible();
    const initialCount = parseOutgoingCount(await countTag.textContent());
    expect(initialCount).toBeGreaterThan(0);

    await page.locator('.nl-paste-trigger-btn').click();
    const pasteCard = page.locator('.nl-paste-card');
    await expect(pasteCard).toBeVisible();

    await pasteCard
      .locator('#nl-expense-paste-textarea')
      .fill('Rent $850/wk, groceries $320/wk, car rego $900/yr');
    await pasteCard.locator('button:has-text("Parse List")').click();

    await expect(pasteCard.locator('.nl-paste-row')).toHaveCount(3);
    await pasteCard.locator('button[aria-label="Remove Car Rego"]').click();
    await expect(pasteCard.locator('.nl-paste-row')).toHaveCount(2);

    const addBtn = pasteCard.locator('button:has-text("Add 2 Expenses")');
    await expect(addBtn).toBeVisible();
    await addBtn.click();

    await expect(pasteCard).toHaveCount(0);
    await expect
      .poll(async () => parseOutgoingCount(await countTag.textContent()))
      .toBe(initialCount + 2);

    // Zero external API/data requests across entire page lifecycle AND zero external requests during Labs flows
    const externalDataRequests = recordedRequests.filter(
      (r) =>
        (r.resourceType === 'fetch' ||
          r.resourceType === 'xhr' ||
          r.resourceType === 'websocket' ||
          r.resourceType === 'eventsource') &&
        !r.url.startsWith(localOrigin)
    );
    expect(externalDataRequests).toEqual([]);

    const externalDuringLabs = requestsDuringLabsFlow.filter(
      (r) =>
        !r.url.startsWith(localOrigin) &&
        !r.url.startsWith('data:') &&
        !r.url.startsWith('blob:')
    );
    expect(externalDuringLabs).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('V200-03: Mocked Chrome On-Device AI (window.LanguageModel) translates unmatched phrasing and applies cleanly', async ({
    page
  }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      window.LanguageModel = {
        availability: async () => 'available',
        create: async () => ({
          prompt: async () =>
            JSON.stringify({
              scenarioName: 'Coastal Move Plan',
              incomePatches: [{ partnerKey: 'p2', salary: null, salaryPercent: 80 }],
              expenseAdjustments: [
                {
                  label: 'Beach Rent',
                  amount: 780,
                  frequency: 'weekly',
                  category: 'Housing',
                  assignedTo: 'shared',
                  mode: 'add'
                }
              ],
              savingsTargetMonthly: 2200
            }),
          destroy: () => {}
        })
      };
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/?labs=ai');
    await skipOnboardingIfOpen(page);

    await page.locator('.sidebar-nav-item:has-text("What-if")').click();
    const scenarioCard = page.locator('.nl-scenario-card');
    await expect(scenarioCard).toBeVisible();

    await scenarioCard
      .locator('#nl-scenario-input')
      .fill('we are thinking about moving closer to the beach next spring');
    await scenarioCard.locator('button.nl-submit-btn').click();

    const previewBox = scenarioCard.locator('.nl-preview-box');
    await expect(previewBox).toBeVisible();
    await expect(previewBox.locator('.nl-preview-engine')).toHaveText(
      'Translated via Chrome On-Device AI'
    );
    await expect(previewBox.locator('.nl-preview-name')).toHaveText('Coastal Move Plan');
    await expect(previewBox.locator('.nl-detected-chip')).toHaveCount(3);

    await previewBox.locator('button:has-text("Add Scenario")').click();

    const activeScenarioPill = page.locator('.saved-scenario-pill.active .saved-scenario-select');
    await expect(activeScenarioPill).toHaveText('Coastal Move Plan');
    await expect(activeScenarioPill).toHaveAttribute('aria-pressed', 'true');

    expect(pageErrors).toEqual([]);
  });

  test('V200-04: Mobile (390x844) ?labs=ai responsive layout has zero horizontal overflow on Scenarios and Expenses', async ({
    page
  }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/?labs=ai');
    await skipOnboardingIfOpen(page);

    // Scenarios tab (NlScenarioBar)
    await page.locator('nav.mobile-bottom-nav button:has-text("What-if")').click();
    const scenarioCard = page.locator('.nl-scenario-card');
    await expect(scenarioCard).toBeVisible();
    await scenarioCard.locator('.nl-example-chip').first().click();
    await expect(scenarioCard.locator('.nl-preview-box')).toBeVisible();

    const scenarioOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth
    }));
    expect(scenarioOverflow.scrollWidth).toBeLessThanOrEqual(scenarioOverflow.clientWidth);

    // Expenses tab (NlExpensePasteCard)
    await page.locator('nav.mobile-bottom-nav button:has-text("Spending")').click();
    await page.locator('.nl-paste-trigger-btn').click();
    const pasteCard = page.locator('.nl-paste-card');
    await expect(pasteCard).toBeVisible();
    await pasteCard.locator('button:has-text("Try example")').click();
    await expect(pasteCard.locator('.nl-paste-row')).toHaveCount(4);

    const expensesOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth
    }));
    expect(expensesOverflow.scrollWidth).toBeLessThanOrEqual(expensesOverflow.clientWidth);

    expect(pageErrors).toEqual([]);
  });

  test('V200-05: Quick Paste Expenses 1-tap Undo banner reverts newly added expenses cleanly', async ({
    page
  }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/?labs=ai');
    await page.evaluate(() => localStorage.clear());
    await page.goto('/?labs=ai');
    await skipOnboardingIfOpen(page);

    await page.locator('.sidebar-nav-item:has-text("Expenses")').click();
    const countTag = page.locator('.expenses-count-tag');
    await expect(countTag).toBeVisible();
    const initialCount = parseOutgoingCount(await countTag.textContent());
    expect(initialCount).toBeGreaterThan(0);

    await page.locator('.nl-paste-trigger-btn').click();
    const pasteCard = page.locator('.nl-paste-card');
    await expect(pasteCard).toBeVisible();

    await pasteCard
      .locator('#nl-expense-paste-textarea')
      .fill('Coffee beans $45/mo, Streaming $25/mo');
    await pasteCard.locator('button:has-text("Parse List")').click();
    await expect(pasteCard.locator('.nl-paste-row')).toHaveCount(2);

    await pasteCard.locator('button:has-text("Add 2 Expenses")').click();
    await expect(pasteCard).toHaveCount(0);

    await expect
      .poll(async () => parseOutgoingCount(await countTag.textContent()))
      .toBe(initialCount + 2);

    const undoBanner = page.locator('.nl-undo-banner');
    await expect(undoBanner).toBeVisible();
    await expect(undoBanner).toContainText('Added 2 expenses via Quick Paste.');

    await undoBanner.locator('button.nl-undo-btn:has-text("Undo")').click();
    await expect(undoBanner).toHaveCount(0);

    await expect
      .poll(async () => parseOutgoingCount(await countTag.textContent()))
      .toBe(initialCount);

    expect(pageErrors).toEqual([]);
  });

  test('V200-06: Mortgage Rate Hike and NSW Property Purchase prompts preview and apply cleanly', async ({
    page
  }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/?labs=ai');
    await page.evaluate(() => localStorage.clear());
    await page.goto('/?labs=ai');
    await skipOnboardingIfOpen(page);

    await page.locator('.sidebar-nav-item:has-text("What-if")').click();
    const scenarioCard = page.locator('.nl-scenario-card');
    await expect(scenarioCard).toBeVisible();

    // 1. Mortgage Rate Hike prompt
    await scenarioCard
      .locator('#nl-scenario-input')
      .fill('Interest rates jump 1.5% on our $750k mortgage');
    await scenarioCard.locator('button.nl-submit-btn').click();

    const previewBox = scenarioCard.locator('.nl-preview-box');
    await expect(previewBox).toBeVisible();
    await expect(previewBox.locator('.nl-detected-chip')).toContainText([
      'Mortgage Rate Hike (+1.50%)'
    ]);
    await expect(previewBox.locator('.nl-warning-list')).toContainText('$750,000');

    await previewBox.locator('button:has-text("Add Scenario")').click();
    const activePillAfterHike = page.locator('.saved-scenario-pill.active .saved-scenario-select');
    await expect(activePillAfterHike).toHaveAttribute('aria-pressed', 'true');
    await expect(activePillAfterHike).toContainText(/Mortgage Rate Hike/i);

    // 2. NSW Property Purchase prompt
    await scenarioCard
      .locator('#nl-scenario-input')
      .fill('Buy a $950k house in NSW with 15% deposit');
    await scenarioCard.locator('button.nl-submit-btn').click();

    await expect(previewBox).toBeVisible();
    await expect(previewBox.locator('.nl-detected-chip')).toContainText([
      'Property Mortgage (NSW $950k)'
    ]);
    await expect(previewBox.locator('.nl-warning-list')).toContainText('Estimated NSW stamp duty');

    await previewBox.locator('button:has-text("Add Scenario")').click();
    const activePillAfterProp = page.locator('.saved-scenario-pill.active .saved-scenario-select');
    await expect(activePillAfterProp).toHaveAttribute('aria-pressed', 'true');
    await expect(activePillAfterProp).toContainText(/Property Mortgage/i);

    expect(pageErrors).toEqual([]);
  });

  test('V200-07: Mocked window.SpeechRecognition renders 1-tap Mic button, populates dictated scenario, and triggers preview', async ({
    page
  }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      window.__lastVoiceLang = null;
      window.SpeechRecognition = class MockSpeechRecognition {
        constructor() {
          this.lang = '';
          this.continuous = false;
          this.interimResults = false;
          this.maxAlternatives = 1;
          this.onresult = null;
          this.onerror = null;
          this.onend = null;
        }

        start() {
          window.__lastVoiceLang = this.lang;
          setTimeout(() => {
            if (typeof this.onresult === 'function') {
              this.onresult({
                results: [
                  {
                    0: { transcript: 'Interest rates jump 1.5% on our $750k mortgage' },
                    isFinal: true
                  }
                ]
              });
            }
            if (typeof this.onend === 'function') {
              this.onend();
            }
          }, 20);
        }

        stop() {
          if (typeof this.onend === 'function') {
            this.onend();
          }
        }

        abort() {}
      };
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/?labs=ai');
    await skipOnboardingIfOpen(page);

    await page.locator('.sidebar-nav-item:has-text("What-if")').click();
    const scenarioCard = page.locator('.nl-scenario-card');
    await expect(scenarioCard).toBeVisible();

    const micBtn = scenarioCard.locator('button.nl-mic-btn[aria-label="Speak scenario"]');
    await expect(micBtn).toBeVisible();
    await micBtn.click();

    await expect(scenarioCard.locator('#nl-scenario-input')).toHaveValue(
      'Interest rates jump 1.5% on our $750k mortgage'
    );
    const previewBox = scenarioCard.locator('.nl-preview-box');
    await expect(previewBox).toBeVisible();
    await expect(previewBox.locator('.nl-detected-chip')).toContainText([
      'Mortgage Rate Hike (+1.50%)'
    ]);

    const usedLang = await page.evaluate(() => window.__lastVoiceLang);
    expect(usedLang).toBe('en-AU');

    expect(pageErrors).toEqual([]);
  });

  test('V200-08: Super Salary Sacrifice + HECS/HELP NL chip previews ATO tax/super/HECS impact and applies cleanly', async ({
    page
  }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/?labs=ai');
    await page.evaluate(() => localStorage.clear());
    await page.goto('/?labs=ai');
    await skipOnboardingIfOpen(page);

    await page.locator('.sidebar-nav-item:has-text("What-if")').click();
    const scenarioCard = page.locator('.nl-scenario-card');
    await expect(scenarioCard).toBeVisible();

    await expect(scenarioCard.locator('.nl-example-chip')).toHaveCount(4);
    const superHecsChip = scenarioCard.locator(
      '.nl-example-chip:has-text("Alex salary sacrifices $10k to super and pays off HECS")'
    );
    await expect(superHecsChip).toBeVisible();
    await superHecsChip.click();

    await expect(scenarioCard.locator('#nl-scenario-input')).toHaveValue(
      'Alex salary sacrifices $10k to super and pays off HECS'
    );

    const previewBox = scenarioCard.locator('.nl-preview-box');
    await expect(previewBox).toBeVisible();
    await expect(previewBox.locator('.nl-detected-chip')).toHaveCount(1);
    await expect(previewBox.locator('.nl-detected-chip')).toContainText(
      '$10,000/yr super sacrifice'
    );
    await expect(previewBox.locator('.nl-detected-chip')).toContainText('HECS/HELP paid off');
    await expect(previewBox.locator('.nl-warning-list')).toHaveCount(0);
    await expect(previewBox.locator('.nl-preview-delta')).toContainText('/mo');

    await previewBox.locator('button:has-text("Add Scenario")').click();

    const activePill = page.locator('.saved-scenario-pill.active .saved-scenario-select');
    await expect(activePill).toHaveAttribute('aria-pressed', 'true');
    await expect(activePill).toContainText(/Alex: \$10,000\/yr super sacrifice/i);

    expect(pageErrors).toEqual([]);
  });
});
