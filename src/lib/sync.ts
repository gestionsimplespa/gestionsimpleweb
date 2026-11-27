/**
 * Sincronización del registro de firmas con un Excel de Google Drive.
 * Cada revisión descarga el archivo, lee la hoja configurada y calcula una huella del
 * contenido (encabezados, valores y vínculos). Solo si cambió se guarda una versión nueva.
 */
import { buildSheetPreview, readWorkbook, type SheetPreview } from "@/lib/excel";
import { validateExcelFile, type ExcelMime } from "@/lib/files";
import type { DataRepository, SignatureImport, SignatureSource } from "@/lib/data/types";

export const SYNC_INTERVAL_MS = 5 * 60 * 1000;
/** No se vuelve a revisar una fuente revisada hace menos de esto (evita que varios usuarios descarguen a la vez). */
export const SYNC_MIN_GAP_MS = 4 * 60 * 1000;

/** Extrae el ID desde enlaces de Drive o Google Sheets. */
export function parseDriveUrl(url: string): string | null {
  try {
    const u = new URL(url.trim());
    if (!/(^|\.)(drive|docs)\.google\.com$/.test(u.hostname)) return null;
    const m = u.pathname.match(/\/(?:file|spreadsheets)\/d\/([A-Za-z0-9_-]{20,100})/);
    if (m) return m[1];
    const id = u.searchParams.get("id");
    return id && /^[A-Za-z0-9_-]{20,100}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export type DriveFile = { file: File; mime: ExcelMime; ext: string };

export async function fetchDriveFile(fileId: string): Promise<DriveFile> {
  const res = await fetch(`/api/drive/${encodeURIComponent(fileId)}`, { cache: "no-store" });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? "No fue posible descargar el archivo de Drive.");
  }
  const name = decodeURIComponent(res.headers.get("X-File-Name") ?? "registro-drive.xlsx");
  const blob = await res.blob();
  const file = new File([blob], name, { type: blob.type });
  const v = await validateExcelFile(file);
  if (!v.ok) throw new Error(`El archivo de Drive no es un Excel válido: ${v.error}`);
  return { file: new File([blob], name, { type: v.mime }), mime: v.mime, ext: v.ext };
}

export function rowsForImport(preview: SheetPreview, skipEmpty: boolean) {
  return preview.rows
    .filter((r) => !(skipEmpty && r.empty))
    .map((r, i) => ({ row_index: i, excel_row: r.excelRow, values: r.values, links: r.links }));
}

/** Huella SHA-256 del contenido importable de la hoja. */
export async function contentHash(preview: SheetPreview, skipEmpty: boolean): Promise<string> {
  const payload = JSON.stringify({
    h: preview.headers,
    r: rowsForImport(preview, skipEmpty).map((r) => [r.values, r.links ?? null]),
  });
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function blockingIssue(preview: SheetPreview): string | null {
  return preview.issues.find((i) => i.type === "error")?.message ?? null;
}

/** Guarda una versión nueva si el contenido cambió. Devuelve la importación creada o null si no hubo cambios. */
export async function storeIfChanged(
  repo: DataRepository,
  source: SignatureSource,
  drive: DriveFile,
  preview: SheetPreview,
  onProgress?: (pct: number) => void,
): Promise<SignatureImport | null> {
  const problem = blockingIssue(preview);
  if (problem) throw new Error(problem);
  const hash = await contentHash(preview, source.skip_empty);
  const previousHash = source.last_hash;
  const won = await repo.beginSourceSync(source.id, hash);
  if (!won) return null;
  try {
    const imp = await repo.createImport(
      {
        file: drive.file,
        mime: drive.mime,
        ext: drive.ext,
        sheet_name: preview.sheetName,
        header_row: preview.headerRow,
        headers: preview.headers,
        rows: rowsForImport(preview, source.skip_empty),
        source_id: source.id,
        content_hash: hash,
      },
      onProgress,
    );
    await repo.finishSourceSync(source.id, { importId: imp.id });
    return imp;
  } catch (e) {
    // Restaura la huella anterior para que la próxima revisión vuelva a intentarlo.
    await repo
      .finishSourceSync(source.id, { error: e instanceof Error ? e.message : "Error al sincronizar", restoreHash: previousHash })
      .catch(() => {});
    throw e;
  }
}

/** Revisa una fuente: descarga, compara y, si cambió, crea la versión nueva. */
export async function syncSource(repo: DataRepository, source: SignatureSource): Promise<SignatureImport | null> {
  try {
    const drive = await fetchDriveFile(source.drive_file_id);
    const wb = await readWorkbook(drive.file);
    if (!wb.sheetNames.includes(source.sheet_name)) {
      throw new Error(`La hoja “${source.sheet_name}” ya no existe en el archivo de Drive (hojas: ${wb.sheetNames.join(", ")}).`);
    }
    const preview = buildSheetPreview(wb.workbook, source.sheet_name, source.header_row);
    return await storeIfChanged(repo, source, drive, preview);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Error al sincronizar";
    await repo.finishSourceSync(source.id, { error: message }).catch(() => {});
    throw e;
  }
}

export function isDue(source: SignatureSource, now = Date.now()): boolean {
  if (!source.active) return false;
  if (!source.last_checked_at) return true;
  return now - new Date(source.last_checked_at).getTime() >= SYNC_MIN_GAP_MS;
}
