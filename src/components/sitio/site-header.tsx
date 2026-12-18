"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn, Menu, X } from "lucide-react";
import { Monogram } from "@/components/brand/logo";
import { cn } from "@/lib/utils";
import { NAV } from "./contacto";

export function SiteHeader() {
  const pathname = usePathname();
  const onHome = pathname === "/";
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState<string>("inicio");
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);

  // Cierra el menú móvil al cambiar de página.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpen(false);
  }, [pathname]);

  // Sombra del encabezado y barra de avance al bajar.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setScrolled(window.scrollY > 8);
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  // Marca en el menú la sección que se está viendo.
  useEffect(() => {
    if (!onHome) return;
    const sections = NAV.map((n) => document.getElementById(n.id)).filter((el): el is HTMLElement => !!el);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [onHome]);

  // Indicador que se desliza bajo la opción activa del menú.
  useLayoutEffect(() => {
    const measure = () => {
      const link = navRef.current?.querySelector<HTMLElement>(`[data-id="${active}"]`);
      setPill(onHome && link ? { left: link.offsetLeft, width: link.offsetWidth } : null);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [active, onHome]);

  const isActive = (id: string) => onHome && active === id;

  return (
    <header
      className={cn(
        "sticky top-0 z-50 border-b transition-[background-color,box-shadow,border-color] duration-500",
        scrolled
          ? "border-[#e3d7c9] bg-[#f7f4ef]/95 shadow-[0_8px_30px_-16px_rgba(53,41,31,0.4)] backdrop-blur-md"
          : "border-transparent bg-[#f7f4ef]",
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:h-[72px]">
        <Link href="/#inicio" className="group flex items-center gap-2.5 text-[#35291f]" aria-label="GESIMPLE, inicio">
          <Monogram className="size-9 transition-transform duration-500 group-hover:rotate-[-8deg] sm:size-10" />
          <span className="font-serif text-[22px] leading-none font-semibold tracking-[0.16em] sm:text-2xl">GESIMPLE</span>
        </Link>

        <nav ref={navRef} aria-label="Principal" className="relative hidden items-center gap-1 md:flex">
          <span
            aria-hidden
            className={cn(
              "absolute inset-y-0 rounded-full bg-[#ece3d7] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
              pill ? "opacity-100" : "opacity-0",
            )}
            style={pill ? { left: pill.left, width: pill.width } : undefined}
          />
          {NAV.map((item) => (
            <Link
              key={item.id}
              data-id={item.id}
              href={item.href}
              aria-current={isActive(item.id) ? "true" : undefined}
              className={cn(
                "relative rounded-full px-4 py-2 text-[15px] font-medium text-[#5c4a3d] transition-colors duration-300 hover:text-[#35291f]",
                isActive(item.id) && "text-[#35291f]",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="group inline-flex h-10 items-center gap-2 rounded-full border border-[#735c4a] px-4 text-sm font-medium text-[#735c4a] transition duration-300 hover:bg-[#735c4a] hover:text-white"
          >
            <LogIn className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" /> Ingresar
          </Link>
          <button
            type="button"
            className="inline-flex size-10 items-center justify-center rounded-full text-[#35291f] hover:bg-[#ece3d7] md:hidden"
            aria-label={open ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={open}
            aria-controls="menu-movil"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      <nav
        id="menu-movil"
        aria-label="Principal"
        className={cn(
          "grid overflow-hidden bg-[#f7f4ef] px-5 transition-[grid-template-rows,opacity,padding] duration-300 md:hidden",
          open ? "grid-rows-[1fr] border-t border-[#e3d7c9] py-3 opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
        inert={!open}
      >
        <div className="min-h-0">
          {NAV.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              onClick={() => setOpen(false)}
              aria-current={isActive(item.id) ? "true" : undefined}
              className={cn(
                "block rounded-xl px-4 py-3 text-base font-medium text-[#5c4a3d]",
                isActive(item.id) && "bg-[#ece3d7] text-[#35291f]",
              )}
            >
              {item.label}
            </Link>
          ))}
        </div>
      </nav>

      {/* Barra de avance de lectura */}
      <span
        ref={progressRef}
        aria-hidden
        className="absolute inset-x-0 -bottom-px h-[2px] origin-left scale-x-0 bg-gradient-to-r from-[#b39a82] via-[#735c4a] to-[#35291f]"
      />
    </header>
  );
}
