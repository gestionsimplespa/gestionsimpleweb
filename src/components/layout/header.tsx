"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bell, ChevronDown, LogOut, Menu, Search, Settings, UserRound } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useApp } from "@/components/providers/app-provider";
import { describeActivity } from "@/lib/activity";
import { initials, relativeTime } from "@/lib/format";
import type { ActivityItem } from "@/lib/data/types";
import { SidebarContent } from "./sidebar";
import { pageTitle } from "./nav";

const SEEN_KEY = "gesimple:activity-seen";

function readSeen(): string {
  try {
    return localStorage.getItem(SEEN_KEY) ?? "";
  } catch {
    return "";
  }
}

function GlobalSearch({ className }: { className?: string }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  return (
    <form
      role="search"
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const v = q.trim();
        router.push(v ? `/tramites?q=${encodeURIComponent(v)}` : "/tramites");
      }}
    >
      <label className="relative block">
        <span className="sr-only">Buscar trámites por código, cliente o RUT</span>
        <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-[#4b382b]" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar trámite, cliente o RUT"
          className="h-11 w-full rounded-full border border-input bg-white/90 pr-4 pl-11 text-sm shadow-[inset_0_1px_2px_rgb(75_56_43/0.05)] outline-none placeholder:text-[#4b382b]/80 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
        />
      </label>
    </form>
  );
}

function NotificationsBell() {
  const { repo, dataVersion } = useApp();
  const router = useRouter();
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [seen, setSeen] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    setSeen(readSeen());
    repo
      .listActivity(8)
      .then((a) => active && (setItems(a), setError(false)))
      .catch(() => active && setError(true));
    return () => {
      active = false;
    };
  }, [repo, dataVersion]);

  const unseen = items.filter((i) => i.created_at > seen).length;

  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (open && items[0]) {
          try {
            localStorage.setItem(SEEN_KEY, items[0].created_at);
          } catch {}
        }
        if (!open) setSeen(readSeen());
      }}
    >
      <DropdownMenuTrigger
        aria-label={unseen ? `Notificaciones: ${unseen} nuevas` : "Notificaciones"}
        className="relative inline-flex size-11 items-center justify-center rounded-full text-[#3b2a1f] transition outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/40"
      >
        <Bell className="size-6" strokeWidth={1.6} />
        {unseen > 0 && (
          <span className="absolute top-1 right-1 flex min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[11px] leading-[18px] font-semibold text-white">
            {unseen > 9 ? "9+" : unseen}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(92vw,360px)] p-0">
        <div className="border-b px-4 py-3">
          <p className="font-serif text-lg font-semibold text-heading">Actividad reciente</p>
        </div>
        <div className="max-h-[360px] overflow-y-auto p-1">
          {error && <p className="px-3 py-6 text-center text-sm text-muted-foreground">No fue posible cargar la actividad.</p>}
          {!error && items.length === 0 && (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              Aún no hay actividad.
            </p>
          )}
          {items.map((a) => {
            const { label, icon: Icon } = describeActivity(a);
            return (
              <DropdownMenuItem
                key={a.id}
                className="items-start gap-3 px-3 py-2.5"
                onClick={() =>
                  router.push(a.entity === "tramite" && a.entity_id ? `/tramites/${a.entity_id}` : a.entity === "registro_firmas" ? "/firmas" : "/actividad")
                }
              >
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{label}</span>
                  <span className="block truncate text-xs text-muted-foreground">{a.description}</span>
                  <span className="block text-[11px] text-muted-foreground/80">
                    {relativeTime(a.created_at)}
                    {a.user_name ? ` · ${a.user_name}` : ""}
                  </span>
                </span>
              </DropdownMenuItem>
            );
          })}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function UserMenu() {
  const { user, mode, signOut } = useApp();
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Menú de usuario"
        className="flex items-center gap-3 rounded-full py-1 pr-2 pl-1 transition outline-none hover:bg-accent/60 focus-visible:ring-3 focus-visible:ring-ring/40"
      >
        <span className="flex size-11 items-center justify-center rounded-full bg-primary text-[17px] font-medium text-white">
          {initials(user.name)}
        </span>
        <span className="hidden text-left leading-tight xl:block">
          <span className="block max-w-[160px] truncate text-[15px] font-medium text-[#2e241e]">{user.name}</span>
          <span className="block text-[13px] text-muted-foreground">
            {user.role === "admin" ? "Administrador" : "Operador"}
          </span>
        </span>
        <ChevronDown className="hidden size-5 text-[#3b2a1f] sm:block" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-2 py-2">
            <span className="block truncate text-sm font-medium text-foreground">{user.name}</span>
            <span className="block truncate text-xs">{user.email || "Modo local (sin cuenta)"}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="gap-2 px-2 py-2" onClick={() => router.push("/cuenta#perfil")}>
          <UserRound /> Mi perfil
        </DropdownMenuItem>
        <DropdownMenuItem className="gap-2 px-2 py-2" onClick={() => router.push("/cuenta#seguridad")}>
          <Settings /> Configuración de cuenta
        </DropdownMenuItem>
        {mode === "supabase" && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="gap-2 px-2 py-2" variant="destructive" onClick={signOut}>
              <LogOut /> Cerrar sesión
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Header() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const title = pageTitle(pathname);

  return (
    <header className="sticky top-0 z-30 border-b border-[#e3ded8] bg-header/95 backdrop-blur supports-backdrop-filter:bg-header/85">
      <div className="flex h-[76px] items-center gap-3 px-4 sm:px-6 lg:h-[100px] lg:px-9">
        <button
          type="button"
          className="-ml-1 inline-flex size-10 items-center justify-center rounded-lg text-[#3b2a1f] hover:bg-accent lg:hidden"
          aria-label="Abrir menú"
          onClick={() => setMenuOpen(true)}
        >
          <Menu className="size-6" />
        </button>
        <h1 className="truncate font-serif text-[28px] leading-none font-semibold text-heading sm:text-[34px] lg:text-[42px]">
          {title}
        </h1>
        <span className="ml-6 hidden h-12 w-px bg-[#4b382b]/70 lg:block" aria-hidden />
        <div className="flex flex-1 items-center justify-end gap-2 sm:gap-3">
          <GlobalSearch className="hidden w-full max-w-[400px] md:block" />
          <NotificationsBell />
          <span className="hidden h-10 w-px bg-border sm:block" aria-hidden />
          <UserMenu />
        </div>
      </div>
      <div className="px-4 pb-3 md:hidden">
        <GlobalSearch />
      </div>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-[270px] max-w-[85vw] border-0 p-0" showCloseButton={false}>
          <SheetTitle className="sr-only">Menú de navegación</SheetTitle>
          <SidebarContent onNavigate={() => setMenuOpen(false)} />
        </SheetContent>
      </Sheet>
    </header>
  );
}
