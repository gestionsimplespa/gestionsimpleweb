"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { LOCAL_USER, LocalRepository } from "@/lib/data/local";
import { SupabaseRepository } from "@/lib/data/supabase";
import { olvidarActividad } from "@/components/account/inactividad";
import type { AppUser, DataRepository, UserRole } from "@/lib/data/types";

type AppContextValue = {
  user: AppUser;
  repo: DataRepository;
  mode: "supabase" | "local";
  /** Se incrementa cada vez que cambian los datos, para refrescar indicadores y notificaciones. */
  dataVersion: number;
  notifyDataChanged: () => void;
  refreshUser: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp debe usarse dentro de <AppProvider>");
  return ctx;
}

async function loadSupabaseUser(): Promise<AppUser | null> {
  const sb = getSupabaseBrowserClient();
  const { data } = await sb.auth.getUser();
  const u = data.user;
  if (!u) return null;
  const { data: profile } = await sb.from("profiles").select("full_name, email, role").eq("id", u.id).maybeSingle();
  return {
    id: u.id,
    email: u.email ?? "",
    name: profile?.full_name || u.email?.split("@")[0] || "Usuario",
    role: (profile?.role as UserRole) ?? "operador",
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AppUser | null>(isSupabaseConfigured ? null : LOCAL_USER);
  const [dataVersion, setDataVersion] = useState(0);

  const refreshUser = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    const u = await loadSupabaseUser();
    if (!u) {
      router.replace("/login");
      return;
    }
    setUser(u);
  }, [router]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    loadSupabaseUser().then((u) => {
      if (!active) return;
      if (!u) router.replace("/login");
      else setUser(u);
    });
    const { data: sub } = getSupabaseBrowserClient().auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") router.replace("/login");
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [router]);

  const signOut = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    olvidarActividad();
    await getSupabaseBrowserClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }, [router]);

  const repo = useMemo<DataRepository | null>(() => {
    if (!user) return null;
    return isSupabaseConfigured ? new SupabaseRepository(getSupabaseBrowserClient(), user) : new LocalRepository(user);
  }, [user]);

  const notifyDataChanged = useCallback(() => setDataVersion((v) => v + 1), []);

  if (!user || !repo) {
    return (
      <div className="flex min-h-dvh items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" />
        Verificando sesión…
      </div>
    );
  }

  return (
    <AppContext.Provider
      value={{ user, repo, mode: repo.mode, dataVersion, notifyDataChanged, refreshUser, signOut }}
    >
      {children}
    </AppContext.Provider>
  );
}
