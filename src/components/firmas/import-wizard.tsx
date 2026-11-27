"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, CloudDownload, FileSpreadsheet, Link2, Loader2, OctagonAlert, RefreshCw, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Pagination, errorMessage } from "@/components/common";
import { useApp } from "@/components/providers/app-provider";
import { buildSheetPreview, readWorkbook, type ParsedWorkbook, type SheetPreview } from "@/lib/excel";
import { MAX_EXCEL_BYTES, formatBytes, validateExcelFile, type ExcelMime } from "@/lib/files";
import { formatNumber } from "@/lib/format";
import type { SignatureImport, SignatureSource } from "@/lib/data/types";
import { fetchDriveFile, parseDriveUrl, storeIfChanged } from "@/lib/sync";
import { cn } from "@/lib/utils";

type Loaded = {
  file: File;
  mime: ExcelMime;
  ext: string;
  parsed: ParsedWorkbook;
  /** Presente cuando el archivo viene de Google Drive y quedará sincronizado. */
  drive?: { fileId: string; url: string };
};

const PREVIEW_PAGE = 50;

export function ImportWizard({
  open, onOpenChange, onImported, defaultOrigin = "file",
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onImported: (imp: SignatureImport) => void;
  defaultOrigin?: "file" | "drive";
}) {
  const { repo, notifyDataChanged } = useApp();
  const [origin, setOrigin] = useState<"file" | "drive">(defaultOrigin);
  useEffect(() => {
    if (open) setOrigin(defaultOrigin);
  }, [open, defaultOrigin]);
  const [driveUrl, setDriveUrl] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [reading, setReading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [sheet, setSheet] = useState("");
  const [headerRow, setHeaderRow] = useState<number | undefined>(undefined);
  const [skipEmpty, setSkipEmpty] = useState(true);
  const [previewPage, setPreviewPage] = useState(1);
  const [progress, setProgress] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const reset = () => {
    setLoaded(null);
    setFileError(null);
    setSheet("");
    setHeaderRow(undefined);
    setSkipEmpty(true);
    setPreviewPage(1);
    setProgress(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const close = () => {
    if (progress !== null) return; // no se cierra mientras se guarda
    reset();
    onOpenChange(false);
  };

  const preview: SheetPreview | null = useMemo(
    () => (loaded && sheet ? buildSheetPreview(loaded.parsed.workbook, sheet, headerRow) : null),
    [loaded, sheet, headerRow],
  );

  const loadDrive = async () => {
    setFileError(null);
    const fileId = parseDriveUrl(driveUrl);
    if (!fileId) {
      setFileError("El enlace no parece un archivo de Google Drive o Google Sheets. Copie el enlace desde “Compartir → Copiar vínculo”.");
      return;
    }
    setReading(true);
    try {
      const drive = await fetchDriveFile(fileId);
      await pick(drive.file, { fileId, url: driveUrl.trim() });
    } catch (e) {
      setFileError(errorMessage(e));
      setReading(false);
    }
  };

  const pick = async (f: File | undefined | null, drive?: Loaded["drive"]) => {
    if (!f) return;
    setFileError(null);
    const v = await validateExcelFile(f);
    if (!v.ok) {
      setFileError(v.error);
      return;
    }
    setReading(true);
    try {
      const parsed = await readWorkbook(f);
      if (parsed.sheetNames.length === 0) throw new Error("El archivo no contiene hojas.");
      setLoaded({ file: f, mime: v.mime, ext: v.ext, parsed, drive });
      setSheet(parsed.sheetNames[0]);
      setHeaderRow(undefined);
      setPreviewPage(1);
    } catch (e) {
      setFileError(
        e instanceof Error && e.message.includes("password")
          ? "El archivo está protegido con contraseña y no se puede leer."
          : `No fue posible leer el archivo Excel. ${errorMessage(e)}`,
      );
    } finally {
      setReading(false);
    }
  };

  const blocking = preview?.issues.some((i) => i.type === "error") ?? true;
  const rowsToImport = preview ? preview.rows.filter((r) => !(skipEmpty && r.empty)) : [];

  const confirm = async () => {
    if (!loaded || !preview || blocking || rowsToImport.length === 0) return;
    setProgress(0);
    if (loaded.drive) {
      let source: SignatureSource | null = null;
      try {
        source = await repo.createSource({
          name: loaded.file.name,
          drive_file_id: loaded.drive.fileId,
          source_url: loaded.drive.url,
          sheet_name: preview.sheetName,
          header_row: preview.headerRow,
          skip_empty: skipEmpty,
        });
        const imp = await storeIfChanged(repo, source, { file: loaded.file, mime: loaded.mime, ext: loaded.ext }, preview, (p) =>
          setProgress(p),
        );
        toast.success("Archivo de Drive conectado", {
          description: `${formatNumber(imp?.row_count ?? 0)} registros. Se revisará automáticamente cada 5 minutos.`,
        });
        setProgress(null);
        reset();
        onOpenChange(false);
        notifyDataChanged();
        if (imp) onImported(imp);
      } catch (e) {
        // Si la primera versión no se pudo guardar, no se deja una fuente a medio configurar.
        if (source) await repo.deleteSource(source).catch(() => {});
        setProgress(null);
        toast.error(errorMessage(e));
      }
      return;
    }
    try {
      const imp = await repo.createImport(
        {
          file: loaded.file,
          mime: loaded.mime,
          ext: loaded.ext,
          sheet_name: preview.sheetName,
          header_row: preview.headerRow,
          headers: preview.headers,
          rows: rowsToImport.map((r, i) => ({ row_index: i, excel_row: r.excelRow, values: r.values, links: r.links })),
        },
        (p) => setProgress(p),
      );
      toast.success("Importación completada", {
        description: `${formatNumber(imp.row_count)} registros importados desde “${imp.sheet_name}”.`,
      });
      setProgress(null);
      reset();
      onOpenChange(false);
      onImported(imp);
    } catch (e) {
      setProgress(null);
      toast.error(errorMessage(e));
    }
  };

  const pageRows = preview?.rows.slice((previewPage - 1) * PREVIEW_PAGE, previewPage * PREVIEW_PAGE) ?? [];

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent
        showCloseButton={false}
        className="flex h-[100dvh] max-h-[100dvh] w-screen max-w-none flex-col gap-0 overflow-hidden rounded-none bg-card p-0 sm:h-[92dvh] sm:w-[94vw] sm:max-w-6xl sm:rounded-2xl"
      >
        <div className="flex items-start gap-3 border-b px-5 py-4">
          <div className="min-w-0 flex-1">
            <DialogTitle className="font-serif text-[28px] leading-tight font-semibold text-heading">Importar Excel</DialogTitle>
            <DialogDescription>
              {loaded
                ? "Revise la vista previa. Los datos no se guardan hasta que confirme."
                : origin === "drive"
                  ? "Pegue el enlace del Excel en Google Drive para mantener el registro actualizado automáticamente."
                  : "Seleccione un archivo de registro de firmas (.xlsx o .xls) desde su computador."}
            </DialogDescription>
          </div>
          <Button variant="ghost" size="icon" onClick={close} disabled={progress !== null} aria-label="Cerrar">
            <X />
          </Button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {!loaded ? (
            <div className="p-5 sm:p-8">
              <div role="tablist" aria-label="Origen del archivo" className="mb-5 inline-flex rounded-xl bg-secondary/70 p-1">
                {([
                  ["file", "Subir archivo", Upload],
                  ["drive", "Desde Google Drive", CloudDownload],
                ] as const).map(([key, label, Icon]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={origin === key}
                    disabled={reading}
                    onClick={() => {
                      setOrigin(key);
                      setFileError(null);
                    }}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition",
                      origin === key ? "bg-card text-heading shadow-sm" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Icon className="size-4" /> {label}
                  </button>
                ))}
              </div>

              {origin === "drive" ? (
                <div className="rounded-2xl border bg-white/50 p-6 sm:p-8">
                  <div className="flex items-start gap-4">
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
                      <RefreshCw className="size-6" strokeWidth={1.5} />
                    </span>
                    <div>
                      <p className="font-serif text-2xl font-semibold text-heading">Conectar un Excel de Google Drive</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        GESIMPLE revisará el archivo cada 5 minutos mientras la aplicación esté abierta y actualizará el registro
                        de firmas cuando cambie, sin volver a cargarlo.
                      </p>
                    </div>
                  </div>
                  <form
                    className="mt-6 flex flex-col gap-3 sm:flex-row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      loadDrive();
                    }}
                  >
                    <label className="flex-1">
                      <span className="sr-only">Enlace del archivo en Google Drive</span>
                      <input
                        className="gs-field h-11"
                        placeholder="https://docs.google.com/spreadsheets/d/…"
                        value={driveUrl}
                        onChange={(e) => setDriveUrl(e.target.value)}
                        disabled={reading}
                        inputMode="url"
                      />
                    </label>
                    <Button type="submit" size="lg" disabled={reading || !driveUrl.trim()}>
                      {reading ? <Loader2 className="animate-spin" /> : <CloudDownload />}
                      {reading ? "Descargando…" : "Leer archivo"}
                    </Button>
                  </form>
                  <p className="mt-4 rounded-lg bg-[#f7ecd9] px-3 py-2 text-xs text-[#6d4b12]">
                    El archivo debe estar compartido en Drive como “Cualquier persona con el vínculo” (Lector). Tenga presente que
                    entonces cualquiera que obtenga el enlace puede ver sus datos personales.
                  </p>
                </div>
              ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  pick(e.dataTransfer.files?.[0]);
                }}
                className={cn(
                  "flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed px-6 py-14 text-center transition",
                  dragOver ? "border-primary bg-secondary/60" : "border-input bg-white/50",
                )}
              >
                {reading ? (
                  <>
                    <Loader2 className="size-10 animate-spin text-primary" />
                    <p className="font-medium">Leyendo archivo…</p>
                    <p className="text-sm text-muted-foreground">Detectando hojas, encabezados y registros.</p>
                  </>
                ) : (
                  <>
                    <span className="flex size-16 items-center justify-center rounded-full bg-secondary text-primary">
                      <FileSpreadsheet className="size-8" strokeWidth={1.5} />
                    </span>
                    <p className="font-serif text-2xl font-semibold text-heading">Arrastre su archivo Excel aquí</p>
                    <p className="text-sm text-muted-foreground">Formatos XLSX o XLS · máximo {formatBytes(MAX_EXCEL_BYTES)}</p>
                    <Button size="lg" className="mt-2" onClick={() => inputRef.current?.click()}>
                      <Upload /> Seleccionar archivo
                    </Button>
                  </>
                )}
                <input
                  ref={inputRef}
                  type="file"
                  accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                  className="sr-only"
                  aria-label="Archivo Excel"
                  onChange={(e) => pick(e.target.files?.[0])}
                />
              </div>
              )}
              {fileError && (
                <p role="alert" className="mt-4 flex items-start gap-2 rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">
                  <OctagonAlert className="mt-0.5 size-4 shrink-0" /> {fileError}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-4 p-4 sm:p-5">
              {loaded.drive && (
                <p className="flex items-start gap-2 rounded-lg bg-secondary px-3 py-2 text-sm text-secondary-foreground">
                  <RefreshCw className="mt-0.5 size-4 shrink-0" />
                  Archivo leído desde Google Drive. Al confirmar, quedará conectado y la hoja y fila de encabezados elegidas se usarán
                  en cada actualización automática.
                </p>
              )}
              <div className="grid gap-3 rounded-xl border bg-white/60 p-4 md:grid-cols-[1.3fr_1fr_0.7fr]">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground">Archivo</p>
                  <p className="flex items-center gap-2 truncate font-medium">
                    <FileSpreadsheet className="size-4 shrink-0 text-primary" />
                    <span className="truncate">{loaded.file.name}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatBytes(loaded.file.size)} · {loaded.parsed.sheetNames.length} hoja(s)
                  </p>
                </div>
                <label className="grid gap-1 text-xs font-medium text-muted-foreground">
                  Hoja a importar
                  <select
                    className="gs-field"
                    value={sheet}
                    disabled={progress !== null}
                    onChange={(e) => {
                      setSheet(e.target.value);
                      setHeaderRow(undefined);
                      setPreviewPage(1);
                    }}
                  >
                    {loaded.parsed.sheetNames.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-xs font-medium text-muted-foreground">
                  Fila de encabezados
                  <input
                    type="number"
                    min={1}
                    className="gs-field"
                    disabled={progress !== null}
                    value={preview?.headerRow ?? 1}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (n >= 1) {
                        setHeaderRow(n);
                        setPreviewPage(1);
                      }
                    }}
                  />
                </label>
              </div>

              {preview && (
                <>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[
                      ["Columnas detectadas", preview.headers.length],
                      ["Registros leídos", preview.totalRows],
                      ["Filas vacías", preview.emptyRows],
                      ["Filas con errores", preview.rowsWithErrors],
                    ].map(([label, value]) => (
                      <div key={label as string} className="rounded-xl border bg-white/60 px-4 py-3">
                        <p className="text-xs text-muted-foreground">{label}</p>
                        <p className="font-serif text-3xl leading-tight font-semibold text-heading lining-nums tabular-nums">
                          {formatNumber(value as number)}
                        </p>
                      </div>
                    ))}
                  </div>

                  {preview.issues.length > 0 ? (
                    <ul className="space-y-2">
                      {preview.issues.map((i, k) => (
                        <li
                          key={k}
                          className={cn(
                            "flex items-start gap-2 rounded-lg px-3 py-2 text-sm",
                            i.type === "error"
                              ? "bg-destructive/10 text-destructive"
                              : i.type === "info"
                                ? "bg-secondary text-secondary-foreground"
                                : "bg-[#f7ecd9] text-[#6d4b12]",
                          )}
                        >
                          {i.type === "error" ? (
                            <OctagonAlert className="mt-0.5 size-4 shrink-0" />
                          ) : i.type === "info" ? (
                            <Link2 className="mt-0.5 size-4 shrink-0" />
                          ) : (
                            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                          )}
                          {i.message}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="flex items-center gap-2 rounded-lg bg-[#e8f0e5] px-3 py-2 text-sm text-success">
                      <CheckCircle2 className="size-4" /> Lectura correcta: no se detectaron problemas.
                    </p>
                  )}

                  {preview.emptyRows > 0 && (
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" className="size-4 accent-[#7a5743]" checked={skipEmpty} onChange={(e) => setSkipEmpty(e.target.checked)} />
                      Omitir las {formatNumber(preview.emptyRows)} filas vacías al importar
                    </label>
                  )}

                  {preview.headers.length > 0 && (
                    <div className="overflow-hidden rounded-xl border bg-card">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-[#f4efe9] px-4 py-2 text-xs text-muted-foreground">
                        <span>Vista previa · hoja “{preview.sheetName}”</span>
                        <span className="flex items-center gap-3">
                          <span className="flex items-center gap-1"><span className="size-3 rounded-sm bg-[#f7ecd9]" /> Fila vacía</span>
                          <span className="flex items-center gap-1"><span className="size-3 rounded-sm bg-destructive/20" /> Error de lectura</span>
                        </span>
                      </div>
                      <div className="max-h-[46dvh] overflow-auto">
                        <table className="gs-table w-max min-w-full">
                          <thead className="sticky top-0 z-10">
                            <tr>
                              <th className="sticky left-0 z-10 w-16 text-right">Fila</th>
                              {preview.headers.map((h, i) => (
                                <th key={i} className={preview.unnamedColumns.includes(i) ? "italic opacity-70" : undefined}>{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {pageRows.map((r) => (
                              <tr key={r.excelRow} className={r.empty ? "bg-[#f7ecd9]/70" : undefined}>
                                <td className="sticky left-0 bg-[#f4efe9] text-right text-xs text-muted-foreground tabular-nums">{r.excelRow}</td>
                                {r.empty ? (
                                  <td colSpan={preview.headers.length} className="text-xs text-[#6d4b12] italic">
                                    Fila vacía{skipEmpty ? " · se omitirá" : ""}
                                  </td>
                                ) : (
                                  r.values.map((v, c) => (
                                    <td
                                      key={c}
                                      className={cn("max-w-[320px] truncate", r.errorCols.includes(c) && "bg-destructive/15 text-destructive")}
                                      title={r.links?.[c] ? `Vínculo: ${r.links[c]}` : v ?? ""}
                                    >
                                      {r.links?.[c] ? (
                                        <span className="inline-flex items-center gap-1.5 font-medium text-primary">
                                          <Link2 className="size-3.5 shrink-0" />
                                          {v ?? <em className="font-normal">vínculo</em>}
                                        </span>
                                      ) : (
                                        v ?? ""
                                      )}
                                    </td>
                                  ))
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {preview.totalRows > PREVIEW_PAGE && (
                        <div className="border-t">
                          <Pagination page={previewPage} pageSize={PREVIEW_PAGE} total={preview.totalRows} onPage={setPreviewPage} />
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t bg-[#f4efe9] px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-muted-foreground">
            {progress !== null ? (
              <div className="flex items-center gap-3">
                <Loader2 className="size-4 animate-spin text-primary" />
                <span>Importando… {progress}%</span>
                <span className="h-2 w-40 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
                  <span className="block h-full bg-primary transition-all" style={{ width: `${progress}%` }} />
                </span>
              </div>
            ) : loaded && preview && !blocking ? (
              <>Se importarán <strong className="text-foreground">{formatNumber(rowsToImport.length)}</strong> registros con {preview.headers.length} columnas.</>
            ) : null}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            {loaded && (
              <Button variant="outline" onClick={reset} disabled={progress !== null}>
                Elegir otro archivo
              </Button>
            )}
            <Button variant="outline" onClick={close} disabled={progress !== null}>
              Cancelar importación
            </Button>
            {loaded && (
              <Button onClick={confirm} disabled={progress !== null || blocking || rowsToImport.length === 0}>
                {progress !== null ? <Loader2 className="animate-spin" /> : loaded.drive ? <RefreshCw /> : <CheckCircle2 />}
                {loaded.drive ? "Conectar y sincronizar" : "Confirmar importación"}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
