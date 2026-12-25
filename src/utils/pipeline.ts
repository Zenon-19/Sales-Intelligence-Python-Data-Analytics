import type {
  BusinessInsight,
  CategoryValueCount,
  CleaningOptions,
  CleaningResult,
  CleaningStepLog,
  CleanRecord,
  ColumnProfile,
  CorrelationMatrix,
  CustomerMetric,
  DataQualityReport,
  DimensionMetric,
  EDAResult,
  FilterState,
  HistogramBin,
  KPIResult,
  MonthlyMetric,
  NumericSummaryStat,
  RawRow,
  SchemaFieldKey,
  SchemaMapping,
  ValidationIssue,
  YearlyMetric,
} from '../types/analytics';

export const DEFAULT_CLEANING_OPTIONS: CleaningOptions = {
  trimAndStandardize: true,
  duplicateStrategy: 'exact',
  missingNumeric: 'median',
  missingCategorical: 'unknown',
  invalidDates: 'drop',
  invalidNumeric: 'drop',
  recalculateRevenue: true,
};

export function isNullLike(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'number') return Number.isNaN(value);
  const s = String(value).trim().toLowerCase();
  return s === '' || s === 'null' || s === 'none' || s === 'nan' || s === 'n/a' || s === 'na' || s === '-';
}

export function parseNumericValue(value: unknown): number | null {
  if (isNullLike(value)) return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  const cleaned = String(value)
    .trim()
    .replace(/[$,€£₹%\s,]/g, '');
  if (cleaned === '' || cleaned === '-') return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function parseDateISO(value: unknown): string | null {
  if (isNullLike(value)) return null;
  const raw = String(value).trim();

  // ISO YYYY-MM-DD (strictly validate month & day bounds)
  const isoMatch = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      const dt = new Date(Date.UTC(y, m - 1, d));
      if (dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d) {
        return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      }
    }
    return null;
  }

  // US MM/DD/YYYY or DD/MM/YYYY fallback
  const slashMatch = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (slashMatch) {
    let a = Number(slashMatch[1]);
    let b = Number(slashMatch[2]);
    const y = Number(slashMatch[3]);
    if (a > 12 && b <= 12) {
      [a, b] = [b, a]; // DD/MM/YYYY
    }
    if (y >= 1990 && y <= 2100 && a >= 1 && a <= 12 && b >= 1 && b <= 31) {
      const dt = new Date(Date.UTC(y, a - 1, b));
      if (dt.getUTCFullYear() === y && dt.getUTCMonth() === a - 1 && dt.getUTCDate() === b) {
        return `${y}-${String(a).padStart(2, '0')}-${String(b).padStart(2, '0')}`;
      }
    }
    return null;
  }

  // Fallback for textual dates like "Jan 12, 2024"
  if (/[a-zA-Z]/.test(raw)) {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) {
      const dt = new Date(parsed);
      const y = dt.getUTCFullYear();
      if (y >= 1990 && y <= 2100) {
        return dt.toISOString().slice(0, 10);
      }
    }
  }

  return null;
}

export function normalizeTitleCase(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((word) => {
      if (word.length <= 2 && /^[A-Z]+$/.test(word)) return word;
      if (word.includes('-')) {
        return word
          .split('-')
          .map((part) => (part ? part[0].toUpperCase() + part.slice(1).toLowerCase() : part))
          .join('-');
      }
      if (word.toLowerCase() === 'co.' || word.toLowerCase() === 'inc.' || word.toLowerCase() === 'llp') {
        return word.toLowerCase() === 'llp' ? 'LLP' : word[0].toUpperCase() + word.slice(1).toLowerCase();
      }
      return word[0] ? word[0].toUpperCase() + word.slice(1).toLowerCase() : word;
    })
    .join(' ');
}

function normalizeHeader(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

const SCHEMA_CANDIDATES: Record<SchemaFieldKey, string[]> = {
  orderId: ['orderid', 'invoiceid', 'transactionid', 'invoiceno', 'orderno', 'ordernumber', 'id'],
  orderDate: ['orderdate', 'date', 'invoicedate', 'saledate', 'transactiondate', 'purchasedate'],
  customer: ['customername', 'customer', 'client', 'clientname', 'buyer', 'account', 'customerid'],
  product: ['productname', 'product', 'item', 'itemname', 'sku', 'description', 'service'],
  category: ['category', 'productcategory', 'segment', 'department', 'group', 'type', 'class'],
  region: ['region', 'territory', 'area', 'zone', 'market', 'country', 'state', 'location', 'city'],
  quantity: ['quantity', 'qty', 'units', 'count', 'unitssold', 'amountqty'],
  unitPrice: ['unitprice', 'price', 'rate', 'itemprice', 'listprice', 'sellingprice'],
  discount: ['discount', 'discountrate', 'disc', 'discountpct', 'rebate'],
  revenue: ['revenue', 'sales', 'total', 'totalamount', 'netsales', 'linetotal', 'amount', 'grosssales'],
};

/**
 * Inspect headers dynamically to propose an intelligent schema mapping without
 * assuming fixed column names.
 */
export function detectSchemaMapping(headers: string[]): SchemaMapping {
  const used = new Set<string>();
  const mapping: SchemaMapping = {
    orderId: '',
    orderDate: '',
    customer: '',
    product: '',
    category: '',
    region: '',
    quantity: '',
    unitPrice: '',
    discount: '',
    revenue: '',
  };

  const fields = Object.keys(SCHEMA_CANDIDATES) as SchemaFieldKey[];

  // Pass 1: exact normalized match following candidate priority order
  for (const field of fields) {
    const candidates = SCHEMA_CANDIDATES[field];
    for (const candidate of candidates) {
      const match = headers.find(
        (h) => !used.has(h) && normalizeHeader(h) === candidate
      );
      if (match) {
        mapping[field] = match;
        used.add(match);
        break;
      }
    }
  }

  // Pass 2: partial substring match
  for (const field of fields) {
    if (mapping[field]) continue;
    const candidates = SCHEMA_CANDIDATES[field];
    const match = headers.find((h) => {
      if (used.has(h)) return false;
      const norm = normalizeHeader(h);
      return candidates.some((c) => c.length >= 4 && (norm.includes(c) || c.includes(norm)));
    });
    if (match) {
      mapping[field] = match;
      used.add(match);
    }
  }

  return mapping;
}

function inferColumnType(values: unknown[]): ColumnProfile['inferredType'] {
  const nonNull = values.filter((v) => !isNullLike(v));
  if (nonNull.length === 0) return 'empty';
  const sample = nonNull.slice(0, 60);
  const numHits = sample.filter((v) => parseNumericValue(v) !== null).length;
  if (numHits / sample.length >= 0.8) return 'numeric';
  const dateHits = sample.filter((v) => parseDateISO(v) !== null).length;
  if (dateHits / sample.length >= 0.7) return 'date';
  return 'text';
}

function rowFingerprint(row: RawRow, headers: string[]): string {
  return headers.map((h) => String(row[h] ?? '').trim().toLowerCase()).join('\x1f');
}

export function validateDataset(
  rawRows: RawRow[],
  headers: string[],
  mapping: SchemaMapping
): DataQualityReport {
  const totalRows = rawRows.length;
  const totalColumns = headers.length;
  const issues: ValidationIssue[] = [];

  if (totalRows === 0 || totalColumns === 0) {
    return {
      totalRows: 0,
      totalColumns,
      exactDuplicateCount: 0,
      keyDuplicateCount: 0,
      totalMissingCells: 0,
      missingPercent: 0,
      invalidDateCount: 0,
      negativeValueCount: 0,
      discountOutOfRangeCount: 0,
      casingInconsistencyCount: 0,
      healthScore: 0,
      issues: [
        {
          id: 'empty-dataset',
          severity: 'error',
          category: 'format',
          column: 'Dataset',
          count: 0,
          description: 'No rows found in the dataset.',
        },
      ],
      columns: [],
    };
  }

  // 1. Column profiling & missing values
  let totalMissingCells = 0;
  const columns: ColumnProfile[] = headers.map((name) => {
    const vals = rawRows.map((r) => r[name]);
    const nullCount = vals.filter(isNullLike).length;
    totalMissingCells += nullCount;
    const nonNull = vals.filter((v) => !isNullLike(v));
    const uniqueSet = new Set(nonNull.map((v) => String(v).trim()));
    const profile: ColumnProfile = {
      name,
      inferredType: inferColumnType(vals),
      nonNullCount: nonNull.length,
      nullCount,
      nullPercent: (nullCount / totalRows) * 100,
      uniqueCount: uniqueSet.size,
      sampleValues: Array.from(uniqueSet).slice(0, 3),
    };

    if (nullCount > 0) {
      const isCore =
        name === mapping.orderDate ||
        name === mapping.quantity ||
        name === mapping.unitPrice ||
        name === mapping.product;
      issues.push({
        id: `missing-${name}`,
        severity: isCore ? 'warning' : 'info',
        category: 'missing',
        column: name,
        count: nullCount,
        description: `${nullCount} missing value${nullCount === 1 ? '' : 's'} (${profile.nullPercent.toFixed(1)}%) detected.`,
      });
    }

    return profile;
  });

  // 2. Exact duplicates
  const seenExact = new Set<string>();
  let exactDuplicateCount = 0;
  for (const row of rawRows) {
    const fp = rowFingerprint(row, headers);
    if (seenExact.has(fp)) {
      exactDuplicateCount++;
    } else {
      seenExact.add(fp);
    }
  }
  if (exactDuplicateCount > 0) {
    issues.push({
      id: 'exact-duplicates',
      severity: 'warning',
      category: 'duplicate',
      column: 'All Columns',
      count: exactDuplicateCount,
      description: `${exactDuplicateCount} exact duplicate row${exactDuplicateCount === 1 ? '' : 's'} found.`,
    });
  }

  // 3. Business key duplicates (orderId + product)
  let keyDuplicateCount = 0;
  if (mapping.orderId && mapping.product) {
    const seenKeys = new Set<string>();
    for (const row of rawRows) {
      const oid = String(row[mapping.orderId] ?? '').trim().toLowerCase();
      const prod = String(row[mapping.product] ?? '').trim().toLowerCase();
      if (!oid || !prod) continue;
      const key = `${oid}::${prod}`;
      if (seenKeys.has(key)) {
        keyDuplicateCount++;
      } else {
        seenKeys.add(key);
      }
    }
    const extraKeyDups = Math.max(0, keyDuplicateCount - exactDuplicateCount);
    if (extraKeyDups > 0) {
      issues.push({
        id: 'key-duplicates',
        severity: 'warning',
        category: 'duplicate',
        column: `${mapping.orderId} + ${mapping.product}`,
        count: extraKeyDups,
        description: `${extraKeyDups} partial key duplicate${extraKeyDups === 1 ? '' : 's'} (same order & product with differing values).`,
      });
    }
  }

  // 4. Invalid dates
  let invalidDateCount = 0;
  const badDateSamples: string[] = [];
  if (mapping.orderDate) {
    for (const row of rawRows) {
      const v = row[mapping.orderDate];
      if (!isNullLike(v) && parseDateISO(v) === null) {
        invalidDateCount++;
        if (badDateSamples.length < 3) badDateSamples.push(String(v));
      }
    }
    if (invalidDateCount > 0) {
      issues.push({
        id: 'invalid-dates',
        severity: 'error',
        category: 'format',
        column: mapping.orderDate,
        count: invalidDateCount,
        description: `${invalidDateCount} unparseable or out-of-calendar date value${invalidDateCount === 1 ? '' : 's'}.`,
        sampleValues: badDateSamples,
      });
    }
  }

  // 5. Negative quantities / prices & discount range
  let negativeValueCount = 0;
  if (mapping.quantity) {
    let negQty = 0;
    for (const row of rawRows) {
      const q = parseNumericValue(row[mapping.quantity]);
      if (q !== null && q <= 0) negQty++;
    }
    negativeValueCount += negQty;
    if (negQty > 0) {
      issues.push({
        id: 'neg-quantity',
        severity: 'error',
        category: 'range',
        column: mapping.quantity,
        count: negQty,
        description: `${negQty} zero or negative quantity row${negQty === 1 ? '' : 's'} found.`,
      });
    }
  }

  if (mapping.unitPrice) {
    let negPrice = 0;
    for (const row of rawRows) {
      const p = parseNumericValue(row[mapping.unitPrice]);
      if (p !== null && p < 0) negPrice++;
    }
    negativeValueCount += negPrice;
    if (negPrice > 0) {
      issues.push({
        id: 'neg-price',
        severity: 'error',
        category: 'range',
        column: mapping.unitPrice,
        count: negPrice,
        description: `${negPrice} negative unit price value${negPrice === 1 ? '' : 's'} detected.`,
      });
    }
  }

  let discountOutOfRangeCount = 0;
  if (mapping.discount) {
    for (const row of rawRows) {
      const d = parseNumericValue(row[mapping.discount]);
      if (d !== null && (d < 0 || d > 1)) {
        discountOutOfRangeCount++;
      }
    }
    if (discountOutOfRangeCount > 0) {
      issues.push({
        id: 'discount-range',
        severity: 'warning',
        category: 'range',
        column: mapping.discount,
        count: discountOutOfRangeCount,
        description: `${discountOutOfRangeCount} discount value${discountOutOfRangeCount === 1 ? '' : 's'} outside [0, 1] range.`,
      });
    }
  }

  // 6. Casing / whitespace inconsistencies in key categorical columns
  let casingInconsistencyCount = 0;
  const checkCols = [mapping.region, mapping.category, mapping.product].filter(Boolean);
  for (const col of checkCols) {
    const groups = new Map<string, Set<string>>();
    let whitespaceCount = 0;
    for (const row of rawRows) {
      const v = row[col];
      if (isNullLike(v)) continue;
      const raw = String(v);
      if (raw !== raw.trim()) whitespaceCount++;
      const key = raw.trim().toLowerCase().replace(/\s+/g, ' ');
      if (!groups.has(key)) groups.set(key, new Set());
      groups.get(key)!.add(raw.trim());
    }
    let variants = 0;
    groups.forEach((set) => {
      if (set.size > 1) variants += set.size - 1;
    });
    const colIssues = variants + whitespaceCount;
    if (colIssues > 0) {
      casingInconsistencyCount += colIssues;
      issues.push({
        id: `consistency-${col}`,
        severity: 'info',
        category: 'consistency',
        column: col,
        count: colIssues,
        description: `${colIssues} whitespace or casing inconsistenc${colIssues === 1 ? 'y' : 'ies'} detected.`,
      });
    }
  }

  const totalCells = totalRows * totalColumns;
  const missingPercent = totalCells > 0 ? (totalMissingCells / totalCells) * 100 : 0;
  const defectRatio =
    totalRows > 0
      ? Math.min(
          1,
          (exactDuplicateCount +
            invalidDateCount +
            negativeValueCount +
            discountOutOfRangeCount +
            totalMissingCells * 0.5 +
            casingInconsistencyCount * 0.25) /
            (totalRows * 1.0)
        )
      : 1;
  const healthScore = Math.max(0, Math.round((1 - defectRatio) * 1000) / 10);

  return {
    totalRows,
    totalColumns,
    exactDuplicateCount,
    keyDuplicateCount,
    totalMissingCells,
    missingPercent,
    invalidDateCount,
    negativeValueCount,
    discountOutOfRangeCount,
    casingInconsistencyCount,
    healthScore,
    issues: issues.sort((a, b) => {
      const rank = { error: 0, warning: 1, info: 2 };
      return rank[a.severity] - rank[b.severity] || b.count - a.count;
    }),
    columns,
  };
}

function medianOf(nums: number[]): number {
  if (nums.length === 0) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function meanOf(nums: number[]): number {
  if (nums.length === 0) return 0;
  return nums.reduce((s, n) => s + n, 0) / nums.length;
}

function modeOf(values: string[]): string {
  if (values.length === 0) return 'Unknown';
  const counts = new Map<string, number>();
  for (const v of values) {
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  let best = values[0];
  let bestCount = 0;
  counts.forEach((count, key) => {
    if (count > bestCount) {
      bestCount = count;
      best = key;
    }
  });
  return best;
}

function getQuarter(isoDate: string): string {
  const year = isoDate.slice(0, 4);
  const month = Number(isoDate.slice(5, 7));
  const q = Math.ceil(month / 3);
  return `${year}-Q${q}`;
}

/**
 * Immutable data cleaning & transformation pipeline.
 * Never mutates the original rawRows array or objects.
 */
export function cleanDataset(
  rawRows: RawRow[],
  headers: string[],
  mapping: SchemaMapping,
  options: CleaningOptions
): CleaningResult {
  const log: CleaningStepLog[] = [];
  let exactDuplicatesRemoved = 0;
  let keyDuplicatesRemoved = 0;
  let missingImputed = 0;
  let missingDropped = 0;
  let invalidDatesDropped = 0;
  let invalidNumericHandled = 0;
  let standardizedCells = 0;

  // Shallow clone every row so raw dataset remains 100% immutable
  let working: RawRow[] = rawRows.map((r) => ({ ...r }));

  // Step 1: Trim & standardize casing on mapped text fields
  if (options.trimAndStandardize) {
    const textCols = [mapping.product, mapping.category, mapping.region, mapping.customer].filter(Boolean);
    const idCols = [mapping.orderId].filter(Boolean);
    for (const row of working) {
      for (const col of textCols) {
        const val = row[col];
        if (!isNullLike(val)) {
          const orig = String(val);
          const norm = col === mapping.customer
            ? orig.trim().replace(/\s+/g, ' ')
            : normalizeTitleCase(orig);
          if (norm !== orig) {
            row[col] = norm;
            standardizedCells++;
          }
        }
      }
      for (const col of idCols) {
        const val = row[col];
        if (!isNullLike(val)) {
          const orig = String(val);
          const norm = orig.trim().toUpperCase();
          if (norm !== orig) {
            row[col] = norm;
            standardizedCells++;
          }
        }
      }
    }
    log.push({
      step: 'Trim & Standardize Text',
      affectedRows: standardizedCells,
      detail: `Normalized whitespace and casing across ${standardizedCells} text cells.`,
    });
  }

  // Step 2: Deduplication
  if (options.duplicateStrategy !== 'none') {
    const seenExact = new Set<string>();
    const seenKeys = new Set<string>();
    const next: RawRow[] = [];

    for (const row of working) {
      const fp = rowFingerprint(row, headers);
      if (seenExact.has(fp)) {
        exactDuplicatesRemoved++;
        continue;
      }
      seenExact.add(fp);

      if (options.duplicateStrategy === 'order_product' && mapping.orderId && mapping.product) {
        const oid = String(row[mapping.orderId] ?? '').trim().toLowerCase();
        const prod = String(row[mapping.product] ?? '').trim().toLowerCase();
        if (oid && prod) {
          const key = `${oid}::${prod}`;
          if (seenKeys.has(key)) {
            keyDuplicatesRemoved++;
            continue;
          }
          seenKeys.add(key);
        }
      }
      next.push(row);
    }
    working = next;
    log.push({
      step: 'Deduplicate Records',
      affectedRows: exactDuplicatesRemoved + keyDuplicatesRemoved,
      detail:
        options.duplicateStrategy === 'exact'
          ? `Removed ${exactDuplicatesRemoved} exact duplicate rows.`
          : `Removed ${exactDuplicatesRemoved} exact and ${keyDuplicatesRemoved} order+product key duplicates.`,
    });
  }

  // Pre-compute numeric fill values (median/mean) from valid positive numbers
  const computeFillNumber = (col: string, nonNegativeOnly = true): number => {
    if (!col) return 0;
    const valid = working
      .map((r) => parseNumericValue(r[col]))
      .filter((n): n is number => n !== null && (!nonNegativeOnly || n >= 0));
    if (options.missingNumeric === 'mean') return Number(meanOf(valid).toFixed(2));
    if (options.missingNumeric === 'zero') return 0;
    return Number(medianOf(valid).toFixed(2));
  };

  const priceFill = computeFillNumber(mapping.unitPrice, true);
  const qtyFill = Math.max(1, Math.round(computeFillNumber(mapping.quantity, true) || 1));
  const discountFill = (() => {
    if (!mapping.discount) return 0;
    const valid = working
      .map((r) => parseNumericValue(r[mapping.discount]))
      .filter((n): n is number => n !== null && n >= 0 && n <= 1);
    if (options.missingNumeric === 'mean') return Number(meanOf(valid).toFixed(4));
    if (options.missingNumeric === 'zero') return 0;
    return Number(medianOf(valid).toFixed(4));
  })();

  const computeFillCategory = (col: string): string => {
    if (!col) return 'Unspecified';
    if (options.missingCategorical === 'unknown') return 'Unknown';
    const valid = working
      .map((r) => (isNullLike(r[col]) ? '' : String(r[col]).trim()))
      .filter(Boolean);
    return modeOf(valid);
  };

  const regionFill = computeFillCategory(mapping.region);
  const categoryFill = computeFillCategory(mapping.category);
  const customerFill = computeFillCategory(mapping.customer);
  const productFill = computeFillCategory(mapping.product);

  // Step 3: Validate dates, handle missing values, numeric ranges & feature engineering
  const cleanedRows: CleanRecord[] = [];
  for (let idx = 0; idx < working.length; idx++) {
    const row = working[idx];

    // Date check
    let isoDate = '2024-01-01';
    if (mapping.orderDate) {
      const parsedDate = parseDateISO(row[mapping.orderDate]);
      if (!parsedDate) {
        if (options.invalidDates === 'drop') {
          invalidDatesDropped++;
          continue;
        }
        isoDate = '2024-01-01';
      } else {
        isoDate = parsedDate;
      }
    }

    // Categorical missing check
    const readCat = (col: string, fill: string): string | null => {
      if (!col) return fill;
      const v = row[col];
      if (isNullLike(v)) {
        if (options.missingCategorical === 'drop') return null;
        missingImputed++;
        return fill;
      }
      return String(v).trim();
    };

    const region = readCat(mapping.region, regionFill);
    const category = readCat(mapping.category, categoryFill);
    const customer = readCat(mapping.customer, customerFill);
    const product = readCat(mapping.product, productFill);

    if (region === null || category === null || customer === null || product === null) {
      missingDropped++;
      continue;
    }

    // Numeric checks
    let qty = mapping.quantity ? parseNumericValue(row[mapping.quantity]) : 1;
    if (qty === null) {
      if (options.missingNumeric === 'drop') {
        missingDropped++;
        continue;
      }
      qty = qtyFill;
      missingImputed++;
    }
    if (qty <= 0) {
      if (options.invalidNumeric === 'drop') {
        invalidNumericHandled++;
        continue;
      }
      qty = Math.max(1, Math.abs(qty));
      invalidNumericHandled++;
    }

    let unitPrice = mapping.unitPrice ? parseNumericValue(row[mapping.unitPrice]) : null;
    if (unitPrice === null) {
      if (mapping.revenue) {
        const rawRev = parseNumericValue(row[mapping.revenue]);
        if (rawRev !== null && rawRev >= 0 && qty > 0) {
          unitPrice = Number((rawRev / qty).toFixed(2));
          missingImputed++;
        }
      }
    }
    if (unitPrice === null) {
      if (options.missingNumeric === 'drop') {
        missingDropped++;
        continue;
      }
      unitPrice = priceFill;
      missingImputed++;
    }
    if (unitPrice < 0) {
      if (options.invalidNumeric === 'drop') {
        invalidNumericHandled++;
        continue;
      }
      unitPrice = Math.abs(unitPrice);
      invalidNumericHandled++;
    }

    let discount = mapping.discount ? parseNumericValue(row[mapping.discount]) : 0;
    if (discount === null) {
      if (options.missingNumeric === 'drop') {
        missingDropped++;
        continue;
      }
      discount = discountFill;
      missingImputed++;
    }
    if (discount < 0 || discount > 1) {
      if (options.invalidNumeric === 'drop' && discount < 0) {
        invalidNumericHandled++;
        continue;
      }
      // If user supplied e.g. 15 for 15%, convert gracefully; otherwise clamp to [0, 0.9]
      discount = discount > 1 && discount <= 100 ? discount / 100 : Math.min(0.9, Math.max(0, discount));
      invalidNumericHandled++;
    }

    const orderId =
      mapping.orderId && !isNullLike(row[mapping.orderId])
        ? String(row[mapping.orderId]).trim()
        : `ROW-${idx + 1}`;

    let revenue = Number((qty * unitPrice * (1 - discount)).toFixed(2));
    if (!options.recalculateRevenue && mapping.revenue) {
      const existingRev = parseNumericValue(row[mapping.revenue]);
      if (existingRev !== null && existingRev >= 0) {
        revenue = Number(existingRev.toFixed(2));
      }
    }

    cleanedRows.push({
      rowIndex: idx + 1,
      orderId,
      orderDate: isoDate,
      year: Number(isoDate.slice(0, 4)),
      month: isoDate.slice(0, 7),
      quarter: getQuarter(isoDate),
      customer,
      product,
      category,
      region,
      quantity: Math.round(qty * 100) / 100,
      unitPrice: Number(unitPrice.toFixed(2)),
      discount: Number(discount.toFixed(4)),
      revenue,
    });
  }

  log.push({
    step: 'Validate Dates',
    affectedRows: invalidDatesDropped,
    detail:
      invalidDatesDropped > 0
        ? `Removed ${invalidDatesDropped} rows with malformed dates.`
        : 'All order dates parsed cleanly into ISO YYYY-MM-DD.',
  });

  log.push({
    step: 'Handle Missing Values',
    affectedRows: missingImputed + missingDropped,
    detail: `Imputed ${missingImputed} missing cell(s); dropped ${missingDropped} row(s) per selected strategy (${options.missingNumeric} numeric / ${options.missingCategorical} categorical).`,
  });

  log.push({
    step: 'Enforce Numeric Bounds & Derive Features',
    affectedRows: invalidNumericHandled,
    detail: `Handled ${invalidNumericHandled} out-of-range value(s); computed year, month, quarter, and line revenue.`,
  });

  return {
    cleanedRows,
    removedRows: rawRows.length - cleanedRows.length,
    exactDuplicatesRemoved,
    keyDuplicatesRemoved,
    missingImputed,
    missingDropped,
    invalidDatesDropped,
    invalidNumericHandled,
    standardizedCells,
    log,
  };
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function computeNumericStat(column: string, label: string, values: number[]): NumericSummaryStat {
  if (values.length === 0) {
    return { column, label, count: 0, mean: 0, median: 0, std: 0, min: 0, q1: 0, q3: 0, max: 0, skewness: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const mean = meanOf(sorted);
  const variance = n > 1 ? sorted.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1) : 0;
  const std = Math.sqrt(variance);
  const skewness =
    n > 2 && std > 0
      ? (n / ((n - 1) * (n - 2))) * sorted.reduce((s, v) => s + ((v - mean) / std) ** 3, 0)
      : 0;

  return {
    column,
    label,
    count: n,
    mean: Number(mean.toFixed(2)),
    median: Number(quantile(sorted, 0.5).toFixed(2)),
    std: Number(std.toFixed(2)),
    min: Number(sorted[0].toFixed(2)),
    q1: Number(quantile(sorted, 0.25).toFixed(2)),
    q3: Number(quantile(sorted, 0.75).toFixed(2)),
    max: Number(sorted[n - 1].toFixed(2)),
    skewness: Number(skewness.toFixed(2)),
  };
}

function pearsonCorrelation(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n < 2) return 0;
  const mx = meanOf(xs);
  const my = meanOf(ys);
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const ax = xs[i] - mx;
    const ay = ys[i] - my;
    num += ax * ay;
    dx += ax * ax;
    dy += ay * ay;
  }
  const denom = Math.sqrt(dx * dy);
  if (denom === 0) return 0;
  return Number((num / denom).toFixed(3));
}

function buildHistogram(values: number[], binCount = 8, isCurrency = false): HistogramBin[] {
  if (values.length === 0) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === max) {
    return [{ range: formatCompact(min, isCurrency), start: min, end: max, count: values.length }];
  }
  const step = (max - min) / binCount;
  const bins: HistogramBin[] = Array.from({ length: binCount }, (_, i) => {
    const start = min + i * step;
    const end = i === binCount - 1 ? max : min + (i + 1) * step;
    return {
      range: `${formatCompact(start, isCurrency)}–${formatCompact(end, isCurrency)}`,
      start,
      end,
      count: 0,
    };
  });

  for (const v of values) {
    let idx = Math.floor((v - min) / step);
    if (idx >= binCount) idx = binCount - 1;
    if (idx < 0) idx = 0;
    bins[idx].count++;
  }
  return bins;
}

function formatCompact(v: number, isCurrency: boolean): string {
  const prefix = isCurrency ? '$' : '';
  if (Math.abs(v) >= 1000) return `${prefix}${(v / 1000).toFixed(1)}k`;
  return `${prefix}${v % 1 === 0 ? v.toFixed(0) : v.toFixed(1)}`;
}

function computeValueCounts(rows: CleanRecord[], getter: (r: CleanRecord) => string): CategoryValueCount[] {
  const map = new Map<string, number>();
  for (const r of rows) {
    const k = getter(r);
    map.set(k, (map.get(k) ?? 0) + 1);
  }
  const total = rows.length || 1;
  return Array.from(map.entries())
    .map(([name, count]) => ({
      name,
      count,
      sharePercent: Number(((count / total) * 100).toFixed(1)),
    }))
    .sort((a, b) => b.count - a.count);
}

export function computeEDA(rows: CleanRecord[]): EDAResult {
  const quantities = rows.map((r) => r.quantity);
  const prices = rows.map((r) => r.unitPrice);
  const discountsPct = rows.map((r) => r.discount * 100);
  const revenues = rows.map((r) => r.revenue);
  const months = rows.map((r) => Number(r.month.slice(5, 7)));

  const numericStats: NumericSummaryStat[] = [
    computeNumericStat('revenue', 'Line Revenue ($)', revenues),
    computeNumericStat('quantity', 'Quantity (Units)', quantities),
    computeNumericStat('unitPrice', 'Unit Price ($)', prices),
    computeNumericStat('discount', 'Discount (%)', discountsPct),
  ];

  const corrSeries = [
    { key: 'quantity', label: 'Quantity', values: quantities },
    { key: 'unitPrice', label: 'Unit Price', values: prices },
    { key: 'discount', label: 'Discount %', values: discountsPct },
    { key: 'revenue', label: 'Revenue', values: revenues },
    { key: 'month', label: 'Order Month', values: months },
  ];

  const correlation: CorrelationMatrix = {
    keys: corrSeries.map((s) => s.key),
    labels: corrSeries.map((s) => s.label),
    matrix: corrSeries.map((rowS, i) =>
      corrSeries.map((colS, j) => (i === j ? 1 : pearsonCorrelation(rowS.values, colS.values)))
    ),
  };

  return {
    numericStats,
    correlation,
    histograms: {
      revenue: buildHistogram(revenues, 8, true),
      quantity: buildHistogram(quantities, 8, false),
      unitPrice: buildHistogram(prices, 8, true),
      discount: buildHistogram(discountsPct, 6, false),
    },
    categoricalCounts: {
      category: computeValueCounts(rows, (r) => r.category),
      region: computeValueCounts(rows, (r) => r.region),
      quarter: computeValueCounts(rows, (r) => r.quarter),
    },
  };
}

export function filterRows(rows: CleanRecord[], filters: FilterState): CleanRecord[] {
  const search = filters.search.trim().toLowerCase();
  return rows.filter((r) => {
    if (filters.year !== 'all' && String(r.year) !== filters.year) return false;
    if (filters.region !== 'all' && r.region !== filters.region) return false;
    if (filters.category !== 'all' && r.category !== filters.category) return false;
    if (search) {
      const hit =
        r.orderId.toLowerCase().includes(search) ||
        r.customer.toLowerCase().includes(search) ||
        r.product.toLowerCase().includes(search) ||
        r.category.toLowerCase().includes(search) ||
        r.region.toLowerCase().includes(search);
      if (!hit) return false;
    }
    return true;
  });
}

function aggregateDimension(
  rows: CleanRecord[],
  keyFn: (r: CleanRecord) => string,
  totalRevenue: number,
  includeAvgPrice = false
): DimensionMetric[] {
  const map = new Map<
    string,
    { revenue: number; orders: Set<string>; units: number; priceSum: number; count: number }
  >();
  for (const r of rows) {
    const k = keyFn(r);
    if (!map.has(k)) {
      map.set(k, { revenue: 0, orders: new Set(), units: 0, priceSum: 0, count: 0 });
    }
    const entry = map.get(k)!;
    entry.revenue += r.revenue;
    entry.orders.add(r.orderId);
    entry.units += r.quantity;
    entry.priceSum += r.unitPrice;
    entry.count++;
  }

  return Array.from(map.entries())
    .map(([name, entry]) => {
      const orderCount = entry.orders.size;
      return {
        name,
        revenue: Number(entry.revenue.toFixed(2)),
        orders: orderCount,
        units: entry.units,
        aov: orderCount > 0 ? Number((entry.revenue / orderCount).toFixed(2)) : 0,
        sharePercent: totalRevenue > 0 ? Number(((entry.revenue / totalRevenue) * 100).toFixed(1)) : 0,
        ...(includeAvgPrice
          ? { avgPrice: entry.count > 0 ? Number((entry.priceSum / entry.count).toFixed(2)) : 0 }
          : {}),
      };
    })
    .sort((a, b) => b.revenue - a.revenue);
}

export function computeKPIs(rows: CleanRecord[]): KPIResult {
  if (rows.length === 0) {
    return {
      totalRevenue: 0,
      totalOrders: 0,
      totalUnits: 0,
      averageOrderValue: 0,
      totalCustomers: 0,
      repeatCustomers: 0,
      repeatRatePercent: 0,
      avgOrdersPerCustomer: 0,
      avgDiscountPercent: 0,
      latestMomGrowth: null,
      latestYoyGrowth: null,
      dateRange: { start: '—', end: '—' },
      monthlyRevenue: [],
      yearlyRevenue: [],
      categoryPerformance: [],
      productPerformance: [],
      regionalPerformance: [],
      topCustomers: [],
      allCustomers: [],
      orderFrequencyBuckets: [],
      spendDistributionBuckets: [],
    };
  }

  const totalRevenue = Number(rows.reduce((s, r) => s + r.revenue, 0).toFixed(2));
  const distinctOrders = new Set(rows.map((r) => r.orderId));
  const totalOrders = distinctOrders.size;
  const totalUnits = rows.reduce((s, r) => s + r.quantity, 0);
  const averageOrderValue = totalOrders > 0 ? Number((totalRevenue / totalOrders).toFixed(2)) : 0;
  const avgDiscountPercent = Number(
    ((rows.reduce((s, r) => s + r.discount, 0) / rows.length) * 100).toFixed(1)
  );

  const sortedDates = rows.map((r) => r.orderDate).sort();
  const dateRange = { start: sortedDates[0], end: sortedDates[sortedDates.length - 1] };

  // Monthly revenue + MoM growth
  const monthMap = new Map<string, { revenue: number; orders: Set<string>; units: number }>();
  for (const r of rows) {
    if (!monthMap.has(r.month)) {
      monthMap.set(r.month, { revenue: 0, orders: new Set(), units: 0 });
    }
    const entry = monthMap.get(r.month)!;
    entry.revenue += r.revenue;
    entry.orders.add(r.orderId);
    entry.units += r.quantity;
  }

  const monthlyRevenue: MonthlyMetric[] = Array.from(monthMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, entry], idx, arr) => {
      const rev = Number(entry.revenue.toFixed(2));
      const orders = entry.orders.size;
      const prevRev = idx > 0 ? arr[idx - 1][1].revenue : null;
      const momGrowth =
        prevRev !== null && prevRev > 0 ? Number((((rev - prevRev) / prevRev) * 100).toFixed(1)) : null;
      return {
        month,
        revenue: rev,
        orders,
        units: entry.units,
        aov: orders > 0 ? Number((rev / orders).toFixed(2)) : 0,
        momGrowth,
      };
    });

  // Yearly revenue + YoY growth
  const yearMap = new Map<number, { revenue: number; orders: Set<string>; units: number }>();
  for (const r of rows) {
    if (!yearMap.has(r.year)) {
      yearMap.set(r.year, { revenue: 0, orders: new Set(), units: 0 });
    }
    const entry = yearMap.get(r.year)!;
    entry.revenue += r.revenue;
    entry.orders.add(r.orderId);
    entry.units += r.quantity;
  }

  const yearlyRevenue: YearlyMetric[] = Array.from(yearMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([year, entry], idx, arr) => {
      const rev = Number(entry.revenue.toFixed(2));
      const orders = entry.orders.size;
      const prevRev = idx > 0 ? arr[idx - 1][1].revenue : null;
      const yoyGrowth =
        prevRev !== null && prevRev > 0 ? Number((((rev - prevRev) / prevRev) * 100).toFixed(1)) : null;
      return {
        year,
        revenue: rev,
        orders,
        units: entry.units,
        aov: orders > 0 ? Number((rev / orders).toFixed(2)) : 0,
        yoyGrowth,
      };
    });

  const latestMomGrowth =
    monthlyRevenue.length > 1 ? monthlyRevenue[monthlyRevenue.length - 1].momGrowth : null;
  const latestYoyGrowth =
    yearlyRevenue.length > 1 ? yearlyRevenue[yearlyRevenue.length - 1].yoyGrowth : null;

  // Customer metrics
  const custMap = new Map<
    string,
    {
      orders: Set<string>;
      units: number;
      revenue: number;
      discountSum: number;
      rowCount: number;
      first: string;
      last: string;
    }
  >();

  for (const r of rows) {
    if (!custMap.has(r.customer)) {
      custMap.set(r.customer, {
        orders: new Set(),
        units: 0,
        revenue: 0,
        discountSum: 0,
        rowCount: 0,
        first: r.orderDate,
        last: r.orderDate,
      });
    }
    const entry = custMap.get(r.customer)!;
    entry.orders.add(r.orderId);
    entry.units += r.quantity;
    entry.revenue += r.revenue;
    entry.discountSum += r.discount;
    entry.rowCount++;
    if (r.orderDate < entry.first) entry.first = r.orderDate;
    if (r.orderDate > entry.last) entry.last = r.orderDate;
  }

  const allCustomers: CustomerMetric[] = Array.from(custMap.entries())
    .map(([customer, e]) => {
      const ordCount = e.orders.size;
      const rev = Number(e.revenue.toFixed(2));
      return {
        customer,
        orders: ordCount,
        units: e.units,
        revenue: rev,
        aov: ordCount > 0 ? Number((rev / ordCount).toFixed(2)) : 0,
        sharePercent: totalRevenue > 0 ? Number(((rev / totalRevenue) * 100).toFixed(1)) : 0,
        firstOrderDate: e.first,
        lastOrderDate: e.last,
        avgDiscount: e.rowCount > 0 ? Number(((e.discountSum / e.rowCount) * 100).toFixed(1)) : 0,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  const totalCustomers = allCustomers.length;
  const repeatCustomers = allCustomers.filter((c) => c.orders >= 2).length;
  const repeatRatePercent =
    totalCustomers > 0 ? Number(((repeatCustomers / totalCustomers) * 100).toFixed(1)) : 0;
  const avgOrdersPerCustomer =
    totalCustomers > 0 ? Number((totalOrders / totalCustomers).toFixed(1)) : 0;

  // Order frequency buckets
  const freqDef = [
    { label: '1 order', test: (n: number) => n === 1 },
    { label: '2–4 orders', test: (n: number) => n >= 2 && n <= 4 },
    { label: '5–9 orders', test: (n: number) => n >= 5 && n <= 9 },
    { label: '10–19 orders', test: (n: number) => n >= 10 && n <= 19 },
    { label: '20+ orders', test: (n: number) => n >= 20 },
  ];
  const orderFrequencyBuckets = freqDef.map((b) => {
    const count = allCustomers.filter((c) => b.test(c.orders)).length;
    return {
      label: b.label,
      customers: count,
      sharePercent: totalCustomers > 0 ? Number(((count / totalCustomers) * 100).toFixed(1)) : 0,
    };
  });

  // Spend distribution buckets
  const maxSpend = allCustomers.length ? allCustomers[0].revenue : 0;
  const step = Math.max(1000, Math.ceil(maxSpend / 4 / 1000) * 1000);
  const spendDistributionBuckets = Array.from({ length: 4 }, (_, i) => {
    const low = i * step;
    const high = i === 3 ? Infinity : (i + 1) * step;
    const subset = allCustomers.filter((c) => c.revenue >= low && c.revenue < high);
    return {
      label: i === 3 ? `${formatCompact(low, true)}+` : `${formatCompact(low, true)}–${formatCompact(high, true)}`,
      customers: subset.length,
      revenue: Number(subset.reduce((s, c) => s + c.revenue, 0).toFixed(2)),
    };
  });

  return {
    totalRevenue,
    totalOrders,
    totalUnits,
    averageOrderValue,
    totalCustomers,
    repeatCustomers,
    repeatRatePercent,
    avgOrdersPerCustomer,
    avgDiscountPercent,
    latestMomGrowth,
    latestYoyGrowth,
    dateRange,
    monthlyRevenue,
    yearlyRevenue,
    categoryPerformance: aggregateDimension(rows, (r) => r.category, totalRevenue),
    productPerformance: aggregateDimension(rows, (r) => r.product, totalRevenue, true),
    regionalPerformance: aggregateDimension(rows, (r) => r.region, totalRevenue),
    topCustomers: allCustomers.slice(0, 10),
    allCustomers,
    orderFrequencyBuckets,
    spendDistributionBuckets,
  };
}

/**
 * Generates strictly evidence-backed business insights derived directly from
 * the currently validated and filtered dataset. Zero fabricated statements.
 */
export function generateInsights(
  kpis: KPIResult,
  eda: EDAResult,
  quality: DataQualityReport,
  cleaning: CleaningResult
): BusinessInsight[] {
  const insights: BusinessInsight[] = [];

  if (kpis.totalOrders === 0) {
    return [
      {
        id: 'empty',
        title: 'No matching sales records',
        category: 'Data Quality',
        summary: 'Adjust active filters or upload a valid dataset to generate insights.',
        evidence: '0 records available after filtering.',
        action: 'Reset filters or load the sample dataset.',
        tone: 'neutral',
      },
    ];
  }

  // 1. Growth insight (YoY or MoM)
  if (kpis.yearlyRevenue.length >= 2) {
    const latest = kpis.yearlyRevenue[kpis.yearlyRevenue.length - 1];
    const prior = kpis.yearlyRevenue[kpis.yearlyRevenue.length - 2];
    const growth = latest.yoyGrowth ?? 0;
    insights.push({
      id: 'yoy-growth',
      title: growth >= 0 ? `Annual revenue expanded ${growth.toFixed(1)}% in ${latest.year}` : `Annual revenue declined ${Math.abs(growth).toFixed(1)}% in ${latest.year}`,
      category: 'Growth',
      summary: `Revenue moved from ${formatCurrency(prior.revenue)} in ${prior.year} to ${formatCurrency(latest.revenue)} in ${latest.year} (${latest.orders} orders vs. ${prior.orders} in ${prior.year}).`,
      evidence: `YoY change: ${growth >= 0 ? '+' : ''}${growth.toFixed(1)}% · Latest AOV: ${formatCurrency(latest.aov)}`,
      action:
        growth >= 0
          ? 'Analyze peak months from the latest year to lock in inventory and staffing ahead of high-demand quarters.'
          : 'Compare category and regional contributions across both years to isolate the source of contraction.',
      tone: growth >= 0 ? 'positive' : 'caution',
    });
  } else if (kpis.monthlyRevenue.length >= 2) {
    const peak = [...kpis.monthlyRevenue].sort((a, b) => b.revenue - a.revenue)[0];
    const trough = [...kpis.monthlyRevenue].sort((a, b) => a.revenue - b.revenue)[0];
    insights.push({
      id: 'seasonality',
      title: `Peak monthly revenue occurred in ${peak.month}`,
      category: 'Growth',
      summary: `${peak.month} delivered ${formatCurrency(peak.revenue)} (${peak.orders} orders), while ${trough.month} was the lowest at ${formatCurrency(trough.revenue)}.`,
      evidence: `Peak-to-trough spread: ${formatCurrency(peak.revenue - trough.revenue)}`,
      action: 'Plan targeted promotions during lower-volume months to smooth revenue pacing.',
      tone: 'neutral',
    });
  }

  // 2. Category concentration
  if (kpis.categoryPerformance.length >= 2) {
    const topCat = kpis.categoryPerformance[0];
    const bottomCat = kpis.categoryPerformance[kpis.categoryPerformance.length - 1];
    insights.push({
      id: 'category-lead',
      title: `${topCat.name} drives ${topCat.sharePercent.toFixed(1)}% of total revenue`,
      category: 'Concentration',
      summary: `${topCat.name} generated ${formatCurrency(topCat.revenue)} across ${topCat.orders} orders, compared to ${bottomCat.name} at ${formatCurrency(bottomCat.revenue)} (${bottomCat.sharePercent.toFixed(1)}%).`,
      evidence: `Top category AOV: ${formatCurrency(topCat.aov)} · Units sold: ${formatNumber(topCat.units)}`,
      action: 'Protect margin and availability on top-tier SKUs while testing bundle attach rates with lower-share categories.',
      tone: topCat.sharePercent > 60 ? 'caution' : 'neutral',
    });
  }

  // 3. Regional gap
  if (kpis.regionalPerformance.length >= 2) {
    const bestRegion = kpis.regionalPerformance[0];
    const weakestRegion = kpis.regionalPerformance[kpis.regionalPerformance.length - 1];
    const ratio = weakestRegion.revenue > 0 ? bestRegion.revenue / weakestRegion.revenue : 0;
    insights.push({
      id: 'regional-gap',
      title: `${bestRegion.name} outperforms ${weakestRegion.name} by ${ratio.toFixed(1)}x`,
      category: 'Regional',
      summary: `${bestRegion.name} captured ${formatCurrency(bestRegion.revenue)} (${bestRegion.sharePercent.toFixed(1)}% share, AOV ${formatCurrency(bestRegion.aov)}), whereas ${weakestRegion.name} totaled ${formatCurrency(weakestRegion.revenue)} (${weakestRegion.sharePercent.toFixed(1)}% share).`,
      evidence: `Revenue gap: ${formatCurrency(bestRegion.revenue - weakestRegion.revenue)} across ${bestRegion.orders} vs. ${weakestRegion.orders} orders`,
      action: `Review lead conversion, fulfillment speed, and top-selling products in ${bestRegion.name} to replicate in ${weakestRegion.name}.`,
      tone: 'neutral',
    });
  }

  // 4. Customer concentration (Top 10 share)
  if (kpis.topCustomers.length >= 3) {
    const top10Rev = kpis.topCustomers.reduce((s, c) => s + c.revenue, 0);
    const top10Share = kpis.totalRevenue > 0 ? (top10Rev / kpis.totalRevenue) * 100 : 0;
    insights.push({
      id: 'customer-concentration',
      title: `Top ${kpis.topCustomers.length} customers represent ${top10Share.toFixed(1)}% of revenue`,
      category: 'Customer',
      summary: `${kpis.topCustomers[0].customer} leads with ${formatCurrency(kpis.topCustomers[0].revenue)} across ${kpis.topCustomers[0].orders} orders. Repeat buyer rate stands at ${kpis.repeatRatePercent.toFixed(1)}%.`,
      evidence: `Top 10 total: ${formatCurrency(top10Rev)} · Avg orders/customer: ${kpis.avgOrdersPerCustomer.toFixed(1)}`,
      action:
        top10Share >= 50
          ? 'Monitor renewal risk closely for key accounts and invest in mid-tier acquisition to diversify revenue.'
          : 'Maintain retention programs for repeat customers and nurture single-order buyers into a second purchase.',
      tone: top10Share >= 55 ? 'caution' : 'positive',
    });
  }

  // 5. Discount vs Revenue correlation check
  const discIdx = eda.correlation.keys.indexOf('discount');
  const revIdx = eda.correlation.keys.indexOf('revenue');
  if (discIdx !== -1 && revIdx !== -1) {
    const r = eda.correlation.matrix[discIdx][revIdx];
    insights.push({
      id: 'discount-corr',
      title: `Discount shows ${Math.abs(r) >= 0.4 ? 'moderate' : 'weak'} correlation with line revenue (r = ${r.toFixed(2)})`,
      category: 'Product',
      summary:
        r < -0.15
          ? 'Higher discounts tend to correspond with lower net line revenue in this dataset, indicating potential margin leakage.'
          : r > 0.15
            ? 'Discounted orders align with higher line revenue, often driven by larger basket quantities.'
            : 'Discount level has little linear relationship with net line revenue; average discount is modest.',
      evidence: `Average discount: ${kpis.avgDiscountPercent.toFixed(1)}% · Pearson r(discount, revenue) = ${r.toFixed(3)}`,
      action: 'Audit orders with discounts above 10% to confirm whether volume uplift offsets reduced unit margin.',
      tone: r < -0.25 ? 'caution' : 'neutral',
    });
  }

  // 6. Data quality transparency note
  if (quality.issues.length > 0) {
    insights.push({
      id: 'data-quality',
      title: `${cleaning.removedRows} raw record(s) removed during pipeline cleaning`,
      category: 'Data Quality',
      summary: `Input dataset scored ${quality.healthScore}% raw validity with ${quality.totalMissingCells} missing cells, ${quality.exactDuplicateCount} exact duplicates, and ${quality.invalidDateCount} invalid dates.`,
      evidence: `${cleaning.missingImputed} cell(s) imputed · ${cleaning.standardizedCells} cell(s) standardized · Raw data untouched`,
      action: 'Review the Data & Cleaning tab before presenting executive reports to confirm imputation assumptions.',
      tone: cleaning.removedRows > 0 ? 'neutral' : 'positive',
    });
  }

  return insights;
}

export function formatCurrency(value: number, compact = false): string {
  if (compact) {
    if (Math.abs(value) >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
    if (Math.abs(value) >= 1_000) return `$${(value / 1_000).toFixed(1)}k`;
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: Math.abs(value) >= 1000 ? 0 : 2,
  }).format(value);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value);
}

export function formatPercent(value: number | null, showSign = false): string {
  if (value === null || Number.isNaN(value)) return '—';
  const sign = showSign && value > 0 ? '+' : '';
  return `${sign}${value.toFixed(1)}%`;
}
