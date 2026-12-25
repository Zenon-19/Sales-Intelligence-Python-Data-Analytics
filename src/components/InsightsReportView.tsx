import { Download, Printer } from 'lucide-react';
import type {
  BusinessInsight,
  CleaningResult,
  DataQualityReport,
  KPIResult,
} from '../types/analytics';
import { triggerFileDownload } from '../utils/parser';
import { formatCurrency, formatNumber, formatPercent } from '../utils/pipeline';

interface InsightsReportViewProps {
  datasetName: string;
  kpis: KPIResult;
  quality: DataQualityReport;
  cleaning: CleaningResult;
  insights: BusinessInsight[];
}

export function InsightsReportView({
  datasetName,
  kpis,
  quality,
  cleaning,
  insights,
}: InsightsReportViewProps) {
  const topProduct = kpis.productPerformance[0];
  const knownCategories = kpis.categoryPerformance.filter(
    (c) => c.name.toLowerCase() !== 'unknown'
  );
  const weakestCategory =
    knownCategories.length > 0
      ? knownCategories[knownCategories.length - 1]
      : kpis.categoryPerformance[kpis.categoryPerformance.length - 1];
  const topRegion = kpis.regionalPerformance[0];
  const topCustomer = kpis.topCustomers[0];
  const top10Revenue = kpis.topCustomers
    .slice(0, 10)
    .reduce((sum, c) => sum + c.revenue, 0);
  const top10Share = kpis.totalRevenue > 0 ? (top10Revenue / kpis.totalRevenue) * 100 : 0;

  function buildMarkdownReport(): string {
    const lines: string[] = [
      `# Sales Intelligence — Executive Insights Report`,
      ``,
      `**Source Dataset:** \`${datasetName}\`  `,
      `**Date Coverage:** ${kpis.dateRange.start || 'N/A'} to ${kpis.dateRange.end || 'N/A'}  `,
      `**Data Quality Health Score:** ${quality.healthScore.toFixed(1)} / 100  `,
      `**Rows Analyzed:** ${cleaning.cleanedRows.length} cleaned (${cleaning.removedRows} removed from raw input)`,
      ``,
      `## Key Performance Indicators`,
      ``,
      `| Metric | Value |`,
      `| --- | ---: |`,
      `| Total Revenue | ${formatCurrency(kpis.totalRevenue)} |`,
      `| Total Orders | ${formatNumber(kpis.totalOrders)} |`,
      `| Total Units Sold | ${formatNumber(kpis.totalUnits)} |`,
      `| Average Order Value (AOV) | ${formatCurrency(kpis.averageOrderValue)} |`,
      `| Active Customers | ${formatNumber(kpis.totalCustomers)} |`,
      `| Repeat Customer Rate | ${formatPercent(kpis.repeatRatePercent)} |`,
      `| Latest YoY Growth | ${formatPercent(kpis.latestYoyGrowth, true)} |`,
      ``,
      `## Category Performance`,
      ``,
      `| Category | Revenue | Orders | Share |`,
      `| --- | ---: | ---: | ---: |`,
      ...kpis.categoryPerformance.map(
        (c) =>
          `| ${c.name} | ${formatCurrency(c.revenue)} | ${formatNumber(c.orders)} | ${c.sharePercent.toFixed(1)}% |`
      ),
      ``,
      `## Regional Performance`,
      ``,
      `| Region | Revenue | Orders | AOV | Share |`,
      `| --- | ---: | ---: | ---: | ---: |`,
      ...kpis.regionalPerformance.map(
        (r) =>
          `| ${r.name} | ${formatCurrency(r.revenue)} | ${formatNumber(r.orders)} | ${formatCurrency(r.aov)} | ${r.sharePercent.toFixed(1)}% |`
      ),
      ``,
      `## Top 10 Customers`,
      ``,
      `| Customer | Orders | Revenue | Share |`,
      `| --- | ---: | ---: | ---: |`,
      ...kpis.topCustomers
        .slice(0, 10)
        .map(
          (c) =>
            `| ${c.customer} | ${formatNumber(c.orders)} | ${formatCurrency(c.revenue)} | ${c.sharePercent.toFixed(1)}% |`
        ),
      ``,
      `## Evidence-Backed Insights & Recommendations`,
      ``,
      ...insights.flatMap((ins, i) => [
        `### ${i + 1}. ${ins.title} (${ins.category})`,
        `- **Finding:** ${ins.summary}`,
        `- **Evidence:** ${ins.evidence}`,
        `- **Recommended Action:** ${ins.action}`,
        ``,
      ]),
    ];
    return lines.join('\n');
  }

  function handleDownloadMarkdown() {
    triggerFileDownload(
      buildMarkdownReport(),
      'sales_intelligence_report.md',
      'text/markdown;charset=utf-8'
    );
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-5 py-4 shadow-xs">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Executive Business Insights Report
          </h2>
          <p className="text-xs text-slate-500">
            Every figure below is calculated directly from the currently filtered, cleaned dataset.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save PDF
          </button>
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export Markdown
          </button>
        </div>
      </div>

      <article className="mx-auto max-w-4xl space-y-8 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-10">
        <header className="border-b border-slate-200 pb-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-teal-700">
            Sales Intelligence Report
          </p>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Commercial Performance &amp; Strategic Brief
          </h1>
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-500">
            <span>Dataset: {datasetName}</span>
            <span>
              Coverage: {kpis.dateRange.start || 'N/A'} to {kpis.dateRange.end || 'N/A'}
            </span>
            <span>Data Health: {quality.healthScore.toFixed(1)}/100</span>
            <span>Analyzed rows: {formatNumber(cleaning.cleanedRows.length)}</span>
          </div>
        </header>

        <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-[11px] font-medium uppercase text-slate-500">Revenue</p>
            <p className="mt-1 font-display text-xl font-semibold tabular-nums text-slate-900">
              {formatCurrency(kpis.totalRevenue, true)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-[11px] font-medium uppercase text-slate-500">Orders</p>
            <p className="mt-1 font-display text-xl font-semibold tabular-nums text-slate-900">
              {formatNumber(kpis.totalOrders)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-[11px] font-medium uppercase text-slate-500">Avg Order</p>
            <p className="mt-1 font-display text-xl font-semibold tabular-nums text-slate-900">
              {formatCurrency(kpis.averageOrderValue)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-[11px] font-medium uppercase text-slate-500">Repeat Rate</p>
            <p className="mt-1 font-display text-xl font-semibold tabular-nums text-slate-900">
              {formatPercent(kpis.repeatRatePercent)}
            </p>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-4 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Top Product
            </p>
            <p className="mt-1 font-semibold text-slate-900">{topProduct?.name ?? '—'}</p>
            <p className="mt-0.5 text-xs text-slate-600">
              {topProduct
                ? `${formatCurrency(topProduct.revenue)} (${topProduct.sharePercent.toFixed(1)}% of total revenue)`
                : 'No data'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 p-4 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Smallest Category
            </p>
            <p className="mt-1 font-semibold text-slate-900">{weakestCategory?.name ?? '—'}</p>
            <p className="mt-0.5 text-xs text-slate-600">
              {weakestCategory
                ? `${formatCurrency(weakestCategory.revenue)} (${weakestCategory.sharePercent.toFixed(1)}% share)`
                : 'No data'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 p-4 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Leading Region
            </p>
            <p className="mt-1 font-semibold text-slate-900">{topRegion?.name ?? '—'}</p>
            <p className="mt-0.5 text-xs text-slate-600">
              {topRegion
                ? `${formatCurrency(topRegion.revenue)} across ${formatNumber(topRegion.orders)} orders`
                : 'No data'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 p-4 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Customer Concentration
            </p>
            <p className="mt-1 font-semibold text-slate-900">
              Top 10 accounts = {top10Share.toFixed(1)}%
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              {topCustomer
                ? `Largest: ${topCustomer.customer} (${formatCurrency(topCustomer.revenue)})`
                : 'No data'}
            </p>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Actionable Findings &amp; Recommendations
          </h2>
          <div className="space-y-3">
            {insights.map((ins, i) => (
              <div
                key={ins.id}
                className={`rounded-xl border p-4 ${
                  ins.tone === 'positive'
                    ? 'border-emerald-200 bg-emerald-50/40'
                    : ins.tone === 'caution'
                    ? 'border-amber-200 bg-amber-50/40'
                    : 'border-slate-200 bg-slate-50/60'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {i + 1}. {ins.title}
                  </h3>
                  <span className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    {ins.category}
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-slate-700">{ins.summary}</p>
                <p className="mt-1.5 font-mono text-xs text-slate-600">Evidence: {ins.evidence}</p>
                <p className="mt-2 text-xs font-medium text-slate-900">
                  Next action: {ins.action}
                </p>
              </div>
            ))}
          </div>
        </section>
      </article>
    </div>
  );
}
