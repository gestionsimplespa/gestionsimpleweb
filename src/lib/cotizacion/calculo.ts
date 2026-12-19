/**
 * Cálculo de cotizaciones: replica las fórmulas de la hoja "Calculadora" del Excel.
 *   Honorario GESIMPLE (G) = Tarifa GESIMPLE (D) + (¿GESIMPLE redacta? ? Cargo de redacción (F) : 0)
 *   Total cliente (H)      = Cantidad (B) × (Tarifa notaría (C) + Honorario GESIMPLE (G))
 */
import { CARGO_REDACCION } from "./tarifas";

export type LineaCotizacion = {
  /** Id de la tarifa del Excel, o "manual" para un trámite que no está en la lista. */
  tarifa_id: string;
  nombre: string;
  cantidad: number;
  /** Tarifa notaría por unidad (CLP). */
  notaria: number;
  /** Tarifa GESIMPLE por unidad, sin redacción (CLP). */
  gesimple: number;
  redacta: boolean;
  /** Cargo de redacción por unidad vigente al cotizar (CLP). */
  cargo_redaccion: number;
};

export type TotalesCotizacion = {
  /** Suma de cantidad × tarifa notaría. */
  notaria: number;
  /** Suma de cantidad × honorario GESIMPLE (incluye redacción). */
  gesimple: number;
  total: number;
};

export const MAX_LINEAS = 30;
export const MAX_CANTIDAD = 99;
export const MAX_MONTO = 10_000_000;

export function honorarioUnitario(l: Pick<LineaCotizacion, "gesimple" | "redacta" | "cargo_redaccion">): number {
  return l.gesimple + (l.redacta ? l.cargo_redaccion : 0);
}

export function totalLinea(l: LineaCotizacion): number {
  return l.cantidad * (l.notaria + honorarioUnitario(l));
}

export function totales(lineas: LineaCotizacion[]): TotalesCotizacion {
  let notaria = 0;
  let gesimple = 0;
  for (const l of lineas) {
    notaria += l.cantidad * l.notaria;
    gesimple += l.cantidad * honorarioUnitario(l);
  }
  return { notaria, gesimple, total: notaria + gesimple };
}

export function nuevaLinea(t: { id: string; nombre: string; notaria: number; gesimple: number }, redacta: boolean): LineaCotizacion {
  return {
    tarifa_id: t.id,
    nombre: t.nombre,
    cantidad: 1,
    notaria: t.notaria,
    gesimple: t.gesimple,
    redacta,
    cargo_redaccion: CARGO_REDACCION,
  };
}

/** Devuelve el primer problema de la cotización, o null si es válida. */
export function validarLineas(lineas: LineaCotizacion[]): string | null {
  if (lineas.length === 0) return "Agregue al menos un trámite a la cotización.";
  if (lineas.length > MAX_LINEAS) return `La cotización admite hasta ${MAX_LINEAS} líneas.`;
  for (const l of lineas) {
    const n = l.nombre.trim();
    if (n.length < 2 || n.length > 200) return "Cada línea debe tener una descripción (2 a 200 caracteres).";
    if (!Number.isInteger(l.cantidad) || l.cantidad < 1 || l.cantidad > MAX_CANTIDAD) return `La cantidad de “${n}” debe estar entre 1 y ${MAX_CANTIDAD}.`;
    for (const v of [l.notaria, l.gesimple, l.cargo_redaccion]) {
      if (!Number.isInteger(v) || v < 0 || v > MAX_MONTO) return `Revise los montos de “${n}”.`;
    }
  }
  return null;
}
