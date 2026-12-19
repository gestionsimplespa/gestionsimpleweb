/**
 * Repositorio Supabase (PostgreSQL + Storage privado).
 * Toda la seguridad se aplica en la base de datos mediante RLS y en Storage mediante
 * políticas: este código solo usa la clave pública y la sesión del usuario.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { BUCKET_EXCEL, BUCKET_FINIQUITOS } from "@/lib/supabase/config";
import { cleanRut } from "@/lib/rut";
import type {
  ActivityItem, AppUser, DashboardStats, DataRepository, Finiquito, FiniquitoQuery, NewFiniquito,
  NewImport, NewSource, Paged, SignatureImport, SignatureRow, SignatureSource,
} from "./types";

const FINIQUITO_COLS =
  "id, worker_name, worker_rut, file_name, file_mime, file_size, file_path, uploaded_by, uploaded_by_name, created_at";
const IMPORT_COLS =
  "id, file_name, file_path, file_size, sheet_name, header_row, headers, row_count, imported_by, imported_by_name, created_at, source_id, content_hash";
const SOURCE_COLS =
  "id, name, drive_file_id, source_url, sheet_name, header_row, skip_empty, active, last_hash, last_checked_at, last_synced_at, last_error, current_import_id, created_by, created_by_name, created_at";
const ROW_BATCH = 500;
const READ_PAGE = 1000;

function fail(context: string, error: { message: string } | null): never {
  const msg = error?.message ?? "Error desconocido";
  if (/row-level security|permission denied|not authorized/i.test(msg)) {
    throw new Error(`${context}: no tiene permisos para esta operación.`);
  }
  if (/signature_sources|source_id|content_hash|begin_source_sync|finish_source_sync/i.test(msg) && /does not exist|could not find|schema cache/i.test(msg)) {
    throw new Error(
      `${context}: falta aplicar la migración supabase/migrations/20261128000000_signature_sources.sql en Supabase (SQL Editor).`,
    );
  }
  if (/column .*links.* does not exist|'links' column/i.test(msg)) {
    throw new Error(
      `${context}: falta aplicar la migración supabase/migrations/20261127000000_signature_row_links.sql en Supabase (SQL Editor).`,
    );
  }
  if (/duplicate key/i.test(msg)) throw new Error(`${context}: el registro ya existe.`);
  if (/rut_valido|worker_rut/i.test(msg)) throw new Error(`${context}: el RUT no es válido.`);
  throw new Error(`${context}: ${msg}`);
}

/** Quita caracteres con significado especial en filtros de PostgREST. */
function safeLike(v: string): string {
  return v.replace(/[%_,()*\\]/g, " ").trim();
}

export class SupabaseRepository implements DataRepository {
  readonly mode = "supabase" as const;
  constructor(private sb: SupabaseClient, private user: AppUser) {}

  async getStats(): Promise<DashboardStats> {
    const { data, error } = await this.sb.rpc("dashboard_stats");
    if (error) fail("No fue posible cargar los indicadores", error);
    const s = data as Record<string, number>;
    return {
      finiquitos: Number(s.finiquitos ?? 0),
      workers: Number(s.workers ?? 0),
      documents: Number(s.documents ?? 0),
      storageBytes: Number(s.storage_bytes ?? 0),
      imports: Number(s.imports ?? 0),
      signatureRows: Number(s.signature_rows ?? 0),
    };
  }

  async listFiniquitos(q: FiniquitoQuery): Promise<Paged<Finiquito>> {
    let query = this.sb.from("finiquitos").select(FINIQUITO_COLS, { count: "exact" });
    const name = q.name ? safeLike(q.name) : "";
    const rut = q.rut ? cleanRut(q.rut) : "";
    if (name) query = query.ilike("worker_name", `%${name}%`);
    if (rut) query = query.like("rut_search", `%${rut}%`);
    if (q.from) query = query.gte("created_at", new Date(`${q.from}T00:00:00`).toISOString());
    if (q.to) query = query.lte("created_at", new Date(`${q.to}T23:59:59.999`).toISOString());
    const start = (q.page - 1) * q.pageSize;
    const { data, error, count } = await query
      .order("created_at", { ascending: q.sort === "asc" })
      .range(start, start + q.pageSize - 1);
    if (error) fail("No fue posible cargar los finiquitos", error);
    return { items: (data ?? []) as Finiquito[], total: count ?? 0 };
  }

  async recentFiniquitos(limit: number): Promise<Finiquito[]> {
    const { data, error } = await this.sb
      .from("finiquitos").select(FINIQUITO_COLS).order("created_at", { ascending: false }).limit(limit);
    if (error) fail("No fue posible cargar los últimos finiquitos", error);
    return (data ?? []) as Finiquito[];
  }

  async createFiniquito(input: NewFiniquito): Promise<Finiquito> {
    const id = crypto.randomUUID();
    const path = `${this.user.id}/${id}.${input.ext}`;
    const up = await this.sb.storage.from(BUCKET_FINIQUITOS).upload(path, input.file, {
      contentType: input.mime,
      upsert: false,
      cacheControl: "0",
    });
    if (up.error) fail("No fue posible subir el documento", up.error);

    const { data, error } = await this.sb
      .from("finiquitos")
      .insert({
        id,
        worker_name: input.worker_name,
        worker_rut: input.worker_rut,
        file_path: path,
        file_name: input.file.name,
        file_mime: input.mime,
        file_size: input.file.size,
        uploaded_by: this.user.id,
      })
      .select(FINIQUITO_COLS)
      .single();
    if (error) {
      // Evita dejar archivos huérfanos si el registro no se pudo crear.
      await this.sb.storage.from(BUCKET_FINIQUITOS).remove([path]);
      fail("No fue posible registrar el finiquito", error);
    }
    return data as Finiquito;
  }

  async updateFiniquito(id: string, patch: { worker_name: string; worker_rut: string }) {
    const { error, count } = await this.sb.from("finiquitos").update(patch, { count: "exact" }).eq("id", id);
    if (error) fail("No fue posible actualizar el registro", error);
    if (count === 0) throw new Error("No tiene permisos para modificar este registro.");
  }

  async deleteFiniquito(f: Finiquito) {
    const { error, count } = await this.sb.from("finiquitos").delete({ count: "exact" }).eq("id", f.id);
    if (error) fail("No fue posible eliminar el registro", error);
    if (count === 0) throw new Error("No tiene permisos para eliminar este registro.");
    const rm = await this.sb.storage.from(BUCKET_FINIQUITOS).remove([f.file_path]);
    if (rm.error) console.warn("Archivo no eliminado de Storage:", rm.error.message);
  }

  async getFiniquitoFile(f: Finiquito): Promise<Blob> {
    const { data, error } = await this.sb.storage.from(BUCKET_FINIQUITOS).download(f.file_path);
    if (error || !data) fail("No fue posible obtener el documento", error);
    return data;
  }

  async listImports(): Promise<SignatureImport[]> {
    const { data, error } = await this.sb
      .from("signature_imports").select(IMPORT_COLS).eq("status", "completado").order("created_at", { ascending: false });
    if (error) fail("No fue posible cargar el historial de importaciones", error);
    return (data ?? []) as SignatureImport[];
  }

  async getImport(id: string): Promise<SignatureImport | null> {
    const { data, error } = await this.sb
      .from("signature_imports").select(IMPORT_COLS).eq("id", id).eq("status", "completado").maybeSingle();
    if (error) fail("No fue posible cargar la importación", error);
    return (data as SignatureImport) ?? null;
  }

  async createImport(input: NewImport, onProgress?: (pct: number) => void): Promise<SignatureImport> {
    const id = crypto.randomUUID();
    const path = `${this.user.id}/${id}.${input.ext}`;

    const up = await this.sb.storage.from(BUCKET_EXCEL).upload(path, input.file, {
      contentType: input.mime,
      upsert: false,
      cacheControl: "0",
    });
    if (up.error) fail("No fue posible respaldar el archivo Excel", up.error);
    onProgress?.(10);

    const cleanup = async () => {
      await this.sb.from("signature_imports").delete().eq("id", id);
      await this.sb.storage.from(BUCKET_EXCEL).remove([path]);
    };

    const ins = await this.sb.from("signature_imports").insert({
      id,
      file_name: input.file.name,
      file_path: path,
      file_size: input.file.size,
      sheet_name: input.sheet_name,
      header_row: input.header_row,
      headers: input.headers,
      imported_by: this.user.id,
      source_id: input.source_id ?? null,
      content_hash: input.content_hash ?? null,
    });
    if (ins.error) {
      await this.sb.storage.from(BUCKET_EXCEL).remove([path]);
      fail("No fue posible crear la importación", ins.error);
    }

    try {
      for (let i = 0; i < input.rows.length; i += ROW_BATCH) {
        const batch = input.rows.slice(i, i + ROW_BATCH).map((r) => ({
          import_id: id,
          row_index: r.row_index,
          excel_row: r.excel_row,
          data: r.values,
          links: r.links && Object.keys(r.links).length ? r.links : null,
        }));
        const { error } = await this.sb.from("signature_import_rows").insert(batch);
        if (error) fail("Error al guardar los registros", error);
        onProgress?.(10 + Math.round(((i + batch.length) / input.rows.length) * 85));
      }
      const { data, error } = await this.sb
        .from("signature_imports")
        .update({ status: "completado", row_count: input.rows.length })
        .eq("id", id)
        .select(IMPORT_COLS)
        .single();
      if (error) fail("No fue posible finalizar la importación", error);
      onProgress?.(100);
      return data as SignatureImport;
    } catch (e) {
      await cleanup();
      throw e;
    }
  }

  async getImportRows(id: string, onProgress?: (loaded: number) => void): Promise<SignatureRow[]> {
    const out: SignatureRow[] = [];
    for (let from = 0; ; from += READ_PAGE) {
      const { data, error } = await this.sb
        .from("signature_import_rows")
        .select("row_index, excel_row, data, links")
        .eq("import_id", id)
        .order("row_index", { ascending: true })
        .range(from, from + READ_PAGE - 1);
      if (error) fail("No fue posible cargar los registros", error);
      const rows = (data ?? []) as {
        row_index: number; excel_row: number | null; data: SignatureRow["values"]; links: SignatureRow["links"];
      }[];
      for (const r of rows) out.push({ row_index: r.row_index, excel_row: r.excel_row, values: r.data, links: r.links });
      onProgress?.(out.length);
      if (rows.length < READ_PAGE) break;
    }
    return out;
  }

  async getImportFile(imp: SignatureImport): Promise<Blob> {
    const { data, error } = await this.sb.storage.from(BUCKET_EXCEL).download(imp.file_path);
    if (error || !data) fail("No fue posible obtener el archivo original", error);
    return data;
  }

  async deleteImport(imp: SignatureImport) {
    const { error, count } = await this.sb.from("signature_imports").delete({ count: "exact" }).eq("id", imp.id);
    if (error) fail("No fue posible eliminar la importación", error);
    if (count === 0) throw new Error("No tiene permisos para eliminar esta importación.");
    const rm = await this.sb.storage.from(BUCKET_EXCEL).remove([imp.file_path]);
    if (rm.error) console.warn("Archivo no eliminado de Storage:", rm.error.message);
  }

  async listSources(): Promise<SignatureSource[]> {
    const { data, error } = await this.sb.from("signature_sources").select(SOURCE_COLS).order("created_at", { ascending: true });
    if (error) fail("No fue posible cargar las fuentes de Drive", error);
    return (data ?? []) as SignatureSource[];
  }

  async createSource(input: NewSource): Promise<SignatureSource> {
    const { data, error } = await this.sb
      .from("signature_sources")
      .insert({ ...input, created_by: this.user.id })
      .select(SOURCE_COLS)
      .single();
    if (error) {
      if (/duplicate key/i.test(error.message)) throw new Error("Ese archivo de Drive ya está conectado.");
      fail("No fue posible conectar el archivo de Drive", error);
    }
    return data as SignatureSource;
  }

  async deleteSource(source: SignatureSource) {
    const { error, count } = await this.sb.from("signature_sources").delete({ count: "exact" }).eq("id", source.id);
    if (error) fail("No fue posible desconectar la fuente", error);
    if (count === 0) throw new Error("No tiene permisos para desconectar esta fuente.");
  }

  async beginSourceSync(sourceId: string, hash: string): Promise<boolean> {
    const { data, error } = await this.sb.rpc("begin_source_sync", { p_source: sourceId, p_hash: hash });
    if (error) fail("No fue posible iniciar la sincronización", error);
    return data === true;
  }

  async finishSourceSync(sourceId: string, result: { importId?: string | null; error?: string | null; restoreHash?: string | null }) {
    const { error } = await this.sb.rpc("finish_source_sync", {
      p_source: sourceId,
      p_import: result.importId ?? null,
      p_error: result.error ?? null,
      p_restore_hash: result.restoreHash === undefined ? "__keep__" : result.restoreHash,
    });
    if (error) fail("No fue posible registrar la sincronización", error);
  }

  async listActivity(limit: number): Promise<ActivityItem[]> {
    const { data, error } = await this.sb
      .from("audit_logs")
      .select("id, action, entity, entity_id, description, user_name, created_at")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) fail("No fue posible cargar la actividad", error);
    return (data ?? []).map((r) => ({ ...r, id: String(r.id), user_name: r.user_name ?? "", description: r.description ?? "" }));
  }

  async listActivityPage(page: number, pageSize: number) {
    const from = (page - 1) * pageSize;
    const { data, error, count } = await this.sb
      .from("audit_logs")
      .select("id, action, entity, entity_id, description, user_name, created_at", { count: "exact" })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + pageSize - 1);
    if (error) fail("No fue posible cargar la actividad", error);
    return {
      items: (data ?? []).map((r) => ({ ...r, id: String(r.id), user_name: r.user_name ?? "", description: r.description ?? "" })),
      total: count ?? 0,
    };
  }

  async logEvent(action: "visualizar" | "descargar", entity: string, entityId: string, description: string) {
    const { error } = await this.sb.rpc("log_event", {
      p_action: action,
      p_entity: entity,
      p_entity_id: entityId,
      p_description: description,
    });
    if (error) console.warn("No se registró el evento de auditoría:", error.message);
  }
}
