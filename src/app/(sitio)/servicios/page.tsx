import type { Metadata } from "next";
import { Check, Clock, Info, Zap } from "lucide-react";
import { DOCUMENTOS, INCLUYE, SERVICIOS } from "@/components/sitio/contenido";
import { CONTACTO } from "@/components/sitio/contacto";
import { CtaBand, Fingerprints, Section, SectionTitle, WhatsAppButton } from "@/components/sitio/ui";

export const metadata: Metadata = { title: "Servicios" };

export default function ServiciosPage() {
  return (
    <>
      {/* Destino del código QR: el mensaje principal y el botón de contacto quedan arriba. */}
      <section className="relative overflow-hidden">
        <Fingerprints />
        <div className="relative mx-auto max-w-3xl px-5 pt-14 pb-12 text-center sm:pt-20">
          <p className="text-sm font-semibold tracking-[0.14em] text-[#9a8068] uppercase">Servicios</p>
          <h1 className="mt-3 font-serif text-[40px] leading-[1.08] font-semibold sm:text-[54px]">
            ¿No puedes asistir a realizar tu trámite?
          </h1>
          <p className="mt-4 font-serif text-[28px] text-[#735c4a] sm:text-[34px]">GESIMPLE lo hace por ti.</p>
          <p className="mx-auto mt-5 max-w-xl text-[17px] leading-relaxed text-[#5c4a3d]">
            Gestionamos, redactamos y coordinamos documentos privados que requieren autorización notarial de firma, para
            personas y empresas.
          </p>
          <div className="mt-8">
            <WhatsAppButton />
          </div>
        </div>
      </section>

      <Section className="pt-2 sm:pt-4">
        <SectionTitle
          eyebrow="Qué gestionamos"
          title="Nuestros servicios"
          intro="Documentos privados que requieren autorización notarial de firma."
        />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {DOCUMENTOS.map(({ icon: Icon, title, text }, i) => (
            <article key={title} className="rounded-2xl border border-[#e3d7c9] bg-white/60 p-6">
              <div className="flex items-center justify-between">
                <span className="font-serif text-[32px] leading-none text-[#b39a82]">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="flex size-11 items-center justify-center rounded-xl bg-[#ece3d7] text-[#735c4a]">
                  <Icon className="size-5" />
                </span>
              </div>
              <h2 className="mt-4 text-[18px] font-semibold">{title}</h2>
              <p className="mt-1.5 text-[15px] leading-relaxed text-[#5c4a3d]">{text}</p>
            </article>
          ))}
          <article className="flex flex-col justify-center rounded-2xl border border-dashed border-[#cdbba7] p-6">
            <h2 className="text-[18px] font-semibold">¿No ves tu trámite?</h2>
            <p className="mt-1.5 text-[15px] leading-relaxed text-[#5c4a3d]">
              Cuéntanos qué necesitas y te orientamos sin compromiso.
            </p>
            <WhatsAppButton className="mt-4 self-start" label="Consultar por WhatsApp" />
          </article>
        </div>
      </Section>

      <Section className="pt-0 sm:pt-0">
        <SectionTitle title="¿Cómo te ayudamos?" />
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {SERVICIOS.map(({ icon: Icon, title, text }) => (
            <article key={title} className="flex gap-4 rounded-2xl border border-[#e3d7c9] bg-white/60 p-6">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#ece3d7] text-[#735c4a]">
                <Icon className="size-5" />
              </span>
              <div>
                <h2 className="text-[17px] font-semibold">{title}</h2>
                <p className="mt-1 text-[15px] leading-relaxed text-[#5c4a3d]">{text}</p>
              </div>
            </article>
          ))}
        </div>
      </Section>

      <div className="bg-[#efe8de]">
        <Section>
          <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
            <div>
              <h2 className="font-serif text-[34px] leading-tight font-semibold sm:text-[40px]">Qué incluye</h2>
              <ul className="mt-6 space-y-3">
                {INCLUYE.map((item) => (
                  <li key={item} className="flex gap-3 text-[16px] leading-relaxed text-[#4a3b30]">
                    <Check className="mt-1 size-5 shrink-0 text-[#735c4a]" /> {item}
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-[15px] text-[#5c4a3d]">Cobertura: {CONTACTO.cobertura}.</p>
            </div>

            <div>
              <h2 className="font-serif text-[34px] leading-tight font-semibold sm:text-[40px]">Modalidades</h2>
              <div className="mt-6 grid gap-4">
                <article className="rounded-2xl border border-[#e3d7c9] bg-[#f7f4ef] p-6">
                  <div className="flex items-center gap-2 text-[#735c4a]">
                    <Zap className="size-5" />
                    <h3 className="text-[17px] font-semibold text-[#35291f]">GESIMPLE Prioritario</h3>
                  </div>
                  <p className="mt-2 text-[15px] leading-relaxed text-[#5c4a3d]">
                    Para solicitudes que requieren procesamiento y entrega digital durante el mismo día, sujeto a la
                    disponibilidad de la notaría y de la mensajería.
                  </p>
                </article>
                <article className="rounded-2xl border border-[#e3d7c9] bg-[#f7f4ef] p-6">
                  <div className="flex items-center gap-2 text-[#735c4a]">
                    <Clock className="size-5" />
                    <h3 className="text-[17px] font-semibold text-[#35291f]">GESIMPLE Programado</h3>
                  </div>
                  <p className="mt-2 text-[15px] leading-relaxed text-[#5c4a3d]">
                    Para solicitudes coordinadas con anticipación, con procesamiento y entrega digital según el
                    calendario confirmado.
                  </p>
                </article>
              </div>
              <p className="mt-4 text-sm text-[#5c4a3d]">
                Cada cotización informa por separado nuestros honorarios y los derechos notariales o gastos de terceros.
              </p>
            </div>
          </div>
        </Section>
      </div>

      <Section className="py-12 sm:py-14">
        <div className="mx-auto flex max-w-3xl gap-4 rounded-2xl border border-[#e3d7c9] bg-white/60 p-6">
          <Info className="mt-0.5 size-5 shrink-0 text-[#735c4a]" />
          <p className="text-[15px] leading-relaxed text-[#4a3b30]">
            <strong>Importante:</strong> GESIMPLE no es una notaría. La verificación de identidad, la autorización de
            firmas y la firma electrónica avanzada corresponden exclusivamente al notario. No gestionamos escrituras
            públicas.
          </p>
        </div>
      </Section>

      <CtaBand />
    </>
  );
}
