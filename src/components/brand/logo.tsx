import { cn } from "@/lib/utils";

/** Monograma tipográfico "GS" (G con barra horizontal que se cruza con la S). */
export function Monogram({ className, title = "GESIMPLE" }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={cn("block", className)} role="img" aria-label={title}>
      <MonogramShapes />
    </svg>
  );
}

/** Formas del monograma en un sistema de coordenadas de 120×120. */
function MonogramShapes() {
  return (
    <>
      <text
        x="6"
        y="86"
        fontFamily="var(--font-cormorant), Georgia, serif"
        fontWeight={600}
        fontSize="98"
        fill="currentColor"
      >
        G
      </text>
      <text
        x="46"
        y="110"
        fontFamily="var(--font-cormorant), Georgia, serif"
        fontWeight={600}
        fontSize="80"
        fill="currentColor"
        opacity="0.92"
      >
        S
      </text>
      <rect x="40" y="54" width="44" height="4.5" rx="1" fill="currentColor" />
    </>
  );
}

/** Bloque de marca del menú lateral: monograma + GESIMPLE + adorno + lema. */
export function SidebarBrand() {
  return (
    <div className="flex flex-col items-center px-4 pt-5 pb-4 text-center text-sidebar-foreground">
      <Monogram className="size-[72px] text-[#f4ece4]" />
      <div className="mt-1 font-serif text-[26px] leading-none font-semibold tracking-[0.18em]">GESIMPLE</div>
      <div className="mt-2 flex w-36 items-center gap-2 text-sidebar-muted" aria-hidden>
        <span className="h-px flex-1 bg-current opacity-70" />
        <span className="size-1.5 rotate-45 bg-current" />
        <span className="h-px flex-1 bg-current opacity-70" />
      </div>
      <p className="mt-2 text-[12.5px] leading-snug text-sidebar-muted italic">
        Gestión eficiente. Soluciones confiables.
      </p>
    </div>
  );
}

/** Marca de agua decorativa (monograma grande + curvas) del área de contenido. */
export function Watermark({ className = "lg:left-60" }: { className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none fixed inset-0 -z-0 overflow-hidden", className)}>
      <svg
        className="absolute right-[-60px] bottom-[-40px] h-[620px] w-[760px] max-w-none opacity-90 max-md:right-[-260px] max-md:bottom-[-120px] max-md:opacity-50"
        viewBox="0 0 760 620"
      >
        <defs>
          <linearGradient id="gs-swoosh" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#bba590" stopOpacity="0.05" />
            <stop offset="55%" stopColor="#bba590" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#a88d75" stopOpacity="0.75" />
          </linearGradient>
        </defs>
        <g transform="translate(300 30) scale(3.6)" color="#bba590" opacity="0.5">
          <MonogramShapes />
        </g>
        <path d="M120 620 C 330 470, 560 380, 760 330 L 760 620 Z" fill="url(#gs-swoosh)" opacity="0.55" />
        <path d="M60 620 C 300 520, 520 450, 760 420" fill="none" stroke="#bba590" strokeWidth="3" opacity="0.45" />
        <path d="M480 160 C 580 110, 680 90, 760 60" fill="none" stroke="#c8b29d" strokeWidth="6" opacity="0.5" strokeLinecap="round" />
      </svg>
    </div>
  );
}
