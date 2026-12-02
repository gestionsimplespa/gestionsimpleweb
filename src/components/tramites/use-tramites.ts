"use client";

import { useMemo } from "react";
import { useApp } from "@/components/providers/app-provider";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { LocalTramites } from "@/lib/tramites/local";
import { SupabaseTramites } from "@/lib/tramites/supabase";
import type { TramitesRepository } from "@/lib/tramites/types";

/** Repositorio de trámites según el modo de la aplicación (Supabase o local). */
export function useTramites(): TramitesRepository {
  const { mode, user } = useApp();
  return useMemo(
    () => (mode === "supabase" ? new SupabaseTramites(getSupabaseBrowserClient()) : new LocalTramites(user)),
    [mode, user],
  );
}
