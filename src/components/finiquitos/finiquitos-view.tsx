"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowDownWideNarrow, ArrowUpNarrowWide, Download, Eye, FilePlus2, FileText, ImageIcon, MoreHorizontal, Pencil,
  RotateCcw, SearchX, Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ConfirmDialog, EmptyState, LoadingRow, Pagination, errorMessage } from "@/components/common";
import { useApp } from "@/components/providers/app-provider";
import { formatDateTime } from "@/lib/format";
import { formatRut, looksLikeRut } from "@/lib/rut";
import type { Finiquito, Paged } from "@/lib/data/types";
import { DocumentViewer, downloadFiniquito } from "./document-viewer";
import { FiniquitoFormDialog } from "./finiquito-form";

function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

function DocIcon({ mime }: { mime: Finiquito["file_mime"] }) {
  return mime === "application/pdf" ? <FileText className="size-4 shrink-0 text-primary" /> : <ImageIcon className="size-4 shrink-0 text-primary" />;
}

export function FiniquitosView() {
  const { repo, user, notifyDataChanged } = useApp();
  const router = useRouter();
  const params = useSearchParams();

  const [name, setName] = useState("");
  const [rut, setRut] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState<"desc" | "asc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [data, setData] = useState<Paged<Finiquito> | null>(null);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Finiquito | null>(null);
  const [viewing, setViewing] = useState<Finiquito | null>(null);
  const [deleting, setDeleting] = useState<Finiquito | null>(null);

  // Parámetros desde la búsqueda global (?q=) o accesos directos (?nuevo=1).
  useEffect(() => {
    const q = params.get("q");
    if (q !== null) {
      if (looksLikeRut(q)) {
        setRut(q);
        setName("");
      } else {
        setName(q);
        setRut("");
      }
      setPage(1);
    }
    if (params.get("nuevo") === "1") {
      setEditing(null);
      setFormOpen(true);
    }
    if (q !== null || params.get("nuevo")) router.replace("/finiquitos", { scroll: false });
  }, [params, router]);

  const dName = useDebounced(name);
  const dRut = useDebounced(rut);

  useEffect(() => {
    let active = true;
    setLoading(true);
    repo
      .listFiniquitos({ name: dName, rut: dRut, from: from || undefined, to: to || undefined, sort, page, pageSize })
      .then((r) => {
        if (!active) return;
        // Si se eliminó el último registro de una página, retrocede.
        if (r.items.length === 0 && r.total > 0 && page > 1) setPage(Math.ceil(r.total / pageSize));
        else setData(r);
      })
      .catch((e) => active && toast.error(errorMessage(e)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [repo, dName, dRut, from, to, sort, page, pageSize, reload]);

  useEffect(() => setPage(1), [dName, dRut, from, to, sort, pageSize]);

  const refresh = useCallback(() => {
    setReload((r) => r + 1);
    notifyDataChanged();
  }, [notifyDataChanged]);

  const hasFilters = !!(name || rut || from || to);
  const canManage = (f: Finiquito) => user.role === "admin" || f.uploaded_by === user.id;

  const onDownload = async (f: Finiquito) => {
    try {
      await downloadFiniquito(repo, f);
      notifyDataChanged();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const rowActions = (f: Finiquito) => (
    <div className="flex items-center justify-end gap-1">
      <Button variant="outline" size="sm" onClick={() => setViewing(f)}>
        <Eye /> Visualizar
      </Button>
      <Button variant="ghost" size="icon-sm" onClick={() => onDownload(f)} aria-label={`Descargar documento de ${f.worker_name}`} title="Descargar">
        <Download />
      </Button>
      {canManage(f) && (
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={`Administrar registro de ${f.worker_name}`}
            className="inline-flex size-7 items-center justify-center rounded-md hover:bg-muted"
          >
            <MoreHorizontal className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem
              className="gap-2 px-2 py-2"
              onClick={() => {
                setEditing(f);
                setFormOpen(true);
              }}
            >
              <Pencil /> Editar datos
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="gap-2 px-2 py-2" variant="destructive" onClick={() => setDeleting(f)}>
              <Trash2 /> Eliminar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-serif text-[30px] leading-tight font-semibold text-heading sm:text-[34px]">Finiquitos registrados</h2>
          <p className="text-[15px] text-muted-foreground">Respaldo y consulta de finiquitos escaneados de los trabajadores.</p>
        </div>
        <Button
          size="lg"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          <FilePlus2 /> Registrar finiquito
        </Button>
      </div>

      <section className="gs-card p-4 sm:p-5" aria-label="Búsqueda y filtros">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.4fr_1fr_0.8fr_0.8fr_auto]">
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            Nombre del trabajador
            <input className="gs-field" placeholder="Buscar por nombre" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            RUT
            <input
              className="gs-field"
              placeholder="Ej: 12.345.678-5"
              value={rut}
              onChange={(e) => setRut(e.target.value.replace(/[^0-9kK.\-]/g, "").slice(0, 12))}
            />
          </label>
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            Registrado desde
            <input type="date" className="gs-field" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            Registrado hasta
            <input type="date" className="gs-field" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </label>
          <div className="flex items-end gap-2">
            <Button
              variant="outline"
              className="h-10"
              onClick={() => setSort((s) => (s === "desc" ? "asc" : "desc"))}
              aria-label={sort === "desc" ? "Orden: más recientes primero" : "Orden: más antiguos primero"}
            >
              {sort === "desc" ? <ArrowDownWideNarrow /> : <ArrowUpNarrowWide />}
              {sort === "desc" ? "Más recientes" : "Más antiguos"}
            </Button>
            {hasFilters && (
              <Button
                variant="ghost"
                className="h-10"
                onClick={() => {
                  setName("");
                  setRut("");
                  setFrom("");
                  setTo("");
                }}
              >
                <RotateCcw /> Limpiar
              </Button>
            )}
          </div>
        </div>
      </section>

      <section className="gs-card overflow-hidden">
        {loading && !data ? (
          <LoadingRow label="Cargando finiquitos…" />
        ) : data && data.total === 0 ? (
          hasFilters ? (
            <EmptyState icon={SearchX} title="Sin resultados" description="No hay finiquitos que coincidan con la búsqueda o los filtros aplicados." />
          ) : (
            <EmptyState
              icon={FileText}
              title="Aún no hay finiquitos"
              description="Registre el primer finiquito escaneado para comenzar a construir el respaldo documental."
              action={
                <Button size="lg" onClick={() => setFormOpen(true)}>
                  <FilePlus2 /> Registrar finiquito
                </Button>
              }
            />
          )
        ) : data ? (
          <>
            {/* Escritorio / tablet: tabla */}
            <div className={loading ? "opacity-60 transition-opacity" : undefined}>
              <div className="hidden overflow-x-auto md:block">
                <table className="gs-table w-full">
                  <thead>
                    <tr>
                      <th>Nombre</th>
                      <th>RUT</th>
                      <th>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 uppercase hover:text-foreground"
                          onClick={() => setSort((s) => (s === "desc" ? "asc" : "desc"))}
                        >
                          Fecha de carga
                          {sort === "desc" ? <ArrowDownWideNarrow className="size-3.5" /> : <ArrowUpNarrowWide className="size-3.5" />}
                        </button>
                      </th>
                      <th>Documento</th>
                      <th className="text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((f) => (
                      <tr key={f.id}>
                        <td className="font-medium">{f.worker_name}</td>
                        <td className="whitespace-nowrap tabular-nums">{formatRut(f.worker_rut)}</td>
                        <td className="whitespace-nowrap text-muted-foreground">{formatDateTime(f.created_at)}</td>
                        <td className="max-w-[260px]">
                          <span className="flex items-center gap-2">
                            <DocIcon mime={f.file_mime} />
                            <span className="truncate" title={f.file_name}>{f.file_name}</span>
                          </span>
                        </td>
                        <td>
                          {rowActions(f)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Móvil: tarjetas */}
              <ul className="divide-y md:hidden">
                {data.items.map((f) => (
                  <li key={f.id} className="space-y-2 p-4">
                    <div>
                      <p className="font-medium">{f.worker_name}</p>
                      <p className="text-sm text-muted-foreground tabular-nums">{formatRut(f.worker_rut)}</p>
                    </div>
                    <p className="flex items-center gap-2 text-sm">
                      <DocIcon mime={f.file_mime} />
                      <span className="truncate">{f.file_name}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">Cargado el {formatDateTime(f.created_at)}</p>
                    {rowActions(f)}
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

      <FiniquitoFormDialog open={formOpen} onOpenChange={setFormOpen} editing={editing} onSaved={refresh} />
      <DocumentViewer finiquito={viewing} onClose={() => setViewing(null)} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Eliminar finiquito"
        destructive
        confirmLabel="Eliminar definitivamente"
        description={
          deleting && (
            <>
              Se eliminará el registro de <strong>{deleting.worker_name}</strong> ({formatRut(deleting.worker_rut)}) y su documento{" "}
              <strong>{deleting.file_name}</strong>. Esta acción no se puede deshacer y quedará registrada en la auditoría.
            </>
          )
        }
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await repo.deleteFiniquito(deleting);
            toast.success("Finiquito eliminado");
            refresh();
          } catch (e) {
            toast.error(errorMessage(e));
          }
        }}
      />
    </div>
  );
}
