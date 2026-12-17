import type { Metadata } from "next";
import { Mail, MapPin, Phone } from "lucide-react";
import { CONTACTO } from "@/components/sitio/contacto";
import { Fingerprints, Section, SectionTitle, WhatsAppButton } from "@/components/sitio/ui";
import { WhatsAppIcon } from "@/components/sitio/whatsapp-icon";

export const metadata: Metadata = { title: "Contacto" };

const CANALES = [
  {
    icon: <WhatsAppIcon className="size-5" />,
    title: "WhatsApp",
    value: CONTACTO.telefono,
    href: CONTACTO.whatsapp,
    external: true,
  },
  { icon: <Phone className="size-5" />, title: "Teléfono", value: CONTACTO.telefono, href: CONTACTO.telefonoHref },
  { icon: <Mail className="size-5" />, title: "Correo", value: CONTACTO.correo, href: `mailto:${CONTACTO.correo}` },
  { icon: <MapPin className="size-5" />, title: "Cobertura", value: CONTACTO.cobertura },
];

export default function ContactoPage() {
  return (
    <div className="relative overflow-hidden">
      <Fingerprints />
      <Section className="relative">
        <SectionTitle
          eyebrow="Contacto"
          title="Hablemos de tu trámite"
          intro="Cuéntanos qué necesitas y te orientamos sin compromiso. Si ya tienes un trámite con nosotros, indica tu código de seguimiento (GS-AÑO-NNNN)."
        />
        <div className="mt-8 text-center">
          <WhatsAppButton label="Escríbenos por WhatsApp" />
        </div>
        <div className="mx-auto mt-12 grid max-w-4xl gap-4 sm:grid-cols-2">
          {CANALES.map((c) => {
            const body = (
              <>
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#ece3d7] text-[#735c4a]">
                  {c.icon}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold tracking-wide text-[#9a8068] uppercase">{c.title}</p>
                  <p className="mt-0.5 text-[17px] font-medium break-words text-[#35291f]">{c.value}</p>
                </div>
              </>
            );
            const cls = "flex items-center gap-4 rounded-2xl border border-[#e3d7c9] bg-white/70 p-5";
            return c.href ? (
              <a
                key={c.title}
                href={c.href}
                className={`${cls} transition hover:border-[#735c4a]`}
                {...(c.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              >
                {body}
              </a>
            ) : (
              <div key={c.title} className={cls}>
                {body}
              </div>
            );
          })}
        </div>
      </Section>
    </div>
  );
}
