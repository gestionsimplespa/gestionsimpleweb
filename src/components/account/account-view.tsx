"use client";

import { useEffect, useState } from "react";
import { KeyRound, Loader2, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { errorMessage } from "@/components/common";
import { useApp } from "@/components/providers/app-provider";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { initials } from "@/lib/format";

function Card({ id, icon: Icon, title, description, children }: {
  id: string; icon: typeof UserRound; title: string; description: string; children: React.ReactNode;
}) {
  return (
    <section id={id} className="gs-card scroll-mt-32 p-5 sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
          <Icon className="size-5" />
        </span>
        <div>
          <h3 className="font-serif text-[24px] leading-tight font-semibold text-heading">{title}</h3>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

export function AccountView() {
  const { user, mode, refreshUser, signOut } = useApp();
  const [name, setName] = useState(user.name);
  const [savingName, setSavingName] = useState(false);
  const [pwd, setPwd] = useState("");
  const [pwd2, setPwd2] = useState("");
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);

  useEffect(() => setName(user.name), [user.name]);

  const local = mode === "local";

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = name.trim().replace(/\s+/g, " ");
    if (v.length < 3) {
      toast.error("Ingrese su nombre completo (mínimo 3 caracteres).");
      return;
    }
    setSavingName(true);
    try {
      const sb = getSupabaseBrowserClient();
      const { error } = await sb.from("profiles").update({ full_name: v }).eq("id", user.id);
      if (error) throw new Error(error.message);
      await refreshUser();
      toast.success("Perfil actualizado");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSavingName(false);
    }
  };

  const savePwd = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    if (pwd.length < 10) return setPwdError("La contraseña debe tener al menos 10 caracteres.");
    if (!/[A-Za-z]/.test(pwd) || !/\d/.test(pwd)) return setPwdError("Use letras y números en la contraseña.");
    if (pwd !== pwd2) return setPwdError("Las contraseñas no coinciden.");
    setSavingPwd(true);
    try {
      const { error } = await getSupabaseBrowserClient().auth.updateUser({ password: pwd });
      if (error) throw new Error(error.message);
      setPwd("");
      setPwd2("");
      toast.success("Contraseña actualizada");
    } catch (err) {
      toast.error(`No fue posible cambiar la contraseña: ${errorMessage(err)}`);
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-4">
        <span className="flex size-16 items-center justify-center rounded-full bg-primary font-serif text-2xl font-semibold text-white">
          {initials(user.name)}
        </span>
        <div className="min-w-0">
          <h2 className="truncate font-serif text-[30px] leading-tight font-semibold text-heading">{user.name}</h2>
          <p className="text-sm text-muted-foreground">
            {user.email || "Sin cuenta (modo local)"} · {user.role === "admin" ? "Administrador" : "Operador"}
          </p>
        </div>
      </div>

      <Card id="perfil" icon={UserRound} title="Perfil de usuario" description="Nombre con el que se registran sus operaciones en el sistema.">
        {local ? (
          <p className="rounded-lg bg-banner px-4 py-3 text-sm">
            El perfil de usuario requiere Supabase. En modo local las operaciones se registran como “{user.name}”.
          </p>
        ) : (
          <form onSubmit={saveName} className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="acc-name">Nombre completo</Label>
              <input id="acc-name" className="gs-field" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="acc-email">Correo electrónico</Label>
              <input id="acc-email" className="gs-field" value={user.email} disabled readOnly />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={savingName || name.trim() === user.name}>
                {savingName && <Loader2 className="animate-spin" />} Guardar perfil
              </Button>
            </div>
          </form>
        )}
      </Card>

      <Card id="seguridad" icon={KeyRound} title="Configuración de cuenta" description="Seguridad de acceso a GESIMPLE.">
        {local ? (
          <p className="rounded-lg bg-banner px-4 py-3 text-sm">
            La autenticación se habilita al configurar Supabase. Consulte el archivo README del proyecto.
          </p>
        ) : (
          <div className="space-y-6">
            <form onSubmit={savePwd} className="grid gap-4 sm:grid-cols-2" noValidate>
              <div className="grid gap-1.5">
                <Label htmlFor="acc-pwd">Nueva contraseña</Label>
                <input id="acc-pwd" type="password" autoComplete="new-password" className="gs-field" value={pwd} onChange={(e) => setPwd(e.target.value)} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="acc-pwd2">Repetir contraseña</Label>
                <input id="acc-pwd2" type="password" autoComplete="new-password" className="gs-field" value={pwd2} onChange={(e) => setPwd2(e.target.value)} />
              </div>
              {pwdError && <p className="text-sm text-destructive sm:col-span-2">{pwdError}</p>}
              <p className="text-xs text-muted-foreground sm:col-span-2">Mínimo 10 caracteres, con letras y números.</p>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={savingPwd || !pwd}>
                  {savingPwd && <Loader2 className="animate-spin" />} Cambiar contraseña
                </Button>
              </div>
            </form>
            <div className="flex flex-col gap-3 border-t pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <ShieldCheck className="size-4 text-success" /> Sesión protegida. Los documentos solo son accesibles para usuarios autenticados.
              </p>
              <Button variant="outline" onClick={signOut}>
                <LogOut /> Cerrar sesión
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
