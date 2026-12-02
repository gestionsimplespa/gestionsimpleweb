"use client";

import { useCallback, useEffect, useState } from "react";
import { BellRing, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/components/common";
import { formatDateTime } from "@/lib/format";
import type { Reminder } from "@/lib/panel/types";
import { cn } from "@/lib/utils";
import { usePanel } from "./use-panel";

/** Recordatorios personales: cada usuario ve solo los suyos. */
export function RemindersCard() {
  const repo = usePanel();
  const [items, setItems] = useState<Reminder[] | null>(null);
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [saving, setSaving] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const [now] = useState(() => Date.now());

  const load = useCallback(() => {
    repo.listReminders().then(setItems).catch((e) => toast.error(errorMessage(e)));
  }, [repo]);

  useEffect(() => {
    load();
  }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await repo.addReminder({ title: title.trim().slice(0, 200), note: "", due_at: due ? new Date(due).toISOString() : null });
      setTitle("");
      setDue("");
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (r: Reminder) => {
    setItems((list) => list?.map((x) => (x.id === r.id ? { ...x, done: !r.done } : x)) ?? null);
    try {
      await repo.setReminderDone(r.id, !r.done);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
      load();
    }
  };

  const remove = async (r: Reminder) => {
    try {
      await repo.deleteReminder(r.id);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const pending = (items ?? []).filter((r) => !r.done);
  const done = (items ?? []).filter((r) => r.done);
  const overdue = pending.filter((r) => r.due_at && new Date(r.due_at).getTime() < now).length;

  return (
    <section className="gs-card flex flex-col p-5">
      <div className="mb-3 flex items-center gap-2.5">
        <span className="flex size-9 items-center justify-center rounded-lg bg-secondary text-primary"><BellRing className="size-5" strokeWidth={1.7} /></span>
        <div className="flex-1">
          <h3 className="font-serif text-[22px] leading-none font-semibold text-heading">Mis recordatorios</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {items === null ? "Solo usted los ve" : `${pending.length} pendiente(s)${overdue ? ` · ${overdue} vencido(s)` : ""} · solo usted los ve`}
          </p>
        </div>
      </div>

      <form onSubmit={add} className="grid gap-2">
        <input
          className="gs-field"
          value={title}
          maxLength={200}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Nuevo recordatorio (ej: llamar a la notaría)"
          aria-label="Nuevo recordatorio"
        />
        <div className="flex gap-2">
          <input type="datetime-local" className="gs-field min-w-0 flex-1" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Fecha y hora (opcional)" title="Fecha y hora (opcional)" />
          <Button type="submit" className="h-10" disabled={saving || !title.trim()} aria-label="Agregar recordatorio">
            {saving ? <Loader2 className="animate-spin" /> : <Plus />}
          </Button>
        </div>
      </form>

      <ul className="mt-3 divide-y">
        {items !== null && pending.length === 0 && (
          <li className="rounded-lg bg-muted/60 px-3 py-4 text-center text-sm text-muted-foreground">No tiene recordatorios pendientes.</li>
        )}
        {[...pending, ...(showDone ? done : [])].map((r) => {
          const late = !r.done && r.due_at && new Date(r.due_at).getTime() < now;
          return (
            <li key={r.id} className="group flex items-start gap-3 py-2">
              <input
                type="checkbox"
                className="mt-1 size-4 shrink-0 accent-[#7a5743]"
                checked={r.done}
                onChange={() => toggle(r)}
                aria-label={r.done ? `Marcar "${r.title}" como pendiente` : `Marcar "${r.title}" como hecho`}
              />
              <div className="min-w-0 flex-1 text-sm">
                <p className={cn(r.done && "text-muted-foreground line-through")}>{r.title}</p>
                {r.due_at && (
                  <p className={cn("text-xs", late ? "font-medium text-destructive" : "text-muted-foreground")}>
                    {late ? "Vencido · " : ""}{formatDateTime(r.due_at)}
                  </p>
                )}
              </div>
              <Button variant="ghost" size="icon-sm" className="opacity-60 group-hover:opacity-100" aria-label={`Eliminar "${r.title}"`} onClick={() => remove(r)}>
                <Trash2 />
              </Button>
            </li>
          );
        })}
      </ul>
      {done.length > 0 && (
        <button type="button" className="mt-2 self-start text-xs text-primary hover:underline" onClick={() => setShowDone((v) => !v)}>
          {showDone ? "Ocultar completados" : `Ver completados (${done.length})`}
        </button>
      )}
    </section>
  );
}
