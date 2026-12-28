import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/supabase/config";
import { buildStatusEmail, type QuoteSummary } from "@/lib/tramites/email";
import { formatCLP } from "@/lib/format";

/**
 * Envía al cliente un correo con el estado actual de su trámite (servicio Resend).
 * Exige sesión iniciada; los datos del trámite se leen con la sesión del usuario (RLS).
 * Variables de entorno (solo servidor, en Vercel): RESEND_API_KEY, EMAIL_FROM y opcionalmente EMAIL_REPLY_TO.
 */
/** Tamaño máximo del PDF de la cotización (bytes). */
const MAX_PDF = 3 * 1024 * 1024;
const fechaLarga = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Santiago" });

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail(status: number, error: string) {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured) return fail(400, "El envío de correos requiere Supabase configurado.");

  const body = (await request.json().catch(() => null)) as
    | { tramiteId?: unknown; message?: unknown; quoteId?: unknown; quotePdf?: unknown }
    | null;
  const tramiteId = typeof body?.tramiteId === "string" ? body.tramiteId : "";
  const message = typeof body?.message === "string" ? body.message.slice(0, 2000) : "";
  if (!UUID_RE.test(tramiteId)) return fail(400, "Trámite no válido.");
  const quoteId = typeof body?.quoteId === "string" ? body.quoteId : null;
  if (quoteId !== null && !UUID_RE.test(quoteId)) return fail(400, "Cotización no válida.");

  // PDF de la cotización (lo genera el navegador): se comprueba que sea un PDF y su tamaño.
  let pdf: Buffer | null = null;
  if (quoteId) {
    const b64 = typeof body?.quotePdf === "string" ? body.quotePdf : "";
    if (!b64 || b64.length > Math.ceil(MAX_PDF / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) {
      return fail(400, "El PDF de la cotización no es válido.");
    }
    pdf = Buffer.from(b64, "base64");
    if (pdf.subarray(0, 5).toString("latin1") !== "%PDF-") return fail(400, "El PDF de la cotización no es válido.");
  }

  const cookieStore = await cookies();
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} },
  });
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return fail(401, "Debe iniciar sesión.");

  const { data: t, error } = await supabase
    .from("tramites")
    .select("id, code, client_name, client_email, status, hold_kind, document_type")
    .eq("id", tramiteId)
    .maybeSingle();
  if (error || !t) return fail(404, "Trámite no encontrado.");
  if (!t.client_email) return fail(400, "El trámite no tiene correo electrónico del cliente.");

  // Los datos que se muestran en el correo salen de la base de datos, no del navegador.
  let quote: (QuoteSummary & { n: number }) | null = null;
  if (quoteId) {
    // "*": funciona antes y después de la migración de aceptación (accept_token, accepted_at).
    const { data: q } = await supabase
      .from("tramite_quotes")
      .select("*")
      .eq("id", quoteId)
      .eq("tramite_id", t.id)
      .maybeSingle();
    if (!q) return fail(404, "Cotización no encontrada.");
    const vence = new Date(q.created_at);
    vence.setDate(vence.getDate() + Number(q.valid_days));
    // Enlace de aceptación: solo si la migración está aplicada y el cliente aún no la acepta.
    const acceptUrl =
      typeof q.accept_token === "string" && UUID_RE.test(q.accept_token) && !q.accepted_at
        ? `${request.nextUrl.origin}/aceptar/${q.accept_token}`
        : undefined;
    quote = {
      n: Number(q.number), number: `${t.code}-C${q.number}`, total: formatCLP(Number(q.total)),
      validUntil: fechaLarga.format(vence), acceptUrl,
    };
  }

  const log = (ok: boolean, err?: string) =>
    supabase.rpc("log_tramite_email", {
      p_tramite: t.id, p_to: t.client_email, p_status: t.status, p_ok: ok, p_error: err ?? null,
    });

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    await log(false, "Envío de correos no configurado");
    return fail(503, "El envío de correos no está configurado: faltan RESEND_API_KEY y EMAIL_FROM en Vercel.");
  }

  const email = buildStatusEmail(t, message, quote ?? undefined);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [t.client_email],
        subject: email.subject,
        html: email.html,
        text: email.text,
        ...(quote && pdf ? { attachments: [{ filename: `Cotizacion-${quote.number}.pdf`, content: pdf.toString("base64") }] } : {}),
        ...(process.env.EMAIL_REPLY_TO ? { reply_to: process.env.EMAIL_REPLY_TO } : {}),
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      const detail = ((await res.json().catch(() => ({}))) as { message?: string }).message ?? `HTTP ${res.status}`;
      await log(false, detail);
      return fail(502, `El servicio de correo rechazó el envío: ${detail}`);
    }
  } catch {
    await log(false, "Sin respuesta del servicio de correo");
    return fail(502, "El servicio de correo no respondió. Intente nuevamente.");
  }

  await log(true);
  if (quote) {
    await supabase.rpc("add_tramite_note", {
      p_tramite: t.id,
      p_note: `Cotización N.º ${quote.n} (${quote.total}) enviada en PDF a ${t.client_email}${quote.acceptUrl ? " con enlace para aceptar" : ""}`,
    });
  }
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
