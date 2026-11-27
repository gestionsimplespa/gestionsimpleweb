"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/app-provider";
import { formatNumber } from "@/lib/format";
import { SYNC_INTERVAL_MS, isDue, syncSource } from "@/lib/sync";

/**
 * Mientras GESIMPLE esté abierto, revisa cada 5 minutos las fuentes de Drive conectadas
 * y crea una versión nueva del registro de firmas cuando el archivo cambia.
 */
export function SourceAutoSync() {
  const { repo, notifyDataChanged } = useApp();
  const running = useRef(false);

  useEffect(() => {
    const run = async () => {
      if (running.current || document.visibilityState !== "visible") return;
      running.current = true;
      try {
        const sources = await repo.listSources();
        for (const s of sources.filter((x) => isDue(x))) {
          try {
            const imp = await syncSource(repo, s);
            if (imp) {
              toast.info("Registro de firmas actualizado desde Google Drive", {
                description: `${s.name} · ${formatNumber(imp.row_count)} registros`,
              });
            }
          } catch {
            /* el error queda registrado en la fuente y se muestra en Registro de firmas */
          } finally {
            notifyDataChanged();
          }
        }
      } catch {
        /* sin conexión o sin permisos: se reintenta en la próxima vuelta */
      } finally {
        running.current = false;
      }
    };
    const first = setTimeout(run, 2_000);
    const timer = setInterval(run, SYNC_INTERVAL_MS);
    const onVisible = () => document.visibilityState === "visible" && run();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [repo, notifyDataChanged]);

  return null;
}
