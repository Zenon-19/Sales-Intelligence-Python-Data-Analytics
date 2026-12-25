"""Step 2: Generate a realistic, reproducible raw sales dataset (1,200+ rows).

Uses only Python's standard library (csv, datetime, pathlib, random) so it runs
in any Python 3.10+ environment before or after installing third-party packages.

The generated dataset is written strictly to ``data/raw/sales_raw.csv`` and
includes intentional real-world data-quality issues (missing values, exact
duplicates, key duplicates, casing/whitespace inconsistencies, invalid dates,
and negative quantity/unit price values) for cleaning practice in Step 3.
"""

from __future__ import annotations

import csv
from dataclasses import dataclass
from datetime import date, timedelta
from pathlib import Path
import random
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
RAW_OUTPUT_PATH = PROJECT_ROOT / "data" / "raw" / "sales_raw.csv"

REQUIRED_COLUMNS: tuple[str, ...] = (
    "order_id",
    "order_date",
    "customer_id",
    "customer_name",
    "product",
    "category",
    "region",
    "quantity",
    "unit_price",
    "revenue",
)


@dataclass(frozen=True)
class CatalogItem:
    product: str
    category: str
    base_price: float
    weight: float


CATALOG: tuple[CatalogItem, ...] = (
    CatalogItem("Ergonomic Task Chair", "Furniture", 449.00, 1.4),
    CatalogItem("Standing Desk Frame", "Furniture", 589.00, 1.1),
    CatalogItem("Modular Bookcase", "Furniture", 329.00, 0.7),
    CatalogItem("Conference Table 8ft", "Furniture", 899.00, 0.45),
    CatalogItem("Ultrawide Monitor 34\"", "Technology", 679.00, 1.5),
    CatalogItem("Mechanical Keyboard", "Technology", 159.00, 1.8),
    CatalogItem("Noise-Canceling Headset", "Technology", 249.00, 1.3),
    CatalogItem("USB-C Docking Station", "Technology", 189.00, 1.2),
    CatalogItem("Laser Multifunction Printer", "Office Equipment", 399.00, 0.9),
    CatalogItem("Smart Conference Cam", "Office Equipment", 499.00, 0.8),
    CatalogItem("Paper Shredder Pro", "Office Equipment", 179.00, 0.6),
    CatalogItem("Archival Binder Pack", "Supplies", 34.50, 1.5),
    CatalogItem("Heavyweight Copy Paper", "Supplies", 46.00, 1.6),
    CatalogItem("Whiteboard Marker Set", "Supplies", 22.00, 1.3),
)

REGIONS: tuple[tuple[str, float], ...] = (
    ("North", 0.31),
    ("West", 0.28),
    ("South", 0.23),
    ("East", 0.18),
)

CUSTOMERS: tuple[tuple[str, str, float], ...] = (
    ("CUST-101", "Northwind Trading Co.", 3.4),
    ("CUST-102", "Harborview Logistics", 3.1),
    ("CUST-103", "Summit Architectural Group", 2.9),
    ("CUST-104", "Cedar Creek Clinics", 2.7),
    ("CUST-105", "Brightline Media", 2.5),
    ("CUST-106", "Redwood Systems", 2.0),
    ("CUST-107", "Alder & Sons Hardware", 1.9),
    ("CUST-108", "Bluewater Consulting", 1.8),
    ("CUST-109", "Oakridge Academy", 1.7),
    ("CUST-110", "Keystone Manufacturing", 1.6),
    ("CUST-111", "Meadowbrook Foods", 1.5),
    ("CUST-112", "Ironwood Engineering", 1.2),
    ("CUST-113", "Solstice Design Lab", 1.1),
    ("CUST-114", "Cascade Retail Group", 1.0),
    ("CUST-115", "Meridian Health Partners", 0.95),
    ("CUST-116", "Lakeshore Publishing", 0.9),
    ("CUST-117", "Granite Legal LLP", 0.9),
    ("CUST-118", "Silverpine Studio", 0.85),
    ("CUST-119", "Beacon Financial", 0.85),
    ("CUST-120", "Pacific Coast Freight", 0.8),
    ("CUST-121", "Maple Street Roasters", 0.8),
    ("CUST-122", "Riverbend Interiors", 0.75),
    ("CUST-123", "Clearview Optics", 0.75),
    ("CUST-124", "Timberline Outfitters", 0.7),
    ("CUST-125", "Crescent Hospitality", 0.7),
    ("CUST-126", "Westfield Motors", 0.65),
    ("CUST-127", "Valley View Farms", 0.65),
    ("CUST-128", "Atlas Packaging", 0.6),
    ("CUST-129", "Evergreen Biotech", 0.8),
    ("CUST-130", "Harborline Energy", 0.75),
)


def _pick_seasonal_date(rng: random.Random, year: int) -> str:
    """Return an ISO date string with realistic Q4 (Oct-Dec) seasonality lift."""
    month = rng.randint(10, 12) if rng.random() < 0.34 else rng.randint(1, 9)
    first_of_next = date(year + 1, 1, 1) if month == 12 else date(year, month + 1, 1)
    max_day = (first_of_next - timedelta(days=1)).day
    day = rng.randint(1, max_day)
    return date(year, month, day).isoformat()


def generate_raw_sales_records(seed: int = 20250419) -> list[dict[str, Any]]:
    """Build deterministic sales records across 2023-2025 with realistic anomalies."""
    rng = random.Random(seed)
    rows: list[dict[str, Any]] = []

    catalog_weights = [item.weight for item in CATALOG]
    region_names = [r[0] for r in REGIONS]
    region_weights = [r[1] for r in REGIONS]
    customer_weights = [c[2] for c in CUSTOMERS]

    year_orders = (
        (2023, 270),
        (2024, 315),
        (2025, 360),
    )

    order_seq = 1001
    for year, order_count in year_orders:
        for _ in range(order_count):
            order_id = f"ORD-{year}-{order_seq}"
            order_seq += 1
            order_date = _pick_seasonal_date(rng, year)
            customer_id, customer_name, _ = rng.choices(CUSTOMERS, weights=customer_weights, k=1)[0]
            region = rng.choices(region_names, weights=region_weights, k=1)[0]

            line_count = 2 if rng.random() < 0.31 else 1
            used_products: set[str] = set()

            for _line in range(line_count):
                item = rng.choices(CATALOG, weights=catalog_weights, k=1)[0]
                if item.product in used_products:
                    idx = (CATALOG.index(item) + 1) % len(CATALOG)
                    item = CATALOG[idx]
                used_products.add(item.product)

                quantity = rng.randint(2, 16) if item.category == "Supplies" else rng.randint(1, 5)
                unit_price = round(item.base_price * rng.uniform(0.95, 1.05), 2)
                revenue = round(quantity * unit_price, 2)

                rows.append(
                    {
                        "order_id": order_id,
                        "order_date": order_date,
                        "customer_id": customer_id,
                        "customer_name": customer_name,
                        "product": item.product,
                        "category": item.category,
                        "region": region,
                        "quantity": quantity,
                        "unit_price": unit_price,
                        "revenue": revenue,
                    }
                )

    return _inject_quality_issues(rows)


def _inject_quality_issues(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Deterministically inject realistic data-quality issues for Step 3 cleaning practice."""
    def patch(index: int, **updates: Any) -> None:
        if index < len(rows):
            rows[index].update(updates)

    # 1. Missing values across categorical and numeric columns
    for idx in (14, 42, 88, 390, 520, 745, 980):
        patch(idx, region="")
    for idx in (125, 295, 610, 840):
        patch(idx, customer_name="")
    for idx in (61, 174, 432, 690, 912, 1105):
        patch(idx, unit_price="")
    for idx in (315, 588, 815):
        patch(idx, category="")
    for idx in (210, 640, 1020):
        patch(idx, revenue="")

    # 2. Casing and whitespace inconsistencies
    patch(8, region=" north ")
    patch(29, region="WEST")
    patch(73, category="technology ")
    patch(141, category="FURNITURE")
    patch(204, product="  Mechanical Keyboard  ")
    patch(259, region="south")
    patch(302, category=" office equipment")
    patch(477, region="  East")
    patch(622, category="SUPPLIES ")
    patch(899, product="standing desk frame")

    # 3. Malformed dates & negative numeric anomalies
    patch(53, order_date="not-a-date")
    patch(217, order_date="2024-13-45")
    patch(712, order_date="32/01/2025")
    patch(96, quantity=-2, revenue=-318.00)
    patch(246, unit_price=-120.00, revenue=-240.00)
    patch(675, quantity=-1, revenue=-449.00)

    # 4. Exact duplicate rows (12 records)
    exact_dup_indices = (5, 37, 81, 148, 223, 291, 380, 495, 612, 730, 860, 1040)
    for idx in exact_dup_indices:
        if idx < len(rows):
            rows.append(dict(rows[idx]))

    # 5. Business-key duplicates (same order_id + product, altered quantity/revenue)
    for idx in (19, 112, 410, 777):
        if idx < len(rows):
            dup = dict(rows[idx])
            qty = dup["quantity"] if isinstance(dup["quantity"], int) else 1
            price = dup["unit_price"] if isinstance(dup["unit_price"], (int, float)) else 0.0
            dup["quantity"] = qty + 1
            dup["revenue"] = round((qty + 1) * float(price), 2)
            rows.append(dup)

    return rows


def write_csv(rows: list[dict[str, Any]], output_path: Path = RAW_OUTPUT_PATH) -> Path:
    """Write rows cleanly to UTF-8 CSV without altering existing schema order."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=REQUIRED_COLUMNS)
        writer.writeheader()
        writer.writerows(rows)
    return output_path


def main() -> int:
    rows = generate_raw_sales_records()
    out_path = write_csv(rows)
    missing_cells = sum(
        1 for r in rows for col in REQUIRED_COLUMNS if r.get(col) in (None, "")
    )
    print(f"Generated {len(rows)} raw sales records -> {out_path}")
    print(f"Columns ({len(REQUIRED_COLUMNS)}): {', '.join(REQUIRED_COLUMNS)}")
    print(f"Intentional missing cells injected: {missing_cells}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
