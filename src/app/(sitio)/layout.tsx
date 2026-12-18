import type { Metadata } from "next";
import { SiteFooter } from "@/components/sitio/site-footer";
import { SiteHeader } from "@/components/sitio/site-header";
import { WhatsAppFloat } from "@/components/sitio/whatsapp-float";
import "@/components/sitio/sitio.css";

export const metadata: Metadata = {
  description:
    "GESIMPLE gestiona, redacta y coordina tus trámites notariales para que no tengas que ir a la notaría. Lo Barnechea y Región Metropolitana.",
  // Las páginas públicas sí deben aparecer en buscadores (el panel interno sigue sin indexar).
  robots: { index: true, follow: true },
};

export default function SitioLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="sitio-root flex min-h-dvh flex-col bg-[#f7f4ef] text-[#35291f]">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
      <WhatsAppFloat />
    </div>
  );
}
