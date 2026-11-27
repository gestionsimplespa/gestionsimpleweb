"use client";

import { Info } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";

/** Aviso permanente cuando la app NO está conectada a Supabase. */
export function ModeBanner() {
  const { mode } = useApp();
  if (mode !== "local") return null;
  return (
    <div
      role="status"
      className="mb-6 flex flex-col gap-2 rounded-xl bg-banner px-4 py-3 text-[13px] text-[#2e241e] sm:flex-row sm:items-center sm:gap-4"
    >
      <span className="flex items-center gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#6e4e3a] text-white">
          <Info className="size-[18px]" strokeWidth={2.2} />
        </span>
        <strong className="font-semibold whitespace-nowrap">Modo local.</strong>
      </span>
      <span className="hidden h-5 w-px bg-[#4b382b]/60 sm:block" aria-hidden />
      <span className="leading-snug">
        Supabase no está configurado: los datos se guardan solo en este navegador y <strong>no tienen respaldo en servidor</strong>.
        Configure las variables de Supabase (ver README) para el uso real con autenticación y almacenamiento seguro.
      </span>
    </div>
  );
}
