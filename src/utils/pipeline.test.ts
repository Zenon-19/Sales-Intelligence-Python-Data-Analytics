import test from 'node:test';
import assert from 'node:assert/strict';
import { generateSampleSalesDataset, SAMPLE_HEADERS } from '../data/sampleDataset';
import {
  cleanDataset,
  computeEDA,
  computeKPIs,
  DEFAULT_CLEANING_OPTIONS,
  detectSchemaMapping,
  validateDataset,
} from './pipeline';

test('sample dataset generates 1200+ deterministic rows with customer_id', () => {
  const first = generateSampleSalesDataset();
  const second = generateSampleSalesDataset();
  assert.ok(first.length >= 1200, `Expected >= 1200 rows, got ${first.length}`);
  assert.deepEqual(first, second);
  assert.ok(SAMPLE_HEADERS.includes('customer_id'));
  assert.ok(SAMPLE_HEADERS.includes('customer_name'));
});

test('detectSchemaMapping prefers customer_name over customer_id regardless of order', () => {
  const mapping = detectSchemaMapping(['customer_id', 'customer_name', 'order_id', 'order_date']);
  assert.equal(mapping.customer, 'customer_name');
});

test('validation, cleaning, KPI, and EDA pipeline produces coherent metrics', () => {
  const raw = generateSampleSalesDataset();
  const mapping = detectSchemaMapping(SAMPLE_HEADERS);
  const report = validateDataset(raw, SAMPLE_HEADERS, mapping);
  assert.ok(report.totalMissingCells > 10);
  assert.ok(report.exactDuplicateCount >= 10);

  const cleaned = cleanDataset(raw, SAMPLE_HEADERS, mapping, DEFAULT_CLEANING_OPTIONS);
  assert.ok(cleaned.cleanedRows.length >= 1150);
  assert.ok(cleaned.removedRows > 0);

  const kpis = computeKPIs(cleaned.cleanedRows);
  assert.ok(kpis.totalRevenue > 0);
  assert.equal(kpis.topCustomers.length, 10);

  const eda = computeEDA(cleaned.cleanedRows);
  assert.equal(eda.correlation.keys.length, 5);
  assert.equal(eda.numericStats.length, 4);
});
