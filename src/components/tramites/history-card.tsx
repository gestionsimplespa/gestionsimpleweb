"use client";

import { useState } from "react";
import { ArrowRight, BadgeCheck, Calculator, FilePlus2, FileText, Loader2, Mail, MessageSquarePlus, Pencil, StickyNote, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/components/common";
import { formatDateTime } from "@/lib/format";
import { estado, HOLD_LABELS } from "@/lib/tramites/estados";
import type { HoldKind, TramiteEvent } from "@/lib/tramites/types";
import { cn } from "@/lib/utils";
import { useTramites } from "./use-tramites";

const ICONS = {
  creado: FilePlus2,
  estado: ArrowRight,
  datos: Pencil,
  firmante: Users,
  documento: FileText,
  correo: Mail,
  nota: StickyNote,
  cotizacion: Calculator,
  aceptacion: BadgeCheck,
} as const;

function title(e: TramiteEvent): string {
  switch (e.kind) {
    case "creado":
      return "Solicitud recibida · código asignado";
    case "estado": {
      if (e.to_status === 18) {
        const k = e.details?.tipo as HoldKind | undefined;
        const back = e.details?.regresa_a as number | undefined;
        return `${k ? HOLD_LABELS[k] : "Observado, rechazado o anulado"}${back ? ` · regresará a "${estado(back).label}"` : ""}`;
      }
      const sub = e.details?.subsanado ? "Observación subsanada · " : "";
      return `${sub}${e.from_status ? `${estado(e.from_status).label} → ` : ""}${e.to_status ? estado(e.to_status).label : ""}`;
    }
    case "correo":
      return e.details?.simulado ? "Correo al cliente (simulado)" : e.details?.enviado ? "Correo enviado al cliente" : "Correo no enviado";
    case "nota":
      return "Nota";
    default:
      return e.note ?? "";
  }
}

function detail(e: TramiteEvent): string | null {
  if (e.kind === "estado" || e.kind === "nota") return e.note;
  if (e.kind === "aceptacion") {
    const d = e.details ?? {};
    return [d.correo && `Correo: ${d.correo}`, d.terminos && `Términos v. ${d.terminos}`, d.privacidad && `Privacidad v. ${d.privacidad}`, d.ip && `IP ${d.ip}`]
      .filter(Boolean).join(" · ") || null;
  }
  if (e.kind === "correo") {
    const to = e.details?.para as string | undefined;
    const err = e.details?.error as string | undefined;
    return [to && `Para: ${to}`, e.to_status && `Estado informado: ${estado(e.to_status).label}`, err && `Error: ${err}`]
      .filter(Boolean).join(" · ") || null;
  }
  return null;
}

export function HistoryCard({ tramiteId, events, onChanged }: { tramiteId: string; events: TramiteEvent[]; onChanged: () => void }) {
  const repo = useTramites();
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    setSaving(true);
    try {
      await repo.addNote(tramiteId, note);
      setNote("");
      onChanged();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="gs-card p-4 sm:p-5">
      <h3 className="font-serif text-2xl font-semibold text-heading">Historial</h3>
      <p className="mb-3 text-sm text-muted-foreground">Cada cambio queda registrado con fecha, hora y usuario. No se puede modificar.</p>
      <form onSubmit={add} className="mb-4 flex gap-2">
        <input
          className="gs-field"
          value={note}
          maxLength={2000}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Agregar una nota al historial (llamada, acuerdo, observación…)"
          aria-label="Nueva nota"
        />
        <Button type="submit" variant="outline" className="h-10" disabled={saving || !note.trim()}>
          {saving ? <Loader2 className="animate-spin" /> : <MessageSquarePlus />} Agregar
        </Button>
      </form>
      <ol className="relative space-y-4 border-l border-border pl-5">
        {events.map((e) => {
          const Icon = ICONS[e.kind] ?? StickyNote;
          const d = detail(e);
          const danger = (e.kind === "estado" && e.to_status === 18) || (e.kind === "correo" && !e.details?.enviado && !e.details?.simulado);
          return (
            <li key={e.id} className="relative">
              <span className={cn(
                "absolute top-0.5 -left-[31px] flex size-[22px] items-center justify-center rounded-full border bg-card",
                e.kind === "estado" ? "border-primary text-primary" : "text-muted-foreground",
                danger && "border-destructive text-destructive",
              )}>
                <Icon className="size-3" />
              </span>
              <p className={cn("text-sm", e.kind === "estado" && "font-medium", danger && "text-destructive")}>{title(e)}</p>
              {d && <p className="mt-0.5 text-sm whitespace-pre-line text-foreground/85">{d}</p>}
              <p className="mt-0.5 text-xs text-muted-foreground">{e.user_name || "Sistema"} · {formatDateTime(e.created_at)}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
