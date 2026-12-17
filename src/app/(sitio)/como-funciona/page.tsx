import type { Metadata } from "next";
import { PASOS } from "@/components/sitio/contenido";
import { CtaBand, Section, SectionTitle } from "@/components/sitio/ui";

export const metadata: Metadata = { title: "Cómo funciona" };

export default function ComoFuncionaPage() {
  return (
    <>
      <Section>
        <SectionTitle
          eyebrow="Cómo funciona"
          title="Tu trámite en 6 pasos"
          intro="Coordinamos cada etapa con la notaría y la mensajería. Tú solo participas en lo esencial: aprobar el documento y firmarlo."
        />
        <ol className="relative mx-auto mt-12 max-w-3xl">
          {PASOS.map((p, i) => (
            <li key={p.title} className="relative flex gap-5 pb-10 last:pb-0">
              {i < PASOS.length - 1 && (
                <span aria-hidden className="absolute top-14 bottom-2 left-[27px] w-px bg-[#d9cbbb]" />
              )}
              <span className="relative flex size-14 shrink-0 items-center justify-center rounded-full border border-[#d9cbbb] bg-[#f7f4ef] font-serif text-2xl font-semibold text-[#735c4a]">
                {i + 1}
              </span>
              <div className="pt-2.5">
                <h2 className="text-[19px] font-semibold">{p.title}</h2>
                <p className="mt-1.5 text-[16px] leading-relaxed text-[#5c4a3d]">{p.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mx-auto mt-12 max-w-3xl rounded-2xl border border-[#e3d7c9] bg-white/60 p-5 text-[15px] leading-relaxed text-[#4a3b30]">
          La videollamada depende de que la actuación sea admisible y de la aceptación de la notaría colaboradora. Los
          plazos son estimados: la entrega el mismo día depende de la notaría, sus horarios y la recepción del original.
        </p>
      </Section>
      <CtaBand />
    </>
  );
}
