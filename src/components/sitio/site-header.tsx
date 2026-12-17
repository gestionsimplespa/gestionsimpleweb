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
  const [open, setOpen] = useState(false);

  // Cierra el menú móvil al navegar.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpen(false);
  }, [pathname]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="sticky top-0 z-50 border-b border-[#e3d7c9] bg-[#f7f4ef]/92 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:h-[72px]">
        <Link href="/" className="flex items-center gap-2.5 text-[#35291f]" aria-label="GESIMPLE, inicio">
          <Monogram className="size-9 sm:size-10" />
          <span className="font-serif text-[22px] leading-none font-semibold tracking-[0.16em] sm:text-2xl">GESIMPLE</span>
        </Link>

        <nav aria-label="Principal" className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={cn(
                "rounded-full px-4 py-2 text-[15px] font-medium text-[#5c4a3d] transition hover:bg-[#ece3d7] hover:text-[#35291f]",
                isActive(item.href) && "bg-[#ece3d7] text-[#35291f]",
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

      {open && (
        <nav id="menu-movil" aria-label="Principal" className="border-t border-[#e3d7c9] bg-[#f7f4ef] px-5 py-3 md:hidden">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={cn(
                "block rounded-xl px-4 py-3 text-base font-medium text-[#5c4a3d]",
                isActive(item.href) && "bg-[#ece3d7] text-[#35291f]",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
