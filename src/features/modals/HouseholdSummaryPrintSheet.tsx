import { useMemo } from 'react';
import { buildHouseholdSummaryReport } from '../../domain/summaryReport.ts';
import { formatMoney } from '../../utils/formatters.ts';
import type { AppState, HouseholdCalculationResult } from '../../domain/types.ts';

export interface HouseholdSummaryPrintSheetProps {
  appState: AppState;
  calculatedData: HouseholdCalculationResult;
}

/**
 * Dedicated 1-page A4 print/PDF summary sheet.
 * Hidden on screen via `.print-only-report` and shown cleanly inside `@media print`.
 */
export function HouseholdSummaryPrintSheet({
  appState,
  calculatedData
}: HouseholdSummaryPrintSheetProps) {
  const report = useMemo(
    () => buildHouseholdSummaryReport(appState, calculatedData),
    [appState, calculatedData]
  );

  return (
    <article className="print-only-report" aria-label="Printable Household Clarity Summary">
      <header className="print-report-header">
        <div>
          <h1 className="print-report-title">{report.title}</h1>
          <p className="print-report-subtitle">
            {report.householdNames} · {report.financialYearLabel} · Generated{' '}
            {report.generatedDateLabel}
          </p>
        </div>
        <div className="print-report-domain">projecttandem.app</div>
      </header>

      <section className="print-kpi-grid" aria-label="Monthly household snapshot">
        <div className="print-kpi-box">
          <div className="print-kpi-label">Combined Take-Home</div>
          <div className="print-kpi-value">{formatMoney(report.kpis.combinedUsableMonthly)}/mo</div>
        </div>
        <div className="print-kpi-box">
          <div className="print-kpi-label">Total Outgoings</div>
          <div className="print-kpi-value">{formatMoney(report.kpis.totalExpensesMonthly)}/mo</div>
        </div>
        <div className="print-kpi-box">
          <div className="print-kpi-label">Net Monthly Surplus</div>
          <div className="print-kpi-value">{formatMoney(report.kpis.netCashflowMonthly)}/mo</div>
        </div>
        <div className="print-kpi-box">
          <div className="print-kpi-label">Freedom After Savings</div>
          <div className="print-kpi-value">{formatMoney(report.kpis.freedomMonthly)}/mo</div>
        </div>
      </section>

      <section className="print-section">
        <h2 className="print-section-heading">Partner Income, Tax &amp; Super Breakdown</h2>
        <table className="print-table">
          <thead>
            <tr>
              <th>Partner</th>
              <th>Gross / yr</th>
              <th>Tax &amp; Levy / yr</th>
              <th>HELP / yr</th>
              <th>Super / yr</th>
              <th>Spendable / mo</th>
            </tr>
          </thead>
          <tbody>
            {report.partners.length === 0 ? (
              <tr>
                <td colSpan={6}>No partner income profiles entered.</td>
              </tr>
            ) : (
              report.partners.map((p, idx) => (
                <tr key={`${p.name}-${idx}`}>
                  <td>{p.name}</td>
                  <td>{formatMoney(p.grossAnnual)}</td>
                  <td>{formatMoney(p.taxAndLevyAnnual)}</td>
                  <td>{formatMoney(p.hecsAnnual)}</td>
                  <td>{formatMoney(p.superAnnual)}</td>
                  <td>{formatMoney(p.spendableMonthly)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      <section className="print-section">
        <h2 className="print-section-heading">
          Monthly Expense Breakdown (Fixed: {formatMoney(report.expenseSummary.fixedMonthly)} ·
          Flexible: {formatMoney(report.expenseSummary.flexibleMonthly)})
        </h2>
        <table className="print-table">
          <thead>
            <tr>
              <th>Category</th>
              <th>Items</th>
              <th>Monthly Total</th>
              <th>Share</th>
            </tr>
          </thead>
          <tbody>
            {report.expenseSummary.categories.length === 0 ? (
              <tr>
                <td colSpan={4}>No monthly expenses recorded.</td>
              </tr>
            ) : (
              report.expenseSummary.categories.map((cat) => (
                <tr key={cat.category}>
                  <td>{cat.category}</td>
                  <td>{cat.itemCount}</td>
                  <td>{formatMoney(cat.monthlyTotal)}</td>
                  <td>{cat.sharePercent}%</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      {report.activeScenario && (
        <section className="print-section">
          <h2 className="print-section-heading">Active What-If Scenario Comparison</h2>
          <div className="print-scenario-box">
            <strong>{report.activeScenario.name}</strong>: Projected net cashflow{' '}
            <strong>{formatMoney(report.activeScenario.scenarioNetMonthly)}/mo</strong> (
            {report.activeScenario.deltaMonthly >= 0 ? '+' : '−'}
            {formatMoney(Math.abs(report.activeScenario.deltaMonthly))}/mo vs baseline · Freedom
            after savings: {formatMoney(report.activeScenario.scenarioFreedomMonthly)}/mo).
          </div>
        </section>
      )}

      <footer className="print-report-footer">
        <p>{report.disclaimer}</p>
      </footer>
    </article>
  );
}
