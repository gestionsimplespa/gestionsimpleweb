"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ExternalLink, FileImage, Link2, Mail, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";
import { cn } from "@/lib/utils";

/** Extrae el ID de un archivo de Google Drive desde los formatos de enlace habituales. */
export function driveFileId(url: string): string | null {
  try {
    const u = new URL(url);
    if (!/(^|\.)drive\.google\.com$|(^|\.)docs\.google\.com$/.test(u.hostname)) return null;
    const m = u.pathname.match(/\/(?:file|document|spreadsheets|presentation)\/d\/([A-Za-z0-9_-]{10,})/);
    if (m) return m[1];
    const id = u.searchParams.get("id");
    return id && /^[A-Za-z0-9_-]{10,}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export type LinkedDoc = { url: string; label: string; context: string; importId: string };

/** Celda con hipervínculo: Drive se abre en el visor interno; el resto en una pestaña nueva. */
export function LinkCell({
  value, url, onOpen, className,
}: { value: string | null; url: string; onOpen: (url: string) => void; className?: string }) {
  const isMail = url.toLowerCase().startsWith("mailto:");
  const isDrive = driveFileId(url) !== null;
  const text = value ?? (isDrive ? "Ver documento" : "Abrir vínculo");
  const Icon = isMail ? Mail : isDrive ? FileImage : Link2;
  if (isMail || url.toLowerCase().startsWith("tel:")) {
    return (
      <a href={url} className={cn("inline-flex items-center gap-1.5 text-primary underline-offset-2 hover:underline", className)}>
        <Icon className="size-3.5 shrink-0" />
        <span className="truncate">{text}</span>
      </a>
    );
  }
  return (
    <button
      type="button"
      onClick={() => onOpen(url)}
      title={isDrive ? "Ver documento vinculado" : url}
      className={cn(
        "-mx-1.5 inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-left font-medium whitespace-nowrap text-primary underline-offset-2 hover:bg-secondary hover:underline",
        !value && "italic",
        className,
      )}
    >
      <Icon className="size-3.5 shrink-0" />
      <span>{text}</span>
    </button>
  );
}

export function LinkedDocumentViewer({ doc, onClose }: { doc: LinkedDoc | null; onClose: () => void }) {
  const { repo, notifyDataChanged } = useApp();
  const [loaded, setLoaded] = useState(false);
  const id = doc ? driveFileId(doc.url) : null;

  useEffect(() => {
    if (!doc || !id) return;
    setLoaded(false);
    repo
      .logEvent("visualizar", "registro_firmas", doc.importId, `Documento vinculado: ${doc.label} (${doc.context})`)
      .then(notifyDataChanged);
  }, [doc, id, repo, notifyDataChanged]);

  return (
    <Dialog open={!!doc && !!id} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex h-[100dvh] max-h-[100dvh] w-screen max-w-none flex-col gap-0 overflow-hidden rounded-none bg-card p-0 sm:h-[92dvh] sm:w-[94vw] sm:max-w-5xl sm:rounded-2xl"
      >
        {doc && id && (
          <>
            <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3 sm:px-5">
              <Button variant="ghost" size="sm" onClick={onClose} className="text-primary">
                <ArrowLeft /> Volver a los registros
              </Button>
              <div className="min-w-0 flex-1">
                <DialogTitle className="truncate font-serif text-xl font-semibold text-heading sm:text-2xl">{doc.label}</DialogTitle>
                <DialogDescription className="truncate text-xs">{doc.context} · documento vinculado en Google Drive</DialogDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  render={<a href={doc.url} target="_blank" rel="noopener noreferrer" />}
                  nativeButton={false}
                >
                  <ExternalLink /> Abrir en Google Drive
                </Button>
                <Button variant="outline" size="icon" onClick={onClose} aria-label="Cerrar vista previa">
                  <X />
                </Button>
              </div>
            </div>
            <div className="relative min-h-0 flex-1 bg-[#e6e0d9]">
              {!loaded && (
                <p className="absolute inset-x-0 top-6 text-center text-sm text-muted-foreground">Cargando documento desde Google Drive…</p>
              )}
              <iframe
                key={id}
                src={`https://drive.google.com/file/d/${id}/preview`}
                title={`Documento vinculado: ${doc.label}`}
                className="relative size-full border-0"
                allow="autoplay"
                referrerPolicy="no-referrer"
                sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
                onLoad={() => setLoaded(true)}
              />
            </div>
            <p className="border-t bg-[#f4efe9] px-5 py-2 text-xs text-muted-foreground">
              El archivo se muestra directamente desde Google Drive. Si no aparece, no está compartido con “cualquier persona con el
              vínculo” o requiere iniciar sesión en Google con una cuenta que tenga acceso; use “Abrir en Google Drive”.
            </p>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Abre un vínculo: Drive en el visor interno, otros http(s) en pestaña nueva sin referer. */
export function useLinkOpener(importId: string) {
  const [doc, setDoc] = useState<LinkedDoc | null>(null);
  const open = (url: string, label: string, context: string) => {
    if (driveFileId(url)) setDoc({ url, label, context, importId });
    else window.open(url, "_blank", "noopener,noreferrer");
  };
  return { doc, open, close: () => setDoc(null) };
}
