import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SERVICIOS } from "@/components/sitio/contenido";
import { CtaBand, Fingerprints, SecondaryLink, Section, SectionTitle, WhatsAppButton } from "@/components/sitio/ui";

export const metadata: Metadata = {
  title: { absolute: "GESIMPLE | Gestionamos. Simplificamos." },
};

export default function InicioPage() {
  return (
    <>
      <section className="relative overflow-hidden">
        <Fingerprints />
        <div className="relative mx-auto flex max-w-3xl flex-col items-center px-5 pt-12 pb-16 text-center sm:pt-16 sm:pb-24">
          <Image
            src="/brand/gesimple-logo.svg"
            alt="GESIMPLE · Gestionamos. Simplificamos."
            width={362}
            height={284}
            priority
            unoptimized
            className="w-44 sm:w-56"
          />
          <h1 className="mt-10 font-serif text-[40px] leading-[1.08] font-semibold sm:text-[58px]">
            ¿No puedes asistir a la notaría a realizar tu trámite?
          </h1>
          <p className="mt-4 font-serif text-[28px] text-[#735c4a] sm:text-[36px]">GESIMPLE lo hace por ti.</p>
          <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-[#5c4a3d]">
            Gestionamos tus trámites notariales de principio a fin: declaraciones juradas, poderes, finiquitos,
            contratos y más, sin que tengas que hacer filas ni trasladarte.
          </p>
          <div className="mt-8 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
            <WhatsAppButton />
            <SecondaryLink href="/servicios">Ver servicios</SecondaryLink>
          </div>
        </div>
      </section>

      <Section className="pt-4 sm:pt-6">
        <SectionTitle eyebrow="Servicios" title="¿Cómo te ayudamos?" />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICIOS.map(({ icon: Icon, title, text }) => (
            <article key={title} className="rounded-2xl border border-[#e3d7c9] bg-white/60 p-6">
              <span className="flex size-11 items-center justify-center rounded-xl bg-[#ece3d7] text-[#735c4a]">
                <Icon className="size-5" />
              </span>
              <h3 className="mt-4 text-[17px] font-semibold text-[#35291f]">{title}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-[#5c4a3d]">{text}</p>
            </article>
          ))}
        </div>
        <div className="mt-8 text-center">
          <Link href="/servicios" className="inline-flex items-center gap-1.5 font-medium text-[#735c4a] hover:underline">
            Conoce todo lo que incluye <ArrowRight className="size-4" />
          </Link>
        </div>
      </Section>

      <CtaBand />
    </>
  );
}
