"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { Button } from "@/components/ui/button";

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;

export function ZoomControls({
  zoom, onZoom, onFit,
}: { zoom: number; onZoom: (z: number) => void; onFit: () => void }) {
  const clamp = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(z * 100) / 100));
  return (
    <div className="flex items-center gap-1">
      <Button variant="outline" size="icon-sm" onClick={() => onZoom(clamp(zoom - 0.25))} disabled={zoom <= MIN_ZOOM} aria-label="Reducir">
        <ZoomOut />
      </Button>
      <span className="w-14 text-center text-sm tabular-nums" aria-live="polite">{Math.round(zoom * 100)}%</span>
      <Button variant="outline" size="icon-sm" onClick={() => onZoom(clamp(zoom + 0.25))} disabled={zoom >= MAX_ZOOM} aria-label="Ampliar">
        <ZoomIn />
      </Button>
      <Button variant="outline" size="sm" onClick={onFit} className="ml-1">
        <Maximize2 /> Ajustar
      </Button>
    </div>
  );
}

export function PdfViewer({ blob }: { blob: Blob }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderTask = useRef<RenderTask | null>(null);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [pageInput, setPageInput] = useState("1");
  const [zoom, setZoom] = useState(1);
  const [fitWidth, setFitWidth] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rendering, setRendering] = useState(true);

  // Carga del documento (pdf.js se importa solo en el navegador).
  useEffect(() => {
    let cancelled = false;
    let task: { destroy(): Promise<void> } | null = null;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        const data = new Uint8Array(await blob.arrayBuffer());
        const loadingTask = pdfjs.getDocument({ data, enableXfa: false });
        task = loadingTask;
        const loaded: PDFDocumentProxy = await loadingTask.promise;
        if (cancelled) return;
        setDoc(loaded);
        setPage(1);
        setPageInput("1");
      } catch {
        if (!cancelled) setError("No fue posible abrir el PDF. El archivo podría estar dañado o protegido.");
      }
    })();
    return () => {
      cancelled = true;
      task?.destroy();
    };
  }, [blob]);

  const computeFitZoom = useCallback(async () => {
    if (!doc || !containerRef.current) return 1;
    const p = await doc.getPage(page);
    const width = p.getViewport({ scale: 1 }).width;
    const available = containerRef.current.clientWidth - 32;
    return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, available / width));
  }, [doc, page]);

  // Renderizado de la página actual.
  useEffect(() => {
    if (!doc || !canvasRef.current) return;
    let cancelled = false;
    (async () => {
      setRendering(true);
      const p = await doc.getPage(page);
      const scale = fitWidth ? await computeFitZoom() : zoom;
      if (cancelled) return;
      if (fitWidth) setZoom(Math.round(scale * 100) / 100);
      const viewport = p.getViewport({ scale });
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const canvas = canvasRef.current!;
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;
      renderTask.current?.cancel();
      const task = p.render({
        canvas,
        viewport,
        transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
      });
      renderTask.current = task;
      try {
        await task.promise;
      } catch {
        /* render cancelado por un cambio de página o zoom */
      }
      if (!cancelled) setRendering(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [doc, page, zoom, fitWidth, computeFitZoom]);

  // Reajusta al cambiar el tamaño de la ventana en modo "ajustar al ancho".
  useEffect(() => {
    if (!fitWidth) return;
    const onResize = () => setZoom((z) => z + 0.0001);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [fitWidth]);

  const total = doc?.numPages ?? 0;
  const goTo = (n: number) => {
    const target = Math.min(Math.max(1, n), total || 1);
    setPage(target);
    setPageInput(String(target));
  };

  if (error) return <p className="p-8 text-center text-sm text-destructive">{error}</p>;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-[#f4efe9] px-3 py-2">
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon-sm" onClick={() => goTo(page - 1)} disabled={page <= 1} aria-label="Página anterior">
            <ChevronLeft />
          </Button>
          <form
            className="flex items-center gap-1 text-sm"
            onSubmit={(e) => {
              e.preventDefault();
              goTo(Number(pageInput) || 1);
            }}
          >
            <span className="sr-only">Página</span>
            <input
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ""))}
              onBlur={() => goTo(Number(pageInput) || 1)}
              inputMode="numeric"
              aria-label="Número de página"
              className="h-8 w-12 rounded-md border border-input bg-white text-center"
            />
            <span className="text-muted-foreground">de {total || "…"}</span>
          </form>
          <Button variant="outline" size="icon-sm" onClick={() => goTo(page + 1)} disabled={!total || page >= total} aria-label="Página siguiente">
            <ChevronRight />
          </Button>
        </div>
        <ZoomControls
          zoom={zoom}
          onZoom={(z) => {
            setFitWidth(false);
            setZoom(z);
          }}
          onFit={() => setFitWidth(true)}
        />
      </div>
      <div ref={containerRef} className="relative min-h-0 flex-1 overflow-auto bg-[#e6e0d9] p-4">
        {(!doc || rendering) && (
          <div className="absolute inset-x-0 top-6 z-10 flex justify-center">
            <span className="flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-xs text-muted-foreground shadow">
              <Loader2 className="size-3.5 animate-spin" /> Cargando página…
            </span>
          </div>
        )}
        <canvas ref={canvasRef} className="mx-auto block bg-white shadow-lg" aria-label={`Página ${page} del documento`} />
      </div>
    </div>
  );
}

export function ImageViewer({ blob, alt }: { blob: Blob; alt: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [fit, setFit] = useState(true);

  useEffect(() => {
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);

  useEffect(() => {
    if (!fit || !natural || !containerRef.current) return;
    const compute = () => {
      const el = containerRef.current!;
      const z = Math.min((el.clientWidth - 32) / natural.w, (el.clientHeight - 32) / natural.h, 1.5);
      setZoom(Math.max(MIN_ZOOM / 4, Math.round(z * 100) / 100));
    };
    compute();
    window.addEventListener("resize", compute);
    return () => window.removeEventListener("resize", compute);
  }, [fit, natural]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center justify-end gap-2 border-b bg-[#f4efe9] px-3 py-2">
        <ZoomControls
          zoom={zoom}
          onZoom={(z) => {
            setFit(false);
            setZoom(z);
          }}
          onFit={() => setFit(true)}
        />
      </div>
      <div ref={containerRef} className="min-h-0 flex-1 overflow-auto bg-[#e6e0d9] p-4">
        {url && (
          // eslint-disable-next-line @next/next/no-img-element -- blob local, no requiere optimización
          <img
            src={url}
            alt={alt}
            onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            style={natural ? { width: natural.w * zoom, height: natural.h * zoom, maxWidth: "none" } : undefined}
            className="mx-auto block bg-white shadow-lg"
            draggable={false}
          />
        )}
      </div>
    </div>
  );
}
