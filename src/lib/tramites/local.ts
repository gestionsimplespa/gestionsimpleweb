/**
 * Trámites en modo LOCAL (IndexedDB, base separada "gesimple-tramites").
 * Solo para revisar la aplicación sin Supabase: replica las reglas del manual en el navegador.
 */
import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { cleanRut, looksLikeRut } from "@/lib/rut";
import type { AppUser } from "@/lib/data/types";
import { totales, validarLineas } from "@/lib/cotizacion/calculo";
import { formatCLP } from "@/lib/format";
import { groupMeetings } from "./meetings";
import { estado, signersLocked, statusLabel, validateTransition } from "./estados";
import type {
  EmailResult, NewTramiteDocument, NewTramiteQuote, QuoteAttachment, SignerInput, StatusChange, Tramite, TramiteDocument, TramiteEvent,
  TramiteInput, TramiteQuery, TramiteQuote, TramitesRepository, TramiteSigner,
} from "./types";

interface TramitesDB extends DBSchema {
  counters: { key: number; value: { year: number; last: number } };
  tramites: { key: string; value: Tramite };
  signers: { key: string; value: TramiteSigner; indexes: { by_tramite: string } };
  documents: { key: string; value: TramiteDocument & { blob: Blob }; indexes: { by_tramite: string } };
  events: { key: number; value: Omit<TramiteEvent, "id"> & { id?: number }; indexes: { by_tramite: string } };
  quotes: { key: string; value: TramiteQuote; indexes: { by_tramite: string } };
}

let dbPromise: Promise<IDBPDatabase<TramitesDB>> | null = null;
function db() {
  if (!dbPromise) {
    dbPromise = openDB<TramitesDB>("gesimple-tramites", 2, {
      upgrade(d, oldVersion) {
        if (oldVersion < 1) {
          d.createObjectStore("counters", { keyPath: "year" });
          d.createObjectStore("tramites", { keyPath: "id" });
          d.createObjectStore("signers", { keyPath: "id" }).createIndex("by_tramite", "tramite_id");
          d.createObjectStore("documents", { keyPath: "id" }).createIndex("by_tramite", "tramite_id");
          d.createObjectStore("events", { keyPath: "id", autoIncrement: true }).createIndex("by_tramite", "tramite_id");
        }
        if (oldVersion < 2) {
          d.createObjectStore("quotes", { keyPath: "id" }).createIndex("by_tramite", "tramite_id");
        }
      },
    });
  }
  return dbPromise;
}

const FIELD_LABELS: Partial<Record<keyof TramiteInput, string>> = {
  client_type: "tipo de cliente", client_name: "nombre o razón social", client_rut: "RUT", client_phone: "teléfono",
  client_email: "correo", comuna: "comuna", pickup_address: "domicilio de retiro", document_type: "tipo de documento",
  signers_count: "cantidad de firmantes", deadline: "plazo", channel: "canal", doc_origin: "origen del documento",
  instructions: "instrucciones", internal_notes: "notas internas", notify_client: "aviso por correo",
};

function santiagoYear(): number {
  return Number(new Intl.DateTimeFormat("en", { timeZone: "America/Santiago", year: "numeric" }).format(new Date()));
}

export class LocalTramites implements TramitesRepository {
  readonly mode = "local" as const;
  constructor(private user: AppUser) {}

  private async log(e: Omit<TramiteEvent, "id" | "user_name" | "created_at" | "details"> & { details?: Record<string, unknown> }) {
    const d = await db();
    await d.add("events", { ...e, details: e.details ?? {}, user_name: this.user.name, created_at: new Date().toISOString() });
  }

  private clean(input: TramiteInput): TramiteInput {
    return { ...input, client_name: input.client_name.trim().replace(/\s+/g, " "), client_email: input.client_email.trim().toLowerCase() };
  }

  async list(q: TramiteQuery) {
    const d = await db();
    let all = await d.getAll("tramites");
    const text = q.q?.trim().toLowerCase();
    if (text) {
      const rut = looksLikeRut(text) ? cleanRut(text) : "";
      all = all.filter(
        (t) => t.code.toLowerCase().includes(text) || t.client_name.toLowerCase().includes(text) ||
          (rut && cleanRut(t.client_rut).includes(rut)),
      );
    }
    if (q.status === "activos") all = all.filter((t) => t.status < 17 || t.hold_kind === "observado");
    else if (typeof q.status === "number") all = all.filter((t) => t.status === q.status);
    all.sort((a, b) => (q.sort === "asc" ? 1 : -1) * a.created_at.localeCompare(b.created_at));
    const start = (q.page - 1) * q.pageSize;
    return { items: all.slice(start, start + q.pageSize), total: all.length };
  }

  async get(id: string) {
    return (await (await db()).get("tramites", id)) ?? null;
  }

  async create(input: TramiteInput) {
    const d = await db();
    const year = santiagoYear();
    const tx = d.transaction(["counters", "tramites"], "readwrite");
    const counter = (await tx.objectStore("counters").get(year)) ?? { year, last: 0 };
    counter.last += 1;
    await tx.objectStore("counters").put(counter);
    const now = new Date().toISOString();
    const t: Tramite = {
      ...this.clean(input),
      id: crypto.randomUUID(),
      code: `GS-${year}-${String(counter.last).padStart(4, "0")}`,
      status: 1,
      status_changed_at: now,
      hold_kind: null,
      hold_reason: null,
      hold_from: null,
      return_status: null,
      created_by: this.user.id,
      created_by_name: this.user.name,
      created_at: now,
      updated_at: now,
    };
    await tx.objectStore("tramites").add(t);
    await tx.done;
    await this.log({ tramite_id: t.id, kind: "creado", from_status: null, to_status: 1, note: null });
    return t;
  }

  async update(id: string, input: TramiteInput) {
    const d = await db();
    const old = await d.get("tramites", id);
    if (!old) throw new Error("Trámite no encontrado.");
    const next: Tramite = { ...old, ...this.clean(input), updated_at: new Date().toISOString() };
    if (old.status >= 3) next.doc_origin = old.doc_origin;
    const changed = (Object.keys(FIELD_LABELS) as (keyof TramiteInput)[]).filter((k) => old[k] !== next[k]);
    await d.put("tramites", next);
    if (changed.length) {
      await this.log({
        tramite_id: id, kind: "datos", from_status: null, to_status: null,
        note: `Datos actualizados: ${changed.map((k) => FIELD_LABELS[k]).join(", ")}`,
      });
    }
    return next;
  }

  async changeStatus(t: Tramite, c: StatusChange) {
    const d = await db();
    const current = await d.get("tramites", t.id);
    if (!current) throw new Error("Trámite no encontrado.");
    const signers = await this.listSigners(t.id);
    const err = validateTransition(current, signers, c.to, c.note, c.holdKind, c.returnStatus);
    if (err) throw new Error(err);
    const from = current.status;
    const now = new Date().toISOString();
    const next: Tramite =
      c.to === 18
        ? {
            ...current, status: 18, status_changed_at: now, hold_kind: c.holdKind ?? null, hold_reason: c.note.trim(),
            hold_from: from, return_status: c.holdKind === "observado" ? c.returnStatus ?? null : null,
          }
        : { ...current, status: c.to, status_changed_at: now, hold_kind: null, hold_reason: null, hold_from: null, return_status: null };
    await d.put("tramites", next);
    await this.log({
      tramite_id: t.id, kind: "estado", from_status: from, to_status: c.to, note: c.note.trim() || null,
      details: c.to === 18 ? { tipo: c.holdKind, regresa_a: c.returnStatus ?? null } : from === 18 ? { subsanado: true } : {},
    });
    return next;
  }

  async addNote(tramiteId: string, note: string) {
    if (!note.trim()) throw new Error("La nota está vacía.");
    await this.log({ tramite_id: tramiteId, kind: "nota", from_status: null, to_status: null, note: note.trim() });
  }

  async listSigners(tramiteId: string) {
    const all = await (await db()).getAllFromIndex("signers", "by_tramite", tramiteId);
    return all.sort((a, b) => a.created_at.localeCompare(b.created_at));
  }

  private async guardSigners(tramiteId: string) {
    const t = await this.get(tramiteId);
    if (!t) throw new Error("Trámite no encontrado.");
    const locked = signersLocked(t);
    if (locked) throw new Error(locked);
  }

  private checkSigner(input: SignerInput) {
    if (input.status !== "pendiente" && !input.meeting_at) {
      throw new Error(input.status === "firmado" ? "Primero se debe coordinar la videollamada del firmante." : "Indique la fecha y hora de la videollamada.");
    }
  }

  async addSigner(tramiteId: string, input: SignerInput) {
    await this.guardSigners(tramiteId);
    this.checkSigner(input);
    const now = new Date().toISOString();
    const s: TramiteSigner = {
      ...input, full_name: input.full_name.trim(), email: input.email.trim().toLowerCase(),
      id: crypto.randomUUID(), tramite_id: tramiteId, created_at: now, signed_at: input.status === "firmado" ? now : null,
    };
    await (await db()).add("signers", s);
    await this.log({ tramite_id: tramiteId, kind: "firmante", from_status: null, to_status: null, note: `Firmante agregado: ${s.full_name}` });
  }

  async updateSigner(id: string, input: SignerInput) {
    const d = await db();
    const old = await d.get("signers", id);
    if (!old) throw new Error("Firmante no encontrado.");
    await this.guardSigners(old.tramite_id);
    this.checkSigner(input);
    const next: TramiteSigner = {
      ...old, ...input, full_name: input.full_name.trim(), email: input.email.trim().toLowerCase(),
      signed_at: input.status === "firmado" ? old.signed_at ?? new Date().toISOString() : null,
    };
    await d.put("signers", next);
    let note = `Datos del firmante ${next.full_name} actualizados`;
    if (old.status !== next.status || old.meeting_at !== next.meeting_at) {
      note =
        next.status === "pendiente" ? `${next.full_name}: pendiente de coordinación`
        : next.status === "coordinada"
          ? `${next.full_name}: videollamada coordinada para el ${new Intl.DateTimeFormat("es-CL", { dateStyle: "short", timeStyle: "short" }).format(new Date(next.meeting_at!))}`
          : `${next.full_name}: firma y huella realizadas`;
    }
    await this.log({ tramite_id: old.tramite_id, kind: "firmante", from_status: null, to_status: null, note });
  }

  async deleteSigner(id: string) {
    const d = await db();
    const old = await d.get("signers", id);
    if (!old) return;
    await this.guardSigners(old.tramite_id);
    await d.delete("signers", id);
    await this.log({ tramite_id: old.tramite_id, kind: "firmante", from_status: null, to_status: null, note: `Firmante eliminado: ${old.full_name}` });
  }

  async listDocuments(tramiteId: string) {
    const all = await (await db()).getAllFromIndex("documents", "by_tramite", tramiteId);
    return all
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map(({ blob: _b, ...rest }) => (void _b, rest));
  }

  async addDocument(input: NewTramiteDocument) {
    const id = crypto.randomUUID();
    const doc: TramiteDocument & { blob: Blob } = {
      id, tramite_id: input.tramite_id, category: input.category, note: input.note, file_name: input.file.name,
      file_mime: input.mime, file_size: input.file.size, file_path: `${input.tramite_id}/${id}.${input.ext}`,
      uploaded_by: this.user.id, uploaded_by_name: this.user.name, created_at: new Date().toISOString(), blob: input.file,
    };
    await (await db()).add("documents", doc);
    await this.log({
      tramite_id: input.tramite_id, kind: "documento", from_status: null, to_status: null,
      note: `Documento agregado (${input.category}): ${input.file.name}`,
    });
  }

  async getDocumentFile(doc: TramiteDocument) {
    const stored = await (await db()).get("documents", doc.id);
    if (!stored) throw new Error("Documento no encontrado.");
    return stored.blob;
  }

  async deleteDocument(doc: TramiteDocument) {
    if (this.user.role !== "admin") throw new Error("Solo un administrador puede eliminar documentos del trámite.");
    await (await db()).delete("documents", doc.id);
    await this.log({
      tramite_id: doc.tramite_id, kind: "documento", from_status: null, to_status: null,
      note: `Documento eliminado (${doc.category}): ${doc.file_name}`,
    });
  }

  async listMeetings(fromIso: string) {
    const d = await db();
    const [signers, tramites] = await Promise.all([d.getAll("signers"), d.getAll("tramites")]);
    const byId = new Map(tramites.map((t) => [t.id, t]));
    return groupMeetings(
      signers
        .filter((s) => s.meeting_at && s.meeting_at >= fromIso)
        .map((s) => ({
          tramite_id: s.tramite_id, code: byId.get(s.tramite_id)?.code ?? "", client_name: byId.get(s.tramite_id)?.client_name ?? "",
          meeting_at: s.meeting_at!, platform: s.meeting_platform, link: s.meeting_link, full_name: s.full_name,
        })),
    );
  }

  async findByCode(code: string) {
    const c = code.trim().toUpperCase();
    return (await (await db()).getAll("tramites")).find((t) => t.code === c) ?? null;
  }

  async listQuotes(tramiteId: string) {
    const all = await (await db()).getAllFromIndex("quotes", "by_tramite", tramiteId);
    return all.sort((a, b) => b.number - a.number);
  }

  async createQuote(tramiteId: string, input: NewTramiteQuote) {
    const t = await this.get(tramiteId);
    if (!t) throw new Error("Trámite no encontrado.");
    if (t.status === 17) throw new Error("El trámite está cerrado: no se pueden generar cotizaciones.");
    if (t.status === 18 && (t.hold_kind === "rechazado" || t.hold_kind === "anulado")) {
      throw new Error(`El trámite está ${t.hold_kind}: no se pueden generar cotizaciones.`);
    }
    const problema = validarLineas(input.items);
    if (problema) throw new Error(problema);
    if (!Number.isInteger(input.valid_days) || input.valid_days < 1 || input.valid_days > 90) {
      throw new Error("La vigencia debe estar entre 1 y 90 días.");
    }
    const previas = await this.listQuotes(tramiteId);
    const items = input.items.map((l) => ({ ...l, nombre: l.nombre.trim().replace(/\s+/g, " ") }));
    const tot = totales(items);
    const q: TramiteQuote = {
      id: crypto.randomUUID(),
      tramite_id: tramiteId,
      number: (previas[0]?.number ?? 0) + 1,
      items,
      total_notary: tot.notaria,
      total_fees: tot.gesimple,
      total: tot.total,
      valid_days: input.valid_days,
      notes: input.notes.trim().slice(0, 1000),
      created_by_name: this.user.name,
      created_at: new Date().toISOString(),
    };
    await (await db()).add("quotes", q);
    await this.log({
      tramite_id: tramiteId, kind: "cotizacion", from_status: null, to_status: t.status,
      note: `Cotización N.º ${q.number} generada por ${formatCLP(q.total)}`,
      details: { cotizacion: q.id, numero: q.number, total: q.total },
    });
    return q;
  }

  async listEvents(tramiteId: string) {
    const all = await (await db()).getAllFromIndex("events", "by_tramite", tramiteId);
    return all
      .sort((a, b) => b.created_at.localeCompare(a.created_at) || (b.id ?? 0) - (a.id ?? 0))
      .map((e) => ({ ...e, id: String(e.id) }));
  }

  async notifyClient(t: Tramite, _message: string, quote?: QuoteAttachment): Promise<EmailResult> {
    void _message;
    // En modo local no hay servidor de correo: se registra como simulación.
    await this.log({
      tramite_id: t.id, kind: "correo", from_status: null, to_status: t.status,
      note: `Correo simulado (modo local) a ${t.client_email}: ${statusLabel(t) || estado(t.status).label}${quote ? ` · con la cotización N.º ${quote.quote.number} adjunta` : ""}`,
      details: { para: t.client_email, enviado: false, simulado: true },
    });
    return { sent: false, simulated: true };
  }
}
