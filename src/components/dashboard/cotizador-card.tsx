"use client";

import { useEffect, useState } from "react";
import { Calculator, ClipboardCopy, Download, Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { errorMessage } from "@/components/common";
import { EditorLineas, TotalesCotizacion } from "@/components/cotizacion/editor-cotizacion";
import { totalLinea, totales, validarLineas, type LineaCotizacion } from "@/lib/cotizacion/calculo";
import { cotizacionRapidaPdf, descargarPdf } from "@/lib/cotizacion/pdf";
import { formatCLP } from "@/lib/format";

/** Se guarda en la pestaña para no perder la cotización al cambiar de página. */
const CLAVE = "gs-cotizador-rapido";
const VIGENCIA = 7;

type Guardado = { lineas: LineaCotizacion[]; cliente: string; vigencia: number };

function leer(): Guardado | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(CLAVE) ?? "null") as Guardado | null;
    return v && Array.isArray(v.lineas) ? v : null;
  } catch {
    return null;
  }
}

function resumen(lineas: LineaCotizacion[], cliente: string, vigencia: number): string {
  const t = totales(lineas);
  return [
    `Cotización GESIMPLE${cliente.trim() ? ` · ${cliente.trim()}` : ""}`,
    "",
    ...lineas.map(
      (l) => `• ${l.cantidad > 1 ? `${l.cantidad} × ` : ""}${l.nombre}${l.redacta ? " (incluye redacción)" : ""}: ${formatCLP(totalLinea(l))}`,
    ),
    "",
    `Aranceles notariales: ${formatCLP(t.notaria)}`,
    `Honorarios GESIMPLE: ${formatCLP(t.gesimple)}`,
    `Total: ${formatCLP(t.total)}`,
    "",
    `Valores válidos por ${vigencia} días.`,
  ].join("\n");
}

export function CotizadorCard() {
  const [lineas, setLineas] = useState<LineaCotizacion[]>([]);
  const [cliente, setCliente] = useState("");
  const [vigencia, setVigencia] = useState(VIGENCIA);
  const [cargado, setCargado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generando, setGenerando] = useState(false);

  // Recupera la cotización en curso de esta pestaña (sessionStorage solo existe en el navegador).
  useEffect(() => {
    const g = leer();
    if (g) {
      setLineas(g.lineas);
      setCliente(g.cliente ?? "");
      setVigencia(g.vigencia || VIGENCIA);
    }
    setCargado(true);
  }, []);

  useEffect(() => {
    if (!cargado) return;
    try {
      sessionStorage.setItem(CLAVE, JSON.stringify({ lineas, cliente, vigencia } satisfies Guardado));
    } catch {
      /* sin almacenamiento: no pasa nada */
    }
  }, [cargado, lineas, cliente, vigencia]);

  const validar = () => {
    const problema =
      validarLineas(lineas) ??
      (!Number.isInteger(vigencia) || vigencia < 1 || vigencia > 90 ? "La vigencia debe estar entre 1 y 90 días." : null);
    setError(problema);
    return !problema;
  };

  const pdf = async () => {
    if (!validar()) return;
    setGenerando(true);
    try {
      const t = totales(lineas);
      const bytes = await cotizacionRapidaPdf(cliente, {
        items: lineas, total_notary: t.notaria, total_fees: t.gesimple, total: t.total,
        valid_days: vigencia, notes: "", created_at: new Date().toISOString(),
      });
      const hoy = new Date().toISOString().slice(0, 10);
      descargarPdf(bytes, `Cotizacion-GESIMPLE-${hoy}.pdf`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setGenerando(false);
    }
  };

  const copiar = async () => {
    if (!validar()) return;
    try {
      await navigator.clipboard.writeText(resumen(lineas, cliente, vigencia));
      toast.success("Resumen copiado: péguelo en WhatsApp o en un correo");
    } catch {
      toast.error("No fue posible copiar el resumen.");
    }
  };

  const limpiar = () => {
    setLineas([]);
    setCliente("");
    setVigencia(VIGENCIA);
    setError(null);
  };

  return (
    <section className="gs-card col-span-full p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-lg bg-secondary text-primary">
            <Calculator className="size-5" strokeWidth={1.7} />
          </span>
          <div>
            <h3 className="font-serif text-[22px] leading-none font-semibold text-heading">Cotizador rápido</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Tarifas de la calculadora de gestiones. No se guarda en ningún trámite.
            </p>
          </div>
        </div>
        {lineas.length > 0 && (
          <Button variant="ghost" size="sm" onClick={limpiar}>
            <RotateCcw /> Limpiar
          </Button>
        )}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
        <EditorLineas lineas={lineas} setLineas={setLineas} redactaPorDefecto={false} onCambio={() => setError(null)} />

        <div className="space-y-3">
          <TotalesCotizacion lineas={lineas} />
          <div className="grid gap-1.5">
            <Label htmlFor="cr-cliente">Cliente (opcional, para el PDF)</Label>
            <input
              id="cr-cliente"
              className="gs-field h-10"
              maxLength={120}
              value={cliente}
              onChange={(e) => setCliente(e.target.value)}
              placeholder="Nombre del cliente"
            />
          </div>
          <div className="flex items-center gap-3">
            <Label htmlFor="cr-vigencia" className="shrink-0">Vigencia</Label>
            <input
              id="cr-vigencia"
              type="number"
              min={1}
              max={90}
              className="gs-field h-9 w-20 text-center"
              value={vigencia}
              onChange={(e) => setVigencia(Math.trunc(Number(e.target.value)))}
            />
            <span className="text-sm text-muted-foreground">días</span>
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
            <Button disabled={lineas.length === 0 || generando} onClick={pdf}>
              {generando ? <Loader2 className="animate-spin" /> : <Download />} Descargar PDF
            </Button>
            <Button variant="outline" disabled={lineas.length === 0} onClick={copiar}>
              <ClipboardCopy /> Copiar resumen
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Para una cotización formal con número, genérela dentro del trámite (sección Cotización).
          </p>
        </div>
      </div>
    </section>
  );
}
