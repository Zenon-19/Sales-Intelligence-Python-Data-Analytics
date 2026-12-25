import type { RawRow } from '../types/analytics';

/**
 * Deterministic PRNG (Mulberry32) so the 1,250+ row sample dataset is 100%
 * reproducible on every load while mirroring the Python sales-intelligence
 * Step 2 schema across 2023-2025.
 *
 * Includes intentional real-world data quality issues (missing values, exact
 * and business-key duplicates, whitespace/casing inconsistencies, negative
 * quantities/unit prices, malformed dates, and out-of-range discounts) so
 * validation, cleaning, EDA, and SQL work against genuinely messy raw data.
 */
function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface CatalogItem {
  product: string;
  category: string;
  basePrice: number;
  weight: number;
}

const CATALOG: CatalogItem[] = [
  { product: 'Ergonomic Task Chair', category: 'Furniture', basePrice: 449.0, weight: 1.4 },
  { product: 'Standing Desk Frame', category: 'Furniture', basePrice: 589.0, weight: 1.1 },
  { product: 'Modular Bookcase', category: 'Furniture', basePrice: 329.0, weight: 0.7 },
  { product: 'Conference Table 8ft', category: 'Furniture', basePrice: 899.0, weight: 0.45 },
  { product: 'Ultrawide Monitor 34"', category: 'Technology', basePrice: 679.0, weight: 1.5 },
  { product: 'Mechanical Keyboard', category: 'Technology', basePrice: 159.0, weight: 1.8 },
  { product: 'Noise-Canceling Headset', category: 'Technology', basePrice: 249.0, weight: 1.3 },
  { product: 'USB-C Docking Station', category: 'Technology', basePrice: 189.0, weight: 1.2 },
  { product: 'Laser Multifunction Printer', category: 'Office Equipment', basePrice: 399.0, weight: 0.9 },
  { product: 'Smart Conference Cam', category: 'Office Equipment', basePrice: 499.0, weight: 0.8 },
  { product: 'Paper Shredder Pro', category: 'Office Equipment', basePrice: 179.0, weight: 0.6 },
  { product: 'Archival Binder Pack', category: 'Supplies', basePrice: 34.5, weight: 1.5 },
  { product: 'Heavyweight Copy Paper', category: 'Supplies', basePrice: 46.0, weight: 1.6 },
  { product: 'Whiteboard Marker Set', category: 'Supplies', basePrice: 22.0, weight: 1.3 },
];

const REGIONS = [
  { name: 'North', weight: 0.31 },
  { name: 'West', weight: 0.28 },
  { name: 'South', weight: 0.23 },
  { name: 'East', weight: 0.18 },
];

const CUSTOMERS: { id: string; name: string; weight: number }[] = [
  { id: 'CUST-101', name: 'Northwind Trading Co.', weight: 3.4 },
  { id: 'CUST-102', name: 'Harborview Logistics', weight: 3.1 },
  { id: 'CUST-103', name: 'Summit Architectural Group', weight: 2.9 },
  { id: 'CUST-104', name: 'Cedar Creek Clinics', weight: 2.7 },
  { id: 'CUST-105', name: 'Brightline Media', weight: 2.5 },
  { id: 'CUST-106', name: 'Redwood Systems', weight: 2.0 },
  { id: 'CUST-107', name: 'Alder & Sons Hardware', weight: 1.9 },
  { id: 'CUST-108', name: 'Bluewater Consulting', weight: 1.8 },
  { id: 'CUST-109', name: 'Oakridge Academy', weight: 1.7 },
  { id: 'CUST-110', name: 'Keystone Manufacturing', weight: 1.6 },
  { id: 'CUST-111', name: 'Meadowbrook Foods', weight: 1.5 },
  { id: 'CUST-112', name: 'Ironwood Engineering', weight: 1.2 },
  { id: 'CUST-113', name: 'Solstice Design Lab', weight: 1.1 },
  { id: 'CUST-114', name: 'Cascade Retail Group', weight: 1.0 },
  { id: 'CUST-115', name: 'Meridian Health Partners', weight: 0.95 },
  { id: 'CUST-116', name: 'Lakeshore Publishing', weight: 0.9 },
  { id: 'CUST-117', name: 'Granite Legal LLP', weight: 0.9 },
  { id: 'CUST-118', name: 'Silverpine Studio', weight: 0.85 },
  { id: 'CUST-119', name: 'Beacon Financial', weight: 0.85 },
  { id: 'CUST-120', name: 'Pacific Coast Freight', weight: 0.8 },
  { id: 'CUST-121', name: 'Maple Street Roasters', weight: 0.8 },
  { id: 'CUST-122', name: 'Riverbend Interiors', weight: 0.75 },
  { id: 'CUST-123', name: 'Clearview Optics', weight: 0.75 },
  { id: 'CUST-124', name: 'Timberline Outfitters', weight: 0.7 },
  { id: 'CUST-125', name: 'Crescent Hospitality', weight: 0.7 },
  { id: 'CUST-126', name: 'Westfield Motors', weight: 0.65 },
  { id: 'CUST-127', name: 'Valley View Farms', weight: 0.65 },
  { id: 'CUST-128', name: 'Atlas Packaging', weight: 0.6 },
  { id: 'CUST-129', name: 'Evergreen Biotech', weight: 0.8 },
  { id: 'CUST-130', name: 'Harborline Energy', weight: 0.75 },
];

function pickWeighted<T extends { weight: number }>(rng: () => number, items: T[]): T {
  const total = items.reduce((s, i) => s + i.weight, 0);
  let r = rng() * total;
  for (const item of items) {
    r -= item.weight;
    if (r <= 0) return item;
  }
  return items[items.length - 1];
}

export const SAMPLE_HEADERS = [
  'order_id',
  'order_date',
  'customer_id',
  'customer_name',
  'product',
  'category',
  'region',
  'quantity',
  'unit_price',
  'discount',
  'revenue',
];

export function generateSampleSalesDataset(): RawRow[] {
  const rng = createRng(20250419);
  const rows: RawRow[] = [];

  const yearConfigs = [
    { year: 2023, orderCount: 270 },
    { year: 2024, orderCount: 315 },
    { year: 2025, orderCount: 360 },
  ];

  let orderCounter = 1001;

  for (const { year, orderCount } of yearConfigs) {
    for (let i = 0; i < orderCount; i++) {
      // Natural Q4 seasonality lift
      const seasonalMonth =
        rng() < 0.34
          ? 9 + Math.floor(rng() * 3) // Oct-Dec
          : Math.floor(rng() * 9); // Jan-Sep
      const maxDay = new Date(Date.UTC(year, seasonalMonth + 1, 0)).getUTCDate();
      const day = 1 + Math.floor(rng() * maxDay);
      const mm = String(seasonalMonth + 1).padStart(2, '0');
      const dd = String(day).padStart(2, '0');
      const orderDate = `${year}-${mm}-${dd}`;
      const orderId = `ORD-${year}-${orderCounter++}`;
      const customer = pickWeighted(rng, CUSTOMERS);
      const region = pickWeighted(rng, REGIONS).name;

      // 1 to 2 line items per order (~31% multi-item orders)
      const lineItems = rng() < 0.31 ? 2 : 1;
      const usedProducts = new Set<string>();

      for (let l = 0; l < lineItems; l++) {
        let item = pickWeighted(rng, CATALOG);
        if (usedProducts.has(item.product)) {
          item = CATALOG[(CATALOG.indexOf(item) + 1) % CATALOG.length];
        }
        usedProducts.add(item.product);

        const qty =
          item.category === 'Supplies'
            ? 2 + Math.floor(rng() * 15)
            : 1 + Math.floor(rng() * 5);

        const priceVariance = 0.95 + rng() * 0.1;
        const unitPrice = Number((item.basePrice * priceVariance).toFixed(2));
        const discountTiers = [0, 0, 0, 0.05, 0.05, 0.1, 0.15, 0.2];
        const discount = discountTiers[Math.floor(rng() * discountTiers.length)];
        const revenue = Number((qty * unitPrice * (1 - discount)).toFixed(2));

        rows.push({
          order_id: orderId,
          order_date: orderDate,
          customer_id: customer.id,
          customer_name: customer.name,
          product: item.product,
          category: item.category,
          region,
          quantity: qty,
          unit_price: unitPrice,
          discount,
          revenue,
        });
      }
    }
  }

  // Inject realistic raw-data defects deterministically for validation practice:
  const mutateAt = (idx: number, patch: Partial<RawRow>) => {
    if (idx < rows.length) {
      rows[idx] = { ...rows[idx], ...patch };
    }
  };

  // 1. Missing values (region, customer_name, unit_price, discount, category, revenue)
  for (const idx of [14, 42, 88, 390, 520, 745, 980]) {
    mutateAt(idx, { region: idx % 2 === 0 ? '' : null });
  }
  for (const idx of [125, 295, 610, 840]) {
    mutateAt(idx, { customer_name: idx % 2 === 0 ? null : '' });
  }
  for (const idx of [61, 174, 432, 690, 912, 1105]) {
    mutateAt(idx, { unit_price: idx % 2 === 0 ? '' : null });
  }
  for (const idx of [33, 109, 278, 540, 804]) {
    mutateAt(idx, { discount: idx % 2 === 0 ? '' : null });
  }
  for (const idx of [315, 588, 815]) {
    mutateAt(idx, { category: '' });
  }
  for (const idx of [210, 640, 1020]) {
    mutateAt(idx, { revenue: null });
  }

  // 2. Casing and whitespace inconsistencies
  mutateAt(8, { region: ' north ' });
  mutateAt(29, { region: 'WEST' });
  mutateAt(73, { category: 'technology ' });
  mutateAt(141, { category: 'FURNITURE' });
  mutateAt(204, { product: '  Mechanical Keyboard  ' });
  mutateAt(259, { region: 'south' });
  mutateAt(302, { category: ' office equipment' });
  mutateAt(477, { region: '  East' });
  mutateAt(622, { category: 'SUPPLIES ' });
  mutateAt(899, { product: 'standing desk frame' });

  // 3. Invalid dates & numeric range anomalies
  mutateAt(53, { order_date: 'not-a-date' });
  mutateAt(217, { order_date: '2024-13-45' });
  mutateAt(712, { order_date: '32/01/2025' });
  mutateAt(96, { quantity: -2, revenue: -318.0 });
  mutateAt(246, { unit_price: -120.0, revenue: -240.0 });
  mutateAt(675, { quantity: -1, revenue: -449.0 });
  mutateAt(163, { discount: 1.35 });
  mutateAt(930, { discount: -0.15 });

  // 4. Exact duplicate records (12 rows)
  const exactDupIndices = [5, 37, 81, 148, 223, 291, 380, 495, 612, 730, 860, 1040];
  for (const idx of exactDupIndices) {
    if (rows[idx]) {
      rows.push({ ...rows[idx] });
    }
  }

  // 5. Business-key duplicates (same order_id + product, altered quantity/discount/revenue)
  for (const idx of [19, 112, 410, 777]) {
    if (rows[idx]) {
      const baseQty = Number(rows[idx].quantity || 1);
      const basePrice = Number(rows[idx].unit_price || 0);
      rows.push({
        ...rows[idx],
        quantity: baseQty + 1,
        revenue: Number(((baseQty + 1) * basePrice).toFixed(2)),
      });
    }
  }

  return rows;
}
