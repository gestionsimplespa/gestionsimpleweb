/**
 * Lectura flexible de Excel (XLSX / XLS) con SheetJS.
 * No asume estructura fija: detecta la fila de encabezados, conserva los nombres
 * originales de las columnas y los valores tal como Excel los muestra.
 */
import * as XLSX from "xlsx";

export type CellValue = string | null;

export const MAX_IMPORT_ROWS = 50_000;
const EXCEL_ERRORS = new Set(["#N/A", "#REF!", "#VALUE!", "#DIV/0!", "#NAME?", "#NUM!", "#NULL!", "#SPILL!", "#CALC!"]);

export type ParsedWorkbook = {
  workbook: XLSX.WorkBook;
  sheetNames: string[];
};

export type SheetIssue = { type: "error" | "warning" | "info"; message: string };

/** Vínculos de una fila: índice de columna → URL (solo http, https, mailto o tel). */
export type RowLinks = Record<number, string>;

const SAFE_LINK = /^(https?:\/\/|mailto:|tel:)/i;

/** Devuelve la URL solo si usa un protocolo seguro; descarta javascript:, file:, rutas locales, etc. */
export function safeLink(url: unknown): string | null {
  if (typeof url !== "string") return null;
  const u = url.trim();
  if (!SAFE_LINK.test(u) || u.length > 2048) return null;
  try {
    if (/^https?:/i.test(u)) new URL(u);
  } catch {
    return null;
  }
  return u;
}

export type SheetPreview = {
  sheetName: string;
  /** Fila de encabezados (1 = primera fila de la hoja). */
  headerRow: number;
  headers: string[];
  /** Filas de datos (sin la fila de encabezados), con su número de fila en Excel. */
  rows: { excelRow: number; values: CellValue[]; links: RowLinks | null; empty: boolean; errorCols: number[] }[];
  totalRows: number;
  emptyRows: number;
  rowsWithErrors: number;
  issues: SheetIssue[];
  /** Encabezados vacíos reemplazados por "Columna X" para poder mostrarlos. */
  unnamedColumns: number[];
};

export async function readWorkbook(file: File): Promise<ParsedWorkbook> {
  const data = await file.arrayBuffer();
  const workbook = XLSX.read(data, { type: "array", cellDates: true, cellNF: true, dense: false });
  return { workbook, sheetNames: workbook.SheetNames.slice() };
}

function cellToText(v: unknown): CellValue {
  if (v === null || v === undefined) return null;
  const s = String(v);
  return s.trim() === "" ? null : s;
}

function columnLetter(index: number): string {
  let n = index + 1;
  let s = "";
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** Matriz completa de la hoja como texto (valores formateados como en Excel). */
function sheetMatrix(ws: XLSX.WorkSheet): { matrix: CellValue[][]; firstRow: number } {
  const ref = ws["!ref"];
  if (!ref) return { matrix: [], firstRow: 1 };
  const range = XLSX.utils.decode_range(ref);
  const raw = XLSX.utils.sheet_to_json<unknown[]>(ws, {
    header: 1,
    raw: false,
    defval: null,
    blankrows: true,
    dateNF: "dd-mm-yyyy",
  });
  const matrix = raw.map((r) => (Array.isArray(r) ? r.map(cellToText) : []));
  return { matrix, firstRow: range.s.r + 1 };
}

/**
 * Hipervínculos de la hoja (por ejemplo, un CI que abre su imagen en Google Drive).
 * Clave: índice de fila de la matriz → { índice de columna: URL }.
 */
function sheetLinks(ws: XLSX.WorkSheet): { links: Map<number, RowLinks>; unsafe: number } {
  const links = new Map<number, RowLinks>();
  let unsafe = 0;
  const ref = ws["!ref"];
  if (!ref) return { links, unsafe };
  const range = XLSX.utils.decode_range(ref);
  for (const addr of Object.keys(ws)) {
    if (addr[0] === "!") continue;
    const cell = ws[addr] as XLSX.CellObject;
    if (!cell?.l?.Target) continue;
    const url = safeLink(cell.l.Target);
    if (!url) {
      unsafe++;
      continue;
    }
    const { r, c } = XLSX.utils.decode_cell(addr);
    const row = r - range.s.r;
    const col = c - range.s.c;
    const entry = links.get(row) ?? {};
    entry[col] = url;
    links.set(row, entry);
  }
  return { links, unsafe };
}

/** Sugiere la fila de encabezados: la primera fila "suficientemente llena" entre las 30 primeras. */
export function detectHeaderRow(ws: XLSX.WorkSheet): number {
  const { matrix, firstRow } = sheetMatrix(ws);
  const sample = matrix.slice(0, 30);
  const counts = sample.map((r) => r.filter((c) => c !== null).length);
  const max = Math.max(0, ...counts);
  if (max === 0) return firstRow;
  const threshold = Math.max(1, Math.ceil(max * 0.6));
  const idx = counts.findIndex((c) => c >= threshold);
  return firstRow + Math.max(0, idx);
}

export function buildSheetPreview(wb: XLSX.WorkBook, sheetName: string, headerRow?: number): SheetPreview {
  const ws = wb.Sheets[sheetName];
  const issues: SheetIssue[] = [];
  if (!ws) {
    return {
      sheetName, headerRow: 1, headers: [], rows: [], totalRows: 0, emptyRows: 0, rowsWithErrors: 0,
      issues: [{ type: "error", message: "No fue posible leer la hoja seleccionada." }], unnamedColumns: [],
    };
  }
  const { matrix, firstRow } = sheetMatrix(ws);
  if (matrix.length === 0) {
    return {
      sheetName, headerRow: 1, headers: [], rows: [], totalRows: 0, emptyRows: 0, rowsWithErrors: 0,
      issues: [{ type: "error", message: "La hoja está vacía." }], unnamedColumns: [],
    };
  }

  const hRow = headerRow ?? detectHeaderRow(ws);
  const hIdx = Math.min(Math.max(hRow - firstRow, 0), matrix.length - 1);
  const headerCells = matrix[hIdx] ?? [];
  const dataMatrix = matrix.slice(hIdx + 1);

  // Ancho real: el máximo entre encabezados y datos, recortando columnas totalmente vacías al final.
  let width = headerCells.length;
  for (const r of dataMatrix) width = Math.max(width, r.length);
  const colHasData = (c: number) =>
    headerCells[c] !== null && headerCells[c] !== undefined ? true : dataMatrix.some((r) => r[c] !== null && r[c] !== undefined);
  while (width > 0 && !colHasData(width - 1)) width--;

  const unnamedColumns: number[] = [];
  const headers = Array.from({ length: width }, (_, c) => {
    const h = headerCells[c];
    if (h === null || h === undefined) {
      unnamedColumns.push(c);
      return `Columna ${columnLetter(c)}`;
    }
    return h.trim();
  });

  if (dataMatrix.length > MAX_IMPORT_ROWS) {
    issues.push({
      type: "error",
      message: `La hoja tiene ${dataMatrix.length.toLocaleString("es-CL")} filas; el máximo por importación es ${MAX_IMPORT_ROWS.toLocaleString("es-CL")}. Divida el archivo.`,
    });
  }

  const { links: linkMap, unsafe: unsafeLinks } = sheetLinks(ws);
  let emptyRows = 0;
  let rowsWithErrors = 0;
  let linkedCells = 0;
  let orphanLinks = 0;
  const rows = dataMatrix.slice(0, MAX_IMPORT_ROWS).map((r, i) => {
    const values: CellValue[] = Array.from({ length: width }, (_, c) => r[c] ?? null);
    // Una fila sin valores visibles se considera vacía aunque conserve vínculos antiguos.
    const empty = values.every((v) => v === null);
    const errorCols: number[] = [];
    values.forEach((v, c) => {
      if (v !== null && EXCEL_ERRORS.has(v.trim())) errorCols.push(c);
    });
    const rowLinks = linkMap.get(hIdx + 1 + i);
    let links: RowLinks | null = null;
    if (rowLinks) {
      for (const [col, url] of Object.entries(rowLinks)) {
        const c = Number(col);
        if (empty || c >= width) {
          orphanLinks++;
          continue;
        }
        (links ??= {})[c] = url;
        linkedCells++;
      }
    }
    if (empty) emptyRows++;
    if (errorCols.length) rowsWithErrors++;
    return { excelRow: firstRow + hIdx + 1 + i, values, links, empty, errorCols };
  });

  if (headers.length === 0) issues.push({ type: "error", message: "No se detectaron columnas en la hoja." });
  if (rows.length === 0 || rows.every((r) => r.empty)) {
    issues.push({ type: "error", message: "La hoja no contiene registros bajo la fila de encabezados." });
  }
  if (unnamedColumns.length) {
    issues.push({
      type: "warning",
      message: `${unnamedColumns.length} columna(s) no tienen encabezado; se muestran con la letra de su columna en Excel.`,
    });
  }
  const dupes = headers.filter((h, i) => headers.indexOf(h) !== i);
  if (dupes.length) {
    issues.push({
      type: "warning",
      message: `Hay encabezados repetidos (${Array.from(new Set(dupes)).join(", ")}). Se conservan tal como están.`,
    });
  }
  if (rowsWithErrors) {
    issues.push({
      type: "warning",
      message: `${rowsWithErrors} fila(s) contienen errores de fórmula de Excel (#N/A, #REF!, etc.). Se conservan como texto.`,
    });
  }
  if (emptyRows) {
    issues.push({ type: "warning", message: `${emptyRows} fila(s) vacía(s) detectada(s).` });
  }
  if (linkedCells) {
    issues.push({
      type: "info",
      message: `${linkedCells} celda(s) contienen vínculos (por ejemplo, documentos en Google Drive). Se conservarán y podrán abrirse desde la tabla.`,
    });
  }
  if (orphanLinks) {
    issues.push({
      type: "warning",
      message: `${orphanLinks} vínculo(s) están en filas o celdas sin datos visibles y no se importarán.`,
    });
  }
  if (unsafeLinks) {
    issues.push({
      type: "warning",
      message: `${unsafeLinks} vínculo(s) apuntan a archivos locales u otros destinos no permitidos y se omitieron.`,
    });
  }
  const merges = ws["!merges"]?.length ?? 0;
  if (merges) {
    issues.push({
      type: "warning",
      message: `La hoja tiene ${merges} rango(s) de celdas combinadas: solo la primera celda de cada rango conserva el valor.`,
    });
  }

  return {
    sheetName,
    headerRow: firstRow + hIdx,
    headers,
    rows,
    totalRows: rows.length,
    emptyRows,
    rowsWithErrors,
    issues,
    unnamedColumns,
  };
}

/** Comparador natural para ordenar columnas de texto, números y fechas dd-mm-aaaa. */
const collator = new Intl.Collator("es", { numeric: true, sensitivity: "base" });
function sortKey(v: CellValue): string | number | null {
  if (v === null) return null;
  const t = v.trim();
  const num = t.replace(/\./g, "").replace(",", ".");
  if (/^-?\d+(\.\d+)?$/.test(num)) return Number(num);
  const d = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/.exec(t);
  if (d) return Number(`${d[3]}${d[2].padStart(2, "0")}${d[1].padStart(2, "0")}`);
  return t;
}
export function compareCells(a: CellValue, b: CellValue): number {
  const ka = sortKey(a);
  const kb = sortKey(b);
  if (ka === null && kb === null) return 0;
  if (ka === null) return 1;
  if (kb === null) return -1;
  if (typeof ka === "number" && typeof kb === "number") return ka - kb;
  return collator.compare(String(ka), String(kb));
}
