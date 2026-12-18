"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

/** Duración de la animación antes de mostrar el sitio (ms). */
const DURACION = 3600;
const SALIDA = 700;
const CLAVE = "gs-intro-vista";

/**
 * Animación de bienvenida: una mano entrega la tarjeta GESIMPLE a otra.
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
          "intro-overlay fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-[#f7f4ef] px-4 transition-[opacity,transform] ease-[cubic-bezier(0.22,1,0.36,1)]",
          estado === "saliendo" && "pointer-events-none -translate-y-6 opacity-0",
        )}
        style={{ transitionDuration: `${SALIDA}ms` }}
      >
        {/* Huellas de la marca */}
        <div aria-hidden className="pointer-events-none absolute inset-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/huella-tl.svg" alt="" className="intro-fade absolute -top-8 -left-10 w-44 opacity-60 sm:w-72" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/huella-br.svg"
            alt=""
            className="intro-fade absolute -right-10 -bottom-8 w-48 opacity-60 sm:w-80"
          />
        </div>

        <svg
          viewBox="0 0 800 300"
          className="relative w-[175vw] max-w-none shrink-0 sm:w-[min(96vw,820px)]"
          role="img"
          aria-label="Una mano entrega la tarjeta GESIMPLE a otra mano"
        >
          <defs>
            <g id="gs-mano">
              {/* Manga */}
              <path d="M-190,-20 L-6,-22 L-6,24 L-190,30 Z" fill="#35291f" />
              <path d="M-18,-25 L4,-25 L4,27 L-18,27 Z" fill="#735c4a" />
              <circle cx="-7" cy="14" r="2.6" fill="#e9dccb" />
              {/* Mano con la palma hacia arriba */}
              <path
                d="M2,-16 C20,-18 34,-20 44,-24 C56,-36 72,-48 88,-50 C98,-51 102,-43 96,-36 C88,-27 80,-18 78,-12 C96,-10 120,-9 150,-8 C164,-8 172,-2 168,6 C164,13 154,14 142,14 C110,16 72,24 42,26 C24,27 10,26 2,24 Z"
                fill="#f4ece4"
                stroke="#35291f"
                strokeWidth="2.6"
                strokeLinejoin="round"
              />
              <path
                d="M150,-1 L112,1 M146,7 L108,9 M62,-14 C68,-12 73,-11 78,-12"
                stroke="#b39a82"
                strokeWidth="1.8"
                strokeLinecap="round"
                fill="none"
              />
            </g>
          </defs>

          {/* Tarjeta: viaja de una mano a la otra */}
          <g className="intro-tarjeta">
            <g transform="translate(295,118)">
              <rect x="-72" y="-50" width="144" height="94" rx="12" fill="#fff" stroke="#cdbba7" strokeWidth="2" />
              <path d="M-72,-38 a12,12 0 0 1 12,-12 h120 a12,12 0 0 1 12,12 v8 h-144 z" fill="#35291f" />
              <text
                x="0"
                y="-36"
                fontFamily="var(--font-cormorant), Georgia, serif"
                fontSize="11"
                fontWeight="600"
                fill="#e9dccb"
                textAnchor="middle"
                letterSpacing="3.5"
              >
                GESIMPLE
              </text>
              <text
                x="-56"
                y="-2"
                fontFamily="var(--font-cormorant), Georgia, serif"
                fontSize="26"
                fontWeight="700"
                fill="#35291f"
              >
                GS
              </text>
              <rect x="-12" y="-16" width="68" height="6" rx="3" fill="#d6c3ad" />
              <rect x="-12" y="-4" width="50" height="6" rx="3" fill="#ece3d7" />
              <rect x="-56" y="14" width="112" height="6" rx="3" fill="#ece3d7" />
              <rect x="-56" y="26" width="78" height="6" rx="3" fill="#ece3d7" />
              {/* Visto bueno al recibir */}
              <g className="intro-check" transform="translate(60,-46)">
                <circle r="13" fill="#735c4a" stroke="#fff" strokeWidth="3" />
                <path d="M-5,0 L-1.5,4 L5.5,-4" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            </g>
          </g>

          {/* Mano que entrega */}
          <g className="intro-da">
            <use href="#gs-mano" transform="translate(200,190)" />
          </g>
          {/* Mano que recibe */}
          <g className="intro-recibe">
            <use href="#gs-mano" transform="translate(600,190) scale(-1,1)" />
          </g>
        </svg>

        <div className="relative mt-4 flex flex-col items-center text-center sm:mt-6">
          <Image
            src="/brand/gesimple-logo.svg"
            alt="GESIMPLE"
            width={362}
            height={284}
            priority
            unoptimized
            className="intro-logo w-32 sm:w-40"
          />
          <p className="intro-lema mt-4 font-serif text-[22px] text-[#735c4a] italic sm:text-[26px]">
            Tú nos entregas tu trámite. Nosotros lo gestionamos.
          </p>
        </div>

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
