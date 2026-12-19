/**
 * Repositorio LOCAL (IndexedDB del navegador).
 * Solo se usa cuando Supabase NO está configurado. Los datos viven únicamente en
 * este navegador: no hay respaldo en servidor ni se comparten con otros usuarios.
 * La interfaz lo informa con un aviso permanente.
 */
import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { cleanRut } from "@/lib/rut";
import type {
  ActivityItem, AppUser, DashboardStats, DataRepository, Finiquito, FiniquitoQuery, NewFiniquito,
  NewImport, NewSource, Paged, SignatureImport, SignatureRow, SignatureSource,
} from "./types";

type StoredFiniquito = Finiquito & { blob: Blob };
type StoredImport = SignatureImport & { blob: Blob };

interface GesimpleDB extends DBSchema {
  finiquitos: { key: string; value: StoredFiniquito; indexes: { by_created: string } };
  imports: { key: string; value: StoredImport; indexes: { by_created: string } };
  import_rows: { key: string; value: { import_id: string; rows: SignatureRow[] } };
  audit: { key: number; value: Omit<ActivityItem, "id"> & { id?: number }; indexes: { by_created: string } };
  sources: { key: string; value: SignatureSource };
}

export const LOCAL_USER: AppUser = {
  id: "local-user",
  name: "Usuario local",
  email: "",
  role: "admin",
};

let dbPromise: Promise<IDBPDatabase<GesimpleDB>> | null = null;
function db() {
  if (!dbPromise) {
    dbPromise = openDB<GesimpleDB>("gesimple-local", 2, {
      upgrade(d, oldVersion) {
        if (oldVersion < 1) {
          d.createObjectStore("finiquitos", { keyPath: "id" }).createIndex("by_created", "created_at");
          d.createObjectStore("imports", { keyPath: "id" }).createIndex("by_created", "created_at");
          d.createObjectStore("import_rows", { keyPath: "import_id" });
          d.createObjectStore("audit", { keyPath: "id", autoIncrement: true }).createIndex("by_created", "created_at");
        }
        if (oldVersion < 2) d.createObjectStore("sources", { keyPath: "id" });
      },
    });
  }
  return dbPromise;
}

function strip<T extends { blob: Blob }>(v: T): Omit<T, "blob"> {
  const { blob: _blob, ...rest } = v;
  void _blob;
  return rest;
}

export class LocalRepository implements DataRepository {
  readonly mode = "local" as const;
  constructor(private user: AppUser = LOCAL_USER) {}

  private async audit(action: string, entity: string, entityId: string | null, description: string) {
    const d = await db();
    await d.add("audit", {
      action, entity, entity_id: entityId, description,
      user_name: this.user.name, created_at: new Date().toISOString(),
    });
  }

  async getStats(): Promise<DashboardStats> {
    const d = await db();
    const fins = await d.getAll("finiquitos");
    const imps = await d.getAll("imports");
    return {
      finiquitos: fins.length,
      workers: new Set(fins.map((f) => f.worker_rut)).size,
      documents: fins.length,
      storageBytes: fins.reduce((s, f) => s + f.file_size, 0),
      imports: imps.length,
      signatureRows: imps.reduce((s, i) => s + i.row_count, 0),
    };
  }

  async listFiniquitos(q: FiniquitoQuery): Promise<Paged<Finiquito>> {
    const d = await db();
    let items = (await d.getAll("finiquitos")).map(strip);
    const name = q.name?.trim().toLocaleLowerCase("es");
    const rut = q.rut ? cleanRut(q.rut) : "";
    if (name) items = items.filter((f) => f.worker_name.toLocaleLowerCase("es").includes(name));
    if (rut) items = items.filter((f) => f.worker_rut.replace("-", "").includes(rut));
    if (q.from) items = items.filter((f) => f.created_at >= new Date(`${q.from}T00:00:00`).toISOString());
    if (q.to) items = items.filter((f) => f.created_at <= new Date(`${q.to}T23:59:59.999`).toISOString());
    items.sort((a, b) => (q.sort === "asc" ? a.created_at.localeCompare(b.created_at) : b.created_at.localeCompare(a.created_at)));
    const start = (q.page - 1) * q.pageSize;
    return { items: items.slice(start, start + q.pageSize), total: items.length };
  }

  async recentFiniquitos(limit: number): Promise<Finiquito[]> {
    return (await this.listFiniquitos({ sort: "desc", page: 1, pageSize: limit })).items;
  }

  async createFiniquito(input: NewFiniquito): Promise<Finiquito> {
    const d = await db();
    const id = crypto.randomUUID();
    const rec: StoredFiniquito = {
      id,
      worker_name: input.worker_name,
      worker_rut: input.worker_rut,
      file_name: input.file.name,
      file_mime: input.mime,
      file_size: input.file.size,
      file_path: `local/${id}.${input.ext}`,
      uploaded_by: this.user.id,
      uploaded_by_name: this.user.name,
      created_at: new Date().toISOString(),
      blob: new Blob([await input.file.arrayBuffer()], { type: input.mime }),
    };
    await d.put("finiquitos", rec);
    await this.audit("registrar", "finiquito", id, `Finiquito de ${rec.worker_name} (${rec.file_name})`);
    return strip(rec);
  }

  async updateFiniquito(id: string, patch: { worker_name: string; worker_rut: string }) {
    const d = await db();
    const rec = await d.get("finiquitos", id);
    if (!rec) throw new Error("El registro ya no existe.");
    await d.put("finiquitos", { ...rec, ...patch });
    await this.audit("actualizar", "finiquito", id, `Datos de ${patch.worker_name} actualizados`);
  }

  async deleteFiniquito(f: Finiquito) {
    const d = await db();
    await d.delete("finiquitos", f.id);
    await this.audit("eliminar", "finiquito", f.id, `Finiquito de ${f.worker_name} eliminado`);
  }

  async getFiniquitoFile(f: Finiquito): Promise<Blob> {
    const rec = await (await db()).get("finiquitos", f.id);
    if (!rec) throw new Error("El documento ya no existe.");
    return rec.blob;
  }

  async listImports(): Promise<SignatureImport[]> {
    const all = (await (await db()).getAll("imports")).map(strip);
    return all.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async getImport(id: string): Promise<SignatureImport | null> {
    const rec = await (await db()).get("imports", id);
    return rec ? strip(rec) : null;
  }

  async createImport(input: NewImport, onProgress?: (pct: number) => void): Promise<SignatureImport> {
    const d = await db();
    const id = crypto.randomUUID();
    const rec: StoredImport = {
      id,
      file_name: input.file.name,
      file_path: `local/${id}.${input.ext}`,
      file_size: input.file.size,
      sheet_name: input.sheet_name,
      header_row: input.header_row,
      headers: input.headers,
      row_count: input.rows.length,
      imported_by: this.user.id,
      imported_by_name: this.user.name,
      created_at: new Date().toISOString(),
      source_id: input.source_id ?? null,
      content_hash: input.content_hash ?? null,
      blob: new Blob([await input.file.arrayBuffer()], { type: input.mime }),
    };
    onProgress?.(30);
    const tx = d.transaction(["imports", "import_rows"], "readwrite");
    await Promise.all([
      tx.objectStore("imports").put(rec),
      tx.objectStore("import_rows").put({ import_id: id, rows: input.rows }),
      tx.done,
    ]);
    onProgress?.(100);
    await this.audit(
      rec.source_id ? "sincronizar" : "importar",
      "registro_firmas",
      id,
      `${rec.file_name} · hoja "${rec.sheet_name}" · ${rec.row_count} registros`,
    );
    return strip(rec);
  }

  async listSources(): Promise<SignatureSource[]> {
    const all = await (await db()).getAll("sources");
    return all.sort((a, b) => a.created_at.localeCompare(b.created_at));
  }

  async createSource(input: NewSource): Promise<SignatureSource> {
    const d = await db();
    if ((await d.getAll("sources")).some((s) => s.drive_file_id === input.drive_file_id)) {
      throw new Error("Ese archivo de Drive ya está conectado.");
    }
    const rec: SignatureSource = {
      ...input,
      id: crypto.randomUUID(),
      active: true,
      last_hash: null,
      last_checked_at: null,
      last_synced_at: null,
      last_error: null,
      current_import_id: null,
      created_by: this.user.id,
      created_by_name: this.user.name,
      created_at: new Date().toISOString(),
    };
    await d.put("sources", rec);
    await this.audit("conectar", "registro_firmas", rec.id, `Fuente de Drive "${rec.name}" · hoja "${rec.sheet_name}"`);
    return rec;
  }

  async deleteSource(source: SignatureSource) {
    await (await db()).delete("sources", source.id);
    await this.audit("desconectar", "registro_firmas", source.id, `Fuente de Drive "${source.name}" desconectada`);
  }

  async beginSourceSync(sourceId: string, hash: string): Promise<boolean> {
    const d = await db();
    const s = await d.get("sources", sourceId);
    if (!s || !s.active) return false;
    const changed = s.last_hash !== hash;
    await d.put("sources", { ...s, last_hash: hash, last_checked_at: new Date().toISOString(), last_error: null });
    return changed;
  }

  async finishSourceSync(sourceId: string, result: { importId?: string | null; error?: string | null; restoreHash?: string | null }) {
    const d = await db();
    const s = await d.get("sources", sourceId);
    if (!s) return;
    const now = new Date().toISOString();
    if (result.error) {
      const keep = result.restoreHash === undefined || result.restoreHash === "__keep__";
      await d.put("sources", {
        ...s,
        last_error: result.error.slice(0, 500),
        last_checked_at: now,
        last_hash: keep ? s.last_hash : (result.restoreHash ?? null),
      });
      return;
    }
    await d.put("sources", {
      ...s,
      current_import_id: result.importId ?? s.current_import_id,
      last_synced_at: result.importId ? now : s.last_synced_at,
      last_error: null,
    });
  }

  async getImportRows(id: string): Promise<SignatureRow[]> {
    return (await (await db()).get("import_rows", id))?.rows ?? [];
  }

  async getImportFile(imp: SignatureImport): Promise<Blob> {
    const rec = await (await db()).get("imports", imp.id);
    if (!rec) throw new Error("El archivo ya no existe.");
    return rec.blob;
  }

  async deleteImport(imp: SignatureImport) {
    const d = await db();
    const tx = d.transaction(["imports", "import_rows"], "readwrite");
    await Promise.all([tx.objectStore("imports").delete(imp.id), tx.objectStore("import_rows").delete(imp.id), tx.done]);
    await this.audit("eliminar", "registro_firmas", imp.id, `Importación ${imp.file_name} eliminada`);
  }

  async listActivity(limit: number): Promise<ActivityItem[]> {
    const d = await db();
    const out: ActivityItem[] = [];
    let cursor = await d.transaction("audit").store.index("by_created").openCursor(null, "prev");
    while (cursor && out.length < limit) {
      out.push({ ...cursor.value, id: String(cursor.value.id) });
      cursor = await cursor.continue();
    }
    return out;
  }

  async listActivityPage(page: number, pageSize: number) {
    const d = await db();
    const store = d.transaction("audit").store;
    const total = await store.count();
    const items: ActivityItem[] = [];
    let cursor = await store.index("by_created").openCursor(null, "prev");
    const skip = (page - 1) * pageSize;
    if (cursor && skip > 0) cursor = await cursor.advance(skip);
    while (cursor && items.length < pageSize) {
      items.push({ ...cursor.value, id: String(cursor.value.id) });
      cursor = await cursor.continue();
    }
    return { items, total };
  }

  async logEvent(action: "visualizar" | "descargar", entity: string, entityId: string, description: string) {
    await this.audit(action, entity, entityId, description);
  }
}
