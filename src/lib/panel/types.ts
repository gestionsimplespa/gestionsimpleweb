/** Dashboard: recordatorios personales y registro de recaudación. */

export type Reminder = {
  id: string;
  title: string;
  note: string;
  due_at: string | null;
  done: boolean;
  done_at: string | null;
  created_at: string;
};

export type NewReminder = { title: string; note: string; due_at: string | null };

export type PaymentMethod = "transferencia" | "efectivo" | "tarjeta" | "otro";

export type Payment = {
  id: string;
  amount: number;
  /** yyyy-mm-dd */
  paid_on: string;
  concept: string;
  method: PaymentMethod;
  tramite_id: string | null;
  tramite_code: string | null;
  note: string;
  created_by: string;
  created_by_name: string;
  created_at: string;
};

export type NewPayment = {
  amount: number;
  paid_on: string;
  concept: string;
  method: PaymentMethod;
  tramite_id: string | null;
  note: string;
};

export interface PanelRepository {
  listReminders(): Promise<Reminder[]>;
  addReminder(input: NewReminder): Promise<void>;
  setReminderDone(id: string, done: boolean): Promise<void>;
  deleteReminder(id: string): Promise<void>;

  /** Pagos desde la fecha indicada (yyyy-mm-dd, inclusive), más recientes primero. */
  listPayments(from: string): Promise<Payment[]>;
  addPayment(input: NewPayment): Promise<void>;
  deletePayment(p: Payment): Promise<void>;
}

export const METHOD_LABELS: Record<PaymentMethod, string> = {
  transferencia: "Transferencia",
  efectivo: "Efectivo",
  tarjeta: "Tarjeta",
  otro: "Otro",
};
