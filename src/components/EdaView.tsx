import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { EDAResult } from '../types/analytics';
import { formatNumber } from '../utils/pipeline';

interface EdaViewProps {
  eda: EDAResult;
  rowCount: number;
}

function getCorrelationColor(value: number): { bg: string; text: string } {
  if (value >= 0.75) return { bg: '#0f172a', text: '#ffffff' };
  if (value >= 0.45) return { bg: '#334155', text: '#ffffff' };
  if (value >= 0.15) return { bg: '#cbd5e1', text: '#0f172a' };
  if (value > -0.15) return { bg: '#f8fafc', text: '#334155' };
  if (value > -0.45) return { bg: '#fde68a', text: '#78350f' };
  return { bg: '#d97706', text: '#ffffff' };
}

export function EdaView({ eda, rowCount }: EdaViewProps) {
  const [selectedHist, setSelectedHist] = useState<'revenue' | 'quantity' | 'unitPrice' | 'discount'>('revenue');

  const histogramOptions: { key: 'revenue' | 'quantity' | 'unitPrice' | 'discount'; label: string }[] = [
    { key: 'revenue', label: 'Revenue' },
    { key: 'quantity', label: 'Quantity' },
    { key: 'unitPrice', label: 'Unit Price' },
    { key: 'discount', label: 'Discount %' },
  ];

  const activeHistogram = eda.histograms[selectedHist] ?? [];

  return (
    <div className="space-y-6">
      {/* Numeric Summary Statistics */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Descriptive Statistics
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Distribution summary across {formatNumber(rowCount)} cleaned sales line items (mirrors Pandas <code className="font-mono">df.describe()</code>).
            </p>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-2.5 pl-3 pr-4">Metric</th>
                <th className="px-3 py-2.5 text-right">Count</th>
                <th className="px-3 py-2.5 text-right">Mean</th>
                <th className="px-3 py-2.5 text-right">Median</th>
                <th className="px-3 py-2.5 text-right">Std Dev</th>
                <th className="px-3 py-2.5 text-right">Min</th>
                <th className="px-3 py-2.5 text-right">Q1 (25%)</th>
                <th className="px-3 py-2.5 text-right">Q3 (75%)</th>
                <th className="px-3 py-2.5 text-right">Max</th>
                <th className="py-2.5 pl-3 pr-3 text-right">Skew</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {eda.numericStats.map((stat) => (
                <tr key={stat.column} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pl-3 pr-4 font-medium text-slate-900">{stat.label}</td>
                  <td className="px-3 py-2.5 text-right text-slate-600">{formatNumber(stat.count)}</td>
                  <td className="px-3 py-2.5 text-right text-slate-900">{formatNumber(stat.mean)}</td>
                  <td className="px-3 py-2.5 text-right text-slate-700">{formatNumber(stat.median)}</td>
                  <td className="px-3 py-2.5 text-right text-slate-600">{formatNumber(stat.std)}</td>
                  <td className="px-3 py-2.5 text-right text-slate-600">{formatNumber(stat.min)}</td>
                  <td className="px-3 py-2.5 text-right text-slate-600">{formatNumber(stat.q1)}</td>
                  <td className="px-3 py-2.5 text-right text-slate-600">{formatNumber(stat.q3)}</td>
                  <td className="px-3 py-2.5 text-right text-slate-900">{formatNumber(stat.max)}</td>
                  <td className="py-2.5 pl-3 pr-3 text-right font-mono text-xs text-slate-700">
                    {stat.skewness.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Pearson Correlation Heatmap */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Pearson Correlation Heatmap
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Measures linear relationships from -1.00 (inverse) to +1.00 (positive).
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-separate border-spacing-1 text-center text-xs">
              <thead>
                <tr>
                  <th className="p-2" />
                  {eda.correlation.labels.map((label) => (
                    <th key={label} className="p-1.5 font-medium text-slate-600">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {eda.correlation.labels.map((rowLabel, i) => (
                  <tr key={rowLabel}>
                    <th className="whitespace-nowrap pr-2 text-right font-medium text-slate-700">
                      {rowLabel}
                    </th>
                    {eda.correlation.matrix[i].map((val, j) => {
                      const style = getCorrelationColor(val);
                      return (
                        <td
                          key={`${rowLabel}-${eda.correlation.labels[j]}`}
                          title={`${rowLabel} vs ${eda.correlation.labels[j]}: r = ${val.toFixed(3)}`}
                          style={{ backgroundColor: style.bg, color: style.text }}
                          className="rounded-lg px-2 py-3.5 font-mono text-xs font-semibold tabular-nums transition-transform hover:scale-[1.03]"
                        >
                          {val.toFixed(2)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
            <span>Negative (-1.0)</span>
            <div className="flex items-center gap-1">
              {['#d97706', '#fde68a', '#f8fafc', '#cbd5e1', '#334155', '#0f172a'].map((hex) => (
                <span
                  key={hex}
                  style={{ backgroundColor: hex }}
                  className="inline-block h-3 w-7 rounded-sm border border-slate-200"
                />
              ))}
            </div>
            <span>Positive (+1.0)</span>
          </div>
        </section>

        {/* Distribution Histogram */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Distribution Histogram
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Inspect skew, clusters, and long-tail behavior across numeric columns.
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              {histogramOptions.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setSelectedHist(opt.key)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                    selectedHist === opt.key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activeHistogram} margin={{ top: 8, right: 12, left: 6, bottom: 26 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="range"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  angle={-22}
                  textAnchor="end"
                  height={52}
                />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  formatter={(v) => [`${v} rows`, 'Frequency']}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" fill="#0f766e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Categorical Frequency Breakdowns */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {(
          [
            { key: 'category', title: 'Category Distribution' },
            { key: 'region', title: 'Regional Distribution' },
            { key: 'quarter', title: 'Quarterly Volume' },
          ] as const
        ).map(({ key, title }) => {
          const items = eda.categoricalCounts[key] ?? [];
          const displayed = key === 'quarter' ? items.slice(-6) : items;
          return (
            <div key={key} className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <h3 className="font-display text-sm font-semibold text-slate-900">{title}</h3>
              <ul className="mt-4 space-y-3">
                {displayed.map((item) => (
                  <li key={item.name}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">{item.name}</span>
                      <span className="tabular-nums text-slate-500">
                        {formatNumber(item.count)} ({item.sharePercent.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        style={{ width: `${Math.min(100, Math.max(2, item.sharePercent))}%` }}
                        className="h-full rounded-full bg-slate-800"
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>
    </div>
  );
}
