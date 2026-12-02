"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { HandCoins, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ConfirmDialog, errorMessage } from "@/components/common";
import { useApp } from "@/components/providers/app-provider";
import { useTramites } from "@/components/tramites/use-tramites";
import { formatDate } from "@/lib/format";
import { formatCLP, periodStarts, ymd } from "@/lib/panel/periods";
import { METHOD_LABELS, type Payment, type PaymentMethod } from "@/lib/panel/types";
import { usePanel } from "./use-panel";

function PaymentDialog({ open, onOpenChange, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; onSaved: () => void }) {
  const repo = usePanel();
  const tramites = useTramites();
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [concept, setConcept] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("transferencia");
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAmount("");
    setDate(ymd(new Date()));
    setConcept("");
    setMethod("transferencia");
    setCode("");
    setNote("");
    setError(null);
  }, [open]);

  const digits = amount.replace(/\D/g, "");
  const value = Number(digits);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!digits || value <= 0) return setError("Ingrese el monto recibido.");
    if (!date) return setError("Indique la fecha del pago.");
    if (concept.trim().length < 2) return setError("Indique el concepto (ej: gestión de poder simple).");
    setSaving(true);
    setError(null);
    try {
      let tramiteId: string | null = null;
      if (code.trim()) {
        const t = await tramites.findByCode(code);
        if (!t) {
          setError(`No existe un trámite con el código ${code.trim().toUpperCase()}.`);
          return;
        }
        tramiteId = t.id;
      }
      await repo.addPayment({ amount: value, paid_on: date, concept: concept.trim(), method, tramite_id: tramiteId, note: note.trim() });
      toast.success(`Pago registrado: ${formatCLP(value)}`);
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
      <DialogContent className="bg-card p-5 sm:max-w-md sm:p-6">
        <form onSubmit={submit} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle className="font-serif text-[26px] font-semibold text-heading">Registrar pago</DialogTitle>
            <DialogDescription>Dinero recibido por servicios de GESIMPLE. Queda registrado en la auditoría.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="pg-amount">Monto (CLP)</Label>
              <input
                id="pg-amount"
                className="gs-field tabular-nums"
                inputMode="numeric"
                value={digits ? `$${Number(digits).toLocaleString("es-CL")}` : ""}
                placeholder="$25.000"
                onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 11))}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="pg-date">Fecha</Label>
              <input id="pg-date" type="date" className="gs-field" value={date} max={ymd(new Date())} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="pg-concept">Concepto</Label>
              <input id="pg-concept" className="gs-field" maxLength={200} value={concept} onChange={(e) => setConcept(e.target.value)} placeholder="Ej: Gestión y redacción de poder simple" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="pg-method">Medio de pago</Label>
              <select id="pg-method" className="gs-field" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
                {Object.entries(METHOD_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="pg-code">Trámite (opcional)</Label>
              <input id="pg-code" className="gs-field uppercase" maxLength={20} value={code} onChange={(e) => setCode(e.target.value)} placeholder="GS-2026-0001" />
            </div>
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="pg-note">Nota (opcional)</Label>
              <input id="pg-note" className="gs-field" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej: N.º de transferencia o boleta" />
            </div>
          </div>
          {error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
          <DialogFooter className="-mx-5 -mb-5 bg-[#f4efe9] sm:-mx-6 sm:-mb-6">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancelar</Button>
            <Button type="submit" disabled={saving}>{saving && <Loader2 className="animate-spin" />}Registrar pago</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Total({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="rounded-xl bg-secondary/60 px-3 py-2.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-serif text-[24px] leading-tight font-semibold text-heading lining-nums tabular-nums">
        {value === null ? "—" : formatCLP(value)}
      </p>
    </div>
  );
}

/** Recaudación: registro manual de pagos recibidos, con totales del día, la semana y el mes. */
export function PaymentsCard() {
  const repo = usePanel();
  const { user, notifyDataChanged } = useApp();
  const [items, setItems] = useState<Payment[] | null>(null);
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState<Payment | null>(null);

  const load = useCallback(() => {
    repo.listPayments(ymd(periodStarts().earliest)).then(setItems).catch((e) => toast.error(errorMessage(e)));
  }, [repo]);

  useEffect(() => {
    load();
  }, [load]);

  const { today, week, month } = periodStarts();
  const sum = (from: Date) => (items === null ? null : items.filter((p) => p.paid_on >= ymd(from)).reduce((s, p) => s + p.amount, 0));
  const monthCount = items?.filter((p) => p.paid_on >= ymd(month)).length ?? 0;

  return (
    <section className="gs-card flex flex-col p-5">
      <div className="mb-3 flex items-center gap-2.5">
        <span className="flex size-9 items-center justify-center rounded-lg bg-secondary text-primary"><HandCoins className="size-5" strokeWidth={1.7} /></span>
        <div className="flex-1">
          <h3 className="font-serif text-[22px] leading-none font-semibold text-heading">Recaudación</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">{monthCount} pago(s) este mes</p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)}><Plus /> Registrar pago</Button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Total label="Hoy" value={sum(today)} />
        <Total label="Esta semana" value={sum(week)} />
        <Total label="Este mes" value={sum(month)} />
      </div>
      <p className="mt-4 mb-1.5 text-xs font-semibold tracking-wide text-[#5b4637] uppercase">Últimos pagos</p>
      {items !== null && items.length === 0 ? (
        <p className="rounded-lg bg-muted/60 px-3 py-4 text-center text-sm text-muted-foreground">Aún no hay pagos registrados este mes.</p>
      ) : (
        <ul className="divide-y">
          {(items ?? []).slice(0, 6).map((p) => (
            <li key={p.id} className="group flex items-start gap-3 py-2 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate">{p.concept}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {formatDate(`${p.paid_on}T12:00:00`)} · {METHOD_LABELS[p.method]}
                  {p.tramite_code && p.tramite_id && (
                    <> · <Link href={`/tramites/${p.tramite_id}`} className="text-primary hover:underline">{p.tramite_code}</Link></>
                  )}
                  {" · "}{p.created_by_name}
                </p>
              </div>
              <span className="font-medium whitespace-nowrap tabular-nums">{formatCLP(p.amount)}</span>
              {(user.role === "admin" || p.created_by === user.id) && (
                <Button variant="ghost" size="icon-sm" className="opacity-60 group-hover:opacity-100" aria-label={`Eliminar pago ${p.concept}`} onClick={() => setDeleting(p)}>
                  <Trash2 />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <PaymentDialog open={open} onOpenChange={setOpen} onSaved={() => { load(); notifyDataChanged(); }} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Eliminar pago"
        destructive
        confirmLabel="Eliminar"
        description={deleting && <>Se eliminará el pago de <strong>{formatCLP(deleting.amount)}</strong> ({deleting.concept}). Quedará registrado en la auditoría.</>}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await repo.deletePayment(deleting);
            toast.success("Pago eliminado");
            load();
            notifyDataChanged();
          } catch (e) {
            toast.error(errorMessage(e));
          }
        }}
      />
    </section>
  );
}
