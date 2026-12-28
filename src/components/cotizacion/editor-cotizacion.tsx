"use client";

/**
 * Editor de la calculadora de gestiones (tarifas del Excel): buscador, líneas y totales.
 * Lo usan la cotización del trámite y el cotizador rápido del dashboard.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Calculator, Minus, Plus, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  MAX_CANTIDAD, MAX_LINEAS, honorarioUnitario, nuevaLinea, totalLinea, totales, type LineaCotizacion,
} from "@/lib/cotizacion/calculo";
import { CARGO_REDACCION, TARIFAS } from "@/lib/cotizacion/tarifas";
import { formatCLP } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Sin tildes ni mayúsculas, para buscar "declaracion" y encontrar "Declaración". */
function normalizar(s: string) {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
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

// ─────────────────────────── Editor de líneas ───────────────────────────

export function EditorLineas({
  lineas, setLineas, redactaPorDefecto, onCambio,
}: {
  lineas: LineaCotizacion[];
  setLineas: React.Dispatch<React.SetStateAction<LineaCotizacion[]>>;
  redactaPorDefecto: boolean;
  /** Se llama al agregar líneas (por ejemplo, para limpiar un error). */
  onCambio?: () => void;
}) {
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
    onCambio?.();
  };

  const agregarManual = () => {
    setLineas((ls) => [
      ...ls,
      { tarifa_id: "manual", nombre: "", cantidad: 1, notaria: 0, gesimple: 0, redacta: redactaPorDefecto, cargo_redaccion: CARGO_REDACCION },
    ]);
    onCambio?.();
  };

  return (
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
    </div>
  );
}

// ─────────────────────────── Totales ───────────────────────────

export function TotalesCotizacion({ lineas, className }: { lineas: LineaCotizacion[]; className?: string }) {
  const tot = totales(lineas);
  return (
    <div className={cn("space-y-2 rounded-2xl bg-[#f4efe9] p-4 text-sm", className)}>
      <div className="flex justify-between"><span>Aranceles notariales</span><span className="tabular-nums">{formatCLP(tot.notaria)}</span></div>
      <div className="flex justify-between"><span>Honorarios GESIMPLE</span><span className="tabular-nums">{formatCLP(tot.gesimple)}</span></div>
      <div className="flex items-baseline justify-between border-t border-[#e3d7c9] pt-2">
        <span className="font-semibold">Total cliente</span>
        <span className="font-serif text-2xl font-semibold text-heading tabular-nums">{formatCLP(tot.total)}</span>
      </div>
    </div>
  );
}
