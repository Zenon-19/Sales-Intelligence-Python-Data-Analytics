import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Database as DbIcon, Download, Play, Table2 } from 'lucide-react';
import type { Database } from 'sql.js';
import type { CleanRecord, SqlQueryResult } from '../types/analytics';
import { rowsToCsvString, triggerFileDownload } from '../utils/parser';
import {
  createSalesDatabase,
  executeSqlQuery,
  SQL_PRESET_QUERIES,
  SQL_TABLE_SCHEMA,
} from '../utils/sqlEngine';

interface SqlWorkbenchViewProps {
  cleanedRows: CleanRecord[];
}

export function SqlWorkbenchView({ cleanedRows }: SqlWorkbenchViewProps) {
  const dbRef = useRef<Database | null>(null);
  const [dbStatus, setDbStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [dbError, setDbError] = useState<string | null>(null);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(SQL_PRESET_QUERIES[0].id);
  const [sqlText, setSqlText] = useState<string>(SQL_PRESET_QUERIES[0].sql);
  const [result, setResult] = useState<SqlQueryResult | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      setDbStatus('loading');
      setDbError(null);
      try {
        const nextDb = await createSalesDatabase(cleanedRows);
        if (cancelled) {
          nextDb.close();
          return;
        }
        if (dbRef.current) {
          dbRef.current.close();
        }
        dbRef.current = nextDb;
        setDbStatus('ready');
        setResult(executeSqlQuery(nextDb, sqlText));
      } catch (err) {
        if (!cancelled) {
          setDbStatus('error');
          setDbError(
            err instanceof Error ? err.message : 'Unable to initialize SQLite engine in browser.'
          );
        }
      }
    }

    init();

    return () => {
      cancelled = true;
    };
    // Rebuild the in-memory SQLite table whenever cleanedRows changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleanedRows]);

  useEffect(() => {
    return () => {
      if (dbRef.current) {
        dbRef.current.close();
        dbRef.current = null;
      }
    };
  }, []);

  function runQuery(queryToRun = sqlText) {
    if (!dbRef.current) return;
    setResult(executeSqlQuery(dbRef.current, queryToRun));
  }

  function handleSelectPreset(presetId: string) {
    const preset = SQL_PRESET_QUERIES.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedPresetId(preset.id);
    setSqlText(preset.sql);
    runQuery(preset.sql);
  }

  function handleExportCsv() {
    if (!result || result.columns.length === 0 || result.rows.length === 0) return;
    const objects = result.rows.map((vals) => {
      const obj: Record<string, unknown> = {};
      result.columns.forEach((col, i) => {
        obj[col] = vals[i];
      });
      return obj;
    });
    const csv = rowsToCsvString(result.columns, objects);
    triggerFileDownload(csv, `sql_result_${selectedPresetId}.csv`, 'text/csv;charset=utf-8');
  }

  const activePreset = SQL_PRESET_QUERIES.find((p) => p.id === selectedPresetId);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Left Rail: Preset Queries & Table Schema */}
      <aside className="space-y-5 xl:col-span-4">
        <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="mb-3 flex items-center gap-2">
            <DbIcon className="h-4 w-4 text-slate-600" />
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Analytical SQL Presets
            </h2>
          </div>
          <div className="space-y-1.5">
            {SQL_PRESET_QUERIES.map((preset) => {
              const active = preset.id === selectedPresetId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`w-full rounded-xl border px-3 py-2.5 text-left transition ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <p className="text-xs font-semibold">{preset.title}</p>
                  <p
                    className={`mt-0.5 text-[11px] ${
                      active ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {preset.concept}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Table2 className="h-4 w-4 text-slate-600" />
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Table: <code className="font-mono">sales</code>
              </h3>
            </div>
            <span className="text-[11px] font-medium tabular-nums text-slate-500">
              {cleanedRows.length} rows
            </span>
          </div>
          <ul className="max-h-72 space-y-1.5 overflow-y-auto pr-1 text-xs">
            {SQL_TABLE_SCHEMA.map((col) => (
              <li
                key={col.column}
                className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5"
              >
                <span className="font-mono font-medium text-slate-800">{col.column}</span>
                <span className="font-mono text-[10px] text-slate-500">{col.type}</span>
              </li>
            ))}
          </ul>
        </section>
      </aside>

      {/* Main Editor + Output Table */}
      <div className="space-y-5 xl:col-span-8">
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Interactive SQLite Workbench
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {activePreset ? activePreset.description : 'Query the cleaned sales table directly in SQLite.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={!result || result.rows.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => runQuery()}
                disabled={dbStatus !== 'ready'}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                Run Query
              </button>
            </div>
          </div>

          <label htmlFor="sql-editor" className="sr-only">
            SQL query editor
          </label>
          <textarea
            id="sql-editor"
            value={sqlText}
            onChange={(e) => setSqlText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                runQuery();
              }
            }}
            spellCheck={false}
            rows={10}
            className="mt-4 w-full rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>
              Engine: SQLite (WebAssembly) · Press <kbd className="rounded border border-slate-300 bg-slate-100 px-1 py-0.5 font-mono text-[10px]">Ctrl+Enter</kbd> to run
            </span>
            {result && !result.error && (
              <span className="tabular-nums">
                {result.rowCount} row(s) returned in {result.executionMs} ms
              </span>
            )}
          </div>
        </section>

        {dbStatus === 'loading' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading SQLite engine and indexing {cleanedRows.length} sales records…
          </div>
        )}

        {dbStatus === 'error' && dbError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{dbError}</span>
          </div>
        )}

        {dbStatus === 'ready' && result?.error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="font-mono text-xs">{result.error}</span>
          </div>
        )}

        {dbStatus === 'ready' && result && !result.error && (
          <section className="rounded-2xl border border-slate-200/90 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
              <h3 className="font-display text-sm font-semibold text-slate-900">Query Results</h3>
              <span className="text-xs tabular-nums text-slate-500">
                {result.columns.length} columns · {result.rowCount} rows
              </span>
            </div>
            {result.columns.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">Query executed with no tabular output.</p>
            ) : (
              <div className="max-h-96 overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 font-mono text-[11px] font-semibold text-slate-600">
                    <tr>
                      {result.columns.map((col) => (
                        <th key={col} className="whitespace-nowrap px-4 py-2.5">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {result.rows.map((vals, rIdx) => (
                      <tr key={rIdx} className="hover:bg-slate-50/70">
                        {vals.map((v, cIdx) => (
                          <td
                            key={cIdx}
                            className="whitespace-nowrap px-4 py-2 text-slate-800"
                          >
                            {v === null ? <span className="text-slate-400">NULL</span> : String(v)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
