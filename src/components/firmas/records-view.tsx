"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown, ArrowLeft, ArrowUp, ArrowUpDown, Download, FileSpreadsheet, Filter, History, RefreshCw, RotateCcw, Search, SearchX,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingRow, Pagination, Pill, errorMessage } from "@/components/common";
import { useApp } from "@/components/providers/app-provider";
import { compareCells } from "@/lib/excel";
import { formatDateTime, formatNumber } from "@/lib/format";
import type { SignatureImport, SignatureRow } from "@/lib/data/types";
import { downloadOriginalExcel } from "./firmas-view";
import { LinkCell, LinkedDocumentViewer, useLinkOpener } from "./linked-document";

const norm = (s: string) => s.toLocaleLowerCase("es").normalize("NFD").replace(/\p{Diacritic}/gu, "");

export function RecordsView({ importId }: { importId: string }) {
  const { repo, notifyDataChanged, dataVersion } = useApp();
  const router = useRouter();
  const [imp, setImp] = useState<SignatureImport | null | undefined>(undefined);
  const wasCurrent = useRef<boolean | null>(null);
  const [newerId, setNewerId] = useState<string | null>(null);
  const [rows, setRows] = useState<SignatureRow[] | null>(null);
  const [loaded, setLoaded] = useState(0);

  const [search, setSearch] = useState("");
  const [filterCol, setFilterCol] = useState(-1);
  const [filterValue, setFilterValue] = useState("");
  const [sortCol, setSortCol] = useState<number | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const opener = useLinkOpener(importId);

  useEffect(() => {
    let active = true;
    setImp(undefined);
    setRows(null);
    setNewerId(null);
    wasCurrent.current = null;
    repo
      .getImport(importId)
      .then(async (i) => {
        if (!active) return;
        setImp(i);
        if (!i) return;
        const r = await repo.getImportRows(i.id, (n) => active && setLoaded(n));
        if (active) setRows(r);
      })
      .catch((e) => {
        if (!active) return;
        toast.error(errorMessage(e));
        setImp(null);
      });
    return () => {
      active = false;
    };
  }, [repo, importId]);

  // Versiones sincronizadas desde Drive: si se está viendo la vigente y llega una nueva, se pasa a ella.
  useEffect(() => {
    if (!imp?.source_id) return;
    let active = true;
    repo
      .listSources()
      .then((list) => {
        if (!active) return;
        const cur = list.find((s) => s.id === imp.source_id)?.current_import_id ?? null;
        if (wasCurrent.current === null) wasCurrent.current = cur === imp.id;
        if (cur && cur !== imp.id) {
          if (wasCurrent.current) {
            toast.info("Se cargó la versión más reciente del registro desde Google Drive");
            router.replace(`/firmas/${cur}`);
          } else {
            setNewerId(cur);
          }
        } else {
          setNewerId(null);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [repo, imp, dataVersion, router]);

  const filtered = useMemo(() => {
    if (!rows) return [];
    const q = norm(search.trim());
    const fv = norm(filterValue.trim());
    let out = rows;
    if (q) out = out.filter((r) => r.values.some((v) => v !== null && norm(v).includes(q)));
    if (filterCol >= 0 && fv) out = out.filter((r) => norm(r.values[filterCol] ?? "").includes(fv));
    if (sortCol !== null) {
      out = [...out].sort((a, b) => {
        const c = compareCells(a.values[sortCol] ?? null, b.values[sortCol] ?? null);
        // Los vacíos quedan siempre al final.
        if ((a.values[sortCol] ?? null) === null || (b.values[sortCol] ?? null) === null) return c;
        return sortDir === "asc" ? c : -c;
      });
    }
    return out;
  }, [rows, search, filterCol, filterValue, sortCol, sortDir]);

  useEffect(() => setPage(1), [search, filterCol, filterValue, sortCol, sortDir, pageSize]);

  const toggleSort = (c: number) => {
    if (sortCol !== c) {
      setSortCol(c);
      setSortDir("asc");
    } else if (sortDir === "asc") setSortDir("desc");
    else setSortCol(null);
  };

  if (imp === undefined) return <LoadingRow label="Cargando importación…" />;
  if (imp === null) {
    return (
      <div className="gs-card">
        <EmptyState
          icon={SearchX}
          title="Importación no encontrada"
          description="El registro no existe, fue eliminado o no tiene permisos para verlo."
          action={
            <Button render={<Link href="/firmas" />} nativeButton={false}>
              <ArrowLeft /> Volver al historial
            </Button>
          }
        />
      </div>
    );
  }

  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const hasFilters = !!(search || (filterCol >= 0 && filterValue));

  return (
    <div className="space-y-5">
      <Link href="/firmas" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
        <ArrowLeft className="size-4" /> Volver al historial de importaciones
      </Link>

      {newerId && (
        <div role="status" className="flex flex-col gap-3 rounded-xl bg-[#f7ecd9] px-4 py-3 text-sm text-[#6d4b12] sm:flex-row sm:items-center sm:justify-between">
          <span className="flex items-center gap-2">
            <History className="size-4 shrink-0" /> Está viendo una versión anterior. El registro se actualizó desde Google Drive.
          </span>
          <Button size="sm" render={<Link href={`/firmas/${newerId}`} />} nativeButton={false}>
            Ver versión vigente
          </Button>
        </div>
      )}

      <section className="gs-card p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap gap-2">
              <Pill>Hoja “{imp.sheet_name}”</Pill>
              {imp.source_id && !newerId && (
                <Pill className="bg-[#e8f0e5] text-success">
                  <RefreshCw className="mr-1.5 size-3" /> Sincronizado con Google Drive · se actualiza automáticamente
                </Pill>
              )}
            </div>
            <h2 className="mt-3 flex items-center gap-2 font-serif text-[28px] leading-tight font-semibold break-all text-heading sm:text-[32px]">
              <FileSpreadsheet className="size-7 shrink-0 text-primary" />
              {imp.file_name}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {formatNumber(imp.row_count)} registros · {imp.headers.length} columnas · encabezados en la fila {imp.header_row} · importado el{" "}
              {formatDateTime(imp.created_at)} por {imp.imported_by_name || "—"}
            </p>
          </div>
          <Button
            variant="outline"
            onClick={async () => {
              try {
                await downloadOriginalExcel(repo, imp);
                notifyDataChanged();
              } catch (e) {
                toast.error(errorMessage(e));
              }
            }}
          >
            <Download /> Descargar Excel original
          </Button>
        </div>
      </section>

      <section className="gs-card p-4 sm:p-5" aria-label="Búsqueda y filtros">
        <div className="grid gap-3 md:grid-cols-[1.4fr_1fr_1fr_auto]">
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            Buscar en todas las columnas
            <span className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
              <input className="gs-field pl-9" placeholder="Nombre, RUT, fecha…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </span>
          </label>
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            Filtrar por columna
            <select className="gs-field" value={filterCol} onChange={(e) => setFilterCol(Number(e.target.value))}>
              <option value={-1}>Sin filtro</option>
              {imp.headers.map((h, i) => (
                <option key={i} value={i}>{h}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            Valor que contiene
            <span className="relative">
              <Filter className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
              <input
                className="gs-field pl-9"
                placeholder={filterCol >= 0 ? `Valor de “${imp.headers[filterCol]}”` : "Elija una columna"}
                disabled={filterCol < 0}
                value={filterValue}
                onChange={(e) => setFilterValue(e.target.value)}
              />
            </span>
          </label>
          <div className="flex items-end">
            {(hasFilters || sortCol !== null) && (
              <Button
                variant="ghost"
                className="h-10"
                onClick={() => {
                  setSearch("");
                  setFilterCol(-1);
                  setFilterValue("");
                  setSortCol(null);
                }}
              >
                <RotateCcw /> Limpiar
              </Button>
            )}
          </div>
        </div>
      </section>

      <section className="gs-card overflow-hidden">
        {!rows ? (
          <LoadingRow label={`Cargando registros… ${loaded ? formatNumber(loaded) : ""}`} />
        ) : filtered.length === 0 ? (
          <EmptyState icon={SearchX} title="Sin resultados" description={rows.length === 0 ? "Esta importación no contiene registros." : "Ningún registro coincide con la búsqueda o el filtro."} />
        ) : (
          <>
            <div className="max-h-[70dvh] overflow-auto">
              <table className="gs-table w-max min-w-full">
                <thead className="sticky top-0 z-10">
                  <tr>
                    {imp.headers.map((h, i) => (
                      <th key={i} aria-sort={sortCol === i ? (sortDir === "asc" ? "ascending" : "descending") : undefined}>
                        <button type="button" onClick={() => toggleSort(i)} className="inline-flex items-center gap-1.5 uppercase hover:text-foreground" title="Ordenar por esta columna">
                          {h}
                          {sortCol === i ? (
                            sortDir === "asc" ? <ArrowUp className="size-3.5" /> : <ArrowDown className="size-3.5" />
                          ) : (
                            <ArrowUpDown className="size-3.5 opacity-40" />
                          )}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((r) => (
                    <tr key={r.row_index}>
                      {imp.headers.map((h, c) => {
                        const value = r.values[c] ?? null;
                        const url = r.links?.[c];
                        return (
                          <td key={c} className="max-w-[360px] truncate" title={url ? undefined : value ?? ""}>
                            {url ? (
                              <LinkCell
                                value={value}
                                url={url}
                                onOpen={(u) =>
                                  opener.open(u, `${h} ${value ?? ""}`.trim(), `Fila ${r.excel_row ?? r.row_index + 1} · ${imp.file_name}`)
                                }
                              />
                            ) : (
                              value ?? ""
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col items-center justify-between border-t sm:flex-row">
              {hasFilters && (
                <p className="px-4 pt-3 text-xs text-muted-foreground sm:pt-0">
                  {formatNumber(filtered.length)} de {formatNumber(rows.length)} registros coinciden
                </p>
              )}
              <div className="sm:ml-auto">
                <Pagination page={page} pageSize={pageSize} total={filtered.length} onPage={setPage} onPageSize={setPageSize} sizes={[25, 50, 100, 250]} />
              </div>
            </div>
          </>
        )}
      </section>
      <LinkedDocumentViewer doc={opener.doc} onClose={opener.close} />
    </div>
  );
}
