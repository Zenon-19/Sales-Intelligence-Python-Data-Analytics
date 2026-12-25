import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import type { CleanRecord, SqlPresetQuery, SqlQueryResult } from '../types/analytics';

let sqlJsPromise: Promise<SqlJsStatic> | null = null;

function getSqlJs(): Promise<SqlJsStatic> {
  if (!sqlJsPromise) {
    sqlJsPromise = initSqlJs({
      locateFile: () => '/sql-wasm.wasm',
    });
  }
  return sqlJsPromise;
}

export const SQL_TABLE_SCHEMA: { column: string; type: string; description: string }[] = [
  { column: 'row_index', type: 'INTEGER', description: 'Cleaned record sequence ID' },
  { column: 'order_id', type: 'TEXT', description: 'Order identifier (e.g. ORD-2025-1001)' },
  { column: 'order_date', type: 'TEXT', description: 'ISO date (YYYY-MM-DD)' },
  { column: 'year', type: 'INTEGER', description: 'Calendar year' },
  { column: 'month', type: 'TEXT', description: 'Year-month bucket (YYYY-MM)' },
  { column: 'quarter', type: 'TEXT', description: 'Year-quarter bucket (YYYY-Q1)' },
  { column: 'customer', type: 'TEXT', description: 'Standardized customer name' },
  { column: 'product', type: 'TEXT', description: 'Standardized product name' },
  { column: 'category', type: 'TEXT', description: 'Product category' },
  { column: 'region', type: 'TEXT', description: 'Sales region' },
  { column: 'quantity', type: 'INTEGER', description: 'Units sold on line item' },
  { column: 'unit_price', type: 'REAL', description: 'Unit selling price ($)' },
  { column: 'discount', type: 'REAL', description: 'Discount fraction (0.0 to 1.0)' },
  { column: 'revenue', type: 'REAL', description: 'Calculated net line revenue ($)' },
];

export const SQL_PRESET_QUERIES: SqlPresetQuery[] = [
  {
    id: 'regional-summary',
    title: 'Regional Performance',
    description: 'Revenue, orders, units sold, AOV, and revenue share by region.',
    concept: 'GROUP BY, COUNT(DISTINCT), Window SUM()',
    sql: `SELECT
  region,
  COUNT(DISTINCT order_id) AS orders,
  SUM(quantity) AS units_sold,
  ROUND(SUM(revenue), 2) AS total_revenue,
  ROUND(SUM(revenue) * 1.0 / COUNT(DISTINCT order_id), 2) AS avg_order_value,
  ROUND(100.0 * SUM(revenue) / SUM(SUM(revenue)) OVER (), 2) AS share_pct
FROM sales
GROUP BY region
ORDER BY total_revenue DESC;`,
  },
  {
    id: 'top-customers',
    title: 'Top 10 Customers',
    description: 'Highest-revenue accounts with order count and lifetime span.',
    concept: 'Aggregation, ORDER BY, LIMIT',
    sql: `SELECT
  customer,
  COUNT(DISTINCT order_id) AS orders,
  SUM(quantity) AS units,
  ROUND(SUM(revenue), 2) AS total_revenue,
  ROUND(SUM(revenue) * 1.0 / COUNT(DISTINCT order_id), 2) AS aov,
  MIN(order_date) AS first_order,
  MAX(order_date) AS last_order
FROM sales
GROUP BY customer
ORDER BY total_revenue DESC
LIMIT 10;`,
  },
  {
    id: 'monthly-growth',
    title: 'Monthly Revenue & MoM Growth',
    description: 'Tracks month-over-month revenue delta using SQLite LAG().',
    concept: 'CTE, LAG() Window Function',
    sql: `WITH monthly AS (
  SELECT
    month,
    COUNT(DISTINCT order_id) AS orders,
    ROUND(SUM(revenue), 2) AS revenue
  FROM sales
  GROUP BY month
)
SELECT
  month,
  orders,
  revenue,
  ROUND(
    100.0 * (revenue - LAG(revenue) OVER (ORDER BY month))
    / NULLIF(LAG(revenue) OVER (ORDER BY month), 0),
    2
  ) AS mom_growth_pct
FROM monthly
ORDER BY month DESC
LIMIT 18;`,
  },
  {
    id: 'category-yearly',
    title: 'Category Revenue by Year',
    description: 'Compares category revenue trajectories across all years.',
    concept: 'Conditional Aggregation (SUM CASE)',
    sql: `SELECT
  category,
  ROUND(SUM(CASE WHEN year = 2023 THEN revenue ELSE 0 END), 2) AS rev_2023,
  ROUND(SUM(CASE WHEN year = 2024 THEN revenue ELSE 0 END), 2) AS rev_2024,
  ROUND(SUM(CASE WHEN year = 2025 THEN revenue ELSE 0 END), 2) AS rev_2025,
  ROUND(SUM(revenue), 2) AS total_revenue
FROM sales
GROUP BY category
ORDER BY total_revenue DESC;`,
  },
  {
    id: 'product-ranking',
    title: 'Top Products by Revenue',
    description: 'Product catalog ranked with average selling price and units.',
    concept: 'GROUP BY, RANK() Window Function',
    sql: `SELECT
  RANK() OVER (ORDER BY SUM(revenue) DESC) AS revenue_rank,
  product,
  category,
  SUM(quantity) AS units_sold,
  ROUND(AVG(unit_price), 2) AS avg_unit_price,
  ROUND(SUM(revenue), 2) AS total_revenue
FROM sales
GROUP BY product, category
ORDER BY total_revenue DESC;`,
  },
  {
    id: 'discount-impact',
    title: 'Discount Tier Impact',
    description: 'Evaluates order volume and average revenue across discount bands.',
    concept: 'CASE Bucketing, GROUP BY',
    sql: `SELECT
  CASE
    WHEN discount = 0 THEN '0% (Full Price)'
    WHEN discount <= 0.05 THEN '1% - 5%'
    WHEN discount <= 0.10 THEN '6% - 10%'
    ELSE '11%+'
  END AS discount_band,
  COUNT(*) AS line_items,
  SUM(quantity) AS total_units,
  ROUND(AVG(revenue), 2) AS avg_line_revenue,
  ROUND(SUM(revenue), 2) AS total_revenue
FROM sales
GROUP BY discount_band
ORDER BY discount_band;`,
  },
  {
    id: 'repeat-buyers',
    title: 'Repeat vs One-Time Customers',
    description: 'Segments customers by order frequency and revenue contribution.',
    concept: 'Subquery / CTE Segmentation',
    sql: `WITH customer_orders AS (
  SELECT
    customer,
    COUNT(DISTINCT order_id) AS order_count,
    SUM(revenue) AS total_revenue
  FROM sales
  GROUP BY customer
)
SELECT
  CASE
    WHEN order_count = 1 THEN '1 Order (One-Time)'
    WHEN order_count <= 5 THEN '2-5 Orders (Returning)'
    ELSE '6+ Orders (Core Account)'
  END AS segment,
  COUNT(*) AS customers,
  ROUND(SUM(total_revenue), 2) AS segment_revenue,
  ROUND(AVG(total_revenue), 2) AS avg_ltv
FROM customer_orders
GROUP BY segment
ORDER BY segment_revenue DESC;`,
  },
];

/**
 * Create a fresh in-memory SQLite database seeded with cleaned sales rows.
 */
export async function createSalesDatabase(rows: CleanRecord[]): Promise<Database> {
  const SQL = await getSqlJs();
  const db = new SQL.Database();

  db.run(`
    CREATE TABLE sales (
      row_index INTEGER,
      order_id TEXT,
      order_date TEXT,
      year INTEGER,
      month TEXT,
      quarter TEXT,
      customer TEXT,
      product TEXT,
      category TEXT,
      region TEXT,
      quantity INTEGER,
      unit_price REAL,
      discount REAL,
      revenue REAL
    );
  `);

  db.run('BEGIN TRANSACTION;');
  const stmt = db.prepare(`
    INSERT INTO sales VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
  `);
  for (const r of rows) {
    stmt.run([
      r.rowIndex,
      r.orderId,
      r.orderDate,
      r.year,
      r.month,
      r.quarter,
      r.customer,
      r.product,
      r.category,
      r.region,
      r.quantity,
      r.unitPrice,
      r.discount,
      r.revenue,
    ]);
  }
  stmt.free();
  db.run('COMMIT;');

  db.run('CREATE INDEX idx_sales_month ON sales(month);');
  db.run('CREATE INDEX idx_sales_region ON sales(region);');
  db.run('CREATE INDEX idx_sales_category ON sales(category);');
  db.run('CREATE INDEX idx_sales_customer ON sales(customer);');

  return db;
}

export function executeSqlQuery(db: Database, query: string): SqlQueryResult {
  const trimmed = query.trim();
  if (!trimmed) {
    return { columns: [], rows: [], rowCount: 0, executionMs: 0, error: 'Enter a SQL query to run.' };
  }

  const start = performance.now();
  try {
    const results = db.exec(trimmed);
    const executionMs = Number((performance.now() - start).toFixed(2));
    if (!results.length) {
      return { columns: [], rows: [], rowCount: 0, executionMs };
    }
    const last = results[results.length - 1];
    return {
      columns: last.columns,
      rows: last.values as (string | number | null)[][],
      rowCount: last.values.length,
      executionMs,
    };
  } catch (err) {
    return {
      columns: [],
      rows: [],
      rowCount: 0,
      executionMs: Number((performance.now() - start).toFixed(2)),
      error: err instanceof Error ? err.message : 'SQL execution failed.',
    };
  }
}
