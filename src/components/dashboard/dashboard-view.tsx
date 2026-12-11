"use client";

import { useEffect, useState } from "react";
import { Activity } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, LoadingRow, errorMessage } from "@/components/common";
import { useApp } from "@/components/providers/app-provider";
import { describeActivity } from "@/lib/activity";
import { formatDateTime } from "@/lib/format";
import type { ActivityItem } from "@/lib/data/types";
import { CitasCard } from "./citas-card";
import { PaymentsCard } from "./payments-card";
import { RemindersCard } from "./reminders-card";

function Panel({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="gs-card flex flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b px-5 py-4">
        <h3 className="font-serif text-[22px] leading-none font-semibold text-heading">{title}</h3>
        {action}
      </div>
      <div className="flex-1">{children}</div>
    </section>
  );
}

export function DashboardView() {
  const { repo, dataVersion } = useApp();
  const [activity, setActivity] = useState<ActivityItem[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    repo
      .listActivity(8)
      .then((items) => {
        if (!active) return;
        setActivity(items);
        setFailed(false);
      })
      .catch((e) => {
        if (!active) return;
        setFailed(true);
        toast.error(errorMessage(e));
      });
    return () => {
      active = false;
    };
  }, [repo, dataVersion]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <RemindersCard />
        <PaymentsCard />
        <CitasCard />
      </div>

      <Panel title="Actividad reciente">
        {failed && !activity ? (
          <p className="px-5 py-6 text-sm text-destructive">No fue posible cargar la actividad reciente.</p>
        ) : !activity ? (
          <LoadingRow />
        ) : activity.length === 0 ? (
          <EmptyState icon={Activity} title="Sin actividad" description="Aquí verá las últimas operaciones realizadas en el sistema y su fecha." />
        ) : (
          <ul className="divide-y">
            {activity.map((a) => {
              const { label, icon: Icon } = describeActivity(a);
              return (
                <li key={a.id} className="flex items-start gap-3 px-5 py-3">
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{label}</p>
                    <p className="truncate text-sm text-muted-foreground">{a.description}</p>
                  </div>
                  <div className="shrink-0 text-right text-xs text-muted-foreground">
                    <time dateTime={a.created_at}>{formatDateTime(a.created_at)}</time>
                    {a.user_name && <p>{a.user_name}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
