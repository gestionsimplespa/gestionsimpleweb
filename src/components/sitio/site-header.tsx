"use client";

import { useEffect, useState } from "react";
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

  // Cierra el menú móvil al cambiar de página.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpen(false);
  }, [pathname]);

  // Sombra del encabezado al bajar.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Marca en el menú la sección que se está viendo.
  useEffect(() => {
    if (!onHome) return;
    const sections = NAV.map((n) => document.getElementById(n.id)).filter(
      (el): el is HTMLElement => !!el,
    );
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [onHome]);

  const isActive = (id: string) => onHome && active === id;

  return (
    <header
      className={cn(
        "sticky top-0 z-50 border-b bg-[#f7f4ef]/90 backdrop-blur transition-shadow duration-300",
        scrolled
          ? "border-[#e3d7c9] shadow-[0_6px_24px_-12px_rgba(53,41,31,0.35)]"
          : "border-transparent",
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:h-[72px]">
        <Link
          href="/#inicio"
          className="flex items-center gap-2.5 text-[#35291f]"
          aria-label="GESIMPLE, inicio"
        >
          <Monogram className="size-9 sm:size-10" />
          <span className="font-serif text-[22px] leading-none font-semibold tracking-[0.16em] sm:text-2xl">
            GESIMPLE
          </span>
        </Link>

        <nav
          aria-label="Principal"
          className="hidden items-center gap-1 md:flex"
        >
          {NAV.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              aria-current={isActive(item.id) ? "true" : undefined}
              className={cn(
                "rounded-full px-4 py-2 text-[15px] font-medium text-[#5c4a3d] transition-colors duration-300 hover:bg-[#ece3d7] hover:text-[#35291f]",
                isActive(item.id) && "bg-[#ece3d7] text-[#35291f]",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-[#735c4a] px-4 text-sm font-medium text-[#735c4a] transition hover:bg-[#735c4a] hover:text-white"
          >
            <LogIn className="size-4" /> Ingresar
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
          "grid overflow-hidden bg-[#f7f4ef] px-5 transition-[grid-template-rows,opacity] duration-300 md:hidden",
          open
            ? "grid-rows-[1fr] border-t border-[#e3d7c9] py-3 opacity-100"
            : "grid-rows-[0fr] opacity-0",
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
    </header>
  );
}
