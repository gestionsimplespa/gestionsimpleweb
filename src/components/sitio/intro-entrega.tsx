"use client";

import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Duración de la animación antes de mostrar el sitio (ms). */
const DURACION = 4300;
const SALIDA = 700;
const CLAVE = "gs-intro-vista";

/**
 * Animación de bienvenida (inspirada en el sticker de la marca): bajo el logo, una mano
 * entrega la tarjeta de presentación GESIMPLE y otra mano la recibe.
 * Se muestra una vez por visita (sessionStorage) y se puede saltar con un clic.
 * Con "reducir movimiento" activado no se muestra.
 */
export function IntroEntrega() {
  const [estado, setEstado] = useState<"jugando" | "saliendo" | "fin">("jugando");

  const terminar = useCallback(() => {
    setEstado((e) => (e === "jugando" ? "saliendo" : e));
  }, []);

  useEffect(() => {
    let omitir = false;
    try {
      omitir =
        !!sessionStorage.getItem(CLAVE) || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      sessionStorage.setItem(CLAVE, "1");
    } catch {
      /* sin sessionStorage: se muestra igual */
    }
    if (omitir) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setEstado("fin");
      return;
    }
    const t = window.setTimeout(terminar, DURACION);
    return () => window.clearTimeout(t);
  }, [terminar]);

  useEffect(() => {
    if (estado !== "saliendo") return;
    const t = window.setTimeout(() => setEstado("fin"), SALIDA);
    return () => window.clearTimeout(t);
  }, [estado]);

  if (estado === "fin") return null;

  return (
    <>
      {/* Evita que la animación aparezca un instante en visitas repetidas (antes de hidratar). */}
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
          "intro-overlay fixed inset-0 z-[100] flex cursor-pointer items-center justify-center overflow-hidden bg-[#f5efe6] transition-[opacity,transform] ease-[cubic-bezier(0.22,1,0.36,1)]",
          estado === "saliendo" && "pointer-events-none -translate-y-6 opacity-0",
        )}
        style={{ transitionDuration: `${SALIDA}ms` }}
      >
        <EscenaEntrega />

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            terminar();
          }}
          className="absolute right-5 bottom-5 rounded-full border border-[#cdbba7] bg-white/70 px-4 py-2 text-[13px] font-medium text-[#735c4a] transition hover:border-[#735c4a]"
        >
          Saltar
        </button>
      </div>
    </>
  );
}

/** Escena en SVG (1000×620): logo arriba y la tarjeta que pasa de la mano derecha a la izquierda. */
function EscenaEntrega() {
  return (
    <svg
      viewBox="0 0 1000 620"
      overflow="visible"
      className="w-[170vw] max-w-none shrink-0 sm:w-[min(100vw,145svh)]"
      role="img"
      aria-label="Una mano entrega la tarjeta de presentación GESIMPLE a otra mano"
    >
      <defs>
        <linearGradient id="gs-piel" gradientUnits="userSpaceOnUse" x1="80" y1="0" x2="480" y2="170">
          <stop offset="0" stopColor="#f7dfcf" />
          <stop offset="0.55" stopColor="#efc8b0" />
          <stop offset="1" stopColor="#e0ae93" />
        </linearGradient>
        <linearGradient id="gs-carton" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#faf6f0" />
          <stop offset="1" stopColor="#ede3d5" />
        </linearGradient>
        <filter id="gs-sombra-tarjeta" x="-25%" y="-25%" width="150%" height="170%">
          <feDropShadow dx="0" dy="12" stdDeviation="12" floodColor="#5a4330" floodOpacity="0.28" />
        </filter>
        <filter id="gs-sombra-mano" x="-20%" y="-30%" width="140%" height="170%">
          <feDropShadow dx="0" dy="8" stdDeviation="9" floodColor="#5a4330" floodOpacity="0.2" />
        </filter>
        <filter id="gs-sombra-pulgar" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="-1" dy="4" stdDeviation="3.5" floodColor="#5a4330" floodOpacity="0.22" />
        </filter>
        <clipPath id="gs-recorte-tarjeta">
          <rect x="-150" y="-86" width="300" height="172" rx="9" />
        </clipPath>

        {/* Mano derecha, con el centro de la tarjeta como origen. Parte que queda detrás de la tarjeta. */}
        <g id="gs-mano-atras">
          <path
            filter="url(#gs-sombra-mano)"
            fill="url(#gs-piel)"
            d="M1150,96 L480,58 C400,50 320,42 250,44 C205,46 165,52 140,62 C116,72 94,88 82,100 C74,110 82,121 94,116 C108,108 120,100 134,98 C130,110 138,121 150,117 C162,112 172,106 184,104 C186,115 194,122 206,117 C218,112 228,108 240,108 C252,110 262,116 272,124 C320,140 400,150 480,152 L1150,190 Z"
          />
          <path
            d="M134,98 C142,94 152,93 160,95 M184,104 C192,100 200,100 208,102 M240,108 C246,105 254,105 260,107"
            stroke="#d39b80"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
            opacity="0.65"
          />
          <ellipse cx="89" cy="109" rx="7" ry="4.6" transform="rotate(-38 89 109)" fill="#fcece2" />
          <ellipse cx="143" cy="111" rx="6.4" ry="4.4" transform="rotate(-28 143 111)" fill="#fcece2" />
          <ellipse cx="198" cy="112" rx="6" ry="4.2" transform="rotate(-20 198 112)" fill="#fcece2" />
        </g>
        {/* Pulgar, por delante de la tarjeta. */}
        <g id="gs-mano-pulgar">
          <path
            filter="url(#gs-sombra-pulgar)"
            fill="url(#gs-piel)"
            d="M300,46 C260,40 215,26 178,10 C160,2 140,-6 128,0 C118,6 120,18 132,24 C160,38 200,56 240,72 C262,80 286,74 300,62 Z"
          />
          <path
            d="M131,6 C134,-1 145,-2 151,4 C154,10 147,16 139,14 C133,13 129,10 131,6 Z"
            fill="#fcece2"
          />
          <path d="M196,52 C210,58 224,64 236,68" stroke="#d39b80" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.5" />
        </g>
      </defs>

      {/* Logo */}
      <image className="intro-logo" href="/brand/gesimple-logo.svg" x="365" y="18" width="270" height="212" />

      {/* Partes de las manos que quedan detrás de la tarjeta */}
      <g className="intro-mano-der">
        <use href="#gs-mano-atras" />
      </g>
      <g className="intro-mano-izq">
        <g transform="scale(-1,1)">
          <use href="#gs-mano-atras" />
        </g>
      </g>

      {/* Tarjeta de presentación */}
      <g className="intro-tarjeta">
        <g filter="url(#gs-sombra-tarjeta)">
          <rect x="-150" y="-86" width="300" height="172" rx="9" fill="url(#gs-carton)" />
          <g clipPath="url(#gs-recorte-tarjeta)" opacity="0.32">
            <image href="/brand/huella-tl.svg" x="-196" y="-134" width="136" height="136" />
            <image href="/brand/huella-br.svg" x="66" y="18" width="136" height="136" />
          </g>
          <image href="/brand/gesimple-logo.svg" x="-62" y="-64" width="124" height="97" />
        </g>
      </g>

      {/* Pulgares, por delante de la tarjeta */}
      <g className="intro-mano-der">
        <use href="#gs-mano-pulgar" />
      </g>
      <g className="intro-mano-izq">
        <g transform="scale(-1,1)">
          <use href="#gs-mano-pulgar" />
        </g>
      </g>
    </svg>
  );
}
