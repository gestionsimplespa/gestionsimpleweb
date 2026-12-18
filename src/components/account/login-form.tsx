"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2, LogIn, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Watermark } from "@/components/brand/logo";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { MINUTOS_INACTIVIDAD } from "@/components/account/inactividad";

const DOMAIN = "gesimple.cl";

/** Acepta "jperez" o "jperez@gesimple.cl" y devuelve siempre el correo completo. */
function normalizeLogin(v: string): string {
  const t = v.trim().toLowerCase();
  return t && !t.includes("@") ? `${t}@${DOMAIN}` : t;
}

function safeNext(v: string | null): string {
  return v && v.startsWith("/") && !v.startsWith("//") ? v : "/dashboard";
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(params.get("error") ? "El enlace no es válido o expiró." : null);
  const [mode, setMode] = useState<"login" | "recover">("login");
  const porInactividad = params.get("motivo") === "inactividad";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const login = normalizeLogin(email);
    if (!/^\S+@\S+\.\S+$/.test(login)) return setError("Ingrese su correo electrónico.");
    setBusy(true);
    try {
      const sb = getSupabaseBrowserClient();
      if (mode === "login") {
        if (!password) return setError("Ingrese su contraseña.");
        const { error } = await sb.auth.signInWithPassword({ email: login, password });
        if (error) {
          setError(/invalid/i.test(error.message) ? "Correo o contraseña incorrectos." : error.message);
          return;
        }
        router.replace(safeNext(params.get("next")));
        router.refresh();
      } else {
        const { error } = await sb.auth.resetPasswordForEmail(login, {
          redirectTo: `${window.location.origin}/auth/callback?next=/cuenta%23seguridad`,
        });
        if (error) return setError(error.message);
        toast.success("Si el correo está registrado, recibirá un enlace para restablecer su contraseña.");
        setMode("login");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh">
      <aside className="relative hidden w-[42%] max-w-xl items-center justify-center overflow-hidden border-r border-[#e7ddd1] bg-[#f8f6f2] px-10 lg:flex">
        <Image src="/brand/huella-tl.svg" alt="" aria-hidden width={200} height={200} unoptimized className="pointer-events-none absolute top-0 left-0 w-[34%] max-w-[220px] opacity-90" />
        <Image src="/brand/huella-br.svg" alt="" aria-hidden width={242} height={213} unoptimized className="pointer-events-none absolute right-0 bottom-0 w-[40%] max-w-[260px] opacity-90" />
        <Image
          src="/brand/gesimple-logo.svg"
          alt="GESIMPLE · Gestionamos. Simplificamos."
          width={362}
          height={284}
          priority
          unoptimized
          className="relative w-full max-w-[400px]"
        />
      </aside>

      <main className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-10">
        <Watermark className="lg:left-[min(42%,36rem)]" />
        <div className="gs-card relative z-10 w-full max-w-md p-6 sm:p-8">
          <div className="mb-6 flex justify-center lg:hidden">
            <Image
              src="/brand/gesimple-logo.svg"
              alt="GESIMPLE · Gestionamos. Simplificamos."
              width={362}
              height={284}
              priority
              unoptimized
              className="w-48"
            />
          </div>
          <h1 className="font-serif text-[34px] leading-tight font-semibold text-heading">
            {mode === "login" ? "Iniciar sesión" : "Recuperar contraseña"}
          </h1>
          {mode === "recover" && (
            <p className="mt-1 text-sm text-muted-foreground">Le enviaremos un enlace a su correo.</p>
          )}

          {!isSupabaseConfigured ? (
            <div className="mt-6 space-y-4 text-sm">
              <p className="rounded-lg bg-banner px-4 py-3">
                La autenticación todavía no está configurada (faltan las variables de Supabase). La aplicación funciona en modo
                local, sin respaldo en servidor.
              </p>
              <Button render={<Link href="/dashboard" />} nativeButton={false} size="lg" className="w-full">
                Continuar en modo local
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="mt-6 grid gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="email">Correo electrónico</Label>
                <input
                  id="email"
                  type="text"
                  inputMode="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="gs-field h-11"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              {mode === "login" && (
                <div className="grid gap-1.5">
                  <Label htmlFor="password">Contraseña</Label>
                  <input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    className="gs-field h-11"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
              )}
              {porInactividad && !error && (
                <p role="status" className="rounded-lg border border-[#e3d7c9] bg-[#f8f6f2] px-3 py-2 text-sm text-[#5c4a3d]">
                  Su sesión se cerró por seguridad tras {MINUTOS_INACTIVIDAD} minutos sin actividad. Vuelva a ingresar.
                </p>
              )}
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <Button type="submit" size="lg" disabled={busy} className="w-full">
                {busy ? <Loader2 className="animate-spin" /> : mode === "login" ? <LogIn /> : <Mail />}
                {mode === "login" ? "Ingresar" : "Enviar enlace"}
              </Button>
              <button
                type="button"
                className="text-sm font-medium text-primary hover:underline"
                onClick={() => {
                  setMode(mode === "login" ? "recover" : "login");
                  setError(null);
                }}
              >
                {mode === "login" ? "¿Olvidó su contraseña?" : "Volver a iniciar sesión"}
              </button>
            </form>
          )}
        </div>
        <Link
          href="/"
          className="absolute top-5 left-5 z-10 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-4" /> Volver al sitio
        </Link>
      </main>
    </div>
  );
}
