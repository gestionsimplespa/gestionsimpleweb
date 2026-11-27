/** Validación de archivos por extensión, tamaño y firma binaria (magic bytes). */

export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024; // 20 MB
export const MAX_EXCEL_BYTES = 15 * 1024 * 1024; // 15 MB

export type DocumentMime = "application/pdf" | "image/jpeg" | "image/png";
export type ExcelMime =
  | "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  | "application/vnd.ms-excel";

type Sniffed = "pdf" | "jpeg" | "png" | "zip" | "ole" | null;

async function sniff(file: File): Promise<Sniffed> {
  const buf = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const starts = (...bytes: number[]) => bytes.every((b, i) => buf[i] === b);
  if (starts(0x25, 0x50, 0x44, 0x46)) return "pdf"; // %PDF
  if (starts(0xff, 0xd8, 0xff)) return "jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "png";
  if (starts(0x50, 0x4b, 0x03, 0x04)) return "zip"; // xlsx
  if (starts(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1)) return "ole"; // xls
  return null;
}

function extensionOf(name: string): string {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i + 1).toLowerCase() : "";
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export type ValidationResult<M> = { ok: true; mime: M; ext: string } | { ok: false; error: string };

export async function validateDocumentFile(file: File): Promise<ValidationResult<DocumentMime>> {
  const ext = extensionOf(file.name);
  if (!["pdf", "jpg", "jpeg", "png"].includes(ext)) {
    return { ok: false, error: "Formato no permitido. Use PDF, JPG, JPEG o PNG." };
  }
  if (file.size === 0) return { ok: false, error: "El archivo está vacío." };
  if (file.size > MAX_DOCUMENT_BYTES) {
    return { ok: false, error: `El archivo supera el máximo de ${formatBytes(MAX_DOCUMENT_BYTES)}.` };
  }
  const kind = await sniff(file);
  if (ext === "pdf" && kind === "pdf") return { ok: true, mime: "application/pdf", ext: "pdf" };
  if ((ext === "jpg" || ext === "jpeg") && kind === "jpeg") return { ok: true, mime: "image/jpeg", ext: "jpg" };
  if (ext === "png" && kind === "png") return { ok: true, mime: "image/png", ext: "png" };
  return {
    ok: false,
    error: "El contenido del archivo no corresponde a su extensión o el archivo está dañado.",
  };
}

export async function validateExcelFile(file: File): Promise<ValidationResult<ExcelMime>> {
  const ext = extensionOf(file.name);
  if (!["xlsx", "xls"].includes(ext)) {
    return { ok: false, error: "Formato no permitido. Use archivos Excel .xlsx o .xls." };
  }
  if (file.size === 0) return { ok: false, error: "El archivo está vacío." };
  if (file.size > MAX_EXCEL_BYTES) {
    return { ok: false, error: `El archivo supera el máximo de ${formatBytes(MAX_EXCEL_BYTES)}.` };
  }
  const kind = await sniff(file);
  if (ext === "xlsx" && kind === "zip") {
    return { ok: true, mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ext };
  }
  if (ext === "xls" && kind === "ole") return { ok: true, mime: "application/vnd.ms-excel", ext };
  return {
    ok: false,
    error: "El archivo no es un Excel válido (el contenido no corresponde a la extensión).",
  };
}

/** Descarga un Blob en el navegador sin generar enlaces públicos. */
export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
