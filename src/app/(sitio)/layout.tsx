import type { Metadata } from "next";
import { SiteFooter } from "@/components/sitio/site-footer";
import { SiteHeader } from "@/components/sitio/site-header";
import { WhatsAppFloat } from "@/components/sitio/whatsapp-float";
import "@/components/sitio/sitio.css";

const DESCRIPCION =
  "GESIMPLE gestiona, redacta y coordina tus trámites notariales para que no tengas que ir a la notaría, en la Región Metropolitana.";

export const metadata: Metadata = {
  description: DESCRIPCION,
  // Vista previa al compartir el enlace (WhatsApp, redes sociales).
  openGraph: {
    type: "website",
    locale: "es_CL",
    siteName: "GESIMPLE",
    title: "GESIMPLE | Gestionamos. Simplificamos.",
    description: DESCRIPCION,
    images: [{ url: "/brand/gesimple-compartir.png", width: 1200, height: 630, alt: "GESIMPLE · Gestionamos. Simplificamos." }],
  },
  twitter: { card: "summary_large_image", images: ["/brand/gesimple-compartir.png"] },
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
