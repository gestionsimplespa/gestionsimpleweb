/** Tipos del módulo de Trámites (Manual de Protocolos v1.2). */
import type { LineaCotizacion } from "@/lib/cotizacion/calculo";

export type HoldKind = "observado" | "rechazado" | "anulado";
export type Channel = "whatsapp" | "correo" | "telefono" | "formulario";
export type DocOrigin = "propio" | "redaccion";
export type DocCategory = "antecedente" | "borrador" | "aprobacion" | "definitivo" | "comprobante" | "notaria" | "otro";
export type TramiteDocMime =
  | "application/pdf"
  | "image/jpeg"
  | "image/png"
  | "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export type Tramite = {
  id: string;
  code: string;
  client_type: "persona" | "empresa";
  client_name: string;
  /** Forma canónica 12345678-5, o "" si aún no se informa. */
  client_rut: string;
  client_phone: string;
  client_email: string;
  comuna: string;
  pickup_address: string;
  document_type: string;
  signers_count: number;
  /** yyyy-mm-dd */
  deadline: string | null;
  channel: Channel;
  doc_origin: DocOrigin | null;
  instructions: string;
  internal_notes: string;
  notify_client: boolean;
  status: number;
  status_changed_at: string;
  hold_kind: HoldKind | null;
  hold_reason: string | null;
  hold_from: number | null;
  return_status: number | null;
  created_by: string;
  created_by_name: string;
  created_at: string;
  updated_at: string;
};

/** Datos editables del trámite (antecedentes del Protocolo N.º 01). */
export type TramiteInput = Pick<
  Tramite,
  | "client_type" | "client_name" | "client_rut" | "client_phone" | "client_email" | "comuna" | "pickup_address"
  | "document_type" | "signers_count" | "deadline" | "channel" | "doc_origin" | "instructions" | "internal_notes"
  | "notify_client"
>;

export type TramiteSigner = {
  id: string;
  tramite_id: string;
  full_name: string;
  rut: string;
  email: string;
  phone: string;
  status: "pendiente" | "coordinada" | "firmado";
  meeting_at: string | null;
  meeting_platform: string;
  meeting_link: string;
  signed_at: string | null;
  created_at: string;
};

export type SignerInput = Pick<
  TramiteSigner,
  "full_name" | "rut" | "email" | "phone" | "status" | "meeting_at" | "meeting_platform" | "meeting_link"
>;

export type TramiteDocument = {
  id: string;
  tramite_id: string;
  category: DocCategory;
  file_name: string;
  file_mime: TramiteDocMime;
  file_size: number;
  file_path: string;
  note: string;
  uploaded_by: string;
  uploaded_by_name: string;
  created_at: string;
};

export type TramiteEvent = {
  id: string;
  tramite_id: string;
  kind: "creado" | "estado" | "datos" | "firmante" | "documento" | "correo" | "nota" | "cotizacion" | "aceptacion";
  from_status: number | null;
  to_status: number | null;
  note: string | null;
  details: Record<string, unknown>;
  user_name: string;
  created_at: string;
};

export type TramiteQuery = {
  /** Busca por código, nombre o RUT. */
  q?: string;
  /** "activos" excluye cerrados (17), rechazados y anulados; incluye los observados. */
  status?: number | "activos" | "todos";
  sort: "desc" | "asc";
  page: number;
  pageSize: number;
};

export type StatusChange = {
  to: number;
  note: string;
  holdKind?: HoldKind | null;
  returnStatus?: number | null;
};

export type NewTramiteDocument = {
  tramite_id: string;
  category: DocCategory;
  note: string;
  file: File;
  mime: TramiteDocMime;
  ext: string;
};

/** Cotización guardada de un trámite (no se modifica: para corregir se genera una nueva). */
export type TramiteQuote = {
  id: string;
  tramite_id: string;
  /** Correlativo dentro del trámite: 1, 2, 3… */
  number: number;
  items: LineaCotizacion[];
  total_notary: number;
  total_fees: number;
  total: number;
  valid_days: number;
  notes: string;
  created_by_name: string;
  created_at: string;
  /** Enlace de aceptación del cliente (null si la migración de aceptación aún no está aplicada o en modo local). */
  accept_token?: string | null;
  /** Fecha en que el cliente aceptó la cotización, los términos y el tratamiento de datos. */
  accepted_at?: string | null;
};

export type NewTramiteQuote = { items: LineaCotizacion[]; valid_days: number; notes: string };

export type EmailResult = { sent: boolean; simulated?: boolean; error?: string };

/** Cotización que se adjunta en PDF al correo del cliente. */
export type QuoteAttachment = { quote: TramiteQuote; pdf: Uint8Array };

/** Cita (hora de videollamada) agendada en un trámite; agrupa a los firmantes citados a la misma hora. */
export type Meeting = {
  tramite_id: string;
  code: string;
  client_name: string;
  meeting_at: string;
  platform: string;
  link: string;
  signers: string[];
};

export interface TramitesRepository {
  readonly mode: "supabase" | "local";
  list(q: TramiteQuery): Promise<{ items: Tramite[]; total: number }>;
  get(id: string): Promise<Tramite | null>;
  create(input: TramiteInput): Promise<Tramite>;
  update(id: string, input: TramiteInput): Promise<Tramite>;
  changeStatus(t: Tramite, change: StatusChange): Promise<Tramite>;
  addNote(tramiteId: string, note: string): Promise<void>;

  listSigners(tramiteId: string): Promise<TramiteSigner[]>;
  addSigner(tramiteId: string, input: SignerInput): Promise<void>;
  updateSigner(id: string, input: SignerInput): Promise<void>;
  deleteSigner(id: string): Promise<void>;

  listDocuments(tramiteId: string): Promise<TramiteDocument[]>;
  addDocument(input: NewTramiteDocument): Promise<void>;
  getDocumentFile(doc: TramiteDocument): Promise<Blob>;
  deleteDocument(doc: TramiteDocument): Promise<void>;

  listEvents(tramiteId: string): Promise<TramiteEvent[]>;
  /** Cotizaciones del trámite, de la más reciente a la más antigua. */
  listQuotes(tramiteId: string): Promise<TramiteQuote[]>;
  createQuote(tramiteId: string, input: NewTramiteQuote): Promise<TramiteQuote>;
  /** Citas agendadas desde la fecha indicada (ISO), ordenadas por hora. */
  listMeetings(fromIso: string): Promise<Meeting[]>;
  /** Busca un trámite por su código GS exacto. */
  findByCode(code: string): Promise<Tramite | null>;
  /** Envía al cliente un correo con el estado actual del trámite (opcionalmente con la cotización en PDF). */
  notifyClient(t: Tramite, message: string, quote?: QuoteAttachment): Promise<EmailResult>;
}
