"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatCLP } from "@/lib/format";
import { PRIVACIDAD, TERMINOS } from "@/lib/legal";
import { CONTACTO } from "./contacto";

/** Lo que la base de datos entrega al cliente para revisar la cotización (quote_for_acceptance). */
export type CotizacionPublica = {
  code: string;
  client_name: string;
  document_type: string | null;
  number: number;
  items: { nombre: string; cantidad: number; notaria: number; gesimple: number; redacta: boolean; cargo_redaccion: number }[];
  total_notary: number;
  total_fees: number;
  total: number;
  notes: string;
  created_at: string;
  valid_until: string;
  state: "vigente" | "aceptada" | "vencida" | "reemplazada" | "cerrado";
  accepted_at: string | null;
};

const fechaLarga = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Santiago" });
const fechaHora = new Intl.DateTimeFormat("es-CL", {
  day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Santiago",
});

const AVISOS: Record<Exclude<CotizacionPublica["state"], "vigente" | "aceptada">, string> = {
  vencida: "Esta cotización está vencida. Escríbanos y le enviaremos una nueva.",
  reemplazada: "Esta cotización fue reemplazada por una versión más reciente. Revise el último correo que le enviamos.",
  cerrado: "Este trámite ya no está activo. Si necesita ayuda, escríbanos.",
};

function lineaTotal(i: CotizacionPublica["items"][number]) {
  return i.cantidad * (i.notaria + i.gesimple + (i.redacta ? i.cargo_redaccion : 0));
}

export function AceptarCotizacion({ token, inicial }: { token: string; inicial: CotizacionPublica }) {
  const [q, setQ] = useState(inicial);
  const [terminos, setTerminos] = useState(false);
  const [datos, setDatos] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  const vigente = q.state === "vigente";
  const aceptada = q.state === "aceptada";

  async function aceptar() {
    if (!terminos || !datos) return;
    setEnviando(true);
    setError("");
    try {
      // Se llama desde el navegador del cliente: la base registra su IP y navegador.
      const { data, error: e } = await getSupabaseBrowserClient().rpc("accept_tramite_quote", {
        p_token: token,
        p_accept_terms: terminos,
        p_accept_privacy: datos,
        p_terms_version: TERMINOS.version,
        p_privacy_version: PRIVACIDAD.version,
      });
      if (e) throw new Error(e.message);
      setQ(data as CotizacionPublica);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      setError(msg && !/fetch|network/i.test(msg) ? msg : "No fue posible registrar su aceptación. Revise su conexión e intente nuevamente.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold tracking-[0.22em] text-[#9a8068] uppercase">Cotización N.º {q.code}-C{q.number}</p>
        <h1 className="mt-2 font-serif text-3xl leading-tight text-[#35291f] sm:text-4xl">
          {aceptada ? "¡Gracias! Cotización aceptada" : "Revise y acepte su cotización"}
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[#6f6259]">
          {q.client_name}
          {q.document_type ? ` · ${q.document_type}` : ""} · <span className="whitespace-nowrap">Trámite {q.code}</span>
        </p>
      </header>

      {aceptada && (
        <div role="status" className="flex gap-3 rounded-2xl border border-[#b9d3b4] bg-[#eef6ec] p-5 text-[#2f4a2b]">
          <CheckCircle2 className="mt-0.5 size-6 shrink-0" />
          <div className="text-[15px] leading-relaxed">
            <p className="font-semibold">Registramos su aceptación{q.accepted_at ? ` el ${fechaHora.format(new Date(q.accepted_at))} (hora de Chile)` : ""}.</p>
            <p className="mt-1">Aceptó la cotización, los Términos y condiciones y el tratamiento de sus datos personales. Le escribiremos con los siguientes pasos de su trámite.</p>
          </div>
        </div>
      )}

      {!vigente && !aceptada && (
        <div role="alert" className="rounded-2xl border border-[#e6c9a8] bg-[#fbf1e6] p-5 text-[15px] leading-relaxed text-[#6b4a2b]">
          {AVISOS[q.state as keyof typeof AVISOS]}{" "}
          <a href={CONTACTO.whatsapp} className="font-semibold underline">Escribir por WhatsApp</a>
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-[#e2d8cc] bg-white shadow-sm">
        <ul className="divide-y divide-[#efe8df]">
          {q.items.map((i, n) => (
            <li key={n} className="flex items-start justify-between gap-4 px-5 py-3.5 text-[15px]">
              <span className="text-[#35291f]">
                {i.nombre}
                {i.cantidad > 1 && <span className="text-[#8a7a6d]"> × {i.cantidad}</span>}
                {i.redacta && <span className="block text-[13px] text-[#8a7a6d]">Incluye redacción del documento</span>}
              </span>
              <span className="shrink-0 font-medium text-[#35291f] tabular-nums">{formatCLP(lineaTotal(i))}</span>
            </li>
          ))}
        </ul>
        <div className="space-y-1.5 border-t border-[#e2d8cc] bg-[#faf7f3] px-5 py-4 text-[14px] text-[#6f6259]">
          <div className="flex justify-between"><span>Gastos notariales</span><span className="tabular-nums">{formatCLP(q.total_notary)}</span></div>
          <div className="flex justify-between"><span>Honorarios GESIMPLE</span><span className="tabular-nums">{formatCLP(q.total_fees)}</span></div>
          <div className="flex items-baseline justify-between pt-2 text-[#35291f]">
            <span className="font-semibold">Total</span>
            <span className="font-serif text-2xl font-semibold tabular-nums">{formatCLP(q.total)}</span>
          </div>
          <p className="pt-1 text-[13px]">Válida hasta el {fechaLarga.format(new Date(q.valid_until))}.</p>
        </div>
        {q.notes && <p className="border-t border-[#efe8df] px-5 py-3.5 text-[14px] leading-relaxed whitespace-pre-line text-[#6f6259]">{q.notes}</p>}
      </section>

      {vigente && (
        <section className="rounded-2xl border border-[#e2d8cc] bg-white p-5 shadow-sm sm:p-6">
          <h2 className="font-serif text-xl text-[#35291f]">Condiciones del servicio</h2>
          <p className="mt-1.5 text-[14px] leading-relaxed text-[#6f6259]">Para continuar con su trámite, marque ambas casillas.</p>

          <div className="mt-4 space-y-3">
            <label className="flex cursor-pointer gap-3 rounded-xl border border-[#e2d8cc] p-4 text-[15px] leading-relaxed text-[#35291f] has-[:checked]:border-[#7b5d49] has-[:checked]:bg-[#faf6f1]">
              <input
                id="acepto-terminos"
                type="checkbox"
                checked={terminos}
                onChange={(e) => setTerminos(e.target.checked)}
                className="mt-1 size-5 shrink-0 accent-[#7b5d49]"
              />
              <span>
                He leído y acepto los{" "}
                <Link href="/terminos" target="_blank" className="font-semibold text-[#7b5d49] underline">Términos y condiciones</Link>{" "}
                del servicio.
              </span>
            </label>
            <label className="flex cursor-pointer gap-3 rounded-xl border border-[#e2d8cc] p-4 text-[15px] leading-relaxed text-[#35291f] has-[:checked]:border-[#7b5d49] has-[:checked]:bg-[#faf6f1]">
              <input
                id="acepto-datos"
                type="checkbox"
                checked={datos}
                onChange={(e) => setDatos(e.target.checked)}
                className="mt-1 size-5 shrink-0 accent-[#7b5d49]"
              />
              <span>
                Autorizo a GESIMPLE a tratar mis datos personales para gestionar mi trámite, según la{" "}
                <Link href="/privacidad" target="_blank" className="font-semibold text-[#7b5d49] underline">Política de privacidad</Link>.
              </span>
            </label>
          </div>

          {error && <p role="alert" className="mt-4 rounded-lg bg-[#fbeaea] px-4 py-3 text-[14px] text-[#8a2c2c]">{error}</p>}

          <button
            type="button"
            onClick={aceptar}
            disabled={!terminos || !datos || enviando}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#7b5d49] px-6 py-3.5 text-[16px] font-semibold text-white transition hover:bg-[#6a4f3d] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {enviando && <Loader2 className="size-5 animate-spin" />}
            Aceptar cotización y condiciones
          </button>
          <p className="mt-3 text-center text-[13px] text-[#8a7a6d]">
            Guardaremos la fecha y hora de su aceptación como respaldo. ¿Dudas?{" "}
            <a href={CONTACTO.whatsapp} className="underline">Escríbanos por WhatsApp</a>.
          </p>
        </section>
      )}
    </div>
  );
}
