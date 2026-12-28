import type { Metadata } from "next";
import { createClient } from "@supabase/supabase-js";
import { AceptarCotizacion, type CotizacionPublica } from "@/components/sitio/aceptar-cotizacion";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/supabase/config";

/**
 * Página pública (sin sesión) a la que lleva el enlace del correo de la cotización.
 * El cliente revisa la cotización y acepta los Términos y condiciones y el tratamiento
 * de sus datos. El enlace es único por cotización; la base de datos solo entrega los
 * datos mínimos (sin RUT, dirección, teléfono ni documentos).
 */
export const metadata: Metadata = {
  title: "Aceptar cotización",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function cargar(token: string): Promise<CotizacionPublica | null> {
  if (!isSupabaseConfigured || !UUID_RE.test(token)) return null;
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.rpc("quote_for_acceptance", { p_token: token });
  if (error || !data) return null;
  return data as CotizacionPublica;
}

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const cotizacion = await cargar(token);

  return (
    <div className="mx-auto max-w-2xl px-5 pt-10 pb-16 sm:pt-14">
      {cotizacion ? (
        <AceptarCotizacion token={token} inicial={cotizacion} />
      ) : (
        <div className="rounded-2xl border border-[#e2d8cc] bg-white p-7 text-center shadow-sm">
          <h1 className="font-serif text-2xl text-[#35291f]">Enlace no válido</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-[#6f6259]">
            No encontramos esta cotización. Revise que el enlace esté completo o escríbanos para enviarle uno nuevo.
          </p>
        </div>
      )}
    </div>
  );
}
