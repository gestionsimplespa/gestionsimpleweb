/** Correo de aviso de estado para el cliente. Sin datos internos: solo código, estado y mensaje opcional. */
import { clientStatusText, estado, statusLabel } from "./estados";
import type { Tramite } from "./types";

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Datos de la cotización adjunta que se muestran en el correo. */
/** acceptUrl: enlace para que el cliente revise y acepte la cotización y las condiciones (si aún no la acepta). */
export type QuoteSummary = { number: string; total: string; validUntil: string; acceptUrl?: string };

export function buildStatusEmail(
  t: Pick<Tramite, "code" | "client_name" | "status" | "hold_kind" | "document_type">,
  message: string,
  quote?: QuoteSummary,
) {
  const label = statusLabel(t);
  const text = clientStatusText(t);
  const subject = quote
    ? `GESIMPLE · Cotización ${quote.number} · Trámite ${t.code}`
    : `GESIMPLE · Trámite ${t.code}: ${label}`;
  const msg = message.trim();
  const step = t.status <= 17 ? `Etapa ${t.status} de 17` : "";

  const plain = [
    `Estimado/a ${t.client_name}:`,
    "",
    `Le informamos el estado de su trámite ${t.code}${t.document_type ? ` (${t.document_type})` : ""}.`,
    "",
    `Estado actual: ${label}${step ? ` · ${step}` : ""}`,
    text,
    ...(quote
      ? [
          "",
          `Adjuntamos la cotización N.º ${quote.number} en PDF.`,
          `Total: ${quote.total} · Válida hasta el ${quote.validUntil}.`,
          ...(quote.acceptUrl
            ? ["", "Para continuar, revise y acepte la cotización y nuestras condiciones aquí:", quote.acceptUrl]
            : []),
        ]
      : []),
    ...(msg ? ["", msg] : []),
    "",
    "Si tiene dudas, responda este correo indicando su código de seguimiento.",
    "",
    "GESIMPLE",
    "Gestionamos. Simplificamos.",
    "",
    "Política de privacidad: https://gesimple.cl/privacidad",
    "Términos y condiciones: https://gesimple.cl/terminos",
  ].join("\n");

  const html = `<!doctype html>
<html lang="es"><body style="margin:0;background:#f1efec;font-family:Arial,Helvetica,sans-serif;color:#2e241e">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1efec;padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fbfaf8;border:1px solid #ddd5cc;border-radius:14px;overflow:hidden">
<tr><td style="background:#7b5d49;padding:22px 28px;color:#f4ece4">
  <div style="font-family:Georgia,serif;font-size:26px;letter-spacing:2px;font-weight:bold">GESIMPLE</div>
  <div style="font-size:13px;opacity:.85">Gestionamos. Simplificamos.</div>
</td></tr>
<tr><td style="padding:26px 28px">
  <p style="margin:0 0 14px;font-size:15px">Estimado/a ${esc(t.client_name)}:</p>
  <p style="margin:0 0 18px;font-size:15px">Le informamos el estado de su trámite${t.document_type ? ` <strong>${esc(t.document_type)}</strong>` : ""}.</p>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ebddcf;border-radius:10px">
  <tr><td style="padding:16px 18px">
    <div style="font-size:12px;color:#6f6259;text-transform:uppercase;letter-spacing:1px">Código de seguimiento</div>
    <div style="font-size:20px;font-weight:bold;color:#4b382b;margin:2px 0 10px">${esc(t.code)}</div>
    <div style="font-size:12px;color:#6f6259;text-transform:uppercase;letter-spacing:1px">Estado actual${step ? ` · ${step}` : ""}</div>
    <div style="font-size:17px;font-weight:bold;color:#3b2a1f;margin-top:2px">${esc(label)}</div>
  </td></tr></table>
  <p style="margin:18px 0 0;font-size:15px;line-height:1.5">${esc(text)}</p>
  ${quote ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:18px;border:1px solid #ddd5cc;border-radius:10px">
  <tr><td style="padding:14px 18px">
    <div style="font-size:12px;color:#6f6259;text-transform:uppercase;letter-spacing:1px">Cotización N.º ${esc(quote.number)} · adjunta en PDF</div>
    <div style="font-size:22px;font-weight:bold;color:#3b2a1f;margin:4px 0 2px">${esc(quote.total)}</div>
    <div style="font-size:13px;color:#6f6259">Válida hasta el ${esc(quote.validUntil)}</div>
    ${quote.acceptUrl ? `<p style="margin:14px 0 10px;font-size:14px;line-height:1.5">Para continuar con su trámite, revise y acepte la cotización, los Términos y condiciones y el tratamiento de sus datos:</p>
    <a href="${esc(quote.acceptUrl)}" style="display:inline-block;background:#7b5d49;color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:12px 22px;border-radius:8px">Revisar y aceptar</a>` : ""}
  </td></tr></table>` : ""}
  ${msg ? `<p style="margin:14px 0 0;font-size:15px;line-height:1.5;white-space:pre-line">${esc(msg)}</p>` : ""}
  <p style="margin:22px 0 0;font-size:13px;color:#6f6259">Si tiene dudas, responda este correo indicando su código de seguimiento.</p>
</td></tr>
<tr><td style="padding:14px 28px;border-top:1px solid #ddd5cc;font-size:12px;color:#6f6259">
  GESIMPLE · Gestión, redacción y coordinación de trámites notariales. Este aviso es informativo:
  la autorización de firmas corresponde exclusivamente al notario.
  <br><a href="https://gesimple.cl/privacidad" style="color:#6f6259">Política de privacidad</a> ·
  <a href="https://gesimple.cl/terminos" style="color:#6f6259">Términos y condiciones</a>
</td></tr>
</table></td></tr></table></body></html>`;

  return { subject, text: plain, html, label: label || estado(t.status).label };
}
