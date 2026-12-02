import { formatBytes, MAX_DOCUMENT_BYTES, type ValidationResult } from "@/lib/files";
import type { TramiteDocMime } from "./types";

export const TRAMITE_ACCEPT =
  ".pdf,.jpg,.jpeg,.png,.docx,application/pdf,image/jpeg,image/png,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Valida documentos del trámite por extensión, tamaño y firma binaria (PDF, JPG, PNG o Word .docx). */
export async function validateTramiteFile(file: File): Promise<ValidationResult<TramiteDocMime>> {
  const i = file.name.lastIndexOf(".");
  const ext = i >= 0 ? file.name.slice(i + 1).toLowerCase() : "";
  if (!["pdf", "jpg", "jpeg", "png", "docx"].includes(ext)) {
    return { ok: false, error: "Formato no permitido. Use PDF, JPG, PNG o Word (.docx)." };
  }
  if (file.size === 0) return { ok: false, error: "El archivo está vacío." };
  if (file.size > MAX_DOCUMENT_BYTES) {
    return { ok: false, error: `El archivo supera el máximo de ${formatBytes(MAX_DOCUMENT_BYTES)}.` };
  }
  const b = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const starts = (...bytes: number[]) => bytes.every((x, k) => b[k] === x);
  if (ext === "pdf" && starts(0x25, 0x50, 0x44, 0x46)) return { ok: true, mime: "application/pdf", ext: "pdf" };
  if ((ext === "jpg" || ext === "jpeg") && starts(0xff, 0xd8, 0xff)) return { ok: true, mime: "image/jpeg", ext: "jpg" };
  if (ext === "png" && starts(0x89, 0x50, 0x4e, 0x47)) return { ok: true, mime: "image/png", ext: "png" };
  if (ext === "docx" && starts(0x50, 0x4b, 0x03, 0x04)) {
    return { ok: true, mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ext: "docx" };
  }
  return { ok: false, error: "El contenido del archivo no corresponde a su extensión o el archivo está dañado." };
}
