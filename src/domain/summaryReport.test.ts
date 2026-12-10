import { describe, it, expect } from 'vitest';
import { ATO_TAX_CONFIG, GENERAL_INFO_DISCLAIMER } from '../config/atoTaxConfig.ts';
import { DEFAULT_APP_STATE } from '../state/defaults.ts';
import { calculateHousehold } from './calculator.ts';
import { buildHouseholdSummaryReport } from './summaryReport.ts';
import type { AppState, HouseholdCalculationResult } from './types.ts';

describe('Summary Report — 1-Page Printable / PDF Household Clarity Summary', () => {
  it('builds a complete baseline dual-partner report from DEFAULT_APP_STATE', () => {
    const calculated = calculateHousehold(DEFAULT_APP_STATE);
    const fixedDate = new Date('2026-07-15T10:00:00Z');
    const report = buildHouseholdSummaryReport(DEFAULT_APP_STATE, calculated, fixedDate);

    expect(report.title).toBe('Project Tandem — Household Clarity Summary');
    expect(report.subtitle).toContain('projecttandem.app');
    expect(report.financialYearLabel).toBe(ATO_TAX_CONFIG.financialYearLabel);
    expect(report.financialYearLabel).toContain('FY 2026–27');
    expect(report.generatedDateLabel).toContain('2026');
    expect(report.householdNames).toBe('Alex & Sam');
    expect(report.disclaimer).toBe(GENERAL_INFO_DISCLAIMER);

    // KPIs match rounded baseline figures
    expect(report.kpis.combinedUsableMonthly).toBe(Math.round(calculated.baseline.combinedUsableMonthly));
    expect(report.kpis.totalExpensesMonthly).toBe(Math.round(calculated.baseline.totalExpensesMonthly));
    expect(report.kpis.netCashflowMonthly).toBe(Math.round(calculated.baseline.netCashflowMonthly));
    expect(report.kpis.savingsTargetMonthly).toBe(DEFAULT_APP_STATE.savingsTargetMonthly);
    expect(report.kpis.freedomMonthly).toBe(Math.round(calculated.baseline.netAfterSavingsMonthly));
    expect(report.kpis.totalSuperMonthly).toBe(Math.round(calculated.baseline.totalSuperMonthly));

    // Both partner rows populated with accurate rounded figures
    expect(report.partners).toHaveLength(2);
    const [p1, p2] = report.partners;
    expect(p1.name).toBe('Alex');
    expect(p1.grossAnnual).toBe(123600); // 120,000 salary + 300*12 dividends
    expect(p1.hecsAnnual).toBe(0);
    expect(p1.taxAndLevyAnnual).toBe(Math.round(calculated.baseline.p1!.totalTaxAnnual));
    expect(p1.superAnnual).toBe(Math.round(calculated.baseline.p1!.superAnnual));
    expect(p1.spendableMonthly).toBe(Math.round(calculated.baseline.p1!.spendableIncomeMonthly));
    expect(p1.effectiveTaxRate).toBe(Math.round(calculated.baseline.p1!.effectiveTaxRate * 10) / 10);

    expect(p2.name).toBe('Sam');
    expect(p2.grossAnnual).toBe(85000);
    expect(p2.hecsAnnual).toBeGreaterThan(0);
    expect(p2.taxAndLevyAnnual).toBe(Math.round(calculated.baseline.p2!.totalTaxAnnual));
    expect(p2.superAnnual).toBe(Math.round(calculated.baseline.p2!.superAnnual));
    expect(p2.spendableMonthly).toBe(Math.round(calculated.baseline.p2!.spendableIncomeMonthly));

    // Expense breakdown: sorted descending by monthlyTotal, with share percentages
    expect(report.expenseSummary.totalMonthly).toBeGreaterThan(0);
    expect(report.expenseSummary.fixedMonthly + report.expenseSummary.flexibleMonthly).toBeCloseTo(
      report.expenseSummary.totalMonthly,
      -1
    );
    expect(report.expenseSummary.categories.length).toBeGreaterThanOrEqual(4);
    expect(report.expenseSummary.categories[0].category).toBe('Housing');
    expect(report.expenseSummary.categories[0].monthlyTotal).toBe(4200); // 3800 + 400
    expect(report.expenseSummary.categories[0].itemCount).toBe(2);

    for (let i = 1; i < report.expenseSummary.categories.length; i += 1) {
      expect(report.expenseSummary.categories[i - 1].monthlyTotal).toBeGreaterThanOrEqual(
        report.expenseSummary.categories[i].monthlyTotal
      );
    }

    const totalShare = report.expenseSummary.categories.reduce((sum, c) => sum + c.sharePercent, 0);
    expect(totalShare).toBeGreaterThanOrEqual(98);
    expect(totalShare).toBeLessThanOrEqual(102);

    // Scenario mode is off by default
    expect(report.activeScenario).toBeNull();
  });

  it('populates activeScenario when scenarioMode is true and omits it when false', () => {
    const scenarioState: AppState = {
      ...DEFAULT_APP_STATE,
      scenarioMode: true,
      activeScenarioId: 'scen-1'
    };
    const calculatedWithScenario = calculateHousehold(scenarioState);
    const reportWithScenario = buildHouseholdSummaryReport(
      scenarioState,
      calculatedWithScenario,
      new Date('2026-08-01T00:00:00Z')
    );

    expect(reportWithScenario.activeScenario).not.toBeNull();
    expect(reportWithScenario.activeScenario!.name).toBe('Parental Leave (50% Income)');
    expect(reportWithScenario.activeScenario!.scenarioNetMonthly).toBe(
      Math.round(calculatedWithScenario.scenario!.netCashflowMonthly)
    );
    expect(reportWithScenario.activeScenario!.deltaMonthly).toBe(
      Math.round(calculatedWithScenario.deltas!.netCashflowMonthly)
    );
    expect(reportWithScenario.activeScenario!.deltaMonthly).toBeLessThan(0);
    expect(reportWithScenario.activeScenario!.scenarioFreedomMonthly).toBe(
      Math.round(calculatedWithScenario.scenario!.netAfterSavingsMonthly)
    );

    // When scenarioMode is false, activeScenario must be null
    const offState: AppState = { ...scenarioState, scenarioMode: false };
    const calculatedOff = calculateHousehold(offState);
    const reportOff = buildHouseholdSummaryReport(offState, calculatedOff);
    expect(reportOff.activeScenario).toBeNull();
  });

  it('falls back to default scenario label when active scenario name is blank', () => {
    const blankNameState: AppState = {
      ...DEFAULT_APP_STATE,
      scenarioMode: true,
      activeScenarioId: 'scen-1',
      scenarios: DEFAULT_APP_STATE.scenarios.map((s) =>
        s.id === 'scen-1' ? { ...s, name: '   ' } : s
      )
    };
    const calculated = calculateHousehold(blankNameState);
    const report = buildHouseholdSummaryReport(blankNameState, calculated);

    expect(report.activeScenario).not.toBeNull();
    expect(report.activeScenario!.name).toBe('Active What-If Scenario');
  });

  it('handles empty expenses cleanly', () => {
    const noExpenseState: AppState = {
      ...DEFAULT_APP_STATE,
      expenses: []
    };
    const calculated = calculateHousehold(noExpenseState);
    const report = buildHouseholdSummaryReport(noExpenseState, calculated);

    expect(report.expenseSummary.categories).toEqual([]);
    expect(report.expenseSummary.totalMonthly).toBe(0);
    expect(report.expenseSummary.fixedMonthly).toBe(0);
    expect(report.expenseSummary.flexibleMonthly).toBe(0);
  });

  it('handles missing partners, single partner, and blank partner names gracefully', () => {
    const noPartnerState: AppState = {
      ...DEFAULT_APP_STATE,
      partners: []
    };
    const calculatedNone = calculateHousehold(noPartnerState);
    const reportNone = buildHouseholdSummaryReport(noPartnerState, calculatedNone);

    expect(reportNone.partners).toEqual([]);
    expect(reportNone.householdNames).toBe('Household');

    const singlePartnerState: AppState = {
      ...DEFAULT_APP_STATE,
      partners: [{ ...DEFAULT_APP_STATE.partners[0], name: '   ' }]
    };
    const calculatedSingle = calculateHousehold(singlePartnerState);
    const reportSingle = buildHouseholdSummaryReport(singlePartnerState, calculatedSingle);

    expect(reportSingle.partners).toHaveLength(1);
    expect(reportSingle.partners[0].name).toBe('Partner 1');
    expect(reportSingle.householdNames).toBe('Partner 1');
  });

  it('returns "Date unavailable" when given an invalid Date', () => {
    const calculated = calculateHousehold(DEFAULT_APP_STATE);
    const report = buildHouseholdSummaryReport(
      DEFAULT_APP_STATE,
      calculated,
      new Date('invalid')
    );

    expect(report.generatedDateLabel).toBe('Date unavailable');
  });

  it('safely clamps negative, NaN, and non-finite values to 0', () => {
    const corruptedState: AppState = {
      ...DEFAULT_APP_STATE,
      savingsTargetMonthly: Number.NaN,
      expenses: [
        {
          id: 'bad-1',
          label: 'Negative expense',
          amount: -500,
          frequency: 'monthly',
          assignedTo: 'shared',
          category: '   '
        },
        {
          id: 'bad-2',
          label: 'NaN expense',
          amount: Number.NaN,
          frequency: 'monthly',
          assignedTo: 'shared',
          category: 'Living'
        }
      ]
    };

    const baseCalc = calculateHousehold(corruptedState);
    const corruptedCalc: HouseholdCalculationResult = {
      ...baseCalc,
      baseline: {
        ...baseCalc.baseline,
        combinedUsableMonthly: Number.NaN,
        totalExpensesMonthly: Number.POSITIVE_INFINITY,
        netCashflowMonthly: Number.NaN,
        netAfterSavingsMonthly: Number.NEGATIVE_INFINITY,
        totalSuperMonthly: Number.NaN,
        p1: baseCalc.baseline.p1
          ? {
              ...baseCalc.baseline.p1,
              primarySalaryAnnual: Number.NaN,
              extraIncomesAnnual: Number.POSITIVE_INFINITY,
              totalTaxAnnual: Number.NaN,
              hecsRepaymentAnnual: Number.NaN,
              superAnnual: Number.NaN,
              spendableIncomeMonthly: Number.NaN,
              effectiveTaxRate: Number.NaN
            }
          : null
      }
    };

    const report = buildHouseholdSummaryReport(corruptedState, corruptedCalc);

    expect(report.kpis.combinedUsableMonthly).toBe(0);
    expect(report.kpis.totalExpensesMonthly).toBe(0);
    expect(report.kpis.netCashflowMonthly).toBe(0);
    expect(report.kpis.savingsTargetMonthly).toBe(0);
    expect(report.kpis.freedomMonthly).toBe(0);
    expect(report.kpis.totalSuperMonthly).toBe(0);

    expect(report.partners[0].grossAnnual).toBe(0);
    expect(report.partners[0].taxAndLevyAnnual).toBe(0);
    expect(report.partners[0].hecsAnnual).toBe(0);
    expect(report.partners[0].superAnnual).toBe(0);
    expect(report.partners[0].spendableMonthly).toBe(0);
    expect(report.partners[0].effectiveTaxRate).toBe(0);

    // Negative and NaN expenses clamped to 0, blank category normalised to 'General'
    const generalCat = report.expenseSummary.categories.find((c) => c.category === 'General');
    const livingCat = report.expenseSummary.categories.find((c) => c.category === 'Living');
    expect(generalCat?.monthlyTotal).toBe(0);
    expect(generalCat?.sharePercent).toBe(0);
    expect(livingCat?.monthlyTotal).toBe(0);
    expect(livingCat?.sharePercent).toBe(0);
  });
});
