import { CheckCircle2, Circle, FolderTree, Terminal } from 'lucide-react';

const ROADMAP = [
  { step: 1, title: 'Initial Setup', detail: 'Folder structure, requirements.txt, .gitignore, pyproject.toml, Git, README', done: true },
  { step: 2, title: 'Realistic Sales Dataset', detail: '1,250 raw records in data/raw/sales_raw.csv via src/generate_dataset.py + 5 passing tests', done: true },
  { step: 3, title: 'Data Processing & Cleaning', detail: 'CSV/Excel loaders, schema validation, imputation, deduplication, export', done: false },
  { step: 4, title: 'Exploratory Data Analysis', detail: 'Pandas & NumPy answering 10+ business questions', done: false },
  { step: 5, title: 'SQLite & Analytical SQL', detail: 'Load cleaned records & execute regional/customer/product SQL', done: false },
  { step: 6, title: 'Visualizations', detail: 'Matplotlib & Seaborn charts exported to reports/charts/', done: false },
  { step: 7, title: 'Business Insights Report', detail: 'Evidence-backed KPI & recommendations report', done: false },
  { step: 8, title: 'Automated Testing', detail: 'Pytest suite for loading, validation, cleaning & KPIs', done: false },
  { step: 9, title: 'Streamlit Dashboard', detail: 'Interactive filters, KPI cards, charts & customer view', done: false },
  { step: 10, title: 'Final Portfolio Delivery', detail: 'Notebooks, cleaned data, SQL scripts, README polish', done: false },
];

export function PythonStudioView() {
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs xl:col-span-7">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Python Project Roadmap (<code className="font-mono text-sm">sales-intelligence/</code>)
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Incremental, mentor-guided build. Steps 1 and 2 are generated and verified on disk.
        </p>

        <ol className="mt-5 space-y-2.5">
          {ROADMAP.map((item) => (
            <li
              key={item.step}
              className={`flex items-start gap-3 rounded-xl border p-3 ${
                item.done
                  ? 'border-emerald-200 bg-emerald-50/40'
                  : 'border-slate-200 bg-white'
              }`}
            >
              {item.done ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
              )}
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Step {item.step}: {item.title}
                </p>
                <p className="text-xs text-slate-600">{item.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="space-y-6 xl:col-span-5">
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <FolderTree className="h-4 w-4 text-slate-600" />
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Active Artifacts (Steps 1–2)
            </h3>
          </div>
          <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-slate-100">
{`sales-intelligence/
├── data/raw/sales_raw.csv        # 1,250 raw rows (134 KB)
├── data/processed/               # Ready for Step 3
├── data/database/                # Ready for Step 5
├── src/
│   ├── __init__.py
│   └── generate_dataset.py       # Deterministic stdlib generator
├── tests/
│   ├── __init__.py
│   └── test_step2_dataset.py     # 5/5 passing tests
├── verify_setup.py               # Step 1 verifier
├── requirements.txt
├── pyproject.toml
└── README.md`}
          </pre>
        </section>

        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-slate-600" />
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Run &amp; Verify Locally
            </h3>
          </div>
          <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-slate-100">
{`cd sales-intelligence
python3 verify_setup.py
python3 src/generate_dataset.py
python3 -m unittest discover -s tests -v`}
          </pre>
          <p className="mt-3 text-xs text-slate-500">
            Both <code className="font-mono">generate_dataset.py</code> and{' '}
            <code className="font-mono">test_step2_dataset.py</code> use only Python&apos;s
            standard library so they run cleanly before installing Pandas/Pytest.
          </p>
        </section>
      </div>
    </div>
  );
}
