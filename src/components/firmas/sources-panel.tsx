"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, CloudDownload, ExternalLink, Loader2, RefreshCw, Table2, Unplug } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Pill, errorMessage } from "@/components/common";
import { useApp } from "@/components/providers/app-provider";
import { formatDateTime, formatNumber, relativeTime } from "@/lib/format";
import { syncSource } from "@/lib/sync";
import type { SignatureImport, SignatureSource } from "@/lib/data/types";

export function SourcesPanel({ onConnect }: { onConnect: () => void }) {
  const { repo, user, dataVersion, notifyDataChanged } = useApp();
  const [sources, setSources] = useState<SignatureSource[] | null>(null);
  const [current, setCurrent] = useState<Record<string, SignatureImport>>({});
  const [syncing, setSyncing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<SignatureSource | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await repo.listSources();
        const imports = await Promise.all(list.map((s) => (s.current_import_id ? repo.getImport(s.current_import_id) : null)));
        if (!active) return;
        setSources(list);
        setCurrent(Object.fromEntries(imports.filter(Boolean).map((i) => [i!.id, i!])));
        setFailed(null);
      } catch (e) {
        if (!active) return;
        setSources([]);
        setFailed(errorMessage(e));
      }
    })();
    return () => {
      active = false;
    };
  }, [repo, dataVersion]);

  const syncNow = async (s: SignatureSource) => {
    setSyncing(s.id);
    try {
      const imp = await syncSource(repo, s);
      if (imp) toast.success("Registro actualizado", { description: `Nueva versión con ${formatNumber(imp.row_count)} registros.` });
      else toast.info("Sin cambios", { description: "El archivo de Drive no tiene cambios desde la última versión." });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSyncing(null);
      notifyDataChanged();
    }
  };

  if (!sources) return null;

  if (failed) {
    return (
      <p className="flex items-start gap-2 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {failed}
      </p>
    );
  }

  if (sources.length === 0) {
    return (
      <section className="gs-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
          <RefreshCw className="size-6" strokeWidth={1.6} />
        </span>
        <div className="flex-1">
          <h3 className="font-serif text-[22px] leading-tight font-semibold text-heading">Actualización automática desde Google Drive</h3>
          <p className="text-sm text-muted-foreground">
            Conecte el Excel del registro de firmas que mantiene en Drive y GESIMPLE lo mantendrá actualizado sin volver a cargarlo.
          </p>
        </div>
        <Button variant="outline" size="lg" onClick={onConnect}>
          <CloudDownload /> Conectar archivo de Drive
        </Button>
      </section>
    );
  }

  return (
    <section className="space-y-3" aria-label="Archivos de Drive conectados">
      {sources.map((s) => {
        const imp = s.current_import_id ? current[s.current_import_id] : undefined;
        const canManage = user.role === "admin" || s.created_by === user.id;
        return (
          <article key={s.id} className="gs-card p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Pill>
                    <RefreshCw className="mr-1.5 size-3" /> Sincronización automática · cada 5 min
                  </Pill>
                  {s.last_error ? (
                    <Pill className="bg-destructive/10 text-destructive">
                      <AlertTriangle className="mr-1.5 size-3" /> Error en la última revisión
                    </Pill>
                  ) : (
                    s.last_checked_at && (
                      <Pill className="bg-[#e8f0e5] text-success">
                        <CheckCircle2 className="mr-1.5 size-3" /> Al día
                      </Pill>
                    )
                  )}
                </div>
                <h3 className="mt-3 truncate font-serif text-[24px] leading-tight font-semibold text-heading">{s.name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Hoja “{s.sheet_name}” · encabezados en la fila {s.header_row}
                  {imp ? ` · ${formatNumber(imp.row_count)} registros en la versión vigente` : ""}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Última revisión: {s.last_checked_at ? `${relativeTime(s.last_checked_at)} (${formatDateTime(s.last_checked_at)})` : "pendiente"}
                  {" · "}Último cambio detectado: {s.last_synced_at ? formatDateTime(s.last_synced_at) : "—"}
                </p>
                {s.last_error && <p className="mt-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{s.last_error}</p>}
              </div>
              <div className="flex flex-wrap gap-2 lg:justify-end">
                {s.current_import_id && (
                  <Button render={<Link href={`/firmas/${s.current_import_id}`} />} nativeButton={false}>
                    <Table2 /> Ver registros actuales
                  </Button>
                )}
                <Button variant="outline" onClick={() => syncNow(s)} disabled={syncing === s.id}>
                  {syncing === s.id ? <Loader2 className="animate-spin" /> : <RefreshCw />}
                  Sincronizar ahora
                </Button>
                <Button
                  variant="ghost"
                  render={<a href={s.source_url} target="_blank" rel="noopener noreferrer" />}
                  nativeButton={false}
                  title="Abrir el archivo en Google Drive"
                >
                  <ExternalLink /> Abrir en Drive
                </Button>
                {canManage && (
                  <Button variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setRemoving(s)}>
                    <Unplug /> Desconectar
                  </Button>
                )}
              </div>
            </div>
          </article>
        );
      })}
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Desconectar archivo de Drive"
        confirmLabel="Desconectar"
        destructive
        description={
          removing && (
            <>
              GESIMPLE dejará de revisar <strong>{removing.name}</strong>. Las versiones ya importadas se conservan en el historial y
              el archivo en Google Drive no se modifica.
            </>
          )
        }
        onConfirm={async () => {
          if (!removing) return;
          try {
            await repo.deleteSource(removing);
            toast.success("Archivo de Drive desconectado");
            notifyDataChanged();
          } catch (e) {
            toast.error(errorMessage(e));
          }
        }}
      />
    </section>
  );
}
