"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Scale } from "lucide-react";
import { cn } from "@/lib/utils";
import { SidebarBrand } from "@/components/brand/logo";
import { useApp } from "@/components/providers/app-provider";
import { MAIN_NAV, SECONDARY_NAV, type NavItem } from "./nav";

function NavLink({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex items-center gap-3.5 rounded-xl px-3 py-2.5 text-[15.5px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring/70",
        active
          ? "bg-sidebar-primary font-medium text-sidebar-primary-foreground shadow-[0_2px_8px_-2px_rgb(40_25_15/0.35)]"
          : "text-sidebar-foreground/95 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
      )}
    >
      <Icon className="size-[21px] shrink-0" strokeWidth={1.6} />
      <span>{item.label}</span>
    </Link>
  );
}

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, mode, signOut } = useApp();
  return (
    <div className="gs-sidebar flex h-full flex-col text-sidebar-foreground">
      <SidebarBrand />
      <div className="mx-5 h-px bg-sidebar-border" />
      <nav aria-label="Menú principal" className="flex flex-1 flex-col gap-1.5 overflow-y-auto px-2.5 py-5">
        {MAIN_NAV.map((item) => (
          <NavLink key={item.href} item={item} onNavigate={onNavigate} />
        ))}
        <div className="mx-2.5 my-3 h-px bg-sidebar-border" />
        {SECONDARY_NAV.map((item) => (
          <NavLink key={item.href} item={item} onNavigate={onNavigate} />
        ))}
      </nav>
      <div className="mx-5 h-px bg-sidebar-border" />
      <div className="flex flex-col items-center gap-3 px-4 py-4">
        <Scale className="size-9 text-sidebar-muted" strokeWidth={1.2} aria-hidden />
        <div className="w-full text-center">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="truncate text-xs text-sidebar-muted">
            {user.role === "admin" ? "Administrador" : "Operador"}
            {mode === "local" ? " · modo local" : ""}
          </p>
        </div>
        {mode === "supabase" && (
          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm text-sidebar-muted transition hover:bg-sidebar-accent hover:text-white"
          >
            <LogOut className="size-4" />
            Cerrar sesión
          </button>
        )}
      </div>
    </div>
  );
}
