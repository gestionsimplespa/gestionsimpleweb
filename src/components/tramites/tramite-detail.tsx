"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, Check, ClipboardList, Loader2, Mail, Pencil, RefreshCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingRow, errorMessage } from "@/components/common";
import { useApp } from "@/components/providers/app-provider";
import { formatDate, formatDateTime } from "@/lib/format";
import { formatRut } from "@/lib/rut";
import { CHANNEL_LABELS, estado, HOLD_LABELS, missingIntake, pathFor, statusLabel } from "@/lib/tramites/estados";
import type { Tramite, TramiteDocument, TramiteEvent, TramiteQuote, TramiteSigner } from "@/lib/tramites/types";
import { cn } from "@/lib/utils";
import { CotizacionCard } from "./cotizacion-card";
import { DocumentsCard } from "./documents-card";
import { HistoryCard } from "./history-card";
import { SignersCard } from "./signers-card";
import { StatusBadge } from "./status-badge";
import { StatusDialog } from "./status-dialog";
import { TramiteFormDialog } from "./tramite-form";
import { useTramites } from "./use-tramites";

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid gap-0.5 sm:grid-cols-[170px_1fr] sm:gap-3">
      <dt className="text-xs font-medium text-muted-foreground sm:text-sm">{label}</dt>
      <dd className="text-sm break-words">{value || <span className="text-muted-foreground">—</span>}</dd>
    </div>
  );
}

function Progress({ t }: { t: Tramite }) {
  const path = pathFor(t.doc_origin);
  const current = t.status === 18 ? t.hold_from ?? 1 : t.status;
  const idx = path.indexOf(current);
  return (
    <section className="gs-card p-4 sm:p-5">
      <h3 className="font-serif text-2xl font-semibold text-heading">Avance</h3>
      <p className="mb-3 text-sm text-muted-foreground">
        {t.doc_origin === "propio" ? "Documento propio: se omiten la redacción y la aprobación del borrador." : t.doc_origin === "redaccion" ? "Incluye redacción y aprobación del borrador." : "Origen del documento por definir."}
      </p>
      <ol className="space-y-0.5">
        {path.map((n, i) => {
          const done = t.status === 17 || i < idx;
          const isCurrent = i === idx && t.status !== 17;
          const held = isCurrent && t.status === 18;
          return (
            <li key={n} className={cn("flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm", isCurrent && (held ? "bg-destructive/8" : "bg-secondary"))}>
              <span className={cn(
                "flex size-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold tabular-nums",
                done ? "border-success bg-success text-white" : isCurrent ? (held ? "border-destructive text-destructive" : "border-primary bg-primary text-white") : "border-input text-muted-foreground",
              )}>
                {done ? <Check className="size-3" /> : n}
              </span>
              <span className={cn(done ? "text-foreground/80" : isCurrent ? "font-medium" : "text-muted-foreground", held && "text-destructive")}>
                {estado(n).label}
                {held && t.hold_kind && ` · ${HOLD_LABELS[t.hold_kind].toLowerCase()}`}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function TramiteDetail({ id }: { id: string }) {
  const repo = useTramites();
  const { notifyDataChanged } = useApp();
  const [t, setT] = useState<Tramite | null | undefined>(undefined);
  const [signers, setSigners] = useState<TramiteSigner[]>([]);
  const [docs, setDocs] = useState<TramiteDocument[]>([]);
  const [events, setEvents] = useState<TramiteEvent[]>([]);
  const [quotes, setQuotes] = useState<TramiteQuote[]>([]);
  const [statusOpen, setStatusOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      const [tr, sg, dc, ev, qt] = await Promise.all([
        repo.get(id), repo.listSigners(id), repo.listDocuments(id), repo.listEvents(id), repo.listQuotes(id),
      ]);
      setT(tr);
      setSigners(sg);
      setDocs(dc);
      setEvents(ev);
      setQuotes(qt);
    } catch (e) {
      toast.error(errorMessage(e));
      setT((prev) => prev ?? null);
    }
  }, [repo, id]);

  useEffect(() => {
    load();
  }, [load]);

  const changed = useCallback(() => {
    load();
    notifyDataChanged();
  }, [load, notifyDataChanged]);

  if (t === undefined) return <LoadingRow label="Cargando trámite…" />;
  if (t === null) {
    return (
      <section className="gs-card">
        <EmptyState icon={ClipboardList} title="Trámite no encontrado" description="El trámite no existe o no tiene acceso."
          action={<Button render={<Link href="/tramites" />} nativeButton={false}><ArrowLeft /> Volver a trámites</Button>} />
      </section>
    );
  }

  const missing = t.status <= 2 ? missingIntake(t) : [];

  const sendEmail = async () => {
    setSending(true);
    try {
      const r = await repo.notifyClient(t, "");
      if (r.sent) toast.success(`Correo enviado a ${t.client_email}`);
      else if (r.simulated) toast.info("Modo local: el correo se registró como simulación (no se envió).");
      else toast.error(r.error ?? "No fue posible enviar el correo.");
      load();
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      <Link href="/tramites" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Trámites
      </Link>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-serif text-[34px] leading-tight font-semibold text-heading tabular-nums">{t.code}</h2>
            <StatusBadge tramite={t} className="text-sm" />
          </div>
          <p className="text-[15px] text-muted-foreground">
            {t.client_name}{t.document_type ? ` · ${t.document_type}` : ""} · desde {formatDate(t.created_at)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setEditOpen(true)}><Pencil /> Antecedentes</Button>
          <Button variant="outline" disabled={!t.client_email || sending} onClick={sendEmail} title={t.client_email ? `Enviar el estado actual a ${t.client_email}` : "Sin correo del cliente"}>
            {sending ? <Loader2 className="animate-spin" /> : <Mail />} Enviar estado por correo
          </Button>
          <Button size="lg" disabled={t.status === 17} onClick={() => setStatusOpen(true)}><RefreshCcw /> Cambiar estado</Button>
        </div>
      </div>

      {t.status === 18 && (
        <div className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" />
          <div>
            <p className="font-medium text-destructive">
              Trámite {t.hold_kind} desde “{t.hold_from ? estado(t.hold_from).label : ""}”
            </p>
            <p className="mt-0.5">Motivo: {t.hold_reason}</p>
            {t.hold_kind === "observado" && t.return_status && (
              <p className="mt-0.5 text-muted-foreground">Una vez subsanada la observación regresa a “{estado(t.return_status).label}”.</p>
            )}
          </div>
        </div>
      )}

      {missing.length > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning/8 p-4 text-sm">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-warning" />
          <div>
            <p className="font-medium text-warning">Antecedentes pendientes</p>
            <p className="mt-0.5">Para pasar a redacción o a la consulta notarial falta: {missing.join(", ")}.</p>
            <Button variant="link" className="mt-1 h-auto p-0" onClick={() => setEditOpen(true)}>Completar antecedentes</Button>
          </div>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 space-y-5">
          <section className="gs-card p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="font-serif text-2xl font-semibold text-heading">Ficha de ingreso</h3>
              <Button variant="ghost" size="sm" onClick={() => setEditOpen(true)}><Pencil /> Editar</Button>
            </div>
            <dl className="grid gap-2.5">
              <Row label={t.client_type === "empresa" ? "Razón social" : "Nombre"} value={`${t.client_name} (${t.client_type === "empresa" ? "empresa" : "persona natural"})`} />
              <Row label="RUT" value={t.client_rut && formatRut(t.client_rut)} />
              <Row label="Teléfono" value={t.client_phone && <a className="text-primary hover:underline" href={`tel:${t.client_phone.replace(/\s/g, "")}`}>{t.client_phone}</a>} />
              <Row label="Correo" value={t.client_email && <a className="text-primary hover:underline" href={`mailto:${t.client_email}`}>{t.client_email}</a>} />
              <Row label="Retiro" value={[t.pickup_address, t.comuna].filter(Boolean).join(", ")} />
              <Row label="Documento" value={t.document_type} />
              <Row label="Origen" value={t.doc_origin === "propio" ? "Documento propio del cliente" : t.doc_origin === "redaccion" ? "Redacción por GESIMPLE" : ""} />
              <Row label="Firmantes" value={String(t.signers_count)} />
              <Row label="Plazo requerido" value={t.deadline && formatDate(`${t.deadline}T12:00:00`)} />
              <Row label="Canal" value={CHANNEL_LABELS[t.channel]} />
              <Row label="Aviso por correo" value={t.notify_client ? "Sí, en cada cambio de estado" : "No"} />
              {t.instructions && <Row label="Instrucciones" value={<span className="whitespace-pre-line">{t.instructions}</span>} />}
              {t.internal_notes && <Row label="Notas internas" value={<span className="whitespace-pre-line">{t.internal_notes}</span>} />}
              <Row label="Registrado por" value={`${t.created_by_name} · ${formatDateTime(t.created_at)}`} />
            </dl>
          </section>
          <CotizacionCard tramite={t} signers={signers} quotes={quotes} onChanged={changed} />
          <SignersCard tramite={t} signers={signers} onChanged={changed} />
          <DocumentsCard tramite={t} documents={docs} onChanged={changed} />
          <HistoryCard tramiteId={t.id} events={events} onChanged={load} />
        </div>
        <div className="space-y-5 xl:sticky xl:top-24 xl:self-start">
          <Progress t={t} />
        </div>
      </div>

      <StatusDialog open={statusOpen} onOpenChange={setStatusOpen} tramite={t} signers={signers} quote={quotes[0] ?? null} onChanged={() => changed()} />
      <TramiteFormDialog open={editOpen} onOpenChange={setEditOpen} editing={t} onSaved={() => changed()} />
      <span className="sr-only" aria-live="polite">Estado actual: {statusLabel(t)}</span>
    </div>
  );
}
