export type RawRow = Record<string, string | number | boolean | null | undefined>;

export interface SchemaMapping {
  orderId: string;
  orderDate: string;
  customer: string;
  product: string;
  category: string;
  region: string;
  quantity: string;
  unitPrice: string;
  discount: string;
  revenue: string; // Optional existing revenue column
}

export type SchemaFieldKey = keyof SchemaMapping;

export interface CleanRecord {
  rowIndex: number;
  orderId: string;
  orderDate: string; // ISO YYYY-MM-DD
  year: number;
  month: string; // YYYY-MM
  quarter: string; // YYYY-Q1
  customer: string;
  product: string;
  category: string;
  region: string;
  quantity: number;
  unitPrice: number;
  discount: number; // 0 to 1
  revenue: number;
}

export type MissingNumericStrategy = 'median' | 'mean' | 'zero' | 'drop';
export type MissingCategoricalStrategy = 'mode' | 'unknown' | 'drop';
export type DuplicateStrategy = 'exact' | 'order_product' | 'none';
export type InvalidNumericStrategy = 'drop' | 'abs_clamp';

export interface CleaningOptions {
  trimAndStandardize: boolean;
  duplicateStrategy: DuplicateStrategy;
  missingNumeric: MissingNumericStrategy;
  missingCategorical: MissingCategoricalStrategy;
  invalidDates: 'drop' | 'skip';
  invalidNumeric: InvalidNumericStrategy;
  recalculateRevenue: boolean;
}

export interface ValidationIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  category: 'missing' | 'duplicate' | 'format' | 'range' | 'consistency';
  column: string;
  count: number;
  description: string;
  sampleValues?: string[];
}

export interface ColumnProfile {
  name: string;
  inferredType: 'numeric' | 'date' | 'text' | 'empty';
  nonNullCount: number;
  nullCount: number;
  nullPercent: number;
  uniqueCount: number;
  sampleValues: string[];
}

export interface DataQualityReport {
  totalRows: number;
  totalColumns: number;
  exactDuplicateCount: number;
  keyDuplicateCount: number;
  totalMissingCells: number;
  missingPercent: number;
  invalidDateCount: number;
  negativeValueCount: number;
  discountOutOfRangeCount: number;
  casingInconsistencyCount: number;
  healthScore: number; // 0-100 objective cell validity metric
  issues: ValidationIssue[];
  columns: ColumnProfile[];
}

export interface CleaningStepLog {
  step: string;
  affectedRows: number;
  detail: string;
}

export interface CleaningResult {
  cleanedRows: CleanRecord[];
  removedRows: number;
  exactDuplicatesRemoved: number;
  keyDuplicatesRemoved: number;
  missingImputed: number;
  missingDropped: number;
  invalidDatesDropped: number;
  invalidNumericHandled: number;
  standardizedCells: number;
  log: CleaningStepLog[];
}

export interface NumericSummaryStat {
  column: string;
  label: string;
  count: number;
  mean: number;
  median: number;
  std: number;
  min: number;
  q1: number;
  q3: number;
  max: number;
  skewness: number;
}

export interface CorrelationMatrix {
  labels: string[];
  keys: string[];
  matrix: number[][]; // matrix[i][j] = Pearson r between i and j
}

export interface HistogramBin {
  range: string;
  start: number;
  end: number;
  count: number;
}

export interface CategoryValueCount {
  name: string;
  count: number;
  sharePercent: number;
}

export interface EDAResult {
  numericStats: NumericSummaryStat[];
  correlation: CorrelationMatrix;
  histograms: Record<string, HistogramBin[]>;
  categoricalCounts: Record<string, CategoryValueCount[]>;
}

export interface MonthlyMetric {
  month: string;
  revenue: number;
  orders: number;
  units: number;
  aov: number;
  momGrowth: number | null;
}

export interface YearlyMetric {
  year: number;
  revenue: number;
  orders: number;
  units: number;
  aov: number;
  yoyGrowth: number | null;
}

export interface DimensionMetric {
  name: string;
  revenue: number;
  orders: number;
  units: number;
  aov: number;
  sharePercent: number;
  avgPrice?: number;
}

export interface CustomerMetric {
  customer: string;
  orders: number;
  units: number;
  revenue: number;
  aov: number;
  sharePercent: number;
  firstOrderDate: string;
  lastOrderDate: string;
  avgDiscount: number;
}

export interface KPIResult {
  totalRevenue: number;
  totalOrders: number;
  totalUnits: number;
  averageOrderValue: number;
  totalCustomers: number;
  repeatCustomers: number;
  repeatRatePercent: number;
  avgOrdersPerCustomer: number;
  avgDiscountPercent: number;
  latestMomGrowth: number | null;
  latestYoyGrowth: number | null;
  dateRange: { start: string; end: string };
  monthlyRevenue: MonthlyMetric[];
  yearlyRevenue: YearlyMetric[];
  categoryPerformance: DimensionMetric[];
  productPerformance: DimensionMetric[];
  regionalPerformance: DimensionMetric[];
  topCustomers: CustomerMetric[];
  allCustomers: CustomerMetric[];
  orderFrequencyBuckets: { label: string; customers: number; sharePercent: number }[];
  spendDistributionBuckets: { label: string; customers: number; revenue: number }[];
}

export interface BusinessInsight {
  id: string;
  title: string;
  category: 'Growth' | 'Concentration' | 'Regional' | 'Product' | 'Customer' | 'Data Quality';
  summary: string;
  evidence: string;
  action: string;
  tone: 'positive' | 'caution' | 'neutral';
}

export interface FilterState {
  year: string; // 'all' or '2024'
  region: string; // 'all' or region name
  category: string; // 'all' or category name
  search: string;
}

export type ActiveTab =
  | 'overview'
  | 'cleaning'
  | 'eda'
  | 'sql'
  | 'python'
  | 'report';

export interface DatasetSource {
  name: string;
  sourceType: 'sample' | 'csv' | 'excel';
  loadedAt: string;
  headers: string[];
  rawRows: RawRow[];
  sheetNames?: string[];
  selectedSheet?: string;
}

export interface SqlQueryResult {
  columns: string[];
  rows: (string | number | null)[][];
  rowCount: number;
  executionMs: number;
  error?: string;
}

export interface SqlPresetQuery {
  id: string;
  title: string;
  description: string;
  concept: string;
  sql: string;
}

export interface PythonModuleDoc {
  id: string;
  fileName: string;
  order: string;
  title: string;
  library: string;
  purpose: string;
  concepts: { term: string; explanation: string }[];
  code: string;
  expectedOutput: string;
  edgeCases: string[];
  validationTest: string;
}
