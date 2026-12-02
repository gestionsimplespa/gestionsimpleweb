import type { SupabaseClient } from "@supabase/supabase-js";
import type { NewPayment, NewReminder, PanelRepository, Payment, Reminder } from "./types";

function fail(context: string, error: { message: string } | null): never {
  const msg = error?.message ?? "Error desconocido";
  if (/(reminders|payments)/i.test(msg) && /does not exist|could not find|schema cache/i.test(msg)) {
    throw new Error(
      `${context}: falta aplicar la migración supabase/migrations/20261203000000_dashboard_panel.sql en Supabase (SQL Editor).`,
    );
  }
  if (/row-level security|permission denied/i.test(msg)) throw new Error(`${context}: no tiene permisos para esta operación.`);
  throw new Error(`${context}: ${msg}`);
}

const PAYMENT_COLS =
  "id, amount, paid_on, concept, method, tramite_id, tramite_code, note, created_by, created_by_name, created_at";

export class SupabasePanel implements PanelRepository {
  constructor(private sb: SupabaseClient) {}

  async listReminders() {
    const { data, error } = await this.sb
      .from("reminders")
      .select("id, title, note, due_at, done, done_at, created_at")
      .order("done", { ascending: true })
      .order("due_at", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) fail("No fue posible cargar los recordatorios", error);
    return (data ?? []) as Reminder[];
  }

  async addReminder(input: NewReminder) {
    const { error } = await this.sb.from("reminders").insert(input);
    if (error) fail("No fue posible guardar el recordatorio", error);
  }

  async setReminderDone(id: string, done: boolean) {
    const { error } = await this.sb.from("reminders").update({ done }).eq("id", id);
    if (error) fail("No fue posible actualizar el recordatorio", error);
  }

  async deleteReminder(id: string) {
    const { error } = await this.sb.from("reminders").delete().eq("id", id);
    if (error) fail("No fue posible eliminar el recordatorio", error);
  }

  async listPayments(from: string) {
    const { data, error } = await this.sb
      .from("payments")
      .select(PAYMENT_COLS)
      .gte("paid_on", from)
      .order("paid_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) fail("No fue posible cargar la recaudación", error);
    return (data ?? []).map((p) => ({ ...p, amount: Number(p.amount) })) as Payment[];
  }

  async addPayment(input: NewPayment) {
    const { data: auth } = await this.sb.auth.getUser();
    const { error } = await this.sb.from("payments").insert({ ...input, created_by: auth.user?.id });
    if (error) fail("No fue posible registrar el pago", error);
  }

  async deletePayment(p: Payment) {
    const { error, count } = await this.sb.from("payments").delete({ count: "exact" }).eq("id", p.id);
    if (error) fail("No fue posible eliminar el pago", error);
    if (count === 0) throw new Error("Solo quien registró el pago o un administrador puede eliminarlo.");
  }
}
