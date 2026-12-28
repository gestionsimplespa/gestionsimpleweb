/**
 * Trámites en Supabase. Las reglas del manual (código GS, estados, firmantes, historial)
 * las aplica la base de datos: ver supabase/migrations/20261202000000_tramites.sql.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { cleanRut, looksLikeRut } from "@/lib/rut";
import { groupMeetings } from "./meetings";
import type {
  EmailResult, NewTramiteDocument, NewTramiteQuote, QuoteAttachment, SignerInput, StatusChange, Tramite, TramiteDocument, TramiteEvent,
  TramiteInput, TramiteQuery, TramiteQuote, TramitesRepository, TramiteSigner,
} from "./types";

export const BUCKET_TRAMITES = "tramites";

/** bigint de Postgres llega como número o texto según el tamaño: se normaliza a número. */
function toQuote(r: Record<string, unknown>): TramiteQuote {
  return {
    ...(r as unknown as TramiteQuote),
    total_notary: Number(r.total_notary),
    total_fees: Number(r.total_fees),
    total: Number(r.total),
    notes: (r.notes as string) ?? "",
    created_by_name: (r.created_by_name as string) ?? "",
  };
}

const TRAMITE_COLS =
  "id, code, client_type, client_name, client_rut, client_phone, client_email, comuna, pickup_address, document_type, " +
  "signers_count, deadline, channel, doc_origin, instructions, internal_notes, notify_client, status, status_changed_at, " +
  "hold_kind, hold_reason, hold_from, return_status, created_by, created_by_name, created_at, updated_at";
const SIGNER_COLS =
  "id, tramite_id, full_name, rut, email, phone, status, meeting_at, meeting_platform, meeting_link, signed_at, created_at";
const QUOTE_COLS = "id, tramite_id, number, items, total_notary, total_fees, total, valid_days, notes, created_by_name, created_at";
/** Columnas de la migración 20261228000000_aceptacion_cotizacion.sql. */
const QUOTE_ACCEPT_COLS = `${QUOTE_COLS}, accept_token, accepted_at`;
const DOC_COLS = "id, tramite_id, category, file_name, file_mime, file_size, file_path, note, uploaded_by, uploaded_by_name, created_at";

function fail(context: string, error: { message: string } | null): never {
  const msg = error?.message ?? "Error desconocido";
  if (/tramite/i.test(msg) && /does not exist|could not find|schema cache/i.test(msg)) {
    throw new Error(
      `${context}: falta aplicar la migración supabase/migrations/20261202000000_tramites.sql en Supabase (SQL Editor).`,
    );
  }
  if (/row-level security|permission denied|not authorized/i.test(msg)) {
    throw new Error(`${context}: no tiene permisos para esta operación.`);
  }
  if (/rut_valido/i.test(msg)) throw new Error(`${context}: el RUT no es válido.`);
  if (/client_email|email.*check/i.test(msg)) throw new Error(`${context}: el correo electrónico no es válido.`);
  // Mensajes de las reglas de negocio (raise exception en la base de datos): se muestran tal cual.
  if (/violates|syntax|invalid input/i.test(msg)) throw new Error(`${context}: ${msg}`);
  throw new Error(msg);
}

function safeLike(v: string): string {
  return v.replace(/[%_,()*\\]/g, " ").trim();
}

export class SupabaseTramites implements TramitesRepository {
  readonly mode = "supabase" as const;
  constructor(private sb: SupabaseClient) {}

  async list(q: TramiteQuery) {
    let query = this.sb.from("tramites").select(TRAMITE_COLS, { count: "exact" });
    const text = q.q ? safeLike(q.q) : "";
    const groups: string[] = [];
    if (text) {
      const parts = [`code.ilike.%${text}%`, `client_name.ilike.%${text}%`];
      if (looksLikeRut(text)) parts.push(`rut_search.like.%${cleanRut(text)}%`);
      groups.push(`or(${parts.join(",")})`);
    }
    // En curso: todo salvo cerrados (17), rechazados y anulados. Un trámite observado sigue en curso.
    if (q.status === "activos") groups.push("or(status.lt.17,hold_kind.eq.observado)");
    else if (typeof q.status === "number") query = query.eq("status", q.status);
    if (groups.length) query = query.or(groups.length === 1 ? groups[0].slice(3, -1) : `and(${groups.join(",")})`);
    const start = (q.page - 1) * q.pageSize;
    const { data, error, count } = await query
      .order("created_at", { ascending: q.sort === "asc" })
      .range(start, start + q.pageSize - 1);
    if (error) fail("No fue posible cargar los trámites", error);
    return { items: (data ?? []) as unknown as Tramite[], total: count ?? 0 };
  }

  async get(id: string) {
    const { data, error } = await this.sb.from("tramites").select(TRAMITE_COLS).eq("id", id).maybeSingle();
    if (error) fail("No fue posible cargar el trámite", error);
    return (data as unknown as Tramite) ?? null;
  }

  async create(input: TramiteInput) {
    const { data, error } = await this.sb.from("tramites").insert(input).select(TRAMITE_COLS).single();
    if (error) fail("No fue posible registrar la solicitud", error);
    return data as unknown as Tramite;
  }

  async update(id: string, input: TramiteInput) {
    const { data, error } = await this.sb.from("tramites").update(input).eq("id", id).select(TRAMITE_COLS).single();
    if (error) fail("No fue posible guardar los cambios", error);
    return data as unknown as Tramite;
  }

  async changeStatus(t: Tramite, c: StatusChange) {
    const { error } = await this.sb.rpc("change_tramite_status", {
      p_tramite: t.id,
      p_to: c.to,
      p_note: c.note || null,
      p_hold_kind: c.to === 18 ? c.holdKind ?? null : null,
      p_return_status: c.to === 18 && c.holdKind === "observado" ? c.returnStatus ?? null : null,
    });
    if (error) fail("No fue posible cambiar el estado", error);
    const updated = await this.get(t.id);
    if (!updated) throw new Error("No fue posible recargar el trámite.");
    return updated;
  }

  async addNote(tramiteId: string, note: string) {
    const { error } = await this.sb.rpc("add_tramite_note", { p_tramite: tramiteId, p_note: note });
    if (error) fail("No fue posible agregar la nota", error);
  }

  async listSigners(tramiteId: string) {
    const { data, error } = await this.sb
      .from("tramite_signers").select(SIGNER_COLS).eq("tramite_id", tramiteId).order("created_at", { ascending: true });
    if (error) fail("No fue posible cargar los firmantes", error);
    return (data ?? []) as TramiteSigner[];
  }

  async addSigner(tramiteId: string, input: SignerInput) {
    const { error } = await this.sb.from("tramite_signers").insert({ ...input, tramite_id: tramiteId });
    if (error) fail("No fue posible agregar el firmante", error);
  }

  async updateSigner(id: string, input: SignerInput) {
    const { error } = await this.sb.from("tramite_signers").update(input).eq("id", id);
    if (error) fail("No fue posible actualizar el firmante", error);
  }

  async deleteSigner(id: string) {
    const { error } = await this.sb.from("tramite_signers").delete().eq("id", id);
    if (error) fail("No fue posible eliminar el firmante", error);
  }

  async listDocuments(tramiteId: string) {
    const { data, error } = await this.sb
      .from("tramite_documents").select(DOC_COLS).eq("tramite_id", tramiteId).order("created_at", { ascending: false });
    if (error) fail("No fue posible cargar los documentos", error);
    return (data ?? []) as TramiteDocument[];
  }

  async addDocument(input: NewTramiteDocument) {
    const id = crypto.randomUUID();
    const path = `${input.tramite_id}/${id}.${input.ext}`;
    const up = await this.sb.storage.from(BUCKET_TRAMITES).upload(path, input.file, {
      contentType: input.mime,
      upsert: false,
      cacheControl: "0",
    });
    if (up.error) fail("No fue posible subir el documento", up.error);
    const { data: auth } = await this.sb.auth.getUser();
    const { error } = await this.sb.from("tramite_documents").insert({
      id,
      tramite_id: input.tramite_id,
      category: input.category,
      note: input.note,
      file_name: input.file.name,
      file_mime: input.mime,
      file_size: input.file.size,
      file_path: path,
      uploaded_by: auth.user?.id,
    });
    if (error) {
      await this.sb.storage.from(BUCKET_TRAMITES).remove([path]);
      fail("No fue posible registrar el documento", error);
    }
  }

  async getDocumentFile(doc: TramiteDocument) {
    const { data, error } = await this.sb.storage.from(BUCKET_TRAMITES).download(doc.file_path);
    if (error || !data) fail("No fue posible obtener el documento", error);
    return data;
  }

  async deleteDocument(doc: TramiteDocument) {
    const { error, count } = await this.sb.from("tramite_documents").delete({ count: "exact" }).eq("id", doc.id);
    if (error) fail("No fue posible eliminar el documento", error);
    if (count === 0) throw new Error("Solo un administrador puede eliminar documentos del trámite.");
    const rm = await this.sb.storage.from(BUCKET_TRAMITES).remove([doc.file_path]);
    if (rm.error) console.warn("Archivo no eliminado de Storage:", rm.error.message);
  }

  async listMeetings(fromIso: string) {
    const { data, error } = await this.sb
      .from("tramite_signers")
      .select("tramite_id, full_name, meeting_at, meeting_platform, meeting_link, tramites(code, client_name)")
      .not("meeting_at", "is", null)
      .gte("meeting_at", fromIso)
      .order("meeting_at", { ascending: true })
      .limit(2000);
    if (error) fail("No fue posible cargar las citas", error);
    type R = {
      tramite_id: string; full_name: string; meeting_at: string; meeting_platform: string; meeting_link: string;
      tramites: { code: string; client_name: string } | { code: string; client_name: string }[] | null;
    };
    return groupMeetings(
      ((data ?? []) as unknown as R[]).map((r) => {
        const t = Array.isArray(r.tramites) ? r.tramites[0] : r.tramites;
        return {
          tramite_id: r.tramite_id, code: t?.code ?? "", client_name: t?.client_name ?? "", meeting_at: r.meeting_at,
          platform: r.meeting_platform, link: r.meeting_link, full_name: r.full_name,
        };
      }),
    );
  }

  async findByCode(code: string) {
    const { data, error } = await this.sb.from("tramites").select(TRAMITE_COLS).eq("code", code.trim().toUpperCase()).maybeSingle();
    if (error) fail("No fue posible buscar el trámite", error);
    return (data as unknown as Tramite) ?? null;
  }

  async listQuotes(tramiteId: string) {
    const consulta = (cols: string) =>
      this.sb.from("tramite_quotes").select(cols).eq("tramite_id", tramiteId).order("number", { ascending: false });
    let { data, error } = await consulta(QUOTE_ACCEPT_COLS);
    // Sin la migración de aceptación aún no existen accept_token ni accepted_at: se cargan sin ellas.
    if (error && /accept(_token|ed_at)/.test(error.message)) ({ data, error } = await consulta(QUOTE_COLS));
    if (error) {
      // La tabla aún no existe: falta ejecutar la migración de cotizaciones.
      if (/tramite_quotes/.test(error.message) && /(does not exist|schema cache)/i.test(error.message)) return [];
      fail("No fue posible cargar las cotizaciones", error);
    }
    return ((data ?? []) as unknown as Record<string, unknown>[]).map(toQuote);
  }

  async createQuote(tramiteId: string, input: NewTramiteQuote) {
    const { data, error } = await this.sb.rpc("create_tramite_quote", {
      p_tramite: tramiteId,
      p_items: input.items,
      p_valid_days: input.valid_days,
      p_notes: input.notes,
    });
    if (error) {
      if (/create_tramite_quote/.test(error.message) && /(does not exist|schema cache|Could not find)/i.test(error.message)) {
        throw new Error("Falta activar las cotizaciones en la base de datos (ejecute el SQL de cotizaciones en Supabase).");
      }
      fail("No fue posible guardar la cotización", error);
    }
    return toQuote(data as Record<string, unknown>);
  }

  async listEvents(tramiteId: string) {
    const { data, error } = await this.sb
      .from("tramite_events")
      .select("id, tramite_id, kind, from_status, to_status, note, details, user_name, created_at")
      .eq("tramite_id", tramiteId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
    if (error) fail("No fue posible cargar el historial", error);
    return (data ?? []).map((e) => ({ ...e, id: String(e.id), user_name: e.user_name ?? "" })) as TramiteEvent[];
  }

  async notifyClient(t: Tramite, message: string, quote?: QuoteAttachment): Promise<EmailResult> {
    const res = await fetch("/api/tramites/notificar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tramiteId: t.id,
        message,
        ...(quote ? { quoteId: quote.quote.id, quotePdf: aBase64(quote.pdf) } : {}),
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) return { sent: false, error: body.error ?? "No fue posible enviar el correo." };
    return { sent: true };
  }
}

function aBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
