"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, Info, Loader2, Lock, Mail, Paperclip } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { errorMessage } from "@/components/common";
import { estado, HOLD_LABELS, returnOptions, statusLabel, transitions, validateTransition } from "@/lib/tramites/estados";
import type { HoldKind, Tramite, TramiteQuote, TramiteSigner } from "@/lib/tramites/types";
import { cotizacionPdf, numeroCotizacion } from "@/lib/cotizacion/pdf";
import { formatCLP } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useTramites } from "./use-tramites";

/** Avisos del manual que conviene recordar al pasar a ciertos estados. */
const REMINDERS: Record<number, string> = {
  5: "Corresponde solo a la consulta previa a la notaría sobre si admite el documento y la modalidad remota. No es la autorización notarial.",
  8: "La videollamada debe contar con la intervención y supervisión del notario. No se considera por sí sola una autorización notarial.",
  9: "Huella del pulgar derecho, clara, al lado derecho de la firma (art. 409 COT). Documento sin tachaduras ni modificaciones.",
  12: "La recepción en notaría no significa que la firma ya se encuentre autorizada.",
  14: "Confirme que la notaría efectivamente autorizó el documento. Ningún trabajador puede informar la autorización antes de este estado.",
  15: "No modifique el archivo emitido por la notaría ni elimine certificados o sellos de tiempo.",
};

export function StatusDialog({ open, onOpenChange, tramite, signers, quote, onChanged }: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  tramite: Tramite;
  signers: TramiteSigner[];
  /** Última cotización del trámite: se adjunta al avisar el paso a "Cotización enviada". */
  quote?: TramiteQuote | null;
  onChanged: (t: Tramite) => void;
}) {
  const repo = useTramites();
  const options = useMemo(() => transitions(tramite, signers), [tramite, signers]);
  const [to, setTo] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [holdKind, setHoldKind] = useState<HoldKind>("observado");
  const [returnStatus, setReturnStatus] = useState<number | null>(null);
  const [notify, setNotify] = useState(false);
  const [message, setMessage] = useState("");
  const [attachQuote, setAttachQuote] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canEmail = !!tramite.client_email;

  useEffect(() => {
    if (!open) return;
    const first = options.find((o) => o.ok && o.to !== 18);
    setTo(first?.to ?? null);
    setNote("");
    setHoldKind("observado");
    const ret = returnOptions(tramite);
    setReturnStatus(ret[ret.length - 1] ?? null);
    setNotify(tramite.notify_client && canEmail);
    setMessage("");
    setAttachQuote(true);
    setError(null);
  }, [open, options, tramite, canEmail]);

  const submit = async () => {
    if (to === null) return;
    const err = validateTransition(tramite, signers, to, note, to === 18 ? holdKind : null, returnStatus);
    if (err) {
      setError(err);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      // El PDF se prepara antes de cambiar el estado, para no dejar el cambio a medias si falla.
      const pdf = withQuote && quote ? await cotizacionPdf(tramite, quote) : null;
      const updated = await repo.changeStatus(tramite, { to, note, holdKind, returnStatus });
      toast.success(`Estado actualizado: ${statusLabel(updated)}`);
      if (notify && canEmail) {
        const r = await repo.notifyClient(updated, message, pdf && quote ? { quote, pdf } : undefined);
        if (r.sent) toast.success(`Correo enviado a ${updated.client_email}`);
        else if (r.simulated) toast.info("Modo local: el correo se registró como simulación (no se envió).");
        else toast.warning("El estado se actualizó, pero el correo no se envió", { description: r.error });
      }
      onChanged(updated);
      onOpenChange(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const isHold = to === 18;
  const offerQuote = to === 6 && !!quote;
  const withQuote = offerQuote && notify && canEmail && attachQuote;

  return (
    <Dialog disablePointerDismissal open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="max-h-[94dvh] overflow-y-auto bg-card p-5 sm:max-w-xl sm:p-6">
        <DialogHeader>
          <DialogTitle className="font-serif text-[28px] font-semibold text-heading">Cambiar estado</DialogTitle>
          <DialogDescription>
            {tramite.code} · Estado actual: <strong>{statusLabel(tramite)}</strong>
            {tramite.status === 18 && tramite.hold_reason ? ` (${tramite.hold_reason})` : ""}
          </DialogDescription>
        </DialogHeader>

        {options.length === 0 ? (
          <p className="flex items-start gap-2 rounded-lg bg-muted p-3 text-sm">
            <Lock className="mt-0.5 size-4 shrink-0" />
            {tramite.status === 17
              ? "El trámite está entregado y cerrado; no admite cambios de estado."
              : `Un trámite ${tramite.hold_kind} no puede reactivarse.`}
          </p>
        ) : (
          <div className="grid gap-4">
            <div className="grid gap-2" role="radiogroup" aria-label="Nuevo estado">
              {options.map((o) => {
                const label = o.to === 18 ? "Observado, rechazado o anulado" : `${o.to}. ${estado(o.to).label}`;
                return (
                  <button
                    key={o.to}
                    type="button"
                    role="radio"
                    aria-checked={to === o.to}
                    disabled={!o.ok}
                    onClick={() => { setTo(o.to); setError(null); }}
                    className={cn(
                      "flex items-start gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition",
                      to === o.to ? "border-primary bg-secondary" : "border-input bg-white/70 hover:bg-muted",
                      !o.ok && "cursor-not-allowed opacity-70 hover:bg-white/70",
                      o.to === 18 && to !== 18 && "border-dashed",
                    )}
                  >
                    {o.ok ? <ArrowRight className="mt-0.5 size-4 shrink-0 text-primary" /> : <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
                    <span>
                      <span className={cn("font-medium", o.to === 18 && "text-destructive")}>{label}</span>
                      {!o.ok && o.reason && <span className="block text-xs text-muted-foreground">{o.reason}</span>}
                    </span>
                  </button>
                );
              })}
            </div>

            {to !== null && REMINDERS[to] && (
              <p className="flex items-start gap-2 rounded-lg bg-banner/70 p-3 text-xs text-secondary-foreground">
                <Info className="mt-0.5 size-4 shrink-0" /> {REMINDERS[to]}
              </p>
            )}

            {isHold && (
              <div className="grid gap-3 rounded-xl border border-destructive/25 bg-destructive/5 p-3.5">
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Tipo">
                  {(Object.keys(HOLD_LABELS) as HoldKind[]).map((k) => (
                    <button
                      key={k}
                      type="button"
                      role="radio"
                      aria-checked={holdKind === k}
                      onClick={() => setHoldKind(k)}
                      className={cn(
                        "rounded-full border px-3.5 py-1.5 text-sm",
                        holdKind === k ? "border-destructive bg-destructive text-white" : "border-input bg-white hover:bg-muted",
                      )}
                    >
                      {HOLD_LABELS[k]}
                    </button>
                  ))}
                </div>
                {holdKind === "observado" ? (
                  <div className="grid gap-1.5">
                    <Label htmlFor="st-return">Una vez subsanada, regresa a</Label>
                    <select id="st-return" className="gs-field" value={returnStatus ?? ""} onChange={(e) => setReturnStatus(Number(e.target.value))}>
                      {returnOptions(tramite).map((n) => <option key={n} value={n}>{n}. {estado(n).label}</option>)}
                    </select>
                  </div>
                ) : (
                  <p className="flex items-start gap-2 text-xs text-destructive">
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                    Un trámite {holdKind} no se puede reactivar. Su código no se reutilizará.
                  </p>
                )}
              </div>
            )}

            <div className="grid gap-1.5">
              <Label htmlFor="st-note">{isHold ? "Motivo (obligatorio)" : "Observación (opcional)"}</Label>
              <textarea
                id="st-note"
                className="gs-field h-auto min-h-16 py-2"
                maxLength={2000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Queda en el historial del trámite; no se envía al cliente."
              />
            </div>

            <div className="grid gap-2 rounded-xl border border-input bg-white/60 p-3.5">
              <label className="flex items-start gap-2.5 text-sm">
                <input type="checkbox" className="mt-0.5 size-4 accent-[#7a5743]" checked={notify} disabled={!canEmail} onChange={(e) => setNotify(e.target.checked)} />
                <span>
                  <span className="inline-flex items-center gap-1.5 font-medium"><Mail className="size-4" /> Avisar al cliente por correo</span>
                  <span className="block text-xs text-muted-foreground">
                    {canEmail ? `Se enviará a ${tramite.client_email} con el código y el nuevo estado.` : "El trámite no tiene correo del cliente."}
                  </span>
                </span>
              </label>
              {notify && offerQuote && quote && (
                <label className="flex items-start gap-2.5 pl-6 text-sm">
                  <input type="checkbox" className="mt-0.5 size-4 accent-[#7a5743]" checked={attachQuote} onChange={(e) => setAttachQuote(e.target.checked)} />
                  <span className="inline-flex items-center gap-1.5">
                    <Paperclip className="size-4" /> Adjuntar la cotización N.º {numeroCotizacion(tramite, quote)} ({formatCLP(quote.total)}) en PDF
                  </span>
                </label>
              )}
              {notify && offerQuote === false && to === 6 && (
                <p className="pl-6 text-xs text-muted-foreground">El trámite no tiene cotización generada: el correo irá sin PDF.</p>
              )}
              {notify && (
                <textarea
                  className="gs-field h-auto min-h-16 py-2"
                  maxLength={2000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={isHold ? "Explique al cliente qué debe corregir o el motivo (se incluye en el correo)." : "Mensaje adicional para el cliente (opcional)."}
                  aria-label="Mensaje para el cliente"
                />
              )}
            </div>

            {error && (
              <p role="alert" className="flex items-start gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {error}
              </p>
            )}
          </div>
        )}

        <DialogFooter className="-mx-5 -mb-5 bg-[#f4efe9] sm:-mx-6 sm:-mb-6">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancelar</Button>
          {options.length > 0 && (
            <Button
              onClick={submit}
              disabled={saving || to === null}
              className={isHold && holdKind !== "observado" ? "bg-destructive text-white hover:bg-destructive/90" : undefined}
            >
              {saving && <Loader2 className="animate-spin" />}
              {isHold ? `Marcar como ${HOLD_LABELS[holdKind].toLowerCase()}` : "Confirmar cambio"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
