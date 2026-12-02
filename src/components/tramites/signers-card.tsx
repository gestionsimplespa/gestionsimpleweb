"use client";

import { useEffect, useState } from "react";
import { CalendarClock, CheckCircle2, CircleDashed, Loader2, Lock, Pencil, Trash2, UserPlus, Video } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ConfirmDialog, errorMessage } from "@/components/common";
import { formatDateTime } from "@/lib/format";
import { formatRut, normalizeRut, validateRut } from "@/lib/rut";
import { SIGNER_STATUS_LABELS, signersLocked } from "@/lib/tramites/estados";
import type { SignerInput, Tramite, TramiteSigner } from "@/lib/tramites/types";
import { cn } from "@/lib/utils";
import { EMAIL_RE } from "./tramite-form";
import { useTramites } from "./use-tramites";

/** ISO → valor para <input type="datetime-local"> en la hora local del navegador. */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

const STATUS_ICON = {
  pendiente: <CircleDashed className="size-4 text-muted-foreground" />,
  coordinada: <CalendarClock className="size-4 text-warning" />,
  firmado: <CheckCircle2 className="size-4 text-success" />,
};

function SignerDialog({ open, onOpenChange, tramite, editing, onSaved }: {
  open: boolean; onOpenChange: (o: boolean) => void; tramite: Tramite; editing: TramiteSigner | null; onSaved: () => void;
}) {
  const repo = useTramites();
  const [name, setName] = useState("");
  const [rut, setRut] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [status, setStatus] = useState<TramiteSigner["status"]>("pendiente");
  const [meetingAt, setMeetingAt] = useState("");
  const [platform, setPlatform] = useState("");
  const [link, setLink] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(editing?.full_name ?? "");
    setRut(editing?.rut ? formatRut(editing.rut) : "");
    setEmail(editing?.email ?? "");
    setPhone(editing?.phone ?? "");
    setStatus(editing?.status ?? "pendiente");
    setMeetingAt(toLocalInput(editing?.meeting_at ?? null));
    setPlatform(editing?.meeting_platform ?? "");
    setLink(editing?.meeting_link ?? "");
    setError(null);
  }, [open, editing]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 3) return setError("Ingrese el nombre completo del firmante.");
    if (rut.trim() && !validateRut(rut)) return setError("RUT inválido.");
    if (email.trim() && !EMAIL_RE.test(email.trim())) return setError("Correo inválido.");
    if (status !== "pendiente" && !meetingAt) return setError("Indique la fecha y hora de la videollamada.");
    if (link.trim() && !/^https?:\/\//i.test(link.trim())) return setError("El enlace debe comenzar con https://");
    const input: SignerInput = {
      full_name: name.trim().replace(/\s+/g, " "),
      rut: rut.trim() ? normalizeRut(rut) : "",
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      status,
      meeting_at: meetingAt ? new Date(meetingAt).toISOString() : null,
      meeting_platform: platform.trim(),
      meeting_link: link.trim(),
    };
    setSaving(true);
    setError(null);
    try {
      if (editing) await repo.updateSigner(editing.id, input);
      else await repo.addSigner(tramite.id, input);
      toast.success(editing ? "Firmante actualizado" : "Firmante agregado");
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog disablePointerDismissal open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="max-h-[94dvh] overflow-y-auto bg-card p-5 sm:max-w-lg sm:p-6">
        <form onSubmit={submit} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle className="font-serif text-[26px] font-semibold text-heading">{editing ? "Editar firmante" : "Agregar firmante"}</DialogTitle>
            <DialogDescription>La firma y huella se controlan por cada firmante (Sección IV).</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="sg-name">Nombre completo</Label>
              <input id="sg-name" className="gs-field" value={name} maxLength={200} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="sg-rut">RUT</Label>
              <input id="sg-rut" className="gs-field" value={rut} placeholder="12.345.678-5"
                onChange={(e) => setRut(e.target.value.replace(/[^0-9kK.\-]/g, "").slice(0, 12))}
                onBlur={() => rut && validateRut(rut) && setRut(formatRut(rut))} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="sg-phone">Teléfono</Label>
              <input id="sg-phone" className="gs-field" type="tel" value={phone} maxLength={30} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="sg-email">Correo</Label>
              <input id="sg-email" className="gs-field" type="email" value={email} maxLength={200} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>

          <fieldset className="grid gap-3 rounded-xl border border-input bg-white/60 p-3.5 sm:grid-cols-2">
            <legend className="px-1 text-xs font-semibold tracking-wide text-[#5b4637] uppercase">Videollamada y firma</legend>
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="sg-status">Estado del firmante</Label>
              <select id="sg-status" className="gs-field" value={status} onChange={(e) => setStatus(e.target.value as TramiteSigner["status"])}>
                {Object.entries(SIGNER_STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="sg-at">Fecha y hora</Label>
              <input id="sg-at" className="gs-field" type="datetime-local" value={meetingAt} onChange={(e) => setMeetingAt(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="sg-platform">Plataforma</Label>
              <input id="sg-platform" className="gs-field" list="sg-platforms" value={platform} maxLength={80} onChange={(e) => setPlatform(e.target.value)} />
              <datalist id="sg-platforms">{["Zoom", "Google Meet", "Microsoft Teams", "WhatsApp"].map((p) => <option key={p} value={p} />)}</datalist>
            </div>
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="sg-link">Enlace de la videollamada</Label>
              <input id="sg-link" className="gs-field" type="url" value={link} maxLength={500} placeholder="https://" onChange={(e) => setLink(e.target.value)} />
            </div>
            {status === "firmado" && (
              <p className="text-xs text-muted-foreground sm:col-span-2">
                Marque “Firma y huella realizadas” solo cuando el firmante haya firmado de su puño y letra y estampado la huella del pulgar derecho, bajo la supervisión del notario.
              </p>
            )}
          </fieldset>

          {error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}

          <DialogFooter className="-mx-5 -mb-5 bg-[#f4efe9] sm:-mx-6 sm:-mb-6">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancelar</Button>
            <Button type="submit" disabled={saving}>{saving && <Loader2 className="animate-spin" />}Guardar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function SignersCard({ tramite, signers, onChanged }: { tramite: Tramite; signers: TramiteSigner[]; onChanged: () => void }) {
  const repo = useTramites();
  const [editing, setEditing] = useState<TramiteSigner | null>(null);
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState<TramiteSigner | null>(null);
  const locked = signersLocked(tramite);
  const signed = signers.filter((s) => s.status === "firmado").length;

  return (
    <section className="gs-card p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-serif text-2xl font-semibold text-heading">Firmantes</h3>
          <p className="text-sm text-muted-foreground">
            {signers.length} de {tramite.signers_count} registrado(s) · {signed} con firma y huella
          </p>
        </div>
        {locked ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"><Lock className="size-3.5" /> {locked}</span>
        ) : (
          <Button variant="outline" onClick={() => { setEditing(null); setOpen(true); }}>
            <UserPlus /> Agregar firmante
          </Button>
        )}
      </div>

      {signers.length === 0 ? (
        <p className="rounded-lg bg-muted/60 px-4 py-6 text-center text-sm text-muted-foreground">
          Aún no hay firmantes. Se requieren {tramite.signers_count} para coordinar la videollamada.
        </p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {signers.map((s) => (
            <li key={s.id} className="flex flex-col gap-2 p-3.5 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {s.full_name}
                  {s.rut && <span className="ml-2 text-sm font-normal text-muted-foreground tabular-nums">{formatRut(s.rut)}</span>}
                </p>
                <p className={cn("mt-0.5 flex items-center gap-1.5 text-sm", s.status === "firmado" ? "text-success" : s.status === "coordinada" ? "text-warning" : "text-muted-foreground")}>
                  {STATUS_ICON[s.status]} {SIGNER_STATUS_LABELS[s.status]}
                </p>
                {s.meeting_at && (
                  <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <Video className="size-3.5" /> {formatDateTime(s.meeting_at)}
                    {s.meeting_platform && ` · ${s.meeting_platform}`}
                    {s.meeting_link && (
                      <a href={s.meeting_link} target="_blank" rel="noopener noreferrer" className="text-primary underline-offset-2 hover:underline">
                        abrir enlace
                      </a>
                    )}
                  </p>
                )}
              </div>
              {!locked && (
                <div className="flex gap-1">
                  <Button variant="outline" size="sm" onClick={() => { setEditing(s); setOpen(true); }}>
                    <Pencil /> Editar
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label={`Eliminar a ${s.full_name}`} onClick={() => setDeleting(s)}>
                    <Trash2 />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <SignerDialog open={open} onOpenChange={setOpen} tramite={tramite} editing={editing} onSaved={onChanged} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Eliminar firmante"
        destructive
        confirmLabel="Eliminar"
        description={deleting && <>Se quitará a <strong>{deleting.full_name}</strong> de este trámite. Quedará registrado en el historial.</>}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await repo.deleteSigner(deleting.id);
            toast.success("Firmante eliminado");
            onChanged();
          } catch (e) {
            toast.error(errorMessage(e));
          }
        }}
      />
    </section>
  );
}
