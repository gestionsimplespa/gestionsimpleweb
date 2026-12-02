"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { errorMessage } from "@/components/common";
import { formatRut, normalizeRut, validateRut } from "@/lib/rut";
import { COMUNAS_RM, isComunaRM } from "@/lib/tramites/comunas";
import { CHANNEL_LABELS } from "@/lib/tramites/estados";
import type { Channel, DocOrigin, Tramite, TramiteInput } from "@/lib/tramites/types";
import { cn } from "@/lib/utils";
import { useTramites } from "./use-tramites";

const DOC_SUGGESTIONS = [
  "Poder simple", "Declaración jurada simple", "Contrato de arriendo", "Contrato de trabajo", "Anexo de contrato",
  "Finiquito", "Carta de renuncia", "Contrato de compraventa", "Autorización", "Carta poder",
];

export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

type Form = {
  client_type: "persona" | "empresa";
  client_name: string;
  client_rut: string;
  client_phone: string;
  client_email: string;
  comuna: string;
  pickup_address: string;
  document_type: string;
  signers_count: string;
  deadline: string;
  channel: Channel;
  doc_origin: DocOrigin | "";
  instructions: string;
  internal_notes: string;
  notify_client: boolean;
};

type Errors = Partial<Record<keyof Form | "contact", string>>;

const EMPTY: Form = {
  client_type: "persona", client_name: "", client_rut: "", client_phone: "", client_email: "", comuna: "",
  pickup_address: "", document_type: "", signers_count: "1", deadline: "", channel: "whatsapp", doc_origin: "",
  instructions: "", internal_notes: "", notify_client: true,
};

function fromTramite(t: Tramite): Form {
  return {
    client_type: t.client_type, client_name: t.client_name, client_rut: t.client_rut ? formatRut(t.client_rut) : "",
    client_phone: t.client_phone, client_email: t.client_email, comuna: t.comuna, pickup_address: t.pickup_address,
    document_type: t.document_type, signers_count: String(t.signers_count), deadline: t.deadline ?? "",
    channel: t.channel, doc_origin: t.doc_origin ?? "", instructions: t.instructions, internal_notes: t.internal_notes,
    notify_client: t.notify_client,
  };
}

function validate(f: Form): Errors {
  const e: Errors = {};
  const name = f.client_name.trim();
  if (name.length < 3) e.client_name = "Ingrese el nombre completo o la razón social.";
  if (f.client_rut.trim() && !validateRut(f.client_rut)) e.client_rut = "RUT inválido (ej: 12.345.678-5).";
  if (f.client_email.trim() && !EMAIL_RE.test(f.client_email.trim())) e.client_email = "Correo electrónico inválido.";
  if (!f.client_phone.trim() && !f.client_email.trim()) e.contact = "Indique al menos un teléfono o un correo de contacto.";
  const n = Number(f.signers_count);
  if (!Number.isInteger(n) || n < 1 || n > 20) e.signers_count = "Entre 1 y 20 firmantes.";
  return e;
}

function toInput(f: Form): TramiteInput {
  return {
    client_type: f.client_type,
    client_name: f.client_name.trim().replace(/\s+/g, " "),
    client_rut: f.client_rut.trim() ? normalizeRut(f.client_rut) : "",
    client_phone: f.client_phone.trim(),
    client_email: f.client_email.trim().toLowerCase(),
    comuna: f.comuna.trim(),
    pickup_address: f.pickup_address.trim(),
    document_type: f.document_type.trim(),
    signers_count: Number(f.signers_count),
    deadline: f.deadline || null,
    channel: f.channel,
    doc_origin: f.doc_origin || null,
    instructions: f.instructions.trim(),
    internal_notes: f.internal_notes.trim(),
    notify_client: f.notify_client,
  };
}

function Field({ id, label, error, hint, children, className }: {
  id?: string; label: string; error?: string; hint?: string; children: React.ReactNode; className?: string;
}) {
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? <p className="text-xs text-destructive">{error}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

/** Ficha de ingreso del trámite (Protocolo N.º 01). Crea una solicitud nueva o edita sus antecedentes. */
export function TramiteFormDialog({ open, onOpenChange, editing, onSaved }: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing?: Tramite | null;
  onSaved: (t: Tramite) => void;
}) {
  const repo = useTramites();
  const [f, setF] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  // "Otra comuna": fuera de la Región Metropolitana, se escribe a mano.
  const [otherComuna, setOtherComuna] = useState(false);
  const isEdit = !!editing;
  const originLocked = !!editing && editing.status >= 3;

  useEffect(() => {
    if (!open) return;
    setF(editing ? fromTramite(editing) : EMPTY);
    setOtherComuna(!!editing?.comuna && !isComunaRM(editing.comuna));
    setErrors({});
  }, [open, editing]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validate(f);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      const input = toInput(f);
      const saved = isEdit && editing ? await repo.update(editing.id, input) : await repo.create(input);
      toast.success(isEdit ? "Antecedentes actualizados" : `Solicitud registrada · ${saved.code}`, {
        description: isEdit ? undefined : "El código de seguimiento acompañará al trámite durante todo el procedimiento.",
      });
      onSaved(saved);
      onOpenChange(false);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog disablePointerDismissal open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="max-h-[94dvh] overflow-y-auto bg-card p-5 sm:max-w-2xl sm:p-6">
        <form onSubmit={submit} noValidate className="grid gap-5">
          <DialogHeader>
            <DialogTitle className="font-serif text-[28px] font-semibold text-heading">
              {isEdit ? `Antecedentes · ${editing?.code}` : "Nueva solicitud"}
            </DialogTitle>
            <DialogDescription>
              {isEdit
                ? "Complete o corrija los antecedentes. Cada cambio queda registrado en el historial."
                : "Ficha de ingreso (Protocolo N.º 01). El código GS se genera al guardar. Puede registrar la solicitud con datos parciales y completarlos después."}
            </DialogDescription>
          </DialogHeader>

          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-2 text-xs font-semibold tracking-wide text-[#5b4637] uppercase">Cliente</legend>
            <div className="flex gap-2 sm:col-span-2" role="radiogroup" aria-label="Tipo de cliente">
              {(["persona", "empresa"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={f.client_type === v}
                  onClick={() => set("client_type", v)}
                  className={cn(
                    "rounded-full border px-4 py-1.5 text-sm transition",
                    f.client_type === v ? "border-primary bg-primary text-primary-foreground" : "border-input bg-white/70 hover:bg-muted",
                  )}
                >
                  {v === "persona" ? "Persona natural" : "Empresa"}
                </button>
              ))}
            </div>
            <Field id="tr-name" label={f.client_type === "empresa" ? "Razón social" : "Nombre completo"} error={errors.client_name} className="sm:col-span-2">
              <input id="tr-name" className="gs-field" value={f.client_name} maxLength={200} onChange={(e) => set("client_name", e.target.value)} />
            </Field>
            <Field id="tr-rut" label="RUT" error={errors.client_rut}>
              <input
                id="tr-rut"
                className="gs-field"
                value={f.client_rut}
                placeholder="12.345.678-5"
                onChange={(e) => set("client_rut", e.target.value.replace(/[^0-9kK.\-]/g, "").slice(0, 12))}
                onBlur={() => f.client_rut && validateRut(f.client_rut) && set("client_rut", formatRut(f.client_rut))}
              />
            </Field>
            <Field id="tr-channel" label="Canal de contacto">
              <select id="tr-channel" className="gs-field" value={f.channel} onChange={(e) => set("channel", e.target.value as Channel)}>
                {Object.entries(CHANNEL_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </Field>
            <Field id="tr-phone" label="Teléfono" error={errors.contact}>
              <input id="tr-phone" className="gs-field" type="tel" value={f.client_phone} maxLength={30} placeholder="+56 9 1234 5678" onChange={(e) => set("client_phone", e.target.value)} />
            </Field>
            <Field id="tr-email" label="Correo electrónico" error={errors.client_email}>
              <input id="tr-email" className="gs-field" type="email" value={f.client_email} maxLength={200} onChange={(e) => set("client_email", e.target.value)} />
            </Field>
            <Field id="tr-comuna" label="Comuna de retiro">
              <select
                id="tr-comuna"
                className="gs-field"
                value={otherComuna ? "__otra__" : f.comuna}
                onChange={(e) => {
                  const v = e.target.value;
                  setOtherComuna(v === "__otra__");
                  set("comuna", v === "__otra__" ? "" : v);
                }}
              >
                <option value="">Seleccione una comuna</option>
                {COMUNAS_RM.map((p) => (
                  <optgroup key={p.provincia} label={`Provincia de ${p.provincia}`}>
                    {p.comunas.map((c) => <option key={c} value={c}>{c}</option>)}
                  </optgroup>
                ))}
                <option value="__otra__">Otra comuna (fuera de la RM)…</option>
              </select>
              {otherComuna && (
                <input
                  className="gs-field mt-1.5"
                  value={f.comuna}
                  maxLength={80}
                  placeholder="Escriba la comuna"
                  aria-label="Otra comuna"
                  autoFocus
                  onChange={(e) => set("comuna", e.target.value)}
                />
              )}
            </Field>
            <Field id="tr-address" label="Domicilio de retiro">
              <input id="tr-address" className="gs-field" value={f.pickup_address} maxLength={250} onChange={(e) => set("pickup_address", e.target.value)} />
            </Field>
          </fieldset>

          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-2 text-xs font-semibold tracking-wide text-[#5b4637] uppercase">Documento</legend>
            <Field id="tr-doc" label="Tipo de documento" className="sm:col-span-2">
              <input id="tr-doc" className="gs-field" list="tr-doc-list" value={f.document_type} maxLength={150} onChange={(e) => set("document_type", e.target.value)} />
              <datalist id="tr-doc-list">{DOC_SUGGESTIONS.map((d) => <option key={d} value={d} />)}</datalist>
            </Field>
            <Field id="tr-signers" label="Cantidad de firmantes" error={errors.signers_count}>
              <input id="tr-signers" className="gs-field" type="number" min={1} max={20} value={f.signers_count} onChange={(e) => set("signers_count", e.target.value)} />
            </Field>
            <Field id="tr-deadline" label="Plazo requerido">
              <input id="tr-deadline" className="gs-field" type="date" value={f.deadline} onChange={(e) => set("deadline", e.target.value)} />
            </Field>
            <Field
              label="¿El cliente ya dispone del documento?"
              className="sm:col-span-2"
              hint={originLocked ? "No se puede cambiar: la redacción o la consulta notarial ya comenzó." : "Con documento propio se omiten las etapas de redacción y aprobación del borrador."}
            >
              <div className="grid gap-2 sm:grid-cols-3" role="radiogroup">
                {([["propio", "Sí, tiene documento propio"], ["redaccion", "No, requiere redacción"], ["", "Por definir"]] as const).map(([v, l]) => (
                  <button
                    key={v || "nd"}
                    type="button"
                    role="radio"
                    disabled={originLocked}
                    aria-checked={f.doc_origin === v}
                    onClick={() => set("doc_origin", v)}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-left text-sm transition disabled:opacity-60",
                      f.doc_origin === v ? "border-primary bg-secondary font-medium" : "border-input bg-white/70 hover:bg-muted",
                    )}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </Field>
            <Field id="tr-instr" label="Antecedentes e instrucciones del cliente" className="sm:col-span-2">
              <textarea id="tr-instr" className="gs-field h-auto min-h-20 py-2" maxLength={5000} value={f.instructions} onChange={(e) => set("instructions", e.target.value)} />
            </Field>
            <Field id="tr-notes" label="Notas internas" hint="Solo para el equipo de GESIMPLE; no se envían al cliente." className="sm:col-span-2">
              <textarea id="tr-notes" className="gs-field h-auto min-h-16 py-2" maxLength={5000} value={f.internal_notes} onChange={(e) => set("internal_notes", e.target.value)} />
            </Field>
            <label className="flex items-start gap-2.5 text-sm sm:col-span-2">
              <input type="checkbox" className="mt-0.5 size-4 accent-[#7a5743]" checked={f.notify_client} onChange={(e) => set("notify_client", e.target.checked)} />
              <span>
                Avisar al cliente por correo cada vez que cambie el estado
                <span className="block text-xs text-muted-foreground">Se puede desmarcar en cada cambio de estado.</span>
              </span>
            </label>
          </fieldset>

          <DialogFooter className="-mx-5 -mb-5 bg-[#f4efe9] sm:-mx-6 sm:-mb-6">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancelar</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="animate-spin" />}
              {isEdit ? "Guardar cambios" : "Registrar solicitud"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
