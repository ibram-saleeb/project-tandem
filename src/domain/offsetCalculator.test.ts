import { describe, expect, it } from 'vitest';
import { ATO_TAX_CONFIG } from '../config/atoTaxConfig.ts';
import { calculateMonthlyMortgageRepayment } from './mortgage.ts';
import {
  EXTRA_REPAYMENT_PRESETS,
  OFFSET_BALANCE_PRESETS,
  calculateOffsetImpact,
  getHighestMarginalTaxRatePercent
} from './offsetCalculator.ts';
import type { Partner } from './types.ts';

function makePartner(overrides: Partial<Partner> = {}): Partner {
  return {
    id: 'p1',
    name: 'Alex',
    initials: 'AL',
    salary: 100_000,
    salaryFrequency: 'annual',
    superMode: 'rate',
    superRate: 12,
    superFixedAmount: 0,
    superFixedFrequency: 'annual',
    hasHecsHelpDebt: false,
    salarySacrificeAmount: 0,
    salarySacrificeFrequency: 'monthly',
    taxDeductionsAnnual: 0,
    extraIncomes: [],
    ...overrides
  };
}

function referenceAmortization(
  loanBalance: number,
  annualRatePercent: number,
  maxMonths: number,
  monthlyPayment: number,
  offsetBalance: number
): { totalInterest: number; year1Interest: number; monthsToPayoff: number } {
  const monthlyRate = annualRatePercent / 100 / 12;
  let balance = loanBalance;
  let totalInterest = 0;
  let year1Interest = 0;
  let months = 0;

  while (balance > 0.01 && months < maxMonths) {
    const taxablePrincipal = Math.max(0, balance - offsetBalance);
    const interest = taxablePrincipal * monthlyRate;
    totalInterest += interest;
    if (months < 12) year1Interest += interest;
    const principalPaid = monthlyPayment - interest;
    if (principalPaid <= 0) {
      months = maxMonths;
      break;
    }
    balance = principalPaid >= balance ? 0 : balance - principalPaid;
    months += 1;
  }

  return { totalInterest, year1Interest, monthsToPayoff: months };
}

describe('domain/offsetCalculator — Australian 100% Offset & Extra Repayment Simulator', () => {
  describe('preset constants', () => {
    it('exports expected AU offset and extra repayment quick presets', () => {
      expect(OFFSET_BALANCE_PRESETS).toEqual([25_000, 50_000, 100_000, 150_000]);
      expect(EXTRA_REPAYMENT_PRESETS).toEqual([0, 250, 500, 1_000]);
    });
  });

  describe('calculateOffsetImpact', () => {
    it('computes exact amortization savings for standard AU scenario ($650k, 6.25%, 25 yrs, $50k offset, $500/mo extra, 32% tax)', () => {
      const result = calculateOffsetImpact({
        loanBalance: 650_000,
        interestRatePercent: 6.25,
        remainingYears: 25,
        offsetBalance: 50_000,
        extraMonthlyRepayment: 500,
        marginalTaxRatePercent: 32
      });

      const expectedBaselinePayment = calculateMonthlyMortgageRepayment(650_000, 6.25, 25);
      const expectedBaseline = referenceAmortization(
        650_000,
        6.25,
        300,
        expectedBaselinePayment,
        0
      );
      const expectedOffset = referenceAmortization(
        650_000,
        6.25,
        300,
        expectedBaselinePayment + 500,
        50_000
      );

      expect(result.loanBalance).toBe(650_000);
      expect(result.interestRatePercent).toBe(6.25);
      expect(result.remainingYears).toBe(25);
      expect(result.offsetBalance).toBe(50_000);
      expect(result.effectiveOffsetBalance).toBe(50_000);
      expect(result.extraMonthlyRepayment).toBe(500);
      expect(result.marginalTaxRatePercent).toBe(32);

      expect(result.baselineMonthlyRepayment).toBeCloseTo(expectedBaselinePayment, 8);
      expect(result.totalMonthlyRepayment).toBeCloseTo(expectedBaselinePayment + 500, 8);
      expect(result.baselineMonths).toBe(300);
      expect(result.offsetMonths).toBe(expectedOffset.monthsToPayoff);

      expect(result.baselineTotalInterest).toBeCloseTo(expectedBaseline.totalInterest, 6);
      expect(result.offsetTotalInterest).toBeCloseTo(expectedOffset.totalInterest, 6);
      expect(result.interestSaved).toBeGreaterThan(0);
      expect(result.interestSaved).toBeCloseTo(
        expectedBaseline.totalInterest - expectedOffset.totalInterest,
        6
      );

      expect(result.monthsSaved).toBeGreaterThan(0);
      expect(result.monthsSaved).toBe(result.baselineMonths - result.offsetMonths);
      expect(result.yearsSaved).toBe(Math.floor(result.monthsSaved / 12));
      expect(result.yearsSaved).toBeGreaterThan(0);
      expect(result.remainingMonthsSaved).toBe(result.monthsSaved % 12);
      expect(result.remainingMonthsSaved).toBeGreaterThanOrEqual(0);
      expect(result.remainingMonthsSaved).toBeLessThan(12);

      expect(result.year1InterestSaved).toBeGreaterThan(0);
      expect(result.year1InterestSaved).toBeCloseTo(
        expectedBaseline.year1Interest - expectedOffset.year1Interest,
        6
      );
      expect(result.year1InterestSaved).toBeLessThanOrEqual(result.interestSaved);

      expect(result.equivalentPreTaxSavingsRatePercent).toBe(9.19);
    });

    it('computes offset-only savings (extraMonthlyRepayment: 0) without raising monthly outflow', () => {
      const result = calculateOffsetImpact({
        loanBalance: 650_000,
        interestRatePercent: 6.25,
        remainingYears: 25,
        offsetBalance: 50_000,
        extraMonthlyRepayment: 0,
        marginalTaxRatePercent: 32
      });

      expect(result.totalMonthlyRepayment).toBe(result.baselineMonthlyRepayment);
      expect(result.interestSaved).toBeGreaterThan(0);
      expect(result.monthsSaved).toBeGreaterThan(0);
      expect(result.yearsSaved * 12 + result.remainingMonthsSaved).toBe(result.monthsSaved);
      expect(result.year1InterestSaved).toBeGreaterThan(0);
      expect(result.year1InterestSaved).toBeLessThanOrEqual(result.interestSaved);

      // Month 1 alone saves $50k * 6.25% / 12 = $260.42; over 12 months > $3,100
      expect(result.year1InterestSaved).toBeGreaterThan(3100);
    });

    it('handles full offset (offsetBalance === loanBalance and offsetBalance > loanBalance) with zero offset interest', () => {
      const exactFull = calculateOffsetImpact({
        loanBalance: 650_000,
        interestRatePercent: 6.25,
        remainingYears: 25,
        offsetBalance: 650_000,
        extraMonthlyRepayment: 500
      });

      expect(exactFull.offsetTotalInterest).toBe(0);
      expect(exactFull.effectiveOffsetBalance).toBe(650_000);
      expect(exactFull.interestSaved).toBeCloseTo(exactFull.baselineTotalInterest, 8);
      expect(exactFull.interestSaved).toBe(exactFull.baselineTotalInterest);
      expect(exactFull.year1InterestSaved).toBeGreaterThan(0);
      expect(exactFull.year1InterestSaved).toBeLessThanOrEqual(exactFull.interestSaved);
      expect(exactFull.monthsSaved).toBeGreaterThan(0);

      const overOffset = calculateOffsetImpact({
        loanBalance: 650_000,
        interestRatePercent: 6.25,
        remainingYears: 25,
        offsetBalance: 950_000,
        extraMonthlyRepayment: 0
      });

      expect(overOffset.offsetBalance).toBe(950_000);
      expect(overOffset.effectiveOffsetBalance).toBe(650_000);
      expect(overOffset.offsetTotalInterest).toBe(0);
      expect(overOffset.interestSaved).toBe(overOffset.baselineTotalInterest);
      expect(overOffset.year1InterestSaved).toBeLessThanOrEqual(overOffset.interestSaved);
      expect(overOffset.totalMonthlyRepayment).toBe(overOffset.baselineMonthlyRepayment);
      expect(overOffset.monthsSaved).toBeGreaterThan(0);
    });

    it('produces zero savings when both offsetBalance and extraMonthlyRepayment are 0', () => {
      const baselineOnly = calculateOffsetImpact({
        loanBalance: 650_000,
        interestRatePercent: 6.25,
        remainingYears: 25,
        offsetBalance: 0,
        extraMonthlyRepayment: 0
      });

      expect(baselineOnly.interestSaved).toBe(0);
      expect(baselineOnly.monthsSaved).toBe(0);
      expect(baselineOnly.yearsSaved).toBe(0);
      expect(baselineOnly.remainingMonthsSaved).toBe(0);
      expect(baselineOnly.year1InterestSaved).toBe(0);
      expect(baselineOnly.offsetTotalInterest).toBeCloseTo(baselineOnly.baselineTotalInterest, 8);
    });

    it('handles zero loanBalance, zero interestRatePercent, and short 1-year term cleanly', () => {
      const zeroLoan = calculateOffsetImpact({
        loanBalance: 0,
        interestRatePercent: 6.25,
        remainingYears: 25,
        offsetBalance: 50_000,
        extraMonthlyRepayment: 500
      });
      expect(zeroLoan.baselineMonthlyRepayment).toBe(0);
      expect(zeroLoan.totalMonthlyRepayment).toBe(500);
      expect(zeroLoan.effectiveOffsetBalance).toBe(0);
      expect(zeroLoan.baselineTotalInterest).toBe(0);
      expect(zeroLoan.offsetTotalInterest).toBe(0);
      expect(zeroLoan.interestSaved).toBe(0);
      expect(zeroLoan.baselineMonths).toBe(0);
      expect(zeroLoan.offsetMonths).toBe(0);
      expect(zeroLoan.monthsSaved).toBe(0);
      expect(zeroLoan.year1InterestSaved).toBe(0);

      const zeroRateOffsetOnly = calculateOffsetImpact({
        loanBalance: 600_000,
        interestRatePercent: 0,
        remainingYears: 25,
        offsetBalance: 100_000,
        extraMonthlyRepayment: 0
      });
      expect(zeroRateOffsetOnly.baselineMonthlyRepayment).toBeCloseTo(2000, 8);
      expect(zeroRateOffsetOnly.baselineTotalInterest).toBe(0);
      expect(zeroRateOffsetOnly.offsetTotalInterest).toBe(0);
      expect(zeroRateOffsetOnly.interestSaved).toBe(0);
      expect(zeroRateOffsetOnly.monthsSaved).toBe(0);
      expect(zeroRateOffsetOnly.equivalentPreTaxSavingsRatePercent).toBe(0);

      const zeroRateWithExtra = calculateOffsetImpact({
        loanBalance: 600_000,
        interestRatePercent: 0,
        remainingYears: 25,
        offsetBalance: 0,
        extraMonthlyRepayment: 500
      });
      expect(zeroRateWithExtra.interestSaved).toBe(0);
      expect(zeroRateWithExtra.monthsSaved).toBeGreaterThan(0);
      expect(zeroRateWithExtra.equivalentPreTaxSavingsRatePercent).toBe(0);

      const oneYearTerm = calculateOffsetImpact({
        loanBalance: 120_000,
        interestRatePercent: 6.0,
        remainingYears: 1,
        offsetBalance: 40_000,
        extraMonthlyRepayment: 500
      });
      expect(oneYearTerm.baselineMonths).toBe(12);
      expect(oneYearTerm.yearsSaved).toBe(0);
      expect(oneYearTerm.interestSaved).toBeGreaterThan(0);
      expect(oneYearTerm.monthsSaved).toBeGreaterThanOrEqual(0);
      expect(oneYearTerm.year1InterestSaved).toBeLessThanOrEqual(oneYearTerm.interestSaved);
      expect(oneYearTerm.year1InterestSaved).toBeCloseTo(oneYearTerm.interestSaved, 8);

      const oneYearTermAccelerated = calculateOffsetImpact({
        loanBalance: 120_000,
        interestRatePercent: 6.0,
        remainingYears: 1,
        offsetBalance: 40_000,
        extraMonthlyRepayment: 2_000
      });
      expect(oneYearTermAccelerated.baselineMonths).toBe(12);
      expect(oneYearTermAccelerated.monthsSaved).toBeGreaterThan(0);
      expect(oneYearTermAccelerated.yearsSaved).toBe(0);
      expect(oneYearTermAccelerated.year1InterestSaved).toBeCloseTo(
        oneYearTermAccelerated.interestSaved,
        8
      );

      const oneYearFullOffset = calculateOffsetImpact({
        loanBalance: 120_000,
        interestRatePercent: 6.0,
        remainingYears: 1,
        offsetBalance: 120_000,
        extraMonthlyRepayment: 0
      });
      expect(oneYearFullOffset.offsetTotalInterest).toBe(0);
      expect(oneYearFullOffset.year1InterestSaved).toBeCloseTo(oneYearFullOffset.interestSaved, 8);
    });

    it('sanitizes NaN, negative values, Infinity, null, empty strings, booleans, and non-object inputs cleanly', () => {
      const malformed = calculateOffsetImpact({
        loanBalance: Number.NaN,
        interestRatePercent: null as unknown as number,
        remainingYears: '' as unknown as number,
        offsetBalance: '   ' as unknown as number,
        extraMonthlyRepayment: Number.POSITIVE_INFINITY,
        marginalTaxRatePercent: true as unknown as number
      });

      expect(malformed.loanBalance).toBe(650_000);
      expect(malformed.interestRatePercent).toBe(6.25);
      expect(malformed.remainingYears).toBe(25);
      expect(malformed.offsetBalance).toBe(0);
      expect(malformed.extraMonthlyRepayment).toBe(0);
      expect(malformed.marginalTaxRatePercent).toBe(32);
      expect(malformed.equivalentPreTaxSavingsRatePercent).toBe(9.19);

      for (const value of Object.values(malformed)) {
        expect(Number.isFinite(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(0);
      }

      const negatives = calculateOffsetImpact({
        loanBalance: -500_000,
        interestRatePercent: -6.25,
        remainingYears: -10,
        offsetBalance: -25_000,
        extraMonthlyRepayment: -500,
        marginalTaxRatePercent: -15
      });

      expect(negatives.loanBalance).toBe(0);
      expect(negatives.interestRatePercent).toBe(0);
      expect(negatives.remainingYears).toBe(1);
      expect(negatives.offsetBalance).toBe(0);
      expect(negatives.extraMonthlyRepayment).toBe(0);
      expect(negatives.marginalTaxRatePercent).toBe(0);
      expect(negatives.interestSaved).toBe(0);

      for (const value of Object.values(negatives)) {
        expect(Number.isFinite(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(0);
      }

      const defaultCall = calculateOffsetImpact();
      expect(defaultCall.loanBalance).toBe(650_000);
      expect(defaultCall.interestRatePercent).toBe(6.25);
      expect(defaultCall.remainingYears).toBe(25);
      expect(defaultCall.marginalTaxRatePercent).toBe(32);

      const nullCall = calculateOffsetImpact(null as unknown as undefined);
      expect(nullCall).toEqual(defaultCall);
    });

    it('enforces upper clamps on extreme loan balance, interest rate, term, and marginal tax rate', () => {
      const clamped = calculateOffsetImpact({
        loanBalance: 500_000_000,
        interestRatePercent: 99,
        remainingYears: 120,
        offsetBalance: 250_000_000,
        extraMonthlyRepayment: 50_000_000,
        marginalTaxRatePercent: 95
      });

      expect(clamped.loanBalance).toBe(100_000_000);
      expect(clamped.interestRatePercent).toBe(30);
      expect(clamped.remainingYears).toBe(50);
      expect(clamped.offsetBalance).toBe(100_000_000);
      expect(clamped.effectiveOffsetBalance).toBe(100_000_000);
      expect(clamped.extraMonthlyRepayment).toBe(1_000_000);
      expect(clamped.marginalTaxRatePercent).toBe(60);
      // 30 / (1 - 0.60) = 75.00%
      expect(clamped.equivalentPreTaxSavingsRatePercent).toBe(75);
      for (const value of Object.values(clamped)) {
        expect(Number.isFinite(value)).toBe(true);
      }
    });
  });

  describe('getHighestMarginalTaxRatePercent', () => {
    it('falls back to standard middle ATO bracket + Medicare levy (32%) for empty or malformed partner arrays', () => {
      const expectedDefaultRate =
        Math.round((0.3 + ATO_TAX_CONFIG.medicareLevyRate) * 1000) / 10;
      expect(expectedDefaultRate).toBe(32);

      expect(getHighestMarginalTaxRatePercent()).toBe(32);
      expect(getHighestMarginalTaxRatePercent([])).toBe(32);
      expect(getHighestMarginalTaxRatePercent(null as unknown as Partner[])).toBe(32);
      expect(getHighestMarginalTaxRatePercent([null as unknown as Partner])).toBe(32);
    });

    it('resolves exact ATO_TAX_CONFIG bracket boundaries ($0, $18,200, $18,201, $45,001, $135,001, $190,001)', () => {
      const medicare = ATO_TAX_CONFIG.medicareLevyRate;
      const expectedRateFor = (taxable: number) => {
        const bracket =
          ATO_TAX_CONFIG.taxBrackets.find((b) => taxable > b.min && taxable <= b.max) ||
          ATO_TAX_CONFIG.taxBrackets[ATO_TAX_CONFIG.taxBrackets.length - 1];
        return Math.round((bracket.rate + medicare) * 1000) / 10;
      };

      // $0 taxable falls back to default 32% middle bracket
      expect(getHighestMarginalTaxRatePercent([makePartner({ salary: 0 })])).toBe(32);

      // $1 -> $18,200: 0% tax + 2% Medicare levy = 2%
      expect(getHighestMarginalTaxRatePercent([makePartner({ salary: 1 })])).toBe(expectedRateFor(1));
      expect(getHighestMarginalTaxRatePercent([makePartner({ salary: 18_200 })])).toBe(2);

      // $18,201 -> $45,000: 15% + 2% = 17%
      expect(getHighestMarginalTaxRatePercent([makePartner({ salary: 18_201 })])).toBe(17);
      expect(getHighestMarginalTaxRatePercent([makePartner({ salary: 45_000 })])).toBe(17);

      // $45,001 -> $135,000: 30% + 2% = 32%
      expect(getHighestMarginalTaxRatePercent([makePartner({ salary: 45_001 })])).toBe(32);
      expect(getHighestMarginalTaxRatePercent([makePartner({ salary: 135_000 })])).toBe(32);

      // $135,001 -> $190,000: 37% + 2% = 39%
      expect(getHighestMarginalTaxRatePercent([makePartner({ salary: 135_001 })])).toBe(39);
      expect(getHighestMarginalTaxRatePercent([makePartner({ salary: 190_000 })])).toBe(39);

      // $190,001+: 45% + 2% = 47%
      expect(getHighestMarginalTaxRatePercent([makePartner({ salary: 190_001 })])).toBe(47);
    });

    it('aggregates extraIncomes across frequencies and selects the highest-taxable partner', () => {
      const p1 = makePartner({
        id: 'p1',
        salary: 40_000,
        salaryFrequency: 'annual',
        extraIncomes: [
          { id: 'e1', label: 'Side Gig', amount: 150, frequency: 'weekly' }, // $7,800/yr
          { id: 'e2', label: 'Dividends', amount: 200, frequency: 'monthly' } // $2,400/yr -> total $50,200 (32%)
        ]
      });
      expect(getHighestMarginalTaxRatePercent([p1])).toBe(32);

      const p2 = makePartner({
        id: 'p2',
        salary: 7_500,
        salaryFrequency: 'fortnightly', // 7500 * 26 = $195,000 (47%)
        extraIncomes: []
      });
      expect(getHighestMarginalTaxRatePercent([p1, p2])).toBe(47);
    });

    it('lowers marginal bracket via salary sacrifice and tax deductions, clamping floor safely', () => {
      // $140,000 (39%) - $6,000/yr sacrifice ($500/mo) = $134,000 -> 32%
      const loweredBySacrifice = makePartner({
        salary: 140_000,
        salarySacrificeAmount: 500,
        salarySacrificeFrequency: 'monthly'
      });
      expect(getHighestMarginalTaxRatePercent([loweredBySacrifice])).toBe(32);

      // $195,000 (47%) - $10,000 tax deductions = $185,000 -> 39%
      const loweredByDeductions = makePartner({
        salary: 195_000,
        taxDeductionsAnnual: 10_000
      });
      expect(getHighestMarginalTaxRatePercent([loweredByDeductions])).toBe(39);

      // Deductions exceeding salary clamp taxable to 0 -> default fallback 32%
      const wipedOut = makePartner({
        salary: 30_000,
        salarySacrificeAmount: 20_000,
        salarySacrificeFrequency: 'annual',
        taxDeductionsAnnual: 20_000
      });
      expect(getHighestMarginalTaxRatePercent([wipedOut])).toBe(32);
    });
  });
});
