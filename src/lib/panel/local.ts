/** Recordatorios y recaudación en modo LOCAL (IndexedDB "gesimple-panel"). */
import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { AppUser } from "@/lib/data/types";
import { LocalTramites } from "@/lib/tramites/local";
import type { NewPayment, NewReminder, PanelRepository, Payment, Reminder } from "./types";

interface PanelDB extends DBSchema {
  reminders: { key: string; value: Reminder & { user_id: string } };
  payments: { key: string; value: Payment };
}

let dbPromise: Promise<IDBPDatabase<PanelDB>> | null = null;
function db() {
  if (!dbPromise) {
    dbPromise = openDB<PanelDB>("gesimple-panel", 1, {
      upgrade(d) {
        d.createObjectStore("reminders", { keyPath: "id" });
        d.createObjectStore("payments", { keyPath: "id" });
      },
    });
  }
  return dbPromise;
}

export class LocalPanel implements PanelRepository {
  constructor(private user: AppUser) {}

  async listReminders() {
    const all = (await (await db()).getAll("reminders")).filter((r) => r.user_id === this.user.id);
    return all.sort(
      (a, b) =>
        Number(a.done) - Number(b.done) ||
        (a.due_at ?? "9999").localeCompare(b.due_at ?? "9999") ||
        b.created_at.localeCompare(a.created_at),
    );
  }

  async addReminder(input: NewReminder) {
    await (await db()).add("reminders", {
      ...input,
      title: input.title.trim(),
      id: crypto.randomUUID(),
      user_id: this.user.id,
      done: false,
      done_at: null,
      created_at: new Date().toISOString(),
    });
  }

  async setReminderDone(id: string, done: boolean) {
    const d = await db();
    const r = await d.get("reminders", id);
    if (r) await d.put("reminders", { ...r, done, done_at: done ? new Date().toISOString() : null });
  }

  async deleteReminder(id: string) {
    await (await db()).delete("reminders", id);
  }

  async listPayments(from: string) {
    const all = (await (await db()).getAll("payments")).filter((p) => p.paid_on >= from);
    return all.sort((a, b) => b.paid_on.localeCompare(a.paid_on) || b.created_at.localeCompare(a.created_at));
  }

  async addPayment(input: NewPayment) {
    const tramites = new LocalTramites(this.user);
    const tr = input.tramite_id ? await tramites.get(input.tramite_id) : null;
    await (await db()).add("payments", {
      ...input,
      concept: input.concept.trim(),
      id: crypto.randomUUID(),
      tramite_code: tr?.code ?? null,
      created_by: this.user.id,
      created_by_name: this.user.name,
      created_at: new Date().toISOString(),
    });
    if (tr) {
      await tramites.addNote(tr.id, `Pago registrado: $${input.amount.toLocaleString("es-CL")} (${input.method}) · ${input.concept}`);
    }
  }

  async deletePayment(p: Payment) {
    if (p.created_by !== this.user.id && this.user.role !== "admin") {
      throw new Error("Solo quien registró el pago o un administrador puede eliminarlo.");
    }
    await (await db()).delete("payments", p.id);
  }
}
