"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Calculator, Copy, Download, FilePlus2, Loader2, Mail, Minus, Paperclip, Plus, Search, Send, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Pill, errorMessage } from "@/components/common";
import {
  MAX_CANTIDAD, MAX_LINEAS, honorarioUnitario, nuevaLinea, totalLinea, totales, validarLineas, type LineaCotizacion,
} from "@/lib/cotizacion/calculo";
import { cotizacionPdf, descargarPdf, numeroCotizacion, venceEl } from "@/lib/cotizacion/pdf";
import { CARGO_REDACCION, TARIFAS } from "@/lib/cotizacion/tarifas";
import { formatCLP, formatDate, formatDateTime } from "@/lib/format";
import { estado, statusLabel, transitions } from "@/lib/tramites/estados";
import type { Tramite, TramiteQuote, TramiteSigner } from "@/lib/tramites/types";
import { cn } from "@/lib/utils";
import { useTramites } from "./use-tramites";

const VIGENCIA_POR_DEFECTO = 7;

/** Sin tildes ni mayúsculas, para buscar "declaracion" y encontrar "Declaración". */
function normalizar(s: string) {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function bloqueado(t: Tramite): string | null {
  if (t.status === 17) return "El trámite está cerrado.";
  if (t.status === 18 && (t.hold_kind === "rechazado" || t.hold_kind === "anulado")) return `El trámite está ${t.hold_kind}.`;
  return null;
}

async function generarPdf(t: Tramite, q: TramiteQuote) {
  const bytes = await cotizacionPdf(t, q);
  return { bytes, nombre: `Cotizacion-${numeroCotizacion(t, q)}.pdf` };
}

/** Estado "Cotización enviada" del flujo del trámite. */
const COTIZACION_ENVIADA = 6;

// ─────────────────────────── Enviar al cliente ───────────────────────────

function EnviarDialog({
  open, onOpenChange, tramite, signers, quote, onEnviada,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  tramite: Tramite;
  signers: TramiteSigner[];
  quote: TramiteQuote;
  onEnviada: () => void;
}) {
  const repo = useTramites();
  const [mensaje, setMensaje] = useState("");
  const [cambiar, setCambiar] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Solo se ofrece cambiar el estado cuando el siguiente paso del flujo es "Cotización enviada".
  const puedeCambiar = useMemo(
    () => transitions(tramite, signers).some((o) => o.to === COTIZACION_ENVIADA && o.ok),
    [tramite, signers],
  );

  useEffect(() => {
    if (!open) return;
    setMensaje("");
    setCambiar(true);
    setError(null);
  }, [open]);

  const enviar = async () => {
    setEnviando(true);
    setError(null);
    try {
      const { bytes } = await generarPdf(tramite, quote);
      const cambiaEstado = puedeCambiar && cambiar;
      const actual = cambiaEstado
        ? await repo.changeStatus(tramite, { to: COTIZACION_ENVIADA, note: `Cotización N.º ${quote.number} enviada al cliente` })
        : tramite;
      const r = await repo.notifyClient(actual, mensaje, { quote, pdf: bytes });
      if (r.sent) toast.success(`Cotización enviada a ${actual.client_email}`);
      else if (r.simulated) toast.info("Modo local: el correo se registró como simulación (no se envió).");
      else if (cambiaEstado) {
        toast.warning(`El estado cambió a “${statusLabel(actual)}”, pero el correo no se envió`, { description: r.error });
      } else {
        setError(r.error ?? "No fue posible enviar el correo.");
        return;
      }
      onEnviada();
      onOpenChange(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialog disablePointerDismissal open={open} onOpenChange={(o) => !enviando && onOpenChange(o)}>
      <DialogContent className="max-h-[94dvh] overflow-y-auto bg-card p-5 sm:max-w-lg sm:p-6">
        <DialogHeader>
          <DialogTitle className="font-serif text-[28px] font-semibold text-heading">Enviar cotización</DialogTitle>
          <DialogDescription>
            N.º {numeroCotizacion(tramite, quote)} · {formatCLP(quote.total)}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <p className="flex items-start gap-2 rounded-lg bg-muted p-3 text-sm">
            <Mail className="mt-0.5 size-4 shrink-0" />
            <span>
              Se enviará a <strong>{tramite.client_email}</strong> un correo con el código de seguimiento, el estado del trámite
              y la cotización adjunta en PDF.
            </span>
          </p>

          {puedeCambiar ? (
            <label className="flex items-start gap-2.5 rounded-xl border border-input bg-white/60 p-3.5 text-sm">
              <input type="checkbox" className="mt-0.5 size-4 accent-[#7a5743]" checked={cambiar} onChange={(e) => setCambiar(e.target.checked)} />
              <span>
                <span className="font-medium">Cambiar el estado a “{COTIZACION_ENVIADA}. {estado(COTIZACION_ENVIADA).label}”</span>
                <span className="block text-xs text-muted-foreground">Queda registrado en el historial del trámite.</span>
              </span>
            </label>
          ) : tramite.status < COTIZACION_ENVIADA ? (
            <p className="flex items-start gap-2 rounded-lg bg-banner/70 p-3 text-xs text-secondary-foreground">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              El trámite está en “{statusLabel(tramite)}”: el estado “Cotización enviada” se puede marcar después de la consulta a la
              notaría. La cotización se envía igual.
            </p>
          ) : null}

          <div className="grid gap-1.5">
            <Label htmlFor="cot-mensaje">Mensaje para el cliente (opcional)</Label>
            <textarea
              id="cot-mensaje"
              className="gs-field h-auto min-h-20 py-2"
              maxLength={2000}
              value={mensaje}
              onChange={(e) => setMensaje(e.target.value)}
              placeholder="Ej: Quedamos atentos a su confirmación para comenzar."
            />
          </div>

          {error && (
            <p role="alert" className="flex items-start gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {error}
            </p>
          )}
        </div>

        <DialogFooter className="-mx-5 -mb-5 mt-2 bg-[#f4efe9] sm:-mx-6 sm:-mb-6">
          <Button variant="outline" disabled={enviando} onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button disabled={enviando} onClick={enviar}>
            {enviando ? <Loader2 className="animate-spin" /> : <Send />} Enviar cotización
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─────────────────────────── Monto editable ───────────────────────────

function MontoInput({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  return (
    <input
      inputMode="numeric"
      aria-label={label}
      className="gs-field h-9 w-full text-right tabular-nums"
      value={value ? `$${value.toLocaleString("es-CL")}` : "$0"}
      onChange={(e) => {
        const n = Number(e.target.value.replace(/\D/g, "").slice(0, 8) || 0);
        onChange(n);
      }}
    />
  );
}

// ─────────────────────────── Buscador de tarifas ───────────────────────────

function BuscadorTarifas({ onElegir, disabled }: { onElegir: (id: string) => void; disabled: boolean }) {
  const [q, setQ] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);
  const caja = useRef<HTMLDivElement>(null);

  const resultados = useMemo(() => {
    const palabras = normalizar(q).split(/\s+/).filter(Boolean);
    const lista = palabras.length ? TARIFAS.filter((t) => palabras.every((p) => normalizar(t.nombre).includes(p))) : TARIFAS;
    return lista.slice(0, 40);
  }, [q]);

  useEffect(() => {
    const fuera = (e: MouseEvent) => {
      if (caja.current && !caja.current.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener("mousedown", fuera);
    return () => document.removeEventListener("mousedown", fuera);
  }, []);

  const elegir = (id: string) => {
    onElegir(id);
    setQ("");
    setActivo(0);
    setAbierto(false);
  };

  return (
    <div ref={caja} className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        className="gs-field h-11 w-full pl-10"
        placeholder={disabled ? `Máximo ${MAX_LINEAS} líneas` : "Buscar trámite en la lista de tarifas (ej: poder, finiquito, arriendo)"}
        value={q}
        disabled={disabled}
        role="combobox"
        aria-expanded={abierto}
        aria-controls="lista-tarifas"
        aria-autocomplete="list"
        onFocus={() => setAbierto(true)}
        onChange={(e) => {
          setQ(e.target.value);
          setActivo(0);
          setAbierto(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setAbierto(true);
            setActivo((a) => Math.min(a + 1, resultados.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActivo((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (abierto && resultados[activo]) elegir(resultados[activo].id);
          } else if (e.key === "Escape") {
            setAbierto(false);
          }
        }}
      />
      {abierto && !disabled && (
        <ul
          id="lista-tarifas"
          role="listbox"
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-xl border bg-popover p-1 shadow-lg"
        >
          {resultados.length === 0 ? (
            <li className="px-3 py-3 text-sm text-muted-foreground">Sin resultados. Use “Agregar trámite no listado”.</li>
          ) : (
            resultados.map((t, i) => (
              <li
                key={t.id}
                role="option"
                aria-selected={i === activo}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm",
                  i === activo ? "bg-accent" : "hover:bg-accent/60",
                )}
                onMouseEnter={() => setActivo(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  elegir(t.id);
                }}
              >
                <span>{t.nombre}</span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {formatCLP(t.notaria)} + {formatCLP(t.gesimple)}
                </span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

// ─────────────────────────── Calculadora (diálogo) ───────────────────────────

function CalculadoraDialog({
  open, onOpenChange, tramite, base, onGuardada,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  tramite: Tramite;
  base: TramiteQuote | null;
  onGuardada: (q: TramiteQuote) => void;
}) {
  const repo = useTramites();
  const [lineas, setLineas] = useState<LineaCotizacion[]>([]);
  const [vigencia, setVigencia] = useState(VIGENCIA_POR_DEFECTO);
  const [notas, setNotas] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const redactaPorDefecto = tramite.doc_origin === "redaccion";

  useEffect(() => {
    if (!open) return;
    setLineas(base ? base.items.map((l) => ({ ...l })) : []);
    setVigencia(base?.valid_days ?? VIGENCIA_POR_DEFECTO);
    setNotas(base?.notes ?? "");
    setError(null);
  }, [open, base]);

  const tot = totales(lineas);
  const cambiar = (i: number, cambio: Partial<LineaCotizacion>) =>
    setLineas((ls) => ls.map((l, j) => (j === i ? { ...l, ...cambio } : l)));

  const agregarTarifa = (id: string) => {
    const t = TARIFAS.find((x) => x.id === id);
    if (!t) return;
    setLineas((ls) => {
      // Si el trámite ya está (con la misma opción de redacción), se suma uno a la cantidad.
      const i = ls.findIndex((l) => l.tarifa_id === id && l.redacta === redactaPorDefecto);
      if (i >= 0) return ls.map((l, j) => (j === i ? { ...l, cantidad: Math.min(MAX_CANTIDAD, l.cantidad + 1) } : l));
      return [...ls, nuevaLinea(t, redactaPorDefecto)];
    });
    setError(null);
  };

  const agregarManual = () => {
    setLineas((ls) => [
      ...ls,
      { tarifa_id: "manual", nombre: "", cantidad: 1, notaria: 0, gesimple: 0, redacta: redactaPorDefecto, cargo_redaccion: CARGO_REDACCION },
    ]);
    setError(null);
  };

  const guardar = async () => {
    const problema = validarLineas(lineas);
    if (problema) return setError(problema);
    if (!Number.isInteger(vigencia) || vigencia < 1 || vigencia > 90) return setError("La vigencia debe estar entre 1 y 90 días.");
    setGuardando(true);
    setError(null);
    try {
      const q = await repo.createQuote(tramite.id, { items: lineas, valid_days: vigencia, notes: notas });
      try {
        const { bytes, nombre } = await generarPdf(tramite, q);
        descargarPdf(bytes, nombre);
      } catch {
        toast.error("La cotización se guardó, pero no fue posible generar el PDF. Intente descargarlo de nuevo.");
      }
      toast.success(`Cotización N.º ${q.number} generada por ${formatCLP(q.total)}`);
      onGuardada(q);
      onOpenChange(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog disablePointerDismissal open={open} onOpenChange={(o) => !guardando && onOpenChange(o)}>
      <DialogContent className="max-h-[94dvh] overflow-y-auto bg-card p-5 sm:max-w-4xl sm:p-6">
        <DialogHeader>
          <DialogTitle className="font-serif text-[28px] font-semibold text-heading">
            {base ? `Nueva cotización a partir de la N.º ${base.number}` : "Nueva cotización"}
          </DialogTitle>
          <DialogDescription>
            {tramite.code} · {tramite.client_name}. Tarifas de la calculadora de gestiones: total = cantidad × (notaría + GESIMPLE
            {" "}+ {formatCLP(CARGO_REDACCION)} si GESIMPLE redacta).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="flex-1">
              <BuscadorTarifas onElegir={agregarTarifa} disabled={lineas.length >= MAX_LINEAS} />
            </div>
            <Button type="button" variant="outline" className="h-11" disabled={lineas.length >= MAX_LINEAS} onClick={agregarManual}>
              <Plus /> Agregar trámite no listado
            </Button>
          </div>

          {lineas.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed py-10 text-center text-sm text-muted-foreground">
              <Calculator className="size-7 text-primary/70" />
              Busque y agregue los trámites que incluye la cotización.
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border">
              <div className="hidden grid-cols-[minmax(0,1fr)_104px_96px_96px_70px_100px_36px] items-center gap-2 bg-[#f4efe9] px-3 py-2 text-[11px] font-semibold tracking-wide text-[#5b4637] uppercase md:grid">
                <span>Trámite</span>
                <span className="text-center">Cantidad</span>
                <span className="text-right">Notaría</span>
                <span className="text-right">GESIMPLE</span>
                <span className="text-center">Redacta</span>
                <span className="text-right">Total</span>
                <span />
              </div>
              <ul className="divide-y">
                {lineas.map((l, i) => {
                  const manual = l.tarifa_id === "manual";
                  return (
                    <li
                      key={i}
                      className="grid grid-cols-2 items-center gap-x-2 gap-y-2 px-3 py-3 md:grid-cols-[minmax(0,1fr)_104px_96px_96px_70px_100px_36px]"
                    >
                      <div className="col-span-2 md:col-span-1">
                        {manual ? (
                          <input
                            className="gs-field h-9 w-full"
                            placeholder="Descripción del trámite"
                            maxLength={200}
                            value={l.nombre}
                            onChange={(e) => cambiar(i, { nombre: e.target.value })}
                            aria-label="Descripción del trámite"
                          />
                        ) : (
                          <p className="text-sm font-medium">{l.nombre}</p>
                        )}
                        {manual && <p className="mt-1 text-xs text-muted-foreground">Trámite no listado: ingrese los montos.</p>}
                      </div>
                      <div className="flex items-center justify-start gap-1 md:justify-center">
                        <span className="mr-1 text-xs text-muted-foreground md:hidden">Cantidad</span>
                        <Button type="button" variant="outline" size="icon-sm" aria-label="Restar uno" disabled={l.cantidad <= 1}
                          onClick={() => cambiar(i, { cantidad: l.cantidad - 1 })}>
                          <Minus />
                        </Button>
                        <span className="w-7 text-center text-sm font-semibold tabular-nums">{l.cantidad}</span>
                        <Button type="button" variant="outline" size="icon-sm" aria-label="Sumar uno" disabled={l.cantidad >= MAX_CANTIDAD}
                          onClick={() => cambiar(i, { cantidad: l.cantidad + 1 })}>
                          <Plus />
                        </Button>
                      </div>
                      <div className="text-right text-sm tabular-nums">
                        <span className="mr-1 text-xs text-muted-foreground md:hidden">Notaría</span>
                        {manual ? <MontoInput label="Tarifa notaría" value={l.notaria} onChange={(n) => cambiar(i, { notaria: n })} /> : formatCLP(l.notaria)}
                      </div>
                      <div className="text-right text-sm tabular-nums">
                        <span className="mr-1 text-xs text-muted-foreground md:hidden">GESIMPLE</span>
                        {manual ? (
                          <MontoInput label="Tarifa GESIMPLE" value={l.gesimple} onChange={(n) => cambiar(i, { gesimple: n })} />
                        ) : (
                          formatCLP(honorarioUnitario(l))
                        )}
                      </div>
                      <label className="flex items-center gap-2 text-sm md:justify-center" title={`Suma ${formatCLP(l.cargo_redaccion)} por unidad al honorario`}>
                        <input
                          type="checkbox"
                          className="size-4 accent-[#735c4a]"
                          checked={l.redacta}
                          onChange={(e) => cambiar(i, { redacta: e.target.checked })}
                        />
                        <span className="md:sr-only">GESIMPLE redacta (+{formatCLP(l.cargo_redaccion)})</span>
                      </label>
                      <p className="text-right text-sm font-semibold text-heading tabular-nums">
                        <span className="mr-1 text-xs font-normal text-muted-foreground md:hidden">Total</span>
                        {formatCLP(totalLinea(l))}
                      </p>
                      <div className="col-span-2 flex justify-end md:col-span-1">
                        <Button type="button" variant="ghost" size="icon-sm" aria-label={`Quitar ${l.nombre || "línea"}`}
                          onClick={() => setLineas((ls) => ls.filter((_, j) => j !== i))}>
                          <X />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_280px]">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <Label htmlFor="cot-vigencia" className="shrink-0">Vigencia</Label>
                <input
                  id="cot-vigencia"
                  type="number"
                  min={1}
                  max={90}
                  className="gs-field h-9 w-20 text-center"
                  value={vigencia}
                  onChange={(e) => setVigencia(Math.trunc(Number(e.target.value)))}
                />
                <span className="text-sm text-muted-foreground">días</span>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cot-notas">Observaciones para el cliente (opcional)</Label>
                <textarea
                  id="cot-notas"
                  rows={3}
                  maxLength={1000}
                  className="gs-field h-auto min-h-20 w-full resize-y py-2"
                  placeholder="Ej: plazo estimado, forma de pago, documentos que debe enviar…"
                  value={notas}
                  onChange={(e) => setNotas(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2 rounded-2xl bg-[#f4efe9] p-4 text-sm">
              <div className="flex justify-between"><span>Aranceles notariales</span><span className="tabular-nums">{formatCLP(tot.notaria)}</span></div>
              <div className="flex justify-between"><span>Honorarios GESIMPLE</span><span className="tabular-nums">{formatCLP(tot.gesimple)}</span></div>
              <div className="flex items-baseline justify-between border-t border-[#e3d7c9] pt-2">
                <span className="font-semibold">Total cliente</span>
                <span className="font-serif text-2xl font-semibold text-heading tabular-nums">{formatCLP(tot.total)}</span>
              </div>
            </div>
          </div>

          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter className="-mx-5 -mb-5 mt-2 bg-[#f4efe9] sm:-mx-6 sm:-mb-6">
          <Button variant="outline" disabled={guardando} onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button disabled={guardando || lineas.length === 0} onClick={guardar}>
            {guardando ? <Loader2 className="animate-spin" /> : <FilePlus2 />} Generar cotización y PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─────────────────────────── Tarjeta en el detalle del trámite ───────────────────────────

export function CotizacionCard({ tramite, signers, quotes, onChanged }: {
  tramite: Tramite;
  signers: TramiteSigner[];
  quotes: TramiteQuote[];
  onChanged: () => void;
}) {
  const repo = useTramites();
  const [abierto, setAbierto] = useState(false);
  const [enviar, setEnviar] = useState(false);
  const [base, setBase] = useState<TramiteQuote | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [ahora] = useState(() => Date.now());
  const motivo = bloqueado(tramite);
  const ultima = quotes[0] ?? null;
  const anteriores = quotes.slice(1);

  const nueva = (desde: TramiteQuote | null) => {
    setBase(desde);
    setAbierto(true);
  };

  const descargar = async (q: TramiteQuote) => {
    setOcupado(`pdf-${q.id}`);
    try {
      const { bytes, nombre } = await generarPdf(tramite, q);
      descargarPdf(bytes, nombre);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setOcupado(null);
    }
  };

  const adjuntar = async (q: TramiteQuote) => {
    setOcupado(`adj-${q.id}`);
    try {
      const { bytes, nombre } = await generarPdf(tramite, q);
      const file = new File([bytes as BlobPart], nombre, { type: "application/pdf" });
      await repo.addDocument({
        tramite_id: tramite.id, category: "otro", note: `Cotización N.º ${q.number} · ${formatCLP(q.total)}`,
        file, mime: "application/pdf", ext: "pdf",
      });
      toast.success("PDF de la cotización agregado a los documentos del trámite");
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setOcupado(null);
    }
  };

  const vencida = ultima ? venceEl(ultima).getTime() < ahora : false;

  return (
    <section className="gs-card p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-serif text-2xl font-semibold text-heading">Cotización</h3>
          <p className="text-sm text-muted-foreground">Calculada con las tarifas de la calculadora de gestiones.</p>
        </div>
        <Button disabled={!!motivo} title={motivo ?? undefined} onClick={() => nueva(null)}>
          <Calculator /> Nueva cotización
        </Button>
      </div>

      {!ultima ? (
        <p className="rounded-xl bg-[#f6f1ec] px-4 py-5 text-center text-sm text-muted-foreground">
          {motivo ? `${motivo} No se pueden generar cotizaciones.` : "Aún no hay cotizaciones. Genere una antes de enviarla al cliente."}
        </p>
      ) : (
        <div className="space-y-3">
          <div className="rounded-2xl border p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  N.º {numeroCotizacion(tramite, ultima)}
                  {vencida ? <Pill className="bg-destructive/10 text-destructive">Vencida</Pill> : <Pill>Vigente</Pill>}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatDateTime(ultima.created_at)} · {ultima.created_by_name} · válida hasta {formatDate(venceEl(ultima).toISOString())}
                </p>
              </div>
              <p className="font-serif text-[28px] leading-none font-semibold text-heading tabular-nums">{formatCLP(ultima.total)}</p>
            </div>
            <ul className="mt-3 space-y-1 text-sm">
              {ultima.items.map((l, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <span className="min-w-0">
                    {l.cantidad > 1 && <span className="font-medium tabular-nums">{l.cantidad} × </span>}
                    {l.nombre}
                    {l.redacta && <span className="text-xs text-muted-foreground"> · con redacción</span>}
                  </span>
                  <span className="shrink-0 tabular-nums">{formatCLP(totalLinea(l))}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 border-t pt-2 text-xs text-muted-foreground">
              Notaría {formatCLP(ultima.total_notary)} · GESIMPLE {formatCLP(ultima.total_fees)}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" disabled={!!ocupado || !!motivo || !tramite.client_email}
                title={!tramite.client_email ? "El trámite no tiene correo del cliente" : motivo ?? `Enviar a ${tramite.client_email}`}
                onClick={() => setEnviar(true)}>
                <Send /> Enviar al cliente
              </Button>
              <Button variant="outline" size="sm" disabled={!!ocupado} onClick={() => descargar(ultima)}>
                {ocupado === `pdf-${ultima.id}` ? <Loader2 className="animate-spin" /> : <Download />} Descargar PDF
              </Button>
              <Button variant="outline" size="sm" disabled={!!ocupado} onClick={() => adjuntar(ultima)}
                title="Guarda el PDF en los documentos del trámite">
                {ocupado === `adj-${ultima.id}` ? <Loader2 className="animate-spin" /> : <Paperclip />} Adjuntar a documentos
              </Button>
              <Button variant="ghost" size="sm" disabled={!!motivo} onClick={() => nueva(ultima)}>
                <Copy /> Corregir (nueva versión)
              </Button>
            </div>
          </div>
          {!tramite.client_email && !motivo && (
            <p className="text-xs text-muted-foreground">
              Para enviarla por correo, agregue el correo del cliente en “Antecedentes”.
            </p>
          )}
          {anteriores.length > 0 && (
            <details className="group rounded-xl border px-4 py-2 text-sm">
              <summary className="cursor-pointer py-1 text-muted-foreground select-none">
                Versiones anteriores ({anteriores.length})
              </summary>
              <ul className="divide-y">
                {anteriores.map((q) => (
                  <li key={q.id} className="flex items-center justify-between gap-3 py-2">
                    <span>
                      N.º {q.number} · {formatDate(q.created_at)} · <span className="tabular-nums">{formatCLP(q.total)}</span>
                    </span>
                    <Button variant="ghost" size="icon-sm" disabled={!!ocupado} aria-label={`Descargar PDF de la cotización N.º ${q.number}`}
                      onClick={() => descargar(q)}>
                      {ocupado === `pdf-${q.id}` ? <Loader2 className="animate-spin" /> : <Download />}
                    </Button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}

      {ultima && (
        <EnviarDialog open={enviar} onOpenChange={setEnviar} tramite={tramite} signers={signers} quote={ultima} onEnviada={onChanged} />
      )}
      <CalculadoraDialog open={abierto} onOpenChange={setAbierto} tramite={tramite} base={base} onGuardada={() => onChanged()} />
    </section>
  );
}

