"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Eye, FileText, FileUp, ImageIcon, Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ConfirmDialog, Pill, errorMessage } from "@/components/common";
import { useApp } from "@/components/providers/app-provider";
import { downloadBlob, formatBytes, MAX_DOCUMENT_BYTES } from "@/lib/files";
import { formatDateTime } from "@/lib/format";
import { categoryLabel, DOC_CATEGORIES } from "@/lib/tramites/estados";
import { TRAMITE_ACCEPT, validateTramiteFile } from "@/lib/tramites/files";
import type { DocCategory, Tramite, TramiteDocument } from "@/lib/tramites/types";
import { useTramites } from "./use-tramites";

function suggestedCategory(t: Tramite): DocCategory {
  if (t.status === 3) return "borrador";
  if (t.status === 4) return "aprobacion";
  if (t.status >= 6 && t.status <= 7) return "comprobante";
  if (t.status >= 10 && t.status <= 12) return "comprobante";
  if (t.status >= 13) return "notaria";
  return "antecedente";
}

function UploadDialog({ open, onOpenChange, tramite, onSaved }: {
  open: boolean; onOpenChange: (o: boolean) => void; tramite: Tramite; onSaved: () => void;
}) {
  const repo = useTramites();
  const [category, setCategory] = useState<DocCategory>("antecedente");
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setCategory(suggestedCategory(tramite));
    setNote("");
    setFile(null);
    setError(null);
  }, [open, tramite]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return setError("Seleccione un archivo.");
    const v = await validateTramiteFile(file);
    if (!v.ok) return setError(v.error);
    setSaving(true);
    setError(null);
    try {
      await repo.addDocument({ tramite_id: tramite.id, category, note: note.trim(), file, mime: v.mime, ext: v.ext });
      toast.success("Documento agregado");
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog disablePointerDismissal open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="bg-card p-5 sm:max-w-lg sm:p-6">
        <form onSubmit={submit} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle className="font-serif text-[26px] font-semibold text-heading">Agregar documento</DialogTitle>
            <DialogDescription>Se guarda en almacenamiento privado y no se puede modificar después.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="dc-cat">Tipo</Label>
            <select id="dc-cat" className="gs-field" value={category} onChange={(e) => setCategory(e.target.value as DocCategory)}>
              {DOC_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}{c.hint ? ` — ${c.hint}` : ""}</option>)}
            </select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="dc-file">Archivo</Label>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex items-center gap-3 rounded-xl border-2 border-dashed border-input bg-white/60 px-4 py-4 text-left text-sm hover:bg-muted"
            >
              <FileUp className="size-6 shrink-0 text-primary" />
              {file ? (
                <span className="min-w-0"><span className="block truncate font-medium">{file.name}</span><span className="text-xs text-muted-foreground">{formatBytes(file.size)}</span></span>
              ) : (
                <span>Seleccionar archivo<span className="block text-xs text-muted-foreground">PDF, JPG, PNG o Word (.docx) · máximo {formatBytes(MAX_DOCUMENT_BYTES)}</span></span>
              )}
            </button>
            <input ref={inputRef} id="dc-file" type="file" accept={TRAMITE_ACCEPT} className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="dc-note">Descripción (opcional)</Label>
            <input id="dc-note" className="gs-field" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej: Borrador v2 con observaciones del cliente" />
          </div>
          {error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
          <DialogFooter className="-mx-5 -mb-5 bg-[#f4efe9] sm:-mx-6 sm:-mb-6">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancelar</Button>
            <Button type="submit" disabled={saving}>{saving && <Loader2 className="animate-spin" />}Subir documento</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DocumentsCard({ tramite, documents, onChanged }: { tramite: Tramite; documents: TramiteDocument[]; onChanged: () => void }) {
  const repo = useTramites();
  const { user } = useApp();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState<TramiteDocument | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const fetchBlob = async (d: TramiteDocument) => {
    setBusy(d.id);
    try {
      return new Blob([await repo.getDocumentFile(d)], { type: d.file_mime });
    } catch (e) {
      toast.error(errorMessage(e));
      return null;
    } finally {
      setBusy(null);
    }
  };

  const view = async (d: TramiteDocument) => {
    const w = window.open("", "_blank");
    const blob = await fetchBlob(d);
    if (!blob) return w?.close();
    const url = URL.createObjectURL(blob);
    if (w) w.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const download = async (d: TramiteDocument) => {
    const blob = await fetchBlob(d);
    if (blob) downloadBlob(blob, d.file_name);
  };

  return (
    <section className="gs-card p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-serif text-2xl font-semibold text-heading">Documentos</h3>
          <p className="text-sm text-muted-foreground">Borradores, aprobaciones, comprobantes y documentos de notaría.</p>
        </div>
        <Button variant="outline" onClick={() => setOpen(true)}><Upload /> Agregar documento</Button>
      </div>
      {documents.length === 0 ? (
        <p className="rounded-lg bg-muted/60 px-4 py-6 text-center text-sm text-muted-foreground">Aún no hay documentos en este trámite.</p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {documents.map((d) => (
            <li key={d.id} className="flex flex-col gap-2 p-3.5 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                {d.file_mime.startsWith("image/") ? <ImageIcon className="mt-0.5 size-5 shrink-0 text-primary" /> : <FileText className="mt-0.5 size-5 shrink-0 text-primary" />}
                <div className="min-w-0">
                  <p className="truncate font-medium" title={d.file_name}>{d.file_name}</p>
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <Pill className="px-2 py-0.5">{categoryLabel(d.category)}</Pill>
                    {formatBytes(d.file_size)} · {d.uploaded_by_name} · {formatDateTime(d.created_at)}
                  </p>
                  {d.note && <p className="mt-1 text-sm">{d.note}</p>}
                </div>
              </div>
              <div className="flex gap-1">
                {d.file_mime !== "application/vnd.openxmlformats-officedocument.wordprocessingml.document" && (
                  <Button variant="outline" size="sm" disabled={busy === d.id} onClick={() => view(d)}><Eye /> Ver</Button>
                )}
                <Button variant="ghost" size="icon-sm" disabled={busy === d.id} aria-label={`Descargar ${d.file_name}`} onClick={() => download(d)}>
                  {busy === d.id ? <Loader2 className="animate-spin" /> : <Download />}
                </Button>
                {user.role === "admin" && (
                  <Button variant="ghost" size="icon-sm" aria-label={`Eliminar ${d.file_name}`} onClick={() => setDeleting(d)}><Trash2 /></Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <UploadDialog open={open} onOpenChange={setOpen} tramite={tramite} onSaved={onChanged} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Eliminar documento"
        destructive
        confirmLabel="Eliminar definitivamente"
        description={deleting && <>Se eliminará <strong>{deleting.file_name}</strong>. Los protocolos exigen conservar ciertos registros: elimine solo documentos cargados por error. Quedará en el historial.</>}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await repo.deleteDocument(deleting);
            toast.success("Documento eliminado");
            onChanged();
          } catch (e) {
            toast.error(errorMessage(e));
          }
        }}
      />
    </section>
  );
}
