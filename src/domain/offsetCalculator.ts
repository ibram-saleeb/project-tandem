import { ATO_TAX_CONFIG } from '../config/atoTaxConfig.ts';
import { annualiseAmount } from './calculator.ts';
import { calculateMonthlyMortgageRepayment } from './mortgage.ts';
import type { Partner } from './types.ts';

export const OFFSET_BALANCE_PRESETS = [25_000, 50_000, 100_000, 150_000] as const;
export const EXTRA_REPAYMENT_PRESETS = [0, 250, 500, 1_000] as const;

export interface OffsetSimulationInput {
  loanBalance: number;
  interestRatePercent: number;
  remainingYears: number;
  offsetBalance: number;
  extraMonthlyRepayment?: number;
  marginalTaxRatePercent?: number;
}

export interface OffsetSimulationResult {
  loanBalance: number;
  interestRatePercent: number;
  remainingYears: number;
  offsetBalance: number;
  effectiveOffsetBalance: number;
  extraMonthlyRepayment: number;
  marginalTaxRatePercent: number;
  baselineMonthlyRepayment: number;
  totalMonthlyRepayment: number;
  baselineTotalInterest: number;
  offsetTotalInterest: number;
  interestSaved: number;
  baselineMonths: number;
  offsetMonths: number;
  monthsSaved: number;
  yearsSaved: number;
  remainingMonthsSaved: number;
  year1InterestSaved: number;
  equivalentPreTaxSavingsRatePercent: number;
}

function clampFiniteNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (
    value === null ||
    value === undefined ||
    typeof value === 'boolean' ||
    (typeof value === 'string' && value.trim() === '')
  ) {
    return fallback;
  }
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function getDefaultMarginalTaxRatePercent(): number {
  const brackets = ATO_TAX_CONFIG.taxBrackets;
  const positiveBrackets = brackets.filter((b) => b.rate > 0);
  const defaultBracket = positiveBrackets[Math.min(1, positiveBrackets.length - 1)] ?? brackets[0];
  const baseRate = defaultBracket?.rate ?? 0;
  return Math.round((baseRate + ATO_TAX_CONFIG.medicareLevyRate) * 1000) / 10;
}

/**
 * Resolves the highest household partner marginal income tax + Medicare levy rate (%)
 * from ATO_TAX_CONFIG so offset equivalent pre-tax return uses live FY 2026–27 brackets.
 */
export function getHighestMarginalTaxRatePercent(partners: Partner[] = []): number {
  const safePartners = Array.isArray(partners) ? partners : [];
  let highestTaxable = 0;

  for (const partner of safePartners) {
    if (!partner || typeof partner !== 'object') continue;
    const primaryAnnual = Math.max(
      0,
      annualiseAmount(partner.salary, partner.salaryFrequency || 'annual')
    );
    const extraIncomesAnnual = Array.isArray(partner.extraIncomes)
      ? partner.extraIncomes.reduce(
          (sum, item) => sum + Math.max(0, annualiseAmount(item?.amount, item?.frequency)),
          0
        )
      : 0;
    const sacrificeAnnual = Math.max(
      0,
      annualiseAmount(
        partner.salarySacrificeAmount || 0,
        partner.salarySacrificeFrequency || 'monthly'
      )
    );
    const rawDeductions = Number(partner.taxDeductionsAnnual);
    const deductions = Number.isFinite(rawDeductions) ? Math.max(0, rawDeductions) : 0;
    const taxable = Math.max(0, primaryAnnual + extraIncomesAnnual - sacrificeAnnual - deductions);
    if (taxable > highestTaxable) {
      highestTaxable = taxable;
    }
  }

  // Fallback to standard middle bracket + Medicare levy from ATO_TAX_CONFIG when no income is set
  if (highestTaxable <= 0) {
    return getDefaultMarginalTaxRatePercent();
  }

  const brackets = ATO_TAX_CONFIG.taxBrackets;
  const matchedBracket =
    brackets.find((b) => highestTaxable > b.min && highestTaxable <= b.max) ||
    brackets[brackets.length - 1];
  const marginalRate = matchedBracket?.rate ?? 0;

  return Math.round((marginalRate + ATO_TAX_CONFIG.medicareLevyRate) * 1000) / 10;
}

interface AmortizationRun {
  totalInterest: number;
  year1Interest: number;
  monthsToPayoff: number;
}

function simulateAmortization(
  loanBalance: number,
  annualRatePercent: number,
  maxMonths: number,
  monthlyPayment: number,
  offsetBalance: number
): AmortizationRun {
  if (loanBalance <= 0 || maxMonths <= 0 || monthlyPayment <= 0) {
    return { totalInterest: 0, year1Interest: 0, monthsToPayoff: 0 };
  }

  const monthlyRate = annualRatePercent / 100 / 12;
  let balance = loanBalance;
  let totalInterest = 0;
  let year1Interest = 0;
  let months = 0;

  while (balance > 0.01 && months < maxMonths) {
    const taxablePrincipal = Math.max(0, balance - offsetBalance);
    const monthlyInterest = taxablePrincipal * monthlyRate;
    totalInterest += monthlyInterest;
    if (months < 12) {
      year1Interest += monthlyInterest;
    }

    const principalPaid = monthlyPayment - monthlyInterest;
    if (principalPaid <= 0) {
      // Non-amortizing guard
      months = maxMonths;
      break;
    }

    if (principalPaid >= balance) {
      balance = 0;
    } else {
      balance -= principalPaid;
    }
    months += 1;
  }

  return {
    totalInterest: Math.max(0, totalInterest),
    year1Interest: Math.max(0, year1Interest),
    monthsToPayoff: months
  };
}

/**
 * Deterministic Australian 100% Offset Account & Extra Repayment simulator.
 * Computes exact lifetime interest saved, months/years shaved off the loan,
 * Year-1 interest saved, and equivalent pre-tax taxable savings return.
 */
export function calculateOffsetImpact(
  input: Partial<OffsetSimulationInput> = {}
): OffsetSimulationResult {
  const safeInput = input && typeof input === 'object' ? input : {};
  const defaultMarginalRate = getDefaultMarginalTaxRatePercent();
  const loanBalance = clampFiniteNumber(safeInput.loanBalance, 650_000, 0, 100_000_000);
  const interestRatePercent = clampFiniteNumber(safeInput.interestRatePercent, 6.25, 0, 30);
  const remainingYears = clampFiniteNumber(safeInput.remainingYears, 25, 1, 50);
  const offsetBalance = clampFiniteNumber(safeInput.offsetBalance, 0, 0, 100_000_000);
  const effectiveOffsetBalance = Math.min(loanBalance, offsetBalance);
  const extraMonthlyRepayment = clampFiniteNumber(safeInput.extraMonthlyRepayment, 0, 0, 1_000_000);
  const marginalTaxRatePercent = clampFiniteNumber(
    safeInput.marginalTaxRatePercent,
    defaultMarginalRate,
    0,
    60
  );

  const maxMonths = Math.max(1, Math.round(remainingYears * 12));
  const baselineMonthlyRepayment =
    loanBalance > 0
      ? calculateMonthlyMortgageRepayment(loanBalance, interestRatePercent, maxMonths / 12)
      : 0;
  const totalMonthlyRepayment = baselineMonthlyRepayment + extraMonthlyRepayment;

  const baselineRun = simulateAmortization(
    loanBalance,
    interestRatePercent,
    maxMonths,
    baselineMonthlyRepayment,
    0
  );

  const offsetRun = simulateAmortization(
    loanBalance,
    interestRatePercent,
    maxMonths,
    totalMonthlyRepayment,
    effectiveOffsetBalance
  );

  const interestSaved = Math.max(0, baselineRun.totalInterest - offsetRun.totalInterest);
  const monthsSaved = Math.max(0, baselineRun.monthsToPayoff - offsetRun.monthsToPayoff);
  const yearsSaved = Math.floor(monthsSaved / 12);
  const remainingMonthsSaved = monthsSaved % 12;
  const year1InterestSaved = Math.max(0, baselineRun.year1Interest - offsetRun.year1Interest);

  const taxFraction = marginalTaxRatePercent / 100;
  const equivalentPreTaxSavingsRatePercent =
    interestRatePercent > 0 && taxFraction < 0.99
      ? Math.round((interestRatePercent / (1 - taxFraction)) * 100) / 100
      : 0;

  return {
    loanBalance,
    interestRatePercent,
    remainingYears,
    offsetBalance,
    effectiveOffsetBalance,
    extraMonthlyRepayment,
    marginalTaxRatePercent,
    baselineMonthlyRepayment,
    totalMonthlyRepayment,
    baselineTotalInterest: baselineRun.totalInterest,
    offsetTotalInterest: offsetRun.totalInterest,
    interestSaved,
    baselineMonths: baselineRun.monthsToPayoff,
    offsetMonths: offsetRun.monthsToPayoff,
    monthsSaved,
    yearsSaved,
    remainingMonthsSaved,
    year1InterestSaved: Math.max(0, year1InterestSaved),
    equivalentPreTaxSavingsRatePercent
  };
}
