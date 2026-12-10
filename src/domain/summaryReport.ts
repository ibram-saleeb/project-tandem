import { ATO_TAX_CONFIG, GENERAL_INFO_DISCLAIMER } from '../config/atoTaxConfig.ts';
import { annualiseAmount, deannualiseToMonthly } from './calculator.ts';
import { summariseExpensesByType } from './categories.ts';
import type { AppState, HouseholdCalculationResult, PartnerPosition } from './types.ts';

export interface SummaryReportPartnerRow {
  name: string;
  grossAnnual: number;
  taxAndLevyAnnual: number;
  hecsAnnual: number;
  superAnnual: number;
  spendableMonthly: number;
  effectiveTaxRate: number;
}

export interface SummaryReportCategoryRow {
  category: string;
  monthlyTotal: number;
  sharePercent: number;
  itemCount: number;
}

export interface SummaryReportScenarioRow {
  name: string;
  scenarioNetMonthly: number;
  deltaMonthly: number;
  scenarioFreedomMonthly: number;
}

export interface HouseholdSummaryReport {
  title: string;
  subtitle: string;
  financialYearLabel: string;
  generatedDateLabel: string;
  householdNames: string;
  kpis: {
    combinedUsableMonthly: number;
    totalExpensesMonthly: number;
    netCashflowMonthly: number;
    savingsTargetMonthly: number;
    freedomMonthly: number;
    totalSuperMonthly: number;
  };
  partners: SummaryReportPartnerRow[];
  expenseSummary: {
    fixedMonthly: number;
    flexibleMonthly: number;
    totalMonthly: number;
    categories: SummaryReportCategoryRow[];
  };
  activeScenario: SummaryReportScenarioRow | null;
  disclaimer: string;
}

function safeRound(value: unknown): number {
  const num = Number(value);
  return Number.isFinite(num) ? Math.round(num) : 0;
}

function toPartnerRow(position: PartnerPosition | null, fallbackName: string): SummaryReportPartnerRow | null {
  if (!position) return null;
  const primary = Number.isFinite(position.primarySalaryAnnual) ? position.primarySalaryAnnual : 0;
  const extra = Number.isFinite(position.extraIncomesAnnual) ? position.extraIncomesAnnual : 0;
  return {
    name: position.name?.trim() || fallbackName,
    grossAnnual: safeRound(primary + extra),
    taxAndLevyAnnual: safeRound(position.totalTaxAnnual),
    hecsAnnual: safeRound(position.hecsRepaymentAnnual),
    superAnnual: safeRound(position.superAnnual),
    spendableMonthly: safeRound(position.spendableIncomeMonthly),
    effectiveTaxRate: Number.isFinite(position.effectiveTaxRate)
      ? Math.round(position.effectiveTaxRate * 10) / 10
      : 0
  };
}

function formatAustralianDate(date: Date): string {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) {
    return 'Date unavailable';
  }
  try {
    return new Intl.DateTimeFormat('en-AU', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

/**
 * Builds a pure, deterministic 1-page Household Clarity Summary report
 * for printing or saving as PDF (zero DOM / network dependencies).
 */
export function buildHouseholdSummaryReport(
  appState: AppState,
  calculatedData: HouseholdCalculationResult,
  generatedAt: Date = new Date()
): HouseholdSummaryReport {
  const baseline = calculatedData.baseline;
  const p1Row = toPartnerRow(baseline.p1, 'Partner 1');
  const p2Row = toPartnerRow(baseline.p2, 'Partner 2');
  const partners = [p1Row, p2Row].filter((row): row is SummaryReportPartnerRow => row !== null);

  const householdNames =
    partners.length >= 2
      ? `${partners[0].name} & ${partners[1].name}`
      : partners[0]?.name || 'Household';

  const expenses = Array.isArray(appState.expenses) ? appState.expenses : [];
  const typeSummary = summariseExpensesByType(expenses);

  const categoryMap = new Map<string, { monthlyTotal: number; itemCount: number }>();
  for (const exp of expenses) {
    if (!exp) continue;
    const cat = (exp.category || 'General').trim() || 'General';
    const rawMonthly = deannualiseToMonthly(annualiseAmount(exp.amount, exp.frequency));
    const monthly = Number.isFinite(rawMonthly) ? Math.max(0, rawMonthly) : 0;
    const current = categoryMap.get(cat) ?? { monthlyTotal: 0, itemCount: 0 };
    categoryMap.set(cat, {
      monthlyTotal: current.monthlyTotal + monthly,
      itemCount: current.itemCount + 1
    });
  }

  const totalCatMonthly = Array.from(categoryMap.values()).reduce(
    (sum, entry) => sum + entry.monthlyTotal,
    0
  );

  const categories: SummaryReportCategoryRow[] = Array.from(categoryMap.entries())
    .map(([category, entry]) => ({
      category,
      monthlyTotal: safeRound(entry.monthlyTotal),
      sharePercent:
        totalCatMonthly > 0 ? safeRound((entry.monthlyTotal / totalCatMonthly) * 100) : 0,
      itemCount: entry.itemCount
    }))
    .sort((a, b) => b.monthlyTotal - a.monthlyTotal);

  let activeScenario: SummaryReportScenarioRow | null = null;
  if (appState.scenarioMode && calculatedData.scenario && calculatedData.deltas) {
    activeScenario = {
      name: calculatedData.scenario.name?.trim() || 'Active What-If Scenario',
      scenarioNetMonthly: safeRound(calculatedData.scenario.netCashflowMonthly),
      deltaMonthly: safeRound(calculatedData.deltas.netCashflowMonthly),
      scenarioFreedomMonthly: safeRound(calculatedData.scenario.netAfterSavingsMonthly)
    };
  }

  return {
    title: 'Project Tandem — Household Clarity Summary',
    subtitle: '1-Page Australian Dual-Income Cashflow Snapshot (projecttandem.app)',
    financialYearLabel: ATO_TAX_CONFIG.financialYearLabel,
    generatedDateLabel: formatAustralianDate(generatedAt),
    householdNames,
    kpis: {
      combinedUsableMonthly: safeRound(baseline.combinedUsableMonthly),
      totalExpensesMonthly: safeRound(baseline.totalExpensesMonthly),
      netCashflowMonthly: safeRound(baseline.netCashflowMonthly),
      savingsTargetMonthly: safeRound(appState.savingsTargetMonthly),
      freedomMonthly: safeRound(baseline.netAfterSavingsMonthly),
      totalSuperMonthly: safeRound(baseline.totalSuperMonthly)
    },
    partners,
    expenseSummary: {
      fixedMonthly: safeRound(typeSummary.fixedMonthly),
      flexibleMonthly: safeRound(typeSummary.flexibleMonthly),
      totalMonthly: safeRound(typeSummary.totalMonthly),
      categories
    },
    activeScenario,
    disclaimer: GENERAL_INFO_DISCLAIMER
  };
}
