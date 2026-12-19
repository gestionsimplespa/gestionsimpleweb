import type { CellValue } from "@/lib/excel";
import type { DocumentMime, ExcelMime } from "@/lib/files";

export type UserRole = "admin" | "operador";

export type AppUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
};

export type Finiquito = {
  id: string;
  worker_name: string;
  /** Forma canónica 12345678-5 */
  worker_rut: string;
  file_name: string;
  file_mime: DocumentMime;
  file_size: number;
  file_path: string;
  uploaded_by: string;
  uploaded_by_name: string;
  created_at: string;
};

export type FiniquitoQuery = {
  name?: string;
  rut?: string;
  /** yyyy-mm-dd inclusive */
  from?: string;
  to?: string;
  sort: "desc" | "asc";
  page: number;
  pageSize: number;
};

export type Paged<T> = { items: T[]; total: number };

export type SignatureImport = {
  id: string;
  file_name: string;
  file_path: string;
  file_size: number;
  sheet_name: string;
  header_row: number;
  headers: string[];
  row_count: number;
  imported_by: string;
  imported_by_name: string;
  created_at: string;
  /** Fuente de Drive que generó esta versión (null si fue una carga manual). */
  source_id?: string | null;
  content_hash?: string | null;
};

/** Archivo Excel en Google Drive que se sincroniza automáticamente. */
export type SignatureSource = {
  id: string;
  name: string;
  drive_file_id: string;
  source_url: string;
  sheet_name: string;
  header_row: number;
  skip_empty: boolean;
  active: boolean;
  last_hash: string | null;
  last_checked_at: string | null;
  last_synced_at: string | null;
  last_error: string | null;
  current_import_id: string | null;
  created_by: string;
  created_by_name: string;
  created_at: string;
};

export type NewSource = {
  name: string;
  drive_file_id: string;
  source_url: string;
  sheet_name: string;
  header_row: number;
  skip_empty: boolean;
};

export type SignatureRow = {
  row_index: number;
  excel_row: number | null;
  values: CellValue[];
  /** Hipervínculos originales de la fila: índice de columna → URL. */
  links?: Record<number, string> | null;
};

export type ActivityItem = {
  id: string;
  action: string;
  entity: string;
  entity_id: string | null;
  description: string;
  user_name: string;
  created_at: string;
};

export type DashboardStats = {
  finiquitos: number;
  workers: number;
  documents: number;
  storageBytes: number;
  imports: number;
  signatureRows: number;
};

export type NewFiniquito = {
  worker_name: string;
  worker_rut: string;
  file: File;
  mime: DocumentMime;
  ext: string;
};

export type NewImport = {
  file: File;
  mime: ExcelMime;
  ext: string;
  sheet_name: string;
  header_row: number;
  headers: string[];
  rows: SignatureRow[];
  source_id?: string | null;
  content_hash?: string | null;
};

export interface DataRepository {
  readonly mode: "supabase" | "local";
  getStats(): Promise<DashboardStats>;

  listFiniquitos(q: FiniquitoQuery): Promise<Paged<Finiquito>>;
  recentFiniquitos(limit: number): Promise<Finiquito[]>;
  createFiniquito(input: NewFiniquito): Promise<Finiquito>;
  updateFiniquito(id: string, patch: { worker_name: string; worker_rut: string }): Promise<void>;
  deleteFiniquito(f: Finiquito): Promise<void>;
  getFiniquitoFile(f: Finiquito): Promise<Blob>;

  listImports(): Promise<SignatureImport[]>;
  getImport(id: string): Promise<SignatureImport | null>;
  createImport(input: NewImport, onProgress?: (pct: number) => void): Promise<SignatureImport>;
  getImportRows(id: string, onProgress?: (loaded: number) => void): Promise<SignatureRow[]>;
  getImportFile(imp: SignatureImport): Promise<Blob>;
  deleteImport(imp: SignatureImport): Promise<void>;

  listSources(): Promise<SignatureSource[]>;
  createSource(input: NewSource): Promise<SignatureSource>;
  deleteSource(source: SignatureSource): Promise<void>;
  /** Reserva la sincronización de un contenido nuevo; false si no hay cambios (u otro usuario ya la tomó). */
  beginSourceSync(sourceId: string, hash: string): Promise<boolean>;
  /** Registra la versión vigente o el error. restoreHash: hash anterior a restaurar si falló ("__keep__" para no tocarlo). */
  finishSourceSync(sourceId: string, result: { importId?: string | null; error?: string | null; restoreHash?: string | null }): Promise<void>;

  listActivity(limit: number): Promise<ActivityItem[]>;
  /** Página de la actividad (de la más reciente a la más antigua) y el total de registros. */
  listActivityPage(page: number, pageSize: number): Promise<{ items: ActivityItem[]; total: number }>;
  logEvent(action: "visualizar" | "descargar", entity: string, entityId: string, description: string): Promise<void>;
}
