import type { CalculatedScenarioEntry, HouseholdSnapshot } from '../../domain/types.ts';
import { formatMoney } from '../../utils/formatters.ts';

export interface ScenarioComparisonTableProps {
  baseline: HouseholdSnapshot;
  scenarios: CalculatedScenarioEntry[];
  activeScenarioId: string | null;
  onSelectScenario: (id: string) => void;
}

function formatSignedDelta(delta: number): string {
  const rounded = Math.round(delta);
  if (rounded === 0) return '$0';
  return `${rounded > 0 ? '+' : '−'}${formatMoney(Math.abs(rounded))}`;
}

/**
 * Side-by-side comparison matrix of Baseline vs. all saved What-If scenarios.
 * Horizontally scrollable inside its card container so mobile viewports never overflow.
 */
export function ScenarioComparisonTable({
  baseline,
  scenarios,
  activeScenarioId,
  onSelectScenario
}: ScenarioComparisonTableProps) {
  if (!scenarios || scenarios.length === 0) return null;

  return (
    <section
      className="scenario-compare-card"
      aria-label="Side-by-side scenario comparison"
    >
      <div className="scenario-compare-header">
        <h3 className="scenario-compare-title">Compare Scenarios Side-by-Side</h3>
        <span className="scenario-compare-count">
          Baseline + {scenarios.length} {scenarios.length === 1 ? 'scenario' : 'scenarios'}
        </span>
      </div>

      <div className="scenario-compare-scroll">
        <table className="scenario-compare-table">
          <thead>
            <tr>
              <th scope="col">Metric</th>
              <th scope="col">Normal Month</th>
              {scenarios.map((scen) => {
                const isActive = scen.id === activeScenarioId;
                return (
                  <th key={scen.id} scope="col" className={isActive ? 'active' : ''}>
                    <button
                      type="button"
                      className={`scenario-compare-col-btn ${isActive ? 'active' : ''}`}
                      aria-pressed={isActive}
                      title={scen.name}
                      onClick={() => onSelectScenario(scen.id)}
                    >
                      {scen.name}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Take-Home /mo</th>
              <td>{formatMoney(Math.round(baseline.combinedUsableMonthly))}</td>
              {scenarios.map((scen) => (
                <td key={scen.id} className={scen.id === activeScenarioId ? 'active' : ''}>
                  {formatMoney(Math.round(scen.result.combinedUsableMonthly))}
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">Expenses /mo</th>
              <td>{formatMoney(Math.round(baseline.totalExpensesMonthly))}</td>
              {scenarios.map((scen) => (
                <td key={scen.id} className={scen.id === activeScenarioId ? 'active' : ''}>
                  {formatMoney(Math.round(scen.result.totalExpensesMonthly))}
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">Net Surplus /mo</th>
              <td>{formatMoney(Math.round(baseline.netCashflowMonthly))}</td>
              {scenarios.map((scen) => {
                const delta = scen.deltas.netCashflowMonthly;
                const roundedDelta = Math.round(delta);
                const tone =
                  roundedDelta > 0 ? 'positive' : roundedDelta < 0 ? 'negative' : 'neutral';
                return (
                  <td key={scen.id} className={scen.id === activeScenarioId ? 'active' : ''}>
                    <span>{formatMoney(Math.round(scen.result.netCashflowMonthly))}</span>
                    <span className={`scenario-compare-delta ${tone}`}>
                      {formatSignedDelta(delta)}
                    </span>
                  </td>
                );
              })}
            </tr>
            <tr>
              <th scope="row">Super /mo</th>
              <td>{formatMoney(Math.round(baseline.totalSuperMonthly))}</td>
              {scenarios.map((scen) => {
                const superDelta = scen.deltas.totalSuperMonthly;
                const roundedSuperDelta = Math.round(superDelta);
                return (
                  <td key={scen.id} className={scen.id === activeScenarioId ? 'active' : ''}>
                    <span>{formatMoney(Math.round(scen.result.totalSuperMonthly))}</span>
                    {roundedSuperDelta !== 0 && (
                      <span
                        className={`scenario-compare-delta ${roundedSuperDelta > 0 ? 'positive' : 'negative'}`}
                      >
                        {formatSignedDelta(superDelta)}
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
