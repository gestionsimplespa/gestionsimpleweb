"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, Video } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/components/common";
import { useApp } from "@/components/providers/app-provider";
import { useTramites } from "@/components/tramites/use-tramites";
import { formatNumber } from "@/lib/format";
import { periodStarts } from "@/lib/panel/periods";
import type { Meeting } from "@/lib/tramites/types";
import { cn } from "@/lib/utils";

const timeFmt = new Intl.DateTimeFormat("es-CL", { weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

function Metric({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="rounded-xl bg-secondary/60 px-3 py-2.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-serif text-[30px] leading-none font-semibold text-heading lining-nums tabular-nums">
        {value === null ? "—" : formatNumber(value)}
      </p>
    </div>
  );
}

/** Horas solicitadas: citas de videollamada agendadas en los trámites. */
export function CitasCard() {
  const repo = useTramites();
  const { dataVersion } = useApp();
  const [meetings, setMeetings] = useState<Meeting[] | null>(null);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    repo
      .listMeetings(periodStarts().earliest.toISOString())
      .then((m) => active && setMeetings(m))
      .catch((e) => active && toast.error(errorMessage(e)));
    return () => {
      active = false;
    };
  }, [repo, dataVersion]);

  const { today, tomorrow, week, month } = periodStarts();
  const nextWeek = new Date(week);
  nextWeek.setDate(week.getDate() + 7);
  const nextMonth = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  const count = (from: Date, to: Date) =>
    meetings === null ? null : meetings.filter((m) => { const d = new Date(m.meeting_at); return d >= from && d < to; }).length;
  const upcoming = (meetings ?? []).filter((m) => new Date(m.meeting_at).getTime() >= now - 60 * 60 * 1000).slice(0, 5);

  return (
    <section className="gs-card flex flex-col p-5">
      <div className="mb-3 flex items-center gap-2.5">
        <span className="flex size-9 items-center justify-center rounded-lg bg-secondary text-primary"><CalendarClock className="size-5" strokeWidth={1.7} /></span>
        <div>
          <h3 className="font-serif text-[22px] leading-none font-semibold text-heading">Horas solicitadas</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">Videollamadas agendadas en los trámites</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Metric label="Hoy" value={count(today, tomorrow)} />
        <Metric label="Esta semana" value={count(week, nextWeek)} />
        <Metric label="Este mes" value={count(month, nextMonth)} />
      </div>
      <p className="mt-4 mb-1.5 text-xs font-semibold tracking-wide text-[#5b4637] uppercase">Próximas citas</p>
      {meetings !== null && upcoming.length === 0 ? (
        <p className="rounded-lg bg-muted/60 px-3 py-4 text-center text-sm text-muted-foreground">
          No hay citas próximas. Se agendan en cada trámite, en la sección Firmantes.
        </p>
      ) : (
        <ul className="divide-y">
          {upcoming.map((m) => {
            const d = new Date(m.meeting_at);
            const isToday = d >= today && d < tomorrow;
            return (
              <li key={`${m.tramite_id}-${m.meeting_at}`} className="flex items-start gap-3 py-2">
                <Video className={cn("mt-0.5 size-4 shrink-0", isToday ? "text-warning" : "text-muted-foreground")} />
                <div className="min-w-0 flex-1 text-sm">
                  <p className={cn("first-letter:uppercase", isToday && "font-medium")}>{timeFmt.format(d)}{m.platform ? ` · ${m.platform}` : ""}</p>
                  <p className="truncate text-muted-foreground">
                    <Link href={`/tramites/${m.tramite_id}`} className="font-medium text-primary hover:underline">{m.code}</Link>
                    {" · "}{m.signers.join(", ")}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
