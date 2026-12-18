import Link from "next/link";
import { Monogram } from "@/components/brand/logo";
import { CONTACTO, NAV } from "./contacto";

export function SiteFooter() {
  return (
    <footer className="border-t border-[#e3d7c9] bg-[#efe8de] text-[#5c4a3d]">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2.5 text-[#35291f]">
            <Monogram className="size-10" />
            <span className="font-serif text-2xl font-semibold tracking-[0.16em]">
              GESIMPLE
            </span>
          </div>
          <p className="mt-3 font-serif text-lg text-[#735c4a] italic">
            Gestionamos. Simplificamos.
          </p>
          <p className="mt-2 text-sm">
            Gestión, redacción y coordinación de trámites notariales.
          </p>
        </div>

        <div>
          <p className="text-sm font-semibold tracking-wide text-[#35291f] uppercase">
            Sitio
          </p>
          <ul className="mt-3 space-y-2 text-[15px]">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="hover:text-[#35291f] hover:underline"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="text-sm font-semibold tracking-wide text-[#35291f] uppercase">
            Contacto
          </p>
          <ul className="mt-3 space-y-2 text-[15px]">
            <li>
              <a
                href={CONTACTO.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:underline"
              >
                WhatsApp {CONTACTO.telefono}
              </a>
            </li>
            <li>
              <a
                href={`mailto:${CONTACTO.correo}`}
                className="break-all hover:underline"
              >
                {CONTACTO.correo}
              </a>
            </li>
            <li>{CONTACTO.cobertura}</li>
          </ul>
        </div>

        <div>
          <p className="text-sm font-semibold tracking-wide text-[#35291f] uppercase">
            Información
          </p>
          <ul className="mt-3 space-y-2 text-[15px]">
            <li>
              <Link href="/privacidad" className="hover:underline">
                Política de privacidad
              </Link>
            </li>
            <li>
              <Link href="/terminos" className="hover:underline">
                Términos y condiciones
              </Link>
            </li>
            <li>
              <Link href="/login" className="hover:underline">
                Acceso equipo GESIMPLE
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-[#e3d7c9] px-5 py-5 text-center text-xs">
        © 2026 GESIMPLE · GESIMPLE no es una notaría: la autorización de firmas
        corresponde exclusivamente al notario.
      </div>
    </footer>
  );
}
