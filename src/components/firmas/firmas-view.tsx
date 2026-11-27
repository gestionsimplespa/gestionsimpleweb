"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, FileSpreadsheet, History, RefreshCw, Table2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, EmptyState, LoadingRow, errorMessage } from "@/components/common";
import { useApp } from "@/components/providers/app-provider";
import { downloadBlob, formatBytes } from "@/lib/files";
import { formatDateTime, formatNumber } from "@/lib/format";
import type { SignatureImport } from "@/lib/data/types";
import { ImportWizard } from "./import-wizard";
import { SourcesPanel } from "./sources-panel";

export async function downloadOriginalExcel(repo: ReturnType<typeof useApp>["repo"], imp: SignatureImport) {
  const blob = await repo.getImportFile(imp);
  downloadBlob(blob, imp.file_name);
  await repo.logEvent("descargar", "registro_firmas", imp.id, `Excel original ${imp.file_name}`);
}

export function FirmasView() {
  const { repo, user, dataVersion, notifyDataChanged } = useApp();
  const router = useRouter();
  const params = useSearchParams();
  const [imports, setImports] = useState<SignatureImport[] | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardOrigin, setWizardOrigin] = useState<"file" | "drive">("file");
  const openWizard = (origin: "file" | "drive") => {
    setWizardOrigin(origin);
    setWizardOpen(true);
  };
  const [deleting, setDeleting] = useState<SignatureImport | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (params.get("importar") === "1") {
      setWizardOpen(true);
      router.replace("/firmas", { scroll: false });
    }
  }, [params, router]);

  useEffect(() => {
    let active = true;
    repo
      .listImports()
      .then((r) => active && setImports(r))
      .catch((e) => {
        if (!active) return;
        setImports([]);
        toast.error(errorMessage(e));
      });
    return () => {
      active = false;
    };
  }, [repo, reload, dataVersion]);

  const refresh = useCallback(() => {
    setReload((r) => r + 1);
    notifyDataChanged();
  }, [notifyDataChanged]);

  const canManage = (i: SignatureImport) => user.role === "admin" || i.imported_by === user.id;

  const onDownload = async (imp: SignatureImport) => {
    try {
      await downloadOriginalExcel(repo, imp);
      notifyDataChanged();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-serif text-[30px] leading-tight font-semibold text-heading sm:text-[34px]">Importaciones de registro de firmas</h2>
          <p className="text-[15px] text-muted-foreground">
            Importe archivos Excel con cualquier estructura de columnas y consulte sus registros.
          </p>
        </div>
        <Button size="lg" onClick={() => openWizard("file")}>
          <Upload /> Importar Excel
        </Button>
      </div>

      <SourcesPanel onConnect={() => openWizard("drive")} />

      <section className="gs-card overflow-hidden" aria-labelledby="hist-title">
        <div className="flex items-center gap-2 border-b px-5 py-4">
          <History className="size-5 text-primary" />
          <h3 id="hist-title" className="font-serif text-[22px] leading-none font-semibold text-heading">Historial de importaciones</h3>
        </div>
        {!imports ? (
          <LoadingRow label="Cargando historial…" />
        ) : imports.length === 0 ? (
          <EmptyState
            icon={FileSpreadsheet}
            title="Aún no hay importaciones"
            description="Importe su primer archivo Excel de registro de firmas. Podrá elegir la hoja y revisar los datos antes de guardarlos."
            action={
              <Button size="lg" onClick={() => openWizard("file")}>
                <Upload /> Importar Excel
              </Button>
            }
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="gs-table w-full">
                <thead>
                  <tr>
                    <th>Archivo</th>
                    <th>Hoja importada</th>
                    <th className="text-right">Registros</th>
                    <th>Fecha de importación</th>
                    <th>Usuario</th>
                    <th className="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {imports.map((i) => (
                    <tr key={i.id}>
                      <td className="max-w-[280px]">
                        <span className="flex items-center gap-2">
                          <FileSpreadsheet className="size-4 shrink-0 text-primary" />
                          <span className="truncate font-medium" title={i.file_name}>{i.file_name}</span>
                        </span>
                        <span className="flex items-center gap-2 text-xs text-muted-foreground">
                          {formatBytes(i.file_size)} · {i.headers.length} columnas
                          {i.source_id && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 font-medium text-secondary-foreground">
                              <RefreshCw className="size-3" /> Drive
                            </span>
                          )}
                        </span>
                      </td>
                      <td>{i.sheet_name}</td>
                      <td className="text-right tabular-nums">{formatNumber(i.row_count)}</td>
                      <td className="whitespace-nowrap text-muted-foreground">{formatDateTime(i.created_at)}</td>
                      <td>{i.imported_by_name || "—"}</td>
                      <td>
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="outline" size="sm" render={<Link href={`/firmas/${i.id}`} />} nativeButton={false}>
                            <Table2 /> Ver registros
                          </Button>
                          <Button variant="ghost" size="icon-sm" onClick={() => onDownload(i)} title="Descargar Excel original" aria-label={`Descargar Excel original ${i.file_name}`}>
                            <Download />
                          </Button>
                          {canManage(i) && (
                            <Button variant="ghost" size="icon-sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setDeleting(i)} title="Eliminar importación" aria-label={`Eliminar importación ${i.file_name}`}>
                              <Trash2 />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y md:hidden">
              {imports.map((i) => (
                <li key={i.id} className="space-y-2 p-4">
                  <p className="flex items-center gap-2 font-medium">
                    <FileSpreadsheet className="size-4 shrink-0 text-primary" />
                    <span className="truncate">{i.file_name}</span>
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Hoja “{i.sheet_name}” · {formatNumber(i.row_count)} registros
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(i.created_at)} · {i.imported_by_name || "—"}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" render={<Link href={`/firmas/${i.id}`} />} nativeButton={false}>
                      <Table2 /> Ver registros
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => onDownload(i)}>
                      <Download /> Excel original
                    </Button>
                    {canManage(i) && (
                      <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setDeleting(i)}>
                        <Trash2 /> Eliminar
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <ImportWizard
        defaultOrigin={wizardOrigin}
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        onImported={(imp) => {
          refresh();
          router.push(`/firmas/${imp.id}`);
        }}
      />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Eliminar importación"
        destructive
        confirmLabel="Eliminar definitivamente"
        description={
          deleting && (
            <>
              Se eliminarán los <strong>{formatNumber(deleting.row_count)}</strong> registros importados desde{" "}
              <strong>{deleting.file_name}</strong> y el respaldo del archivo original. Esta acción no se puede deshacer.
            </>
          )
        }
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await repo.deleteImport(deleting);
            toast.success("Importación eliminada");
            refresh();
          } catch (e) {
            toast.error(errorMessage(e));
          }
        }}
      />
    </div>
  );
}
