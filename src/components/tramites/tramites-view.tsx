"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowDownWideNarrow, ArrowUpNarrowWide, ClipboardList, FilePlus2, RotateCcw, SearchX } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingRow, Pagination, errorMessage } from "@/components/common";
import { useApp } from "@/components/providers/app-provider";
import { formatDate, relativeTime } from "@/lib/format";
import { formatRut } from "@/lib/rut";
import { ESTADOS } from "@/lib/tramites/estados";
import type { Tramite, TramiteQuery } from "@/lib/tramites/types";
import { StatusBadge } from "./status-badge";
import { TramiteFormDialog } from "./tramite-form";
import { useTramites } from "./use-tramites";

function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

function Deadline({ t }: { t: Tramite }) {
  if (!t.deadline) return <span className="text-muted-foreground">—</span>;
  const today = new Date().toISOString().slice(0, 10);
  const late = t.status < 17 && t.status !== 18 && t.deadline < today;
  return (
    <span className={late ? "font-medium text-destructive" : undefined} title={late ? "Plazo vencido" : undefined}>
      {formatDate(`${t.deadline}T12:00:00`)}
      {late && " · vencido"}
    </span>
  );
}

export function TramitesView() {
  const repo = useTramites();
  const { notifyDataChanged } = useApp();
  const router = useRouter();
  const params = useSearchParams();

  // Búsqueda desde el buscador del encabezado (?q=): se busca en todos los estados.
  const [q, setQ] = useState(() => params.get("q") ?? "");
  const [status, setStatus] = useState<TramiteQuery["status"]>(() => (params.get("q") ? "todos" : "activos"));
  const [sort, setSort] = useState<"desc" | "asc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [data, setData] = useState<{ items: Tramite[]; total: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    if (params.get("nuevo") === "1") {
      setFormOpen(true);
      router.replace("/tramites", { scroll: false });
    }
  }, [params, router]);

  // Nueva búsqueda desde el encabezado estando ya en esta pantalla.
  const qUrl = params.get("q");
  useEffect(() => {
    if (qUrl === null) return;
    setQ(qUrl);
    setStatus("todos");
  }, [qUrl]);

  const dq = useDebounced(q);

  useEffect(() => {
    let active = true;
    setLoading(true);
    repo
      .list({ q: dq, status, sort, page, pageSize })
      .then((r) => {
        if (!active) return;
        if (r.items.length === 0 && r.total > 0 && page > 1) setPage(Math.ceil(r.total / pageSize));
        else setData(r);
      })
      .catch((e) => active && toast.error(errorMessage(e)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [repo, dq, status, sort, page, pageSize]);

  useEffect(() => setPage(1), [dq, status, sort, pageSize]);

  const hasFilters = !!q || status !== "activos";
  const open = (t: Tramite) => router.push(`/tramites/${t.id}`);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-serif text-[30px] leading-tight font-semibold text-heading sm:text-[34px]">Trámites notariales</h2>
          <p className="text-[15px] text-muted-foreground">Solicitudes de clientes y su seguimiento con código GS.</p>
        </div>
        <Button size="lg" onClick={() => setFormOpen(true)}>
          <FilePlus2 /> Nueva solicitud
        </Button>
      </div>

      <section className="gs-card p-4 sm:p-5" aria-label="Búsqueda y filtros">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.6fr_1.2fr_auto]">
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            Buscar
            <input className="gs-field" placeholder="Código GS, nombre o RUT del cliente" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            Estado
            <select
              className="gs-field"
              value={String(status)}
              onChange={(e) => {
                const v = e.target.value;
                setStatus(v === "activos" || v === "todos" ? v : Number(v));
              }}
            >
              <option value="activos">En curso (sin cerrados, rechazados ni anulados)</option>
              <option value="todos">Todos</option>
              {ESTADOS.map((s) => (
                <option key={s.n} value={s.n}>{s.n}. {s.label}</option>
              ))}
            </select>
          </label>
          <div className="flex items-end gap-2">
            <Button variant="outline" className="h-10" onClick={() => setSort((s) => (s === "desc" ? "asc" : "desc"))}>
              {sort === "desc" ? <ArrowDownWideNarrow /> : <ArrowUpNarrowWide />}
              {sort === "desc" ? "Más recientes" : "Más antiguos"}
            </Button>
            {hasFilters && (
              <Button variant="ghost" className="h-10" onClick={() => { setQ(""); setStatus("activos"); }}>
                <RotateCcw /> Limpiar
              </Button>
            )}
          </div>
        </div>
      </section>

      <section className="gs-card overflow-hidden">
        {loading && !data ? (
          <LoadingRow label="Cargando trámites…" />
        ) : data && data.total === 0 ? (
          hasFilters ? (
            <EmptyState icon={SearchX} title="Sin resultados" description="No hay trámites que coincidan con la búsqueda o el filtro." />
          ) : (
            <EmptyState
              icon={ClipboardList}
              title="Aún no hay trámites"
              description="Registre la primera solicitud. Se le asignará un código de seguimiento GS de inmediato."
              action={<Button size="lg" onClick={() => setFormOpen(true)}><FilePlus2 /> Nueva solicitud</Button>}
            />
          )
        ) : data ? (
          <>
            <div className={loading ? "opacity-60 transition-opacity" : undefined}>
              <div className="hidden overflow-x-auto md:block">
                <table className="gs-table w-full">
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Cliente</th>
                      <th>Documento</th>
                      <th>Estado</th>
                      <th>Plazo</th>
                      <th>Último cambio</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((t) => (
                      <tr key={t.id} className="cursor-pointer" onClick={() => open(t)}>
                        <td className="whitespace-nowrap">
                          <Link href={`/tramites/${t.id}`} className="font-semibold text-primary tabular-nums hover:underline" onClick={(e) => e.stopPropagation()}>
                            {t.code}
                          </Link>
                        </td>
                        <td>
                          <p className="font-medium">{t.client_name}</p>
                          {t.client_rut && <p className="text-xs text-muted-foreground tabular-nums">{formatRut(t.client_rut)}</p>}
                        </td>
                        <td className="max-w-[220px] truncate" title={t.document_type}>{t.document_type || <span className="text-muted-foreground">Por definir</span>}</td>
                        <td><StatusBadge tramite={t} /></td>
                        <td className="whitespace-nowrap"><Deadline t={t} /></td>
                        <td className="whitespace-nowrap text-muted-foreground">{relativeTime(t.status_changed_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="divide-y md:hidden">
                {data.items.map((t) => (
                  <li key={t.id}>
                    <Link href={`/tramites/${t.id}`} className="block space-y-1.5 p-4 hover:bg-[#f6f1ec]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-primary tabular-nums">{t.code}</span>
                        <span className="text-xs text-muted-foreground">{relativeTime(t.status_changed_at)}</span>
                      </div>
                      <p className="font-medium">{t.client_name}</p>
                      <p className="text-sm text-muted-foreground">{t.document_type || "Documento por definir"}</p>
                      <StatusBadge tramite={t} />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div className="border-t">
              <Pagination page={page} pageSize={pageSize} total={data.total} onPage={setPage} onPageSize={setPageSize} />
            </div>
          </>
        ) : null}
      </section>

      <TramiteFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        onSaved={(t) => {
          notifyDataChanged();
          router.push(`/tramites/${t.id}`);
        }}
      />
    </div>
  );
}
