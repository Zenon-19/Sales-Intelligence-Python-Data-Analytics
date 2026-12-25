import * as XLSX from 'xlsx';
import type { RawRow } from '../types/analytics';

export interface ParsedFileResult {
  headers: string[];
  rows: RawRow[];
  sheetNames: string[];
  selectedSheet: string;
  sourceType: 'csv' | 'excel';
  workbook?: XLSX.WorkBook;
}

/**
 * Safely parse uploaded CSV, XLSX, or XLS files into normalized RawRow objects.
 * Never mutates source bytes; preserves raw values for the validation stage.
 */
export async function parseUploadedFile(file: File): Promise<ParsedFileResult> {
  const name = file.name.toLowerCase();
  const isCsv = name.endsWith('.csv') || name.endsWith('.tsv') || file.type === 'text/csv';
  const isExcel =
    name.endsWith('.xlsx') ||
    name.endsWith('.xls') ||
    name.endsWith('.ods') ||
    file.type.includes('spreadsheet') ||
    file.type.includes('excel');

  if (!isCsv && !isExcel) {
    throw new Error(
      'Unsupported file format. Please upload a .csv, .xlsx, or .xls dataset.'
    );
  }

  if (file.size === 0) {
    throw new Error('The selected file is empty (0 bytes). Please choose a valid dataset.');
  }

  if (file.size > 25 * 1024 * 1024) {
    throw new Error('File exceeds the 25 MB browser limit. Please upload a smaller extract.');
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, {
    type: 'array',
    cellDates: true,
    raw: false,
  });

  if (!workbook.SheetNames.length) {
    throw new Error('No worksheets or data tables were found in this file.');
  }

  const firstSheet = workbook.SheetNames[0];
  const { headers, rows } = extractSheetRows(workbook, firstSheet);

  if (headers.length === 0 || rows.length === 0) {
    throw new Error(
      `Sheet "${firstSheet}" contains no readable data rows. Ensure the first row contains column headers.`
    );
  }

  return {
    headers,
    rows,
    sheetNames: workbook.SheetNames,
    selectedSheet: firstSheet,
    sourceType: isExcel ? 'excel' : 'csv',
    workbook: isExcel ? workbook : undefined,
  };
}

export function extractSheetRows(
  workbook: XLSX.WorkBook,
  sheetName: string
): { headers: string[]; rows: RawRow[] } {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) {
    throw new Error(`Worksheet "${sheetName}" could not be found.`);
  }

  const matrix = XLSX.utils.sheet_to_json<(string | number | boolean | Date | null)[]>(sheet, {
    header: 1,
    defval: null,
    raw: false,
  });

  if (!matrix.length) {
    return { headers: [], rows: [] };
  }

  const headerRow = matrix[0] || [];
  const headers = headerRow.map((h, i) => {
    const cleaned = String(h ?? '').trim();
    return cleaned || `column_${i + 1}`;
  });

  // Deduplicate duplicate column headers cleanly
  const seen = new Map<string, number>();
  const uniqueHeaders = headers.map((h) => {
    const count = seen.get(h) ?? 0;
    seen.set(h, count + 1);
    return count === 0 ? h : `${h}_${count + 1}`;
  });

  const rows: RawRow[] = [];
  for (let r = 1; r < matrix.length; r++) {
    const line = matrix[r];
    if (!line || line.every((cell) => cell === null || cell === undefined || String(cell).trim() === '')) {
      continue;
    }
    const obj: RawRow = {};
    uniqueHeaders.forEach((col, cIdx) => {
      const val = line[cIdx];
      obj[col] = val instanceof Date ? val.toISOString().slice(0, 10) : val ?? null;
    });
    rows.push(obj);
  }

  return { headers: uniqueHeaders, rows };
}

export function rowsToCsvString(headers: string[], rows: Record<string, unknown>[]): string {
  const escape = (val: unknown) => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [headers.map(escape).join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => escape(row[h])).join(','));
  }
  return lines.join('\n');
}

export function triggerFileDownload(content: string | Blob, fileName: string, mimeType?: string) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
