"use client";

import { useMemo } from "react";
import { useApp } from "@/components/providers/app-provider";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { LocalPanel } from "@/lib/panel/local";
import { SupabasePanel } from "@/lib/panel/supabase";
import type { PanelRepository } from "@/lib/panel/types";

/** Repositorio de recordatorios y recaudación según el modo de la aplicación. */
export function usePanel(): PanelRepository {
  const { mode, user } = useApp();
  return useMemo(
    () => (mode === "supabase" ? new SupabasePanel(getSupabaseBrowserClient()) : new LocalPanel(user)),
    [mode, user],
  );
}
