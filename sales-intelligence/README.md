# Sales Intelligence — Python Data Analytics Project

A modular, reproducible Python data analytics pipeline built step by step to turn raw sales records into validated KPIs, SQL insights, publication-ready charts, business recommendations, and an interactive Streamlit dashboard.

---

## Project Roadmap

- [x] **Step 1:** Initial Setup (folder structure, environment, `requirements.txt`, Git, README)
- [x] **Step 2:** Realistic Sales Dataset (`1,250` raw records in `data/raw/sales_raw.csv` via `src/generate_dataset.py` with intentional data-quality issues)
- [ ] **Step 3:** Data Processing & Cleaning Pipeline (`CSV` / `Excel` loaders, validation, cleaning, export)
- [ ] **Step 4:** Exploratory Data Analysis (Pandas & NumPy, 10+ business questions)
- [ ] **Step 5:** SQLite Database & Analytical SQL Queries
- [ ] **Step 6:** Visualizations (Matplotlib & Seaborn charts)
- [ ] **Step 7:** Business Insights & Recommendations Report
- [ ] **Step 8:** Automated Testing with Pytest
- [ ] **Step 9:** Interactive Streamlit Dashboard
- [ ] **Step 10:** Final Portfolio Delivery

---

## Folder Structure

```text
sales-intelligence/
├── data/
│   ├── raw/              # Untouched original CSV / Excel datasets (read-only rule)
│   ├── processed/        # Cleaned, validated, analysis-ready datasets
│   └── database/         # SQLite database file (created in Step 5)
├── src/                  # Reusable Python package (data loading, cleaning, KPIs, charts)
│   └── __init__.py
├── notebooks/            # Jupyter notebooks for exploration & storytelling
├── sql/                  # Standalone analytical SQL query files
├── reports/
│   ├── charts/           # Exported Matplotlib & Seaborn PNG charts
│   └── insights/         # Final business insights report (Markdown)
├── tests/                # Pytest automated test suite
│   └── __init__.py
├── dashboard/            # Optional Streamlit dashboard app
├── .gitignore            # Keeps virtual envs, caches, and temp files out of Git
├── pyproject.toml        # Project metadata & pytest configuration
├── requirements.txt      # Pinned Python dependencies
├── verify_setup.py       # Step 1 environment & structure verification script
└── README.md             # Project documentation
```

---

## Getting Started (Local Environment Setup)

### 1. Create and activate a virtual environment

**macOS / Linux:**
```bash
python3 -m venv .venv
source .venv/bin/activate
```

**Windows (PowerShell):**
```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
```

### 2. Install dependencies

```bash
python -m pip install --upgrade pip
pip install -r requirements.txt
```

### 3. Verify the setup

```bash
python verify_setup.py
```

---

## Data Handling Principle

Files placed inside `data/raw/` are **never modified in place**. Every transformation writes a new output inside `data/processed/` so the analysis remains 100% reproducible and auditable.
