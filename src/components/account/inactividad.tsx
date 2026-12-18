"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

/** Minutos sin actividad tras los cuales se cierra la sesión. */
export const MINUTOS_INACTIVIDAD = 30;
const LIMITE = MINUTOS_INACTIVIDAD * 60_000;
/** Se avisa este tiempo antes del cierre, con opción de seguir conectado. */
const AVISO = 2 * 60_000;
/** Cada cuánto se revisa el tiempo inactivo. */
const REVISION = 5_000;
/** Como mínimo, cada cuánto se guarda la última actividad (evita escribir en cada movimiento). */
const GUARDADO = 10_000;

/**
 * Última actividad compartida entre pestañas: si el usuario trabaja en una, las demás no se cierran.
 * Va asociada a la sesión de Supabase (session_id del token), para que una marca antigua de una
 * sesión anterior no cierre una sesión recién iniciada.
 */
const CLAVE = "gs-ultima-actividad";
type Marca = { t: number; s: string };

function leer(): Marca | null {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE) ?? "null");
    return v && typeof v.t === "number" && typeof v.s === "string" ? v : null;
  } catch {
    return null;
  }
}

function guardar(m: Marca) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(m));
  } catch {
    /* almacenamiento no disponible: el control sigue funcionando en esta pestaña */
  }
}

/** Borra la marca de actividad (al cerrar sesión). */
export function olvidarActividad() {
  try {
    localStorage.removeItem(CLAVE);
  } catch {
    /* sin almacenamiento */
  }
}

/** Identificador de la sesión de Supabase, tomado del token de acceso. */
function idSesion(accessToken: string): string {
  try {
    const payload = accessToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(payload));
    return String(claims.session_id ?? claims.sub ?? "");
  } catch {
    return "";
  }
}

function mmss(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * Cierra la sesión tras {@link MINUTOS_INACTIVIDAD} minutos sin actividad (mouse, teclado, toque o
 * desplazamiento) en ninguna pestaña del portal. Dos minutos antes muestra un aviso para seguir conectado.
 */
export function CierrePorInactividad() {
  const sesion = useRef<string | null>(null);
  const ultimoGuardado = useRef(0);
  const cerrando = useRef(false);
  const [restante, setRestante] = useState<number | null>(null);
  const avisoAbierto = restante !== null;
  const avisoRef = useRef(false);
  useEffect(() => {
    avisoRef.current = avisoAbierto;
  }, [avisoAbierto]);

  const registrar = useCallback((forzar = false) => {
    const s = sesion.current;
    if (!s || cerrando.current) return;
    const ahora = Date.now();
    if (!forzar && ahora - ultimoGuardado.current < GUARDADO) return;
    ultimoGuardado.current = ahora;
    guardar({ t: ahora, s });
  }, []);

  const cerrar = useCallback(async () => {
    if (cerrando.current) return;
    cerrando.current = true;
    olvidarActividad();
    // Solo este dispositivo: no cierra la sesión abierta en otros equipos.
    await getSupabaseBrowserClient().auth.signOut({ scope: "local" }).catch(() => {});
    window.location.replace("/login?motivo=inactividad");
  }, []);

  const revisar = useCallback(() => {
    const s = sesion.current;
    if (!s || cerrando.current) return;
    const m = leer();
    if (!m || m.s !== s) {
      // Sesión nueva (o marca de otra sesión): empieza a contar desde ahora.
      registrar(true);
      setRestante(null);
      return;
    }
    const inactivo = Date.now() - m.t;
    if (inactivo >= LIMITE) void cerrar();
    else if (inactivo >= LIMITE - AVISO) setRestante(LIMITE - inactivo);
    else setRestante(null);
  }, [cerrar, registrar]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let activo = true;
    const sb = getSupabaseBrowserClient();

    sb.auth.getSession().then(({ data }) => {
      if (!activo || !data.session) return;
      sesion.current = idSesion(data.session.access_token) || data.session.user.id;
      // Si el equipo quedó con la sesión abierta y se retoma después del límite, se cierra al entrar.
      revisar();
    });

    // Mientras se muestra el aviso, moverse no basta: hay que pulsar "Seguir conectado".
    const alActuar = () => {
      if (!avisoRef.current) registrar();
    };
    const eventos = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"] as const;
    eventos.forEach((e) => window.addEventListener(e, alActuar, { passive: true, capture: true }));

    // Al volver a la pestaña (o despertar el equipo) se revisa de inmediato.
    const alVolver = () => {
      if (document.visibilityState === "visible") revisar();
    };
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("focus", alVolver);

    const intervalo = window.setInterval(revisar, REVISION);
    return () => {
      activo = false;
      eventos.forEach((e) => window.removeEventListener(e, alActuar, { capture: true }));
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("focus", alVolver);
      window.clearInterval(intervalo);
    };
  }, [registrar, revisar]);

  // Cuenta regresiva visible mientras el aviso está abierto.
  useEffect(() => {
    if (!avisoAbierto) return;
    const id = window.setInterval(revisar, 1000);
    return () => window.clearInterval(id);
  }, [avisoAbierto, revisar]);

  const seguir = () => {
    registrar(true);
    setRestante(null);
  };

  return (
    <AlertDialog open={avisoAbierto} onOpenChange={(o) => !o && seguir()}>
      <AlertDialogContent className="bg-card sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 font-serif text-2xl font-semibold text-heading">
            <Clock className="size-5 text-primary" />
            ¿Sigue ahí?
          </AlertDialogTitle>
          <AlertDialogDescription className="text-left">
            Por seguridad, la sesión se cerrará por inactividad en{" "}
            <strong className="font-semibold text-foreground tabular-nums">{mmss(restante ?? 0)}</strong>.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="bg-[#f4efe9]">
          <AlertDialogAction variant="outline" onClick={() => void cerrar()}>
            Cerrar sesión
          </AlertDialogAction>
          <AlertDialogAction onClick={seguir}>Seguir conectado</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
