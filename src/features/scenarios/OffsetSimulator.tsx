import { useState, useMemo } from 'react';
import { Landmark, Plus } from 'lucide-react';
import { GENERAL_INFO_DISCLAIMER } from '../../config/atoTaxConfig.ts';
import {
  EXTRA_REPAYMENT_PRESETS,
  OFFSET_BALANCE_PRESETS,
  calculateOffsetImpact,
  getHighestMarginalTaxRatePercent
} from '../../domain/offsetCalculator.ts';
import type { Partner } from '../../domain/types.ts';
import { formatMoney } from '../../utils/formatters.ts';

export interface ApplyOffsetExtraPayload {
  name: string;
  extraMonthlyRepayment: number;
  offsetBalance: number;
  interestSaved: number;
}

export interface OffsetSimulatorProps {
  partners: Partner[];
  baselineNetCashflowMonthly: number;
  savingsTargetMonthly: number;
  onApplyExtraRepayment: (payload: ApplyOffsetExtraPayload) => void;
}

function parseFiniteNonNegative(rawValue: string, fallback: number, max: number): number {
  const num = Number(rawValue);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(0, num));
}

function formatTimeSaved(years: number, months: number): string {
  if (years <= 0 && months <= 0) return '0 mos';
  const parts: string[] = [];
  if (years > 0) parts.push(`${years} ${years === 1 ? 'yr' : 'yrs'}`);
  if (months > 0) parts.push(`${months} ${months === 1 ? 'mo' : 'mos'}`);
  return parts.join(' ');
}

/**
 * Interactive Australian 100% Offset Account & Extra Repayment Simulator inside What-If Scenarios.
 */
export function OffsetSimulator({
  partners,
  baselineNetCashflowMonthly,
  savingsTargetMonthly,
  onApplyExtraRepayment
}: OffsetSimulatorProps) {
  const [loanBalance, setLoanBalance] = useState(650_000);
  const [interestRatePercent, setInterestRatePercent] = useState(6.25);
  const [remainingYears, setRemainingYears] = useState(25);
  const [offsetBalance, setOffsetBalance] = useState(50_000);
  const [extraMonthlyRepayment, setExtraMonthlyRepayment] = useState(500);

  const marginalTaxRatePercent = useMemo(
    () => getHighestMarginalTaxRatePercent(partners),
    [partners]
  );

  const result = useMemo(
    () =>
      calculateOffsetImpact({
        loanBalance,
        interestRatePercent,
        remainingYears,
        offsetBalance,
        extraMonthlyRepayment,
        marginalTaxRatePercent
      }),
    [
      loanBalance,
      interestRatePercent,
      remainingYears,
      offsetBalance,
      extraMonthlyRepayment,
      marginalTaxRatePercent
    ]
  );

  const postExtraBuffer = Math.round(
    baselineNetCashflowMonthly - result.extraMonthlyRepayment - savingsTargetMonthly
  );

  return (
    <section
      className="mortgage-stress-card"
      aria-label="Offset Account and Redraw Simulator"
    >
      <div className="mortgage-stress-header">
        <div className="mortgage-title-group">
          <Landmark size={16} className="text-primary inline-icon" aria-hidden="true" />
          <div>
            <h3 className="mortgage-stress-title">Offset Account &amp; Redraw Simulator</h3>
            <p className="mortgage-stress-subtitle">
              See how an Australian 100% offset account and extra monthly repayments cut lifetime
              interest and years off your mortgage.
            </p>
          </div>
        </div>
        <span className="mortgage-rate-pill">
          {formatTimeSaved(result.yearsSaved, result.remainingMonthsSaved)} saved
        </span>
      </div>

      {/* Loan Parameters */}
      <div className="mortgage-inputs-grid">
        <label className="mortgage-field">
          <span className="mortgage-field-label">Loan Balance</span>
          <div className="mortgage-input-wrap">
            <span className="mortgage-input-prefix" aria-hidden="true">
              $
            </span>
            <input
              type="number"
              min="0"
              max="100000000"
              step="10000"
              aria-label="Offset loan balance"
              className="mortgage-number-input has-prefix"
              value={loanBalance}
              onChange={(e) =>
                setLoanBalance(parseFiniteNonNegative(e.target.value, 0, 100_000_000))
              }
            />
          </div>
        </label>

        <label className="mortgage-field">
          <span className="mortgage-field-label">Interest Rate</span>
          <div className="mortgage-input-wrap">
            <input
              type="number"
              min="0"
              max="30"
              step="0.05"
              aria-label="Offset interest rate percent"
              className="mortgage-number-input has-suffix"
              value={interestRatePercent}
              onChange={(e) =>
                setInterestRatePercent(parseFiniteNonNegative(e.target.value, 0, 30))
              }
            />
            <span className="mortgage-input-suffix" aria-hidden="true">
              % p.a.
            </span>
          </div>
        </label>

        <label className="mortgage-field">
          <span className="mortgage-field-label">Remaining Term</span>
          <div className="mortgage-input-wrap">
            <input
              type="number"
              min="1"
              max="50"
              step="1"
              aria-label="Offset remaining loan term years"
              className="mortgage-number-input has-suffix"
              value={remainingYears}
              onChange={(e) =>
                setRemainingYears(Math.max(1, parseFiniteNonNegative(e.target.value, 1, 50)))
              }
            />
            <span className="mortgage-input-suffix" aria-hidden="true">
              yrs
            </span>
          </div>
        </label>
      </div>

      {/* Offset Balance & Extra Repayment Controls */}
      <div className="mortgage-inputs-grid">
        <label className="mortgage-field">
          <span className="mortgage-field-label">Offset / Redraw Balance</span>
          <div className="mortgage-input-wrap">
            <span className="mortgage-input-prefix" aria-hidden="true">
              $
            </span>
            <input
              type="number"
              min="0"
              max="100000000"
              step="5000"
              aria-label="Offset account balance"
              className="mortgage-number-input has-prefix"
              value={offsetBalance}
              onChange={(e) =>
                setOffsetBalance(parseFiniteNonNegative(e.target.value, 0, 100_000_000))
              }
            />
          </div>
        </label>

        <label className="mortgage-field">
          <span className="mortgage-field-label">Extra Repayment /mo</span>
          <div className="mortgage-input-wrap">
            <span className="mortgage-input-prefix" aria-hidden="true">
              $
            </span>
            <input
              type="number"
              min="0"
              max="1000000"
              step="50"
              aria-label="Extra monthly mortgage repayment"
              className="mortgage-number-input has-prefix"
              value={extraMonthlyRepayment}
              onChange={(e) =>
                setExtraMonthlyRepayment(parseFiniteNonNegative(e.target.value, 0, 1_000_000))
              }
            />
          </div>
        </label>
      </div>

      {/* Quick Presets */}
      <div className="mortgage-hike-controls">
        <div className="mortgage-hike-chips" role="group" aria-label="Offset balance presets">
          {OFFSET_BALANCE_PRESETS.map((preset) => {
            const isActive = offsetBalance === preset;
            return (
              <button
                key={preset}
                type="button"
                className={`mortgage-hike-chip ${isActive ? 'active' : ''}`}
                aria-pressed={isActive}
                onClick={() => setOffsetBalance(preset)}
              >
                ${Math.round(preset / 1000)}k offset
              </button>
            );
          })}
        </div>

        <div className="mortgage-hike-chips" role="group" aria-label="Extra repayment presets">
          {EXTRA_REPAYMENT_PRESETS.map((extra) => {
            const isActive = extraMonthlyRepayment === extra;
            return (
              <button
                key={extra}
                type="button"
                className={`mortgage-hike-chip ${isActive ? 'active' : ''}`}
                aria-pressed={isActive}
                onClick={() => setExtraMonthlyRepayment(extra)}
              >
                {extra === 0 ? '$0 extra' : `+$${extra.toLocaleString('en-AU')}/mo`}
              </button>
            );
          })}
        </div>
      </div>

      {/* Impact Metrics */}
      <div className="mortgage-metrics-grid">
        <div className="mortgage-metric-box">
          <span className="mortgage-metric-label">Total Interest Saved</span>
          <span className="mortgage-metric-value text-surplus">
            {formatMoney(Math.round(result.interestSaved))}
          </span>
        </div>

        <div className="mortgage-metric-box">
          <span className="mortgage-metric-label">Time Shaved Off</span>
          <span className="mortgage-metric-value">
            {formatTimeSaved(result.yearsSaved, result.remainingMonthsSaved)}
          </span>
        </div>

        <div className="mortgage-metric-box">
          <span className="mortgage-metric-label">Year-1 Interest Saved</span>
          <span className="mortgage-metric-value">
            {formatMoney(Math.round(result.year1InterestSaved))}/yr
          </span>
        </div>

        <div className="mortgage-metric-box">
          <span className="mortgage-metric-label">
            Equiv. Taxable Savings ({result.marginalTaxRatePercent}% tax)
          </span>
          <span className="mortgage-metric-value text-primary">
            {result.equivalentPreTaxSavingsRatePercent.toFixed(2)}% p.a.
          </span>
        </div>
      </div>

      {/* Action Footer */}
      <div
        className={`mortgage-buffer-banner ${
          result.extraMonthlyRepayment === 0 || postExtraBuffer >= 0
            ? 'mortgage-buffer-ok'
            : 'mortgage-buffer-shortfall'
        }`}
      >
        <span>
          {result.extraMonthlyRepayment > 0
            ? postExtraBuffer >= 0
              ? `Monthly buffer after +${formatMoney(result.extraMonthlyRepayment)}/mo extra: +${formatMoney(postExtraBuffer)}/mo above savings goal.`
              : `Shortfall after +${formatMoney(result.extraMonthlyRepayment)}/mo extra: ${formatMoney(Math.abs(postExtraBuffer))}/mo below savings goal.`
            : `Baseline repayment: ${formatMoney(Math.round(result.baselineMonthlyRepayment))}/mo (offset cuts interest without raising monthly outflow).`}
        </span>
      </div>

      <button
        type="button"
        className="btn btn-primary mortgage-apply-btn"
        disabled={Math.round(result.extraMonthlyRepayment) <= 0}
        onClick={() =>
          onApplyExtraRepayment({
            name: `Offset +$${Math.round(result.extraMonthlyRepayment)}/mo Extra`,
            extraMonthlyRepayment: result.extraMonthlyRepayment,
            offsetBalance: result.effectiveOffsetBalance,
            interestSaved: Math.round(result.interestSaved)
          })
        }
      >
        <Plus size={14} aria-hidden="true" />
        <span>Apply Extra Repayment as What-If</span>
      </button>

      <p className="compliance-estimate-note" role="note">
        {GENERAL_INFO_DISCLAIMER}
      </p>
    </section>
  );
}
