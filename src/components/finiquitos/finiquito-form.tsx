"use client";

import { useEffect, useRef, useState } from "react";
import { FileUp, Info, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { errorMessage } from "@/components/common";
import { useApp } from "@/components/providers/app-provider";
import { formatBytes, MAX_DOCUMENT_BYTES, validateDocumentFile } from "@/lib/files";
import { formatRut, normalizeRut, validateRut } from "@/lib/rut";
import type { Finiquito } from "@/lib/data/types";
import { cn } from "@/lib/utils";

type Errors = Partial<Record<"name" | "rut" | "file", string>>;

function validateName(v: string): string | undefined {
  const t = v.trim().replace(/\s+/g, " ");
  if (t.length < 3) return "Ingrese el nombre completo del trabajador.";
  if (t.length > 150) return "El nombre no puede superar 150 caracteres.";
  if (!/^[\p{L}][\p{L}\s'.-]*$/u.test(t)) return "El nombre solo puede contener letras, espacios, apóstrofes y guiones.";
  return undefined;
}

/** Formulario para registrar un finiquito nuevo o editar los datos de uno existente. */
export function FiniquitoFormDialog({
  open, onOpenChange, editing, onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing?: Finiquito | null;
  onSaved: () => void;
}) {
  const { repo } = useApp();
  const [name, setName] = useState("");
  const [rut, setRut] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [existing, setExisting] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const isEdit = !!editing;

  useEffect(() => {
    if (!open) return;
    setName(editing?.worker_name ?? "");
    setRut(editing ? formatRut(editing.worker_rut) : "");
    setFile(null);
    setErrors({});
    setExisting(null);
  }, [open, editing]);

  // Aviso no bloqueante si el RUT ya tiene finiquitos registrados.
  useEffect(() => {
    if (!open || isEdit || !validateRut(rut)) {
      setExisting(null);
      return;
    }
    let active = true;
    repo
      .listFiniquitos({ rut: normalizeRut(rut), sort: "desc", page: 1, pageSize: 1 })
      .then((r) => active && setExisting(r.total))
      .catch(() => active && setExisting(null));
    return () => {
      active = false;
    };
  }, [rut, open, isEdit, repo]);

  const pickFile = async (f: File | undefined | null) => {
    if (!f) return;
    const v = await validateDocumentFile(f);
    if (!v.ok) {
      setFile(null);
      setErrors((e) => ({ ...e, file: v.error }));
      return;
    }
    setFile(f);
    setErrors((e) => ({ ...e, file: undefined }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: Errors = {
      name: validateName(name),
      rut: !rut.trim() ? "Ingrese el RUT del trabajador." : !validateRut(rut) ? "RUT inválido. Revise el número y el dígito verificador (ej: 12.345.678-5)." : undefined,
      file: !isEdit && !file ? "Adjunte el finiquito escaneado (PDF, JPG, JPEG o PNG)." : undefined,
    };
    let validated: Awaited<ReturnType<typeof validateDocumentFile>> | null = null;
    if (!isEdit && file) {
      validated = await validateDocumentFile(file);
      if (!validated.ok) next.file = validated.error;
    }
    setErrors(next);
    if (next.name || next.rut || next.file) return;

    setSaving(true);
    try {
      const worker_name = name.trim().replace(/\s+/g, " ");
      const worker_rut = normalizeRut(rut);
      if (isEdit && editing) {
        await repo.updateFiniquito(editing.id, { worker_name, worker_rut });
        toast.success("Datos del finiquito actualizados");
      } else if (file && validated?.ok) {
        await repo.createFiniquito({ worker_name, worker_rut, file, mime: validated.mime, ext: validated.ext });
        toast.success("Finiquito registrado", { description: `${worker_name} · ${formatRut(worker_rut)}` });
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="max-h-[94dvh] overflow-y-auto bg-card p-5 sm:max-w-lg sm:p-6">
        <form onSubmit={submit} noValidate className="grid gap-5">
          <DialogHeader>
            <DialogTitle className="font-serif text-[28px] font-semibold text-heading">
              {isEdit ? "Editar datos del finiquito" : "Registrar finiquito"}
            </DialogTitle>
            <DialogDescription>
              {isEdit
                ? "Corrija el nombre o RUT del trabajador. El documento respaldado no se modifica."
                : "Ingrese los datos del trabajador y adjunte el finiquito escaneado."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-1.5">
            <Label htmlFor="fq-name">Nombre completo del trabajador</Label>
            <input
              id="fq-name"
              className="gs-field"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="off"
              maxLength={150}
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? "fq-name-err" : undefined}
              placeholder="Ej: María José Pérez Soto"
            />
            {errors.name && <p id="fq-name-err" className="text-xs text-destructive">{errors.name}</p>}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="fq-rut">RUT del trabajador</Label>
            <input
              id="fq-rut"
              className="gs-field"
              value={rut}
              onChange={(e) => setRut(e.target.value.replace(/[^0-9kK.\-]/g, "").slice(0, 12))}
              onBlur={() => rut && validateRut(rut) && setRut(formatRut(rut))}
              inputMode="text"
              autoComplete="off"
              aria-invalid={!!errors.rut}
              aria-describedby={errors.rut ? "fq-rut-err" : undefined}
              placeholder="12.345.678-5"
            />
            {errors.rut && <p id="fq-rut-err" className="text-xs text-destructive">{errors.rut}</p>}
            {!errors.rut && existing !== null && existing > 0 && (
              <p className="flex items-center gap-1.5 text-xs text-warning">
                <Info className="size-3.5" /> Este RUT ya tiene {existing} finiquito(s) registrado(s).
              </p>
            )}
          </div>

          {!isEdit && (
            <div className="grid gap-1.5">
              <Label htmlFor="fq-file">Finiquito escaneado</Label>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  pickFile(e.dataTransfer.files?.[0]);
                }}
                className={cn(
                  "flex flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition",
                  dragOver ? "border-primary bg-secondary/60" : "border-input bg-white/60",
                  errors.file && "border-destructive/60",
                )}
              >
                {file ? (
                  <div className="flex w-full items-center gap-3 text-left">
                    <FileUp className="size-6 shrink-0 text-primary" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{file.name}</p>
                      <p className="text-xs text-muted-foreground">{formatBytes(file.size)}</p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Quitar archivo"
                      onClick={() => {
                        setFile(null);
                        if (inputRef.current) inputRef.current.value = "";
                      }}
                    >
                      <X />
                    </Button>
                  </div>
                ) : (
                  <>
                    <FileUp className="size-7 text-primary" strokeWidth={1.5} />
                    <p className="text-sm">
                      Arrastre el archivo aquí o{" "}
                      <button type="button" className="font-medium text-primary underline-offset-2 hover:underline" onClick={() => inputRef.current?.click()}>
                        selecciónelo desde su equipo
                      </button>
                    </p>
                    <p className="text-xs text-muted-foreground">PDF, JPG, JPEG o PNG · máximo {formatBytes(MAX_DOCUMENT_BYTES)}</p>
                  </>
                )}
                <input
                  ref={inputRef}
                  id="fq-file"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  className="sr-only"
                  onChange={(e) => pickFile(e.target.files?.[0])}
                />
              </div>
              {errors.file && <p className="text-xs text-destructive">{errors.file}</p>}
            </div>
          )}

          <DialogFooter className="-mx-5 -mb-5 bg-[#f4efe9] sm:-mx-6 sm:-mb-6">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="animate-spin" />}
              {isEdit ? "Guardar cambios" : saving ? "Guardando…" : "Registrar finiquito"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
