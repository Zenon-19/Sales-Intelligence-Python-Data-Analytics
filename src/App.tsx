import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  FolderGit2,
  Menu,
  ShieldCheck,
  TrendingUp,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EdaView } from './components/EdaView';
import { InsightsReportView } from './components/InsightsReportView';
import { PythonStudioView } from './components/PythonStudioView';
import { SqlWorkbenchView } from './components/SqlWorkbenchView';
import { generateSampleSalesDataset, SAMPLE_HEADERS } from './data/sampleDataset';
import type { CleaningOptions, DatasetSource, FilterState } from './types/analytics';
import { parseUploadedFile, rowsToCsvString, triggerFileDownload } from './utils/parser';
import {
  cleanDataset,
  computeEDA,
  computeKPIs,
  DEFAULT_CLEANING_OPTIONS,
  detectSchemaMapping,
  filterRows,
  formatCurrency,
  formatNumber,
  formatPercent,
  generateInsights,
  validateDataset,
} from './utils/pipeline';

type ViewTab = 'overview' | 'cleaning' | 'eda' | 'sql' | 'report' | 'python';

const INITIAL_FILTERS: FilterState = {
  year: 'all',
  region: 'all',
  category: 'all',
  search: '',
};

const NAV_ITEMS: { id: ViewTab; label: string; description: string; icon: typeof TrendingUp }[] = [
  { id: 'overview', label: 'Overview', description: 'KPIs & sales trends', icon: TrendingUp },
  { id: 'cleaning', label: 'Data Quality', description: 'Audit & cleaning', icon: ShieldCheck },
  { id: 'eda', label: 'EDA & Heatmap', description: 'Stats & correlations', icon: Activity },
  { id: 'sql', label: 'SQL Workbench', description: 'Live SQLite queries', icon: Database },
  { id: 'report', label: 'Insights Report', description: 'Export & brief', icon: FileText },
  { id: 'python', label: 'Python Studio', description: 'Steps 1–2 tracker', icon: FolderGit2 },
];

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [dataset, setDataset] = useState<DatasetSource>(() => ({
    name: 'sample_sales_2023_2025.csv',
    sourceType: 'sample',
    loadedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    headers: SAMPLE_HEADERS,
    rawRows: generateSampleSalesDataset(),
  }));
  const [activeTab, setActiveTab] = useState<ViewTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [cleaningOptions, setCleaningOptions] = useState<CleaningOptions>(DEFAULT_CLEANING_OPTIONS);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const mapping = useMemo(() => detectSchemaMapping(dataset.headers), [dataset.headers]);

  const qualityReport = useMemo(
    () => validateDataset(dataset.rawRows, dataset.headers, mapping),
    [dataset.rawRows, dataset.headers, mapping]
  );

  const cleaningResult = useMemo(
    () => cleanDataset(dataset.rawRows, dataset.headers, mapping, cleaningOptions),
    [dataset.rawRows, dataset.headers, mapping, cleaningOptions]
  );

  const availableYears = useMemo(
    () => Array.from(new Set(cleaningResult.cleanedRows.map((r) => String(r.year)))).sort(),
    [cleaningResult.cleanedRows]
  );
  const availableRegions = useMemo(
    () => Array.from(new Set(cleaningResult.cleanedRows.map((r) => r.region))).sort(),
    [cleaningResult.cleanedRows]
  );
  const availableCategories = useMemo(
    () => Array.from(new Set(cleaningResult.cleanedRows.map((r) => r.category))).sort(),
    [cleaningResult.cleanedRows]
  );

  const filteredRows = useMemo(
    () => filterRows(cleaningResult.cleanedRows, filters),
    [cleaningResult.cleanedRows, filters]
  );

  const kpis = useMemo(() => computeKPIs(filteredRows), [filteredRows]);
  const eda = useMemo(() => computeEDA(filteredRows), [filteredRows]);
  const insights = useMemo(
    () => generateInsights(kpis, eda, qualityReport, cleaningResult),
    [kpis, eda, qualityReport, cleaningResult]
  );

  async function handleFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const parsed = await parseUploadedFile(file);
      setDataset({
        name: file.name,
        sourceType: parsed.sourceType,
        loadedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        headers: parsed.headers,
        rawRows: parsed.rows,
        sheetNames: parsed.sheetNames,
        selectedSheet: parsed.selectedSheet,
      });
      setFilters(INITIAL_FILTERS);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to parse the selected file.');
    } finally {
      event.target.value = '';
    }
  }

  function handleExportCleanedCsv() {
    const headers = [
      'orderId',
      'orderDate',
      'year',
      'month',
      'quarter',
      'customer',
      'product',
      'category',
      'region',
      'quantity',
      'unitPrice',
      'discount',
      'revenue',
    ];
    const csv = rowsToCsvString(
      headers,
      filteredRows as unknown as Record<string, unknown>[]
    );
    triggerFileDownload(csv, 'cleaned_sales_data.csv', 'text/csv;charset=utf-8');
  }

  function handleExportRawCsv() {
    const csv = rowsToCsvString(
      dataset.headers,
      dataset.rawRows as unknown as Record<string, unknown>[]
    );
    triggerFileDownload(csv, 'raw_sales_data.csv', 'text/csv;charset=utf-8');
  }

  function selectTab(tab: ViewTab) {
    setActiveTab(tab);
    setSidebarOpen(false);
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];
  const hasActiveFilter =
    filters.year !== 'all' ||
    filters.region !== 'all' ||
    filters.category !== 'all' ||
    filters.search.trim() !== '';

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Editorial Left Sidebar */}
      <aside
        aria-label="Primary navigation"
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
              <BarChart3 className="h-4.5 w-4.5" />
            </div>
            <div>
              <span className="font-display block text-base font-semibold tracking-tight text-slate-900">
                LedgerLens
              </span>
              <span className="block text-[11px] text-slate-500">Sales Analytics Studio</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map(({ id, label, description, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => selectTab(id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-teal-300' : 'text-slate-400'}`} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{label}</p>
                  <p className={`truncate text-[11px] ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                    {description}
                  </p>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
            <div className="flex items-center gap-1.5 font-medium text-slate-900">
              <FileSpreadsheet className="h-3.5 w-3.5 text-teal-700" />
              <span className="truncate">{dataset.name}</span>
            </div>
            <dl className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
              <div>
                <dt className="text-slate-500">Raw rows</dt>
                <dd className="font-mono font-semibold tabular-nums text-slate-900">
                  {formatNumber(dataset.rawRows.length)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Clean rows</dt>
                <dd className="font-mono font-semibold tabular-nums text-slate-900">
                  {formatNumber(cleaningResult.cleanedRows.length)}
                </dd>
              </div>
              <div className="col-span-2 flex items-center justify-between border-t border-slate-200 pt-2">
                <dt className="text-slate-500">Health score</dt>
                <dd className="font-mono font-semibold tabular-nums text-teal-700">
                  {qualityReport.healthScore.toFixed(1)} / 100
                </dd>
              </div>
            </dl>
            <button
              type="button"
              onClick={handleExportRawCsv}
              className="mt-2.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 transition hover:bg-slate-100"
            >
              Download Raw CSV
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/90 bg-white/95 px-4 py-3.5 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <h1 className="font-display text-lg font-semibold tracking-tight text-slate-900">
                {activeNav.label}
              </h1>
              <p className="text-xs text-slate-500">
                {formatNumber(filteredRows.length)} active rows · loaded at {dataset.loadedAt}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.tsv,.xlsx,.xls"
              onChange={handleFileUpload}
              className="hidden"
              aria-label="Upload CSV or Excel sales file"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <Upload className="h-3.5 w-3.5" />
              Import File
            </button>
            <button
              type="button"
              onClick={handleExportCleanedCsv}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white transition hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              Export Clean CSV
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {uploadError && (
            <div
              role="alert"
              className="mb-5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}

          {/* Global Filter Bar (Overview, EDA, SQL, Report) */}
          {(activeTab === 'overview' || activeTab === 'eda' || activeTab === 'report') && (
            <section
              aria-label="Filters"
              className="no-print mb-6 grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-5"
            >
              <label className="flex flex-col gap-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">
                Year
                <select
                  value={filters.year}
                  onChange={(e) => setFilters((f) => ({ ...f, year: e.target.value }))}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-900"
                >
                  <option value="all">All Years</option>
                  {availableYears.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">
                Region
                <select
                  value={filters.region}
                  onChange={(e) => setFilters((f) => ({ ...f, region: e.target.value }))}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-900"
                >
                  <option value="all">All Regions</option>
                  {availableRegions.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">
                Category
                <select
                  value={filters.category}
                  onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-900"
                >
                  <option value="all">All Categories</option>
                  {availableCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">
                Search
                <input
                  type="text"
                  value={filters.search}
                  onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                  placeholder="Customer, product, order…"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-900"
                />
              </label>

              <div className="flex items-end">
                <button
                  type="button"
                  disabled={!hasActiveFilter}
                  onClick={() => setFilters(INITIAL_FILTERS)}
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Reset Filters
                </button>
              </div>
            </section>
          )}

          {activeTab === 'overview' && (
            <div className="space-y-6">
              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Total Revenue
                  </p>
                  <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-slate-900">
                    {formatCurrency(kpis.totalRevenue)}
                  </p>
                  <p className="mt-1 text-xs text-teal-700">
                    YoY growth: {formatPercent(kpis.latestYoyGrowth, true)}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Total Orders
                  </p>
                  <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-slate-900">
                    {formatNumber(kpis.totalOrders)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Units sold: {formatNumber(kpis.totalUnits)}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Average Order Value
                  </p>
                  <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-slate-900">
                    {formatCurrency(kpis.averageOrderValue)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Avg discount: {formatPercent(kpis.avgDiscountPercent)}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Active Customers
                  </p>
                  <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-slate-900">
                    {formatNumber(kpis.totalCustomers)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Repeat rate: {formatPercent(kpis.repeatRatePercent)}
                  </p>
                </div>
              </section>

              <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs lg:col-span-2">
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Monthly Revenue Trend
                  </h2>
                  <p className="text-xs text-slate-500">
                    Revenue progression across {kpis.monthlyRevenue.length} active months
                  </p>
                  <div className="mt-4 h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={kpis.monthlyRevenue}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                        <YAxis
                          tickFormatter={(v) => formatCurrency(Number(v), true)}
                          tick={{ fontSize: 11, fill: '#64748b' }}
                        />
                        <Tooltip formatter={(v) => formatCurrency(Number(v))} />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          stroke="#0f766e"
                          fill="#ccfbf1"
                          fillOpacity={0.65}
                          strokeWidth={2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Revenue by Category
                  </h2>
                  <div className="mt-4 h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={kpis.categoryPerformance}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                        <YAxis
                          tickFormatter={(v) => formatCurrency(Number(v), true)}
                          tick={{ fontSize: 11, fill: '#64748b' }}
                        />
                        <Tooltip formatter={(v) => formatCurrency(Number(v))} />
                        <Bar dataKey="revenue" fill="#0f172a" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Revenue by Region
                  </h2>
                  <div className="mt-4 h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={kpis.regionalPerformance}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                        <YAxis
                          tickFormatter={(v) => formatCurrency(Number(v), true)}
                          tick={{ fontSize: 11, fill: '#64748b' }}
                        />
                        <Tooltip formatter={(v) => formatCurrency(Number(v))} />
                        <Bar dataKey="revenue" fill="#0f766e" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </section>

              <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Top Products by Revenue
                  </h2>
                  <div className="mt-4 h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={kpis.productPerformance.slice(0, 8)}
                        layout="vertical"
                        margin={{ left: 16, right: 16 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                        <XAxis
                          type="number"
                          tickFormatter={(v) => formatCurrency(Number(v), true)}
                          tick={{ fontSize: 11, fill: '#64748b' }}
                        />
                        <YAxis
                          type="category"
                          dataKey="name"
                          width={145}
                          tick={{ fontSize: 11, fill: '#334155' }}
                        />
                        <Tooltip formatter={(v) => formatCurrency(Number(v))} />
                        <Bar dataKey="revenue" fill="#334155" radius={[0, 6, 6, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                  <div className="mb-4 flex items-center gap-2">
                    <Users className="h-4 w-4 text-slate-500" />
                    <h2 className="font-display text-base font-semibold text-slate-900">
                      Top 10 Customers
                    </h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                        <tr>
                          <th className="py-2 pr-3">Customer</th>
                          <th className="px-2 py-2 text-right">Orders</th>
                          <th className="px-2 py-2 text-right">Share</th>
                          <th className="py-2 pl-2 text-right">Revenue</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {kpis.topCustomers.slice(0, 10).map((c) => (
                          <tr key={c.customer} className="hover:bg-slate-50/70">
                            <td className="py-2 pr-3 font-medium text-slate-800">{c.customer}</td>
                            <td className="px-2 py-2 text-right tabular-nums text-slate-600">
                              {c.orders}
                            </td>
                            <td className="px-2 py-2 text-right tabular-nums text-slate-500">
                              {c.sharePercent.toFixed(1)}%
                            </td>
                            <td className="py-2 pl-2 text-right font-medium tabular-nums text-slate-900">
                              {formatCurrency(c.revenue)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            </div>
          )}

          {activeTab === 'cleaning' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs lg:col-span-1">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Cleaning Controls
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Raw data stays untouched. Adjust strategies to inspect live impact.
                </p>
                <div className="mt-5 space-y-4 text-sm">
                  <label className="flex items-center justify-between gap-2">
                    <span>Trim &amp; standardize casing</span>
                    <input
                      type="checkbox"
                      checked={cleaningOptions.trimAndStandardize}
                      onChange={(e) =>
                        setCleaningOptions((o) => ({
                          ...o,
                          trimAndStandardize: e.target.checked,
                        }))
                      }
                    />
                  </label>

                  <label className="flex items-center justify-between gap-2">
                    <span>Recalculate revenue</span>
                    <input
                      type="checkbox"
                      checked={cleaningOptions.recalculateRevenue}
                      onChange={(e) =>
                        setCleaningOptions((o) => ({
                          ...o,
                          recalculateRevenue: e.target.checked,
                        }))
                      }
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
                    Duplicate strategy
                    <select
                      value={cleaningOptions.duplicateStrategy}
                      onChange={(e) =>
                        setCleaningOptions((o) => ({
                          ...o,
                          duplicateStrategy: e.target.value as CleaningOptions['duplicateStrategy'],
                        }))
                      }
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    >
                      <option value="exact">Drop exact duplicates</option>
                      <option value="order_product">Drop by order + product key</option>
                      <option value="none">Keep all duplicates</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
                    Missing numeric values
                    <select
                      value={cleaningOptions.missingNumeric}
                      onChange={(e) =>
                        setCleaningOptions((o) => ({
                          ...o,
                          missingNumeric: e.target.value as CleaningOptions['missingNumeric'],
                        }))
                      }
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    >
                      <option value="median">Impute median</option>
                      <option value="mean">Impute mean</option>
                      <option value="zero">Replace with 0</option>
                      <option value="drop">Drop row</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
                    Missing categories
                    <select
                      value={cleaningOptions.missingCategorical}
                      onChange={(e) =>
                        setCleaningOptions((o) => ({
                          ...o,
                          missingCategorical: e.target.value as CleaningOptions['missingCategorical'],
                        }))
                      }
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    >
                      <option value="unknown">Fill with Unknown</option>
                      <option value="mode">Fill with mode</option>
                      <option value="drop">Drop row</option>
                    </select>
                  </label>
                </div>
              </section>

              <section className="space-y-6 lg:col-span-2">
                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Detected Raw Data Issues ({qualityReport.issues.length})
                  </h2>
                  <div className="mt-4 space-y-2.5">
                    {qualityReport.issues.length === 0 ? (
                      <p className="text-sm text-slate-500">No data quality issues detected.</p>
                    ) : (
                      qualityReport.issues.map((issue) => (
                        <div
                          key={issue.id}
                          className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 p-3 text-sm"
                        >
                          <div>
                            <p className="font-medium text-slate-900">
                              {issue.column} — {issue.category}
                            </p>
                            <p className="text-xs text-slate-600">{issue.description}</p>
                          </div>
                          <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-slate-700">
                            {issue.count}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Cleaning Audit Log
                  </h2>
                  <ul className="mt-4 space-y-2 text-sm">
                    {cleaningResult.log.map((entry, idx) => (
                      <li
                        key={`${entry.step}-${idx}`}
                        className="flex items-start justify-between gap-4 rounded-xl bg-slate-50 p-3"
                      >
                        <div>
                          <p className="font-medium text-slate-900">{entry.step}</p>
                          <p className="text-xs text-slate-600">{entry.detail}</p>
                        </div>
                        <span className="shrink-0 font-mono text-xs font-medium tabular-nums text-slate-700">
                          {entry.affectedRows} rows
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            </div>
          )}

          {activeTab === 'eda' && <EdaView eda={eda} rowCount={filteredRows.length} />}

          {activeTab === 'sql' && <SqlWorkbenchView cleanedRows={cleaningResult.cleanedRows} />}

          {activeTab === 'report' && (
            <InsightsReportView
              datasetName={dataset.name}
              kpis={kpis}
              quality={qualityReport}
              cleaning={cleaningResult}
              insights={insights}
            />
          )}

          {activeTab === 'python' && <PythonStudioView />}
        </main>
      </div>
    </div>
  );
}
