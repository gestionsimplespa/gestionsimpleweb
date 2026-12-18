"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const CLAVE = "gs-intro-vista";
const SALIDA = 800;
/** Si el video no empieza en este tiempo (red lenta, ahorro de batería), se muestra el sitio. */
const ESPERA_MAX = 3500;

const VIDEO = {
  grande: { webm: "/video/gesimple-intro-1920.webm", mp4: "/video/gesimple-intro-1920.mp4" },
  chico: { webm: "/video/gesimple-intro-1100.webm", mp4: "/video/gesimple-intro-1100.mp4" },
  poster: "/video/gesimple-intro-poster.webp",
};

/**
 * Video de bienvenida: una mano entrega la tarjeta GESIMPLE a otra y la tarjeta se acerca.
 * Se reproduce una vez por visita, sin sonido, y luego se desvanece para mostrar el sitio.
 * Se puede saltar con un clic. Con "reducir movimiento" activado no se muestra.
 */
export function IntroVideo() {
  const [estado, setEstado] = useState<"jugando" | "saliendo" | "fin">("jugando");
  const [fuente, setFuente] = useState<(typeof VIDEO)["grande"] | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const terminar = useCallback(() => {
    setEstado((e) => (e === "jugando" ? "saliendo" : e));
  }, []);

  // Decide si mostrar el video y qué tamaño cargar.
  useEffect(() => {
    let omitir = false;
    try {
      omitir =
        !!sessionStorage.getItem(CLAVE) || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      sessionStorage.setItem(CLAVE, "1");
    } catch {
      /* sin sessionStorage: se muestra igual */
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (omitir) return setEstado("fin");
    setFuente(window.matchMedia("(min-width: 768px)").matches ? VIDEO.grande : VIDEO.chico);
  }, []);

  // Reproduce; si no puede o tarda demasiado, pasa directo al sitio.
  useEffect(() => {
    const v = videoRef.current;
    if (!fuente || !v) return;
    let empezo = false;
    const onPlaying = () => (empezo = true);
    v.addEventListener("playing", onPlaying);
    v.play().catch(terminar);
    const t = window.setTimeout(() => !empezo && terminar(), ESPERA_MAX);
    return () => {
      v.removeEventListener("playing", onPlaying);
      window.clearTimeout(t);
    };
  }, [fuente, terminar]);

  useEffect(() => {
    if (estado !== "saliendo") return;
    const t = window.setTimeout(() => setEstado("fin"), SALIDA);
    return () => window.clearTimeout(t);
  }, [estado]);

  if (estado === "fin") return null;

  return (
    <>
      {/* Evita que la portada del video aparezca un instante en visitas repetidas (antes de hidratar). */}
      <script
        dangerouslySetInnerHTML={{
          __html: `try{if(sessionStorage.getItem("${CLAVE}")||matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.classList.add("intro-omitida")}catch(e){}`,
        }}
      />
      <div
        role="presentation"
        onClick={terminar}
        data-jugando={estado === "jugando" ? "" : undefined}
        className={cn(
          "intro-overlay fixed inset-0 z-[100] flex cursor-pointer items-center justify-center overflow-hidden bg-[#efece3] transition-[opacity,transform] ease-[cubic-bezier(0.22,1,0.36,1)]",
          estado === "saliendo" && "pointer-events-none scale-[1.03] opacity-0",
        )}
        style={{ transitionDuration: `${SALIDA}ms` }}
      >
        <div className="intro-video-marco relative aspect-[1920/820] w-[180vw] max-w-none shrink-0 md:w-[min(100vw,234svh)]">
          {fuente ? (
            <video
              ref={videoRef}
              className="absolute inset-0 size-full object-cover"
              poster={VIDEO.poster}
              muted
              playsInline
              preload="auto"
              disablePictureInPicture
              onEnded={terminar}
              onError={terminar}
              aria-label="Una mano entrega la tarjeta de presentación GESIMPLE a otra"
            >
              <source src={fuente.webm} type="video/webm" />
              <source src={fuente.mp4} type="video/mp4" />
            </video>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={VIDEO.poster} alt="" className="absolute inset-0 size-full object-cover" />
          )}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            terminar();
          }}
          className="absolute right-5 bottom-5 rounded-full border border-[#cdbba7] bg-white/70 px-4 py-2 text-[13px] font-medium text-[#735c4a] backdrop-blur transition hover:border-[#735c4a]"
        >
          Saltar
        </button>
      </div>
    </>
  );
}
