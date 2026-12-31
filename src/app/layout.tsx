import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Jost } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const jost = Jost({
  variable: "--font-jost",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
});

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  // Dominio para las direcciones absolutas de la imagen para compartir (WhatsApp, redes sociales).
  metadataBase: new URL("https://www.gesimple.cl"),
  title: { default: "GESIMPLE", template: "%s · GESIMPLE" },
  description: "Gestión de trámites notariales y registro de firmas.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#7b5d49",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CL" className={`${jost.variable} ${cormorant.variable} h-full antialiased`}>
      <body className="min-h-full">
        {children}
        <Toaster theme="light" position="top-right" closeButton richColors />
      </body>
    </html>
  );
}
