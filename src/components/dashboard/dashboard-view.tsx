"use client";

import { CitasCard } from "./citas-card";
import { CotizadorCard } from "./cotizador-card";
import { PaymentsCard } from "./payments-card";
import { RemindersCard } from "./reminders-card";

export function DashboardView() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
      <CotizadorCard />
      <RemindersCard />
      <PaymentsCard />
      <CitasCard />
    </div>
  );
}
