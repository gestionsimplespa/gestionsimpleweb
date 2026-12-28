/**
 * PDF de la cotización (A4), con la identidad de GESIMPLE. Se genera en el navegador con pdf-lib.
 */
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import { formatCLP } from "@/lib/format";
import { formatRut } from "@/lib/rut";
import type { Tramite, TramiteQuote } from "@/lib/tramites/types";
import { honorarioUnitario, totalLinea } from "./calculo";

const CONTACTO = { telefono: "+56 9 2007 5810", correo: "gestionsimple.spa@gmail.com", web: "gesimple.cl" };

const C = {
  oscuro: rgb(0x35 / 255, 0x29 / 255, 0x1f / 255),
  primario: rgb(0x73 / 255, 0x5c / 255, 0x4a / 255),
  texto: rgb(0x4a / 255, 0x3b / 255, 0x30 / 255),
  suave: rgb(0x9a / 255, 0x80 / 255, 0x68 / 255),
  linea: rgb(0xe3 / 255, 0xd7 / 255, 0xc9 / 255),
  fondo: rgb(0xf4 / 255, 0xef / 255, 0xe9 / 255),
  claro: rgb(0xf7 / 255, 0xf4 / 255, 0xef / 255),
  blanco: rgb(1, 1, 1),
};

const A4: [number, number] = [595.28, 841.89];
const M = 48; // margen

/** Las fuentes estándar del PDF solo admiten WinAnsi: se reemplazan los caracteres que no puede dibujar. */
const EXTRA = new Set("“”‘’–—•…€·ºª¡¿".split(""));
function seguro(s: string): string {
  return Array.from(s.normalize("NFC"))
    .map((ch) => {
      const c = ch.codePointAt(0)!;
      if ((c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) || EXTRA.has(ch)) return ch;
      if (ch === "\t") return " ";
      return "?";
    })
    .join("");
}

function partir(texto: string, font: PDFFont, size: number, ancho: number): string[] {
  const out: string[] = [];
  for (const parrafo of texto.split(/\r?\n/).map(seguro)) {
    let linea = "";
    for (const palabra of parrafo.split(/\s+/).filter(Boolean)) {
      const prueba = linea ? `${linea} ${palabra}` : palabra;
      if (font.widthOfTextAtSize(prueba, size) <= ancho) linea = prueba;
      else {
        if (linea) out.push(linea);
        linea = palabra;
        // Palabra más larga que el ancho: se corta.
        while (font.widthOfTextAtSize(linea, size) > ancho && linea.length > 1) {
          let i = linea.length - 1;
          while (i > 1 && font.widthOfTextAtSize(linea.slice(0, i), size) > ancho) i--;
          out.push(linea.slice(0, i));
          linea = linea.slice(i);
        }
      }
    }
    out.push(linea);
  }
  return out;
}

async function imagen(doc: PDFDocument, url: string): Promise<PDFImage | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await doc.embedPng(await res.arrayBuffer());
  } catch {
    return null;
  }
}

const fecha = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric" });

export function numeroCotizacion(t: Pick<Tramite, "code">, q: Pick<TramiteQuote, "number">) {
  return `${t.code}-C${q.number}`;
}

export function venceEl(q: Pick<TramiteQuote, "created_at" | "valid_days">): Date {
  const d = new Date(q.created_at);
  d.setDate(d.getDate() + q.valid_days);
  return d;
}

/** Datos del encabezado del PDF. */
type Encabezado = {
  /** Texto bajo "COTIZACIÓN" (ej: "N.º GS-2026-0001-C1"). */
  referencia: string;
  datos: { etiqueta: string; valor: string }[];
};

/** Cotización formal de un trámite (numerada). */
export function cotizacionPdf(t: Tramite, q: TramiteQuote): Promise<Uint8Array> {
  return generar(
    {
      referencia: `N.º ${numeroCotizacion(t, q)}`,
      datos: [
        { etiqueta: t.client_type === "empresa" ? "Razón social" : "Cliente", valor: t.client_name },
        { etiqueta: "Trámite", valor: `${t.code}${t.document_type ? ` · ${t.document_type}` : ""}` },
        { etiqueta: "RUT", valor: t.client_rut ? formatRut(t.client_rut) : "" },
        { etiqueta: "Contacto", valor: [t.client_email, t.client_phone].filter(Boolean).join(" · ") },
      ],
    },
    q,
  );
}

/** Cotización rápida del dashboard: sin trámite ni número; el cliente es opcional. */
export function cotizacionRapidaPdf(
  cliente: string,
  q: Pick<TramiteQuote, "items" | "total_notary" | "total_fees" | "total" | "valid_days" | "notes" | "created_at">,
): Promise<Uint8Array> {
  return generar(
    {
      referencia: "Cotización preliminar",
      datos: cliente.trim() ? [{ etiqueta: "Cliente", valor: cliente.trim() }] : [],
    },
    q,
  );
}

async function generar(
  enc: Encabezado,
  q: Pick<TramiteQuote, "items" | "total_notary" | "total_fees" | "total" | "valid_days" | "notes" | "created_at">,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Cotización ${enc.referencia.replace(/^N\.º /, "")}`);
  doc.setAuthor("GESIMPLE");
  doc.setCreator("GESIMPLE · gesimple.cl");
  doc.setLanguage("es-CL");

  const [regular, negrita, serif, logo, huellaTl, huellaBr] = await Promise.all([
    doc.embedFont(StandardFonts.Helvetica),
    doc.embedFont(StandardFonts.HelveticaBold),
    doc.embedFont(StandardFonts.TimesRomanBold),
    imagen(doc, "/brand/gesimple-logo-cotizacion.png"),
    imagen(doc, "/brand/huella-tl-cotizacion.png"),
    imagen(doc, "/brand/huella-br-cotizacion.png"),
  ]);

  const ancho = A4[0] - M * 2;
  let page: PDFPage = doc.addPage(A4);
  const paginas: PDFPage[] = [page];
  let y = A4[1] - M;

  const texto = (s: string, x: number, yy: number, o: { font?: PDFFont; size?: number; color?: ReturnType<typeof rgb>; alinear?: "der" | "centro" } = {}) => {
    const font = o.font ?? regular;
    const size = o.size ?? 9.5;
    const v = seguro(s);
    const w = font.widthOfTextAtSize(v, size);
    const xx = o.alinear === "der" ? x - w : o.alinear === "centro" ? x - w / 2 : x;
    page.drawText(v, { x: xx, y: yy, size, font, color: o.color ?? C.texto });
  };

  const decorar = (p: PDFPage) => {
    if (huellaTl) p.drawImage(huellaTl, { x: -20, y: A4[1] - 150, width: 170, height: 170, opacity: 0.22 });
    if (huellaBr) p.drawImage(huellaBr, { x: A4[0] - 150, y: -14, width: 170, height: 150, opacity: 0.22 });
  };
  decorar(page);

  const nuevaPagina = () => {
    page = doc.addPage(A4);
    paginas.push(page);
    decorar(page);
    y = A4[1] - M;
  };

  // ── Encabezado: logo + datos de la cotización ──
  const logoAlto = 86;
  if (logo) {
    const w = (logo.width / logo.height) * logoAlto;
    page.drawImage(logo, { x: M, y: y - logoAlto, width: w, height: logoAlto });
  } else {
    texto("GESIMPLE", M, y - 30, { font: serif, size: 26, color: C.oscuro });
  }
  const der = A4[0] - M;
  texto("COTIZACIÓN", der, y - 22, { font: serif, size: 24, color: C.oscuro, alinear: "der" });
  texto(enc.referencia, der, y - 40, { font: negrita, size: 10, color: C.primario, alinear: "der" });
  texto(`Fecha: ${fecha.format(new Date(q.created_at))}`, der, y - 56, { size: 9, color: C.texto, alinear: "der" });
  texto(`Válida hasta: ${fecha.format(venceEl(q))} (${q.valid_days} días)`, der, y - 69, { size: 9, color: C.texto, alinear: "der" });
  y -= logoAlto + 18;
  page.drawLine({ start: { x: M, y }, end: { x: der, y }, thickness: 1, color: C.linea });
  y -= 22;

  // ── Cliente y trámite ──
  const col2 = M + ancho / 2 + 10;
  const dato = (etiqueta: string, valor: string, x: number, yy: number, w: number) => {
    texto(etiqueta.toUpperCase(), x, yy, { font: negrita, size: 7.5, color: C.suave });
    const lineas = partir(valor || "—", regular, 10, w);
    lineas.slice(0, 2).forEach((l, i) => texto(l, x, yy - 13 - i * 12, { size: 10, color: C.oscuro }));
    return 13 + Math.min(lineas.length, 2) * 12 + 8;
  };
  const wCol = ancho / 2 - 10;
  // Dos columnas: los datos pares a la izquierda y los impares a la derecha.
  let y1 = y;
  let y2 = y;
  enc.datos.forEach((d, i) => {
    if (i % 2 === 0) y1 -= dato(d.etiqueta, d.valor, M, y1, wCol);
    else y2 -= dato(d.etiqueta, d.valor, col2, y2, wCol);
  });
  y = Math.min(y1, y2) - (enc.datos.length ? 6 : 0);

  // ── Tabla de trámites ──
  const cols = [
    { titulo: "Trámite", x: M + 10, w: 232 },
    { titulo: "Cant.", x: M + 268, w: 30, der: true },
    { titulo: "Notaría", x: M + 336, w: 62, der: true },
    { titulo: "GESIMPLE", x: M + 410, w: 62, der: true },
    { titulo: "Total", x: der - 10, w: 70, der: true },
  ];
  const encabezadoTabla = () => {
    page.drawRectangle({ x: M, y: y - 8, width: ancho, height: 24, color: C.oscuro });
    for (const c of cols) {
      texto(c.titulo.toUpperCase(), c.der ? c.x : c.x, y, { font: negrita, size: 8, color: C.blanco, alinear: c.der ? "der" : undefined });
    }
    y -= 26;
  };
  encabezadoTabla();
  texto("Valores unitarios en Notaría y GESIMPLE; el total considera la cantidad.", M, y + 2 - 0, { size: 7.5, color: C.suave });
  y -= 14;

  q.items.forEach((l, i) => {
    const lineas = partir(l.nombre, regular, 9.5, cols[0].w);
    const sub = l.redacta ? `Incluye redacción por GESIMPLE (${formatCLP(l.cargo_redaccion)} c/u)` : "";
    const alto = lineas.length * 12 + (sub ? 11 : 0) + 12;
    if (y - alto < M + 150) {
      nuevaPagina();
      encabezadoTabla();
    }
    if (i % 2 === 0) page.drawRectangle({ x: M, y: y - alto + 12, width: ancho, height: alto, color: C.claro, opacity: 0.9 });
    lineas.forEach((ln, j) => texto(ln, cols[0].x, y - j * 12, { size: 9.5, color: C.oscuro }));
    if (sub) texto(sub, cols[0].x, y - lineas.length * 12 + 1, { size: 7.5, color: C.primario });
    texto(String(l.cantidad), cols[1].x, y, { size: 9.5, alinear: "der" });
    texto(formatCLP(l.notaria), cols[2].x, y, { size: 9.5, alinear: "der" });
    texto(formatCLP(honorarioUnitario(l)), cols[3].x, y, { size: 9.5, alinear: "der" });
    texto(formatCLP(totalLinea(l)), cols[4].x, y, { font: negrita, size: 9.5, color: C.oscuro, alinear: "der" });
    y -= alto;
  });
  page.drawLine({ start: { x: M, y: y + 8 }, end: { x: der, y: y + 8 }, thickness: 1, color: C.linea });
  y -= 10;

  // ── Totales ──
  const xEt = der - 210;
  texto("Aranceles notariales", xEt, y, { size: 10 });
  texto(formatCLP(q.total_notary), der - 10, y, { size: 10, alinear: "der" });
  y -= 16;
  texto("Honorarios GESIMPLE", xEt, y, { size: 10 });
  texto(formatCLP(q.total_fees), der - 10, y, { size: 10, alinear: "der" });
  y -= 14;
  page.drawRectangle({ x: xEt - 12, y: y - 22, width: der - xEt + 12, height: 32, color: C.primario });
  texto("TOTAL", xEt, y - 11, { font: negrita, size: 11, color: C.blanco });
  texto(formatCLP(q.total), der - 10, y - 12, { font: negrita, size: 15, color: C.blanco, alinear: "der" });
  y -= 50;

  // ── Observaciones ──
  if (q.notes.trim()) {
    const lineas = partir(q.notes, regular, 9.5, ancho - 24);
    const alto = 26 + lineas.length * 12.5;
    if (y - alto < M + 40) nuevaPagina();
    page.drawRectangle({ x: M, y: y - alto + 10, width: ancho, height: alto, color: C.fondo });
    texto("OBSERVACIONES", M + 12, y - 4, { font: negrita, size: 7.5, color: C.suave });
    lineas.forEach((ln, j) => texto(ln, M + 12, y - 20 - j * 12.5, { size: 9.5 }));
    y -= alto + 8;
  }

  // ── Pie en todas las páginas ──
  paginas.forEach((p, i) => {
    page = p;
    p.drawLine({ start: { x: M, y: M + 14 }, end: { x: der, y: M + 14 }, thickness: 0.8, color: C.linea });
    texto("GESIMPLE · Gestionamos. Simplificamos.", M, M, { font: negrita, size: 8, color: C.primario });
    texto(`${CONTACTO.telefono} · ${CONTACTO.correo} · ${CONTACTO.web}`, A4[0] / 2 + 30, M, { size: 8, color: C.suave, alinear: "centro" });
    if (paginas.length > 1) texto(`Página ${i + 1} de ${paginas.length}`, der, M, { size: 8, color: C.suave, alinear: "der" });
  });

  return doc.save();
}

/** Descarga el PDF en el navegador. */
export function descargarPdf(bytes: Uint8Array, nombre: string) {
  const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
