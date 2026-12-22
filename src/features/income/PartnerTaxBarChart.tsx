import {
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend
} from 'recharts';
import { formatMoney } from '../../utils/formatters.ts';
import type { HouseholdCalculationResult } from '../../domain/types.ts';

interface BarTooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
}

interface CustomBarTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<BarTooltipPayloadItem>;
  label?: string | number;
}

function CustomBarTooltip({ active, payload, label }: CustomBarTooltipProps) {
  if (active && payload && payload.length) {
    return (
      <div className="custom-chart-tooltip">
        <div className="tooltip-cat-title">{label} Monthly Distribution</div>
        {payload.map((entry, idx) => (
          <div key={idx} className="tooltip-row" style={{ color: 'var(--text-slate)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <span
                className="legend-dot"
                style={{ backgroundColor: entry.color || 'var(--primary)' }}
                aria-hidden="true"
              />
              {entry.name}:
            </span>
            <strong style={{ color: 'var(--text-main)' }}>
              {formatMoney(entry.value ?? 0)} /mo
            </strong>
          </div>
        ))}
      </div>
    );
  }
  return null;
}

export interface PartnerTaxBarChartProps {
  calculatedData: HouseholdCalculationResult;
}

export function PartnerTaxBarChart({ calculatedData }: PartnerTaxBarChartProps) {
  const p1 = calculatedData?.baseline?.p1;
  const p2 = calculatedData?.baseline?.p2;

  if (!p1 || !p2) return null;

  const data = [
    {
      name: p1.name || 'Partner 1',
      'Spendable Take-Home': Math.round(p1.spendableIncomeMonthly || 0),
      'ATO Tax & Medicare': Math.round(p1.totalTaxMonthly || 0),
      'Super Guarantee': Math.round(p1.superMonthly || 0)
    },
    {
      name: p2.name || 'Partner 2',
      'Spendable Take-Home': Math.round(p2.spendableIncomeMonthly || 0),
      'ATO Tax & Medicare': Math.round(p2.totalTaxMonthly || 0),
      'Super Guarantee': Math.round(p2.superMonthly || 0)
    }
  ];

  return (
    <div
      className="partner-bar-chart-card"
      aria-label="Partner Income & Tax Distribution Comparison"
    >
      <h3 className="chart-card-title">Partner Income &amp; Tax Distribution Comparison</h3>
      <div style={{ width: '100%', height: 260 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 15, right: 15, left: -10, bottom: 5 }}>
            <CartesianGrid stroke="var(--border-color)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="name"
              stroke="var(--text-secondary)"
              tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
              axisLine={{ stroke: 'var(--border-input)' }}
              tickLine={false}
            />
            <YAxis
              stroke="var(--text-secondary)"
              tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) =>
                Math.abs(v) >= 1000 ? `$${Math.round(v / 1000)}k` : `$${v}`
              }
            />
            <Tooltip content={<CustomBarTooltip />} />
            <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px', color: 'var(--text-slate)' }} />
            <Bar dataKey="Spendable Take-Home" stackId="a" fill="var(--primary)" radius={[0, 0, 0, 0]} />
            <Bar dataKey="ATO Tax & Medicare" stackId="a" fill="#C2653A" radius={[0, 0, 0, 0]} />
            <Bar dataKey="Super Guarantee" stackId="a" fill="#7AA698" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
