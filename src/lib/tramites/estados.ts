/**
 * Estados del trámite y sus reglas de aplicación (Manual de Protocolos v1.2, Sección IV).
 * Las mismas reglas se validan en la base de datos (change_tramite_status); aquí se usan para
 * mostrar en pantalla qué cambios están permitidos y por qué no lo están.
 */
import type { HoldKind, Tramite, TramiteSigner } from "./types";

export type EstadoInfo = {
  n: number;
  label: string;
  /** Texto para el cliente en el correo de aviso. */
  client: string;
  /** Etapa del proceso, para agrupar en pantalla. */
  phase: "ingreso" | "redaccion" | "notaria" | "firma" | "traslado" | "entrega" | "excepcion";
};

export const ESTADOS: EstadoInfo[] = [
  { n: 1, label: "Solicitud recibida", phase: "ingreso", client: "Hemos recibido su solicitud y le asignamos un código de seguimiento." },
  { n: 2, label: "Antecedentes pendientes", phase: "ingreso", client: "Necesitamos algunos antecedentes adicionales para continuar con su trámite." },
  { n: 3, label: "En redacción documental", phase: "redaccion", client: "Estamos redactando su documento con la información que nos entregó." },
  { n: 4, label: "Documento enviado al cliente para aprobación", phase: "redaccion", client: "Le enviamos el borrador de su documento para que lo revise y apruebe." },
  { n: 5, label: "En consulta de admisibilidad notarial", phase: "notaria", client: "Estamos consultando con la notaría si admite el documento y la modalidad de firma." },
  { n: 6, label: "Cotización enviada", phase: "notaria", client: "Le enviamos la cotización con el precio, los plazos y las condiciones del servicio." },
  { n: 7, label: "Pago confirmado", phase: "notaria", client: "Confirmamos su pago. Coordinaremos la videollamada con la notaría." },
  { n: 8, label: "Videollamada coordinada", phase: "firma", client: "Su videollamada con la notaría está coordinada. Le enviaremos las instrucciones." },
  { n: 9, label: "Firma y huella realizadas", phase: "firma", client: "Se completó la firma y el estampado de huella de todos los firmantes." },
  { n: 10, label: "Retiro solicitado", phase: "traslado", client: "Solicitamos el retiro del documento original en su domicilio." },
  { n: 11, label: "Documento retirado", phase: "traslado", client: "El documento original fue retirado y va en camino a la notaría." },
  { n: 12, label: "Documento recibido en notaría", phase: "traslado", client: "La notaría recibió el documento original. Esto aún no significa que la firma esté autorizada." },
  { n: 13, label: "En proceso de autorización", phase: "notaria", client: "La notaría está revisando el documento para su autorización." },
  { n: 14, label: "Autorizado", phase: "notaria", client: "La notaría autorizó su documento." },
  { n: 15, label: "Documento electrónico emitido", phase: "entrega", client: "La notaría emitió el documento electrónico." },
  { n: 16, label: "Documento enviado al cliente", phase: "entrega", client: "Le enviamos el documento final a su correo electrónico." },
  { n: 17, label: "Entregado y cerrado", phase: "entrega", client: "Su trámite fue entregado y cerrado. Gracias por confiar en GESIMPLE." },
  { n: 18, label: "Observado, rechazado o anulado", phase: "excepcion", client: "Su trámite presenta una observación." },
];

export const HOLD_LABELS: Record<HoldKind, string> = {
  observado: "Observado",
  rechazado: "Rechazado",
  anulado: "Anulado",
};

export const HOLD_CLIENT: Record<HoldKind, string> = {
  observado: "Su trámite tiene una observación que debemos subsanar antes de continuar.",
  rechazado: "Lamentamos informarle que su trámite fue rechazado.",
  anulado: "Su trámite fue anulado.",
};

export function estado(n: number): EstadoInfo {
  return ESTADOS[n - 1] ?? ESTADOS[0];
}

export function statusLabel(t: Pick<Tramite, "status" | "hold_kind">): string {
  if (t.status === 18 && t.hold_kind) return HOLD_LABELS[t.hold_kind];
  return estado(t.status).label;
}

export function clientStatusText(t: Pick<Tramite, "status" | "hold_kind">): string {
  if (t.status === 18 && t.hold_kind) return HOLD_CLIENT[t.hold_kind];
  return estado(t.status).client;
}

/** Estados que recorre un trámite según el origen del documento (para la línea de avance). */
export function pathFor(origin: Tramite["doc_origin"]): number[] {
  const all = ESTADOS.filter((e) => e.n <= 17).map((e) => e.n);
  return origin === "propio" ? all.filter((n) => n !== 3 && n !== 4) : all;
}

/** Antecedentes faltantes (Protocolo N.º 01, puntos 3 y 4). */
export function missingIntake(t: Tramite): string[] {
  const m: string[] = [];
  if (!t.client_rut) m.push("RUT");
  if (!t.client_phone) m.push("teléfono");
  if (!t.client_email) m.push("correo electrónico");
  if (!t.comuna) m.push("comuna");
  if (!t.pickup_address) m.push("domicilio de retiro");
  if (!t.document_type) m.push("tipo de documento");
  if (!t.deadline) m.push("plazo requerido");
  if (!t.doc_origin) m.push("si el cliente tiene documento propio o requiere redacción");
  return m;
}

export type Transition = { to: number; ok: boolean; reason?: string };

/** Cambios de estado posibles desde el estado actual, indicando si se cumplen los requisitos. */
export function transitions(t: Tramite, signers: TramiteSigner[]): Transition[] {
  const s = t.status;
  if (s === 17) return [];
  if (s === 18) {
    if (t.hold_kind !== "observado" || !t.return_status) return [];
    return [{ to: t.return_status, ok: true }];
  }

  let targets: number[] = [];
  if (s === 1) targets = [2, 3, 5];
  else if (s === 2) targets = [3, 5];
  else if (s === 3) targets = [4];
  else if (s === 4) targets = [3, 5];
  else if (s >= 5 && s <= 16) targets = [s + 1];

  // Con documento propio no hay redacción; con redacción no se salta a la consulta notarial.
  if (s <= 2 && t.doc_origin === "propio") targets = targets.filter((n) => n !== 3);
  if (s <= 2 && t.doc_origin === "redaccion") targets = targets.filter((n) => n !== 5);

  const out: Transition[] = targets.map((to) => {
    if ((to === 3 || to === 5) && s <= 2) {
      const missing = missingIntake(t);
      if (missing.length) return { to, ok: false, reason: `Faltan antecedentes: ${missing.join(", ")}.` };
    }
    if (to === 8 || to === 9 || to === 10) {
      const total = signers.length;
      const ready = signers.filter((x) => x.status !== "pendiente").length;
      const signed = signers.filter((x) => x.status === "firmado").length;
      if (total < t.signers_count) {
        return { to, ok: false, reason: `Registre los ${t.signers_count} firmante(s) del trámite (hay ${total}).` };
      }
      if (to === 8 && ready < total) {
        return { to, ok: false, reason: `Coordine la videollamada de todos los firmantes (${ready} de ${total}).` };
      }
      if (to !== 8 && signed < total) {
        return { to, ok: false, reason: `Todos los firmantes deben completar su firma y huella (${signed} de ${total}).` };
      }
    }
    return { to, ok: true };
  });
  out.push({ to: 18, ok: true });
  return out;
}

/** Estados a los que puede regresar un trámite observado (no posteriores al actual). */
export function returnOptions(t: Tramite): number[] {
  const max = Math.min(t.status, 16);
  return pathFor(t.doc_origin).filter((n) => n <= max);
}

/** ¿Los firmantes se pueden modificar en este estado? */
export function signersLocked(t: Tramite): string | null {
  if (t.status === 17 || t.status === 18) return "El trámite está cerrado, observado, rechazado o anulado.";
  if (t.status >= 10) return "La firma ya se completó: los firmantes no se pueden modificar.";
  return null;
}

/** Validación de una transición (misma lógica que la base de datos). Devuelve el mensaje de error o null. */
export function validateTransition(
  t: Tramite, signers: TramiteSigner[], to: number, note: string, holdKind?: HoldKind | null, returnStatus?: number | null,
): string | null {
  if (t.status === 17) return "El trámite está entregado y cerrado; no admite cambios de estado.";
  if (to === 18) {
    if (t.status === 18) return "El trámite ya está observado, rechazado o anulado.";
    if (!holdKind) return "Indique si el trámite queda observado, rechazado o anulado.";
    if (!note.trim()) return "Debe registrar el motivo.";
    if (holdKind === "observado") {
      if (!returnStatus) return "Indique el estado al que regresará el trámite una vez subsanada la observación.";
      if (!returnOptions(t).includes(returnStatus)) return "El estado de regreso no es válido.";
    }
    return null;
  }
  const tr = transitions(t, signers).find((x) => x.to === to);
  if (!tr) return `No se puede pasar de "${statusLabel(t)}" a "${estado(to).label}".`;
  return tr.ok ? null : tr.reason ?? "No se cumplen los requisitos.";
}

export const CHANNEL_LABELS: Record<Tramite["channel"], string> = {
  whatsapp: "WhatsApp",
  correo: "Correo electrónico",
  telefono: "Teléfono",
  formulario: "Formulario digital",
};

export const SIGNER_STATUS_LABELS: Record<TramiteSigner["status"], string> = {
  pendiente: "Pendiente de coordinación",
  coordinada: "Videollamada coordinada",
  firmado: "Firma y huella realizadas",
};

export const DOC_CATEGORIES: { value: import("./types").DocCategory; label: string; hint: string }[] = [
  { value: "antecedente", label: "Antecedente del cliente", hint: "Copias, documento propio del cliente, instrucciones" },
  { value: "borrador", label: "Borrador", hint: "Protocolo N.º 02" },
  { value: "aprobacion", label: "Aprobación del cliente", hint: "Respaldo de la aprobación del borrador" },
  { value: "definitivo", label: "Versión definitiva", hint: "Documento para impresión y firma" },
  { value: "comprobante", label: "Comprobante", hint: "Pago, retiro o recepción" },
  { value: "notaria", label: "Documento de notaría", hint: "Documento electrónico con FEA u observaciones" },
  { value: "otro", label: "Otro", hint: "" },
];

export function categoryLabel(c: string): string {
  return DOC_CATEGORIES.find((d) => d.value === c)?.label ?? c;
}

/** Color de la etiqueta de estado. */
export function statusTone(t: Pick<Tramite, "status" | "hold_kind">): "neutral" | "progress" | "success" | "warning" | "danger" {
  if (t.status === 18) return t.hold_kind === "observado" ? "warning" : "danger";
  if (t.status === 17) return "success";
  if (t.status >= 14) return "success";
  if (t.status <= 2) return "neutral";
  return "progress";
}
