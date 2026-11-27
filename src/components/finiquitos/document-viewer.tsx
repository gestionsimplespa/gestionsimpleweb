"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Download, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/components/common";
import { useApp } from "@/components/providers/app-provider";
import { downloadBlob, formatBytes } from "@/lib/files";
import { formatDateTime } from "@/lib/format";
import { formatRut } from "@/lib/rut";
import type { Finiquito } from "@/lib/data/types";
import { ImageViewer, PdfViewer } from "./pdf-viewer";

export async function downloadFiniquito(repo: ReturnType<typeof useApp>["repo"], f: Finiquito, blob?: Blob) {
  const file = blob ?? (await repo.getFiniquitoFile(f));
  downloadBlob(file, f.file_name);
  await repo.logEvent("descargar", "finiquito", f.id, `Finiquito de ${f.worker_name} (${f.file_name})`);
}

export function DocumentViewer({ finiquito, onClose }: { finiquito: Finiquito | null; onClose: () => void }) {
  const { repo, notifyDataChanged } = useApp();
  const [blob, setBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!finiquito) return;
    let active = true;
    setBlob(null);
    setError(null);
    repo
      .getFiniquitoFile(finiquito)
      .then((b) => {
        if (!active) return;
        setBlob(b);
        repo
          .logEvent("visualizar", "finiquito", finiquito.id, `Finiquito de ${finiquito.worker_name} (${finiquito.file_name})`)
          .then(notifyDataChanged);
      })
      .catch((e) => active && setError(errorMessage(e)));
    return () => {
      active = false;
    };
  }, [finiquito, repo, notifyDataChanged]);

  const onDownload = async () => {
    if (!finiquito) return;
    setDownloading(true);
    try {
      await downloadFiniquito(repo, finiquito, blob ?? undefined);
      notifyDataChanged();
      toast.success("Descarga iniciada");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog open={!!finiquito} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex h-[100dvh] max-h-[100dvh] w-screen max-w-none flex-col gap-0 overflow-hidden rounded-none bg-card p-0 sm:h-[92dvh] sm:w-[94vw] sm:max-w-6xl sm:rounded-2xl"
      >
        {finiquito && (
          <>
            <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3 sm:px-5">
              <Button variant="ghost" size="sm" onClick={onClose} className="text-primary">
                <ArrowLeft /> Volver al listado
              </Button>
              <div className="min-w-0 flex-1">
                <DialogTitle className="truncate font-serif text-xl font-semibold text-heading sm:text-2xl">
                  {finiquito.worker_name}
                </DialogTitle>
                <DialogDescription className="truncate text-xs">
                  RUT {formatRut(finiquito.worker_rut)} · {finiquito.file_name} · {formatBytes(finiquito.file_size)} · cargado el{" "}
                  {formatDateTime(finiquito.created_at)} por {finiquito.uploaded_by_name || "—"}
                </DialogDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button onClick={onDownload} disabled={downloading || !blob}>
                  {downloading ? <Loader2 className="animate-spin" /> : <Download />}
                  Descargar documento
                </Button>
                <Button variant="outline" size="icon" onClick={onClose} aria-label="Cerrar vista previa">
                  <X />
                </Button>
              </div>
            </div>
            <div className="min-h-0 flex-1">
              {error ? (
                <p className="p-10 text-center text-sm text-destructive">{error}</p>
              ) : !blob ? (
                <div className="flex h-full items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" /> Cargando documento…
                </div>
              ) : finiquito.file_mime === "application/pdf" ? (
                <PdfViewer blob={blob} />
              ) : (
                <ImageViewer blob={blob} alt={`Finiquito de ${finiquito.worker_name}`} />
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
