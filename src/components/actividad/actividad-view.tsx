"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Activity, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import {
  EmptyState,
  LoadingRow,
  Pagination,
  errorMessage,
} from "@/components/common";
import { useApp } from "@/components/providers/app-provider";
import { describeActivity } from "@/lib/activity";
import type { ActivityItem } from "@/lib/data/types";

const fechaLarga = new Intl.DateTimeFormat("es-CL", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const hora = new Intl.DateTimeFormat("es-CL", {
  hour: "2-digit",
  minute: "2-digit",
});

/** Clave del día en hora local (para agrupar). */
function dia(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function tituloDia(iso: string) {
  const d = new Date(iso);
  const hoy = new Date();
  const ayer = new Date();
  ayer.setDate(hoy.getDate() - 1);
  if (dia(iso) === dia(hoy.toISOString())) return "Hoy";
  if (dia(iso) === dia(ayer.toISOString())) return "Ayer";
  const t = fechaLarga.format(d);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Enlace al registro relacionado, cuando existe una pantalla para verlo. */
function enlace(a: ActivityItem): string | null {
  if (a.entity === "tramite" && a.entity_id) return `/tramites/${a.entity_id}`;
  if (a.entity === "registro_firmas") return "/firmas";
  return null;
}

export function ActividadView() {
  const { repo, dataVersion } = useApp();
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(25);
  const [items, setItems] = useState<ActivityItem[] | null>(null);
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    let activo = true;
    setCargando(true);
    repo
      .listActivityPage(pagina, porPagina)
      .then((r) => {
        if (!activo) return;
        setItems(r.items);
        setTotal(r.total);
        setFallo(false);
      })
      .catch((e) => {
        if (!activo) return;
        setFallo(true);
        toast.error(errorMessage(e));
      })
      .finally(() => activo && setCargando(false));
    return () => {
      activo = false;
    };
  }, [repo, dataVersion, pagina, porPagina]);

  const grupos = useMemo(() => {
    const out: { clave: string; titulo: string; items: ActivityItem[] }[] = [];
    for (const a of items ?? []) {
      const clave = dia(a.created_at);
      const ultimo = out[out.length - 1];
      if (ultimo?.clave === clave) ultimo.items.push(a);
      else out.push({ clave, titulo: tituloDia(a.created_at), items: [a] });
    }
    return out;
  }, [items]);

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">
        Registro de las operaciones realizadas en el sistema, de la más reciente
        a la más antigua. No se puede modificar.
      </p>

      <section className="gs-card overflow-hidden">
        {fallo && !items ? (
          <p className="px-5 py-6 text-sm text-destructive">
            No fue posible cargar la actividad.
          </p>
        ) : !items ? (
          <LoadingRow />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="Sin actividad"
            description="Aquí verá las operaciones realizadas en el sistema y su fecha."
          />
        ) : (
          <div
            className={cargando ? "opacity-60 transition-opacity" : undefined}
          >
            {grupos.map((g) => (
              <div key={g.clave}>
                <h3 className="border-b bg-[#f4efe9]/95 px-5 py-2 text-xs font-semibold tracking-wide text-[#5b4637] uppercase backdrop-blur">
                  {g.titulo}
                </h3>
                <ul className="divide-y">
                  {g.items.map((a) => {
                    const { label, icon: Icon } = describeActivity(a);
                    const href = enlace(a);
                    const contenido = (
                      <>
                        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
                          <Icon className="size-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium">{label}</p>
                          <p className="text-sm break-words text-muted-foreground">
                            {a.description}
                          </p>
                        </div>
                        <div className="shrink-0 text-right text-xs text-muted-foreground">
                          <time dateTime={a.created_at}>
                            {hora.format(new Date(a.created_at))}
                          </time>
                          {a.user_name && <p>{a.user_name}</p>}
                        </div>
                        {href && (
                          <ChevronRight className="mt-1.5 size-4 shrink-0 text-muted-foreground/70" />
                        )}
                      </>
                    );
                    return (
                      <li key={a.id}>
                        {href ? (
                          <Link
                            href={href}
                            className="flex items-start gap-3 px-5 py-3 transition-colors hover:bg-accent/50"
                          >
                            {contenido}
                          </Link>
                        ) : (
                          <div className="flex items-start gap-3 px-5 py-3">
                            {contenido}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
        {total > 0 && (
          <div className="border-t">
            <Pagination
              page={pagina}
              pageSize={porPagina}
              total={total}
              onPage={(p) => {
                setPagina(p);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onPageSize={(n) => {
                setPorPagina(n);
                setPagina(1);
              }}
            />
          </div>
        )}
      </section>
    </div>
  );
}
