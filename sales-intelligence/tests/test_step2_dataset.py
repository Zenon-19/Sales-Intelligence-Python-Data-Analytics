"""Validation tests for Step 2 raw sales dataset (compatible with unittest & pytest)."""

from __future__ import annotations

import csv
import unittest

from src.generate_dataset import (
    RAW_OUTPUT_PATH,
    REQUIRED_COLUMNS,
    generate_raw_sales_records,
)


class TestStep2RawDataset(unittest.TestCase):
    def test_minimum_row_count(self) -> None:
        rows = generate_raw_sales_records()
        self.assertGreaterEqual(len(rows), 1200)

    def test_required_columns_present(self) -> None:
        rows = generate_raw_sales_records()
        self.assertEqual(tuple(rows[0].keys()), REQUIRED_COLUMNS)

    def test_deterministic_output(self) -> None:
        first = generate_raw_sales_records(seed=20250419)
        second = generate_raw_sales_records(seed=20250419)
        self.assertEqual(first, second)

    def test_contains_intentional_data_quality_issues(self) -> None:
        rows = generate_raw_sales_records()
        missing = sum(1 for r in rows for k in REQUIRED_COLUMNS if r[k] in ("", None))
        fingerprints = [tuple(str(r[k]) for k in REQUIRED_COLUMNS) for r in rows]
        exact_dups = len(fingerprints) - len(set(fingerprints))
        self.assertGreater(missing, 10)
        self.assertGreater(exact_dups, 5)

    def test_raw_csv_exists_and_matches_schema(self) -> None:
        self.assertTrue(RAW_OUTPUT_PATH.exists(), f"Missing {RAW_OUTPUT_PATH}")
        with RAW_OUTPUT_PATH.open("r", encoding="utf-8", newline="") as fh:
            reader = csv.DictReader(fh)
            self.assertEqual(tuple(reader.fieldnames or ()), REQUIRED_COLUMNS)
            data_rows = list(reader)
        self.assertGreaterEqual(len(data_rows), 1200)


if __name__ == "__main__":
    unittest.main()
