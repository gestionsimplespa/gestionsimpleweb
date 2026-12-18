import type { Metadata } from "next";
import Image from "next/image";
import {
  Check,
  ChevronDown,
  Clock,
  Info,
  Mail,
  MapPin,
  Phone,
  Zap,
} from "lucide-react";
import { CONTACTO } from "@/components/sitio/contacto";
import { DOCUMENTOS, INCLUYE, SERVICIOS } from "@/components/sitio/contenido";
import { Reveal } from "@/components/sitio/reveal";
import {
  Fingerprints,
  SecondaryLink,
  Section,
  SectionTitle,
  WhatsAppButton,
} from "@/components/sitio/ui";
import { WhatsAppIcon } from "@/components/sitio/whatsapp-icon";

export const metadata: Metadata = {
  title: { absolute: "GESIMPLE | Gestionamos. Simplificamos." },
};

/** Compensa el encabezado fijo al saltar a una sección desde el menú. */
const ANCLA = "scroll-mt-16 sm:scroll-mt-[72px]";

const CARD =
  "h-full rounded-2xl border border-[#e3d7c9] bg-white/60 p-6 transition duration-300 hover:-translate-y-1 hover:border-[#cdbba7] hover:bg-white hover:shadow-[0_18px_40px_-24px_rgba(53,41,31,0.45)]";

const CANALES = [
  {
    icon: <WhatsAppIcon className="size-5" />,
    title: "WhatsApp",
    value: CONTACTO.telefono,
    href: CONTACTO.whatsapp,
    external: true,
  },
  {
    icon: <Phone className="size-5" />,
    title: "Teléfono",
    value: CONTACTO.telefono,
    href: CONTACTO.telefonoHref,
  },
  {
    icon: <Mail className="size-5" />,
    title: "Correo",
    value: CONTACTO.correo,
    href: `mailto:${CONTACTO.correo}`,
  },
  {
    icon: <MapPin className="size-5" />,
    title: "Cobertura",
    value: CONTACTO.cobertura,
  },
];

export default function InicioPage() {
  return (
    <>
      {/* ───────────── Inicio ───────────── */}
      <section id="inicio" className={`relative overflow-hidden ${ANCLA}`}>
        <Fingerprints />
        <div className="relative mx-auto flex min-h-[calc(100svh-64px)] max-w-3xl flex-col items-center justify-center px-5 py-14 text-center sm:min-h-[calc(100svh-72px)]">
          <Image
            src="/brand/gesimple-logo.svg"
            alt="GESIMPLE · Gestionamos. Simplificamos."
            width={362}
            height={284}
            priority
            unoptimized
            className="hero-in w-44 sm:w-56"
          />
          <h1 className="hero-in mt-10 font-serif text-[40px] leading-[1.08] font-semibold [animation-delay:120ms] sm:text-[58px]">
            ¿No puedes asistir a la notaría a realizar tu trámite?
          </h1>
          <p className="hero-in mt-4 font-serif text-[28px] text-[#735c4a] [animation-delay:240ms] sm:text-[36px]">
            GESIMPLE lo hace por ti.
          </p>
          <p className="hero-in mt-5 max-w-xl text-[17px] leading-relaxed text-[#5c4a3d] [animation-delay:360ms]">
            Gestionamos tus trámites notariales de principio a fin:
            declaraciones juradas, poderes, finiquitos, contratos y más, sin que
            tengas que hacer filas ni trasladarte.
          </p>
          <div className="hero-in mt-8 flex w-full flex-col justify-center gap-3 [animation-delay:480ms] sm:w-auto sm:flex-row">
            <WhatsAppButton />
            <SecondaryLink href="/#servicios">Ver servicios</SecondaryLink>
          </div>
          <a
            href="#servicios"
            aria-label="Bajar a servicios"
            className="hero-in mt-12 text-[#9a8068] [animation-delay:700ms] hover:text-[#735c4a]"
          >
            <ChevronDown className="scroll-nudge size-7" />
          </a>
        </div>
      </section>

      {/* ───────────── Servicios ───────────── */}
      <section id="servicios" className={ANCLA}>
        <Section className="pb-10 sm:pb-14">
          <Reveal>
            <SectionTitle
              eyebrow="Servicios"
              title="Nuestros servicios"
              intro="Documentos privados que requieren autorización notarial de firma."
            />
          </Reveal>
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            {DOCUMENTOS.map(({ icon: Icon, title, text }, i) => (
              <Reveal
                key={title}
                delay={(i % 3) * 110}
                className="w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.667rem)]"
              >
                <article className={CARD}>
                  <div className="flex items-center justify-between">
                    <span className="font-serif text-[32px] leading-none text-[#b39a82]">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="flex size-11 items-center justify-center rounded-xl bg-[#ece3d7] text-[#735c4a]">
                      <Icon className="size-5" />
                    </span>
                  </div>
                  <h3 className="mt-4 text-[18px] font-semibold">{title}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-[#5c4a3d]">
                    {text}
                  </p>
                </article>
              </Reveal>
            ))}
          </div>
        </Section>

        <Section className="pt-6 sm:pt-8">
          <Reveal>
            <SectionTitle title="¿Cómo te ayudamos?" />
          </Reveal>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SERVICIOS.map(({ icon: Icon, title, text }, i) => (
              <Reveal key={title} delay={i * 110}>
                <article className={CARD}>
                  <span className="flex size-11 items-center justify-center rounded-xl bg-[#ece3d7] text-[#735c4a]">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="mt-4 text-[17px] font-semibold text-[#35291f]">
                    {title}
                  </h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-[#5c4a3d]">
                    {text}
                  </p>
                </article>
              </Reveal>
            ))}
          </div>
        </Section>

        <div className="bg-[#efe8de]">
          <Section>
            <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
              <Reveal>
                <h2 className="font-serif text-[34px] leading-tight font-semibold sm:text-[40px]">
                  Qué incluye
                </h2>
                <ul className="mt-6 space-y-3">
                  {INCLUYE.map((item) => (
                    <li
                      key={item}
                      className="flex gap-3 text-[16px] leading-relaxed text-[#4a3b30]"
                    >
                      <Check className="mt-1 size-5 shrink-0 text-[#735c4a]" />{" "}
                      {item}
                    </li>
                  ))}
                </ul>
                <p className="mt-6 text-[15px] text-[#5c4a3d]">
                  Cobertura: {CONTACTO.cobertura}.
                </p>
              </Reveal>

              <Reveal delay={150}>
                <h2 className="font-serif text-[34px] leading-tight font-semibold sm:text-[40px]">
                  Modalidades
                </h2>
                <div className="mt-6 grid gap-4">
                  <article className={`${CARD} bg-[#f7f4ef]`}>
                    <div className="flex items-center gap-2 text-[#735c4a]">
                      <Zap className="size-5" />
                      <h3 className="text-[17px] font-semibold text-[#35291f]">
                        GESIMPLE Prioritario
                      </h3>
                    </div>
                    <p className="mt-2 text-[15px] leading-relaxed text-[#5c4a3d]">
                      Para solicitudes que requieren procesamiento y entrega
                      digital durante el mismo día, sujeto a la disponibilidad
                      de la notaría y de la mensajería.
                    </p>
                  </article>
                  <article className={`${CARD} bg-[#f7f4ef]`}>
                    <div className="flex items-center gap-2 text-[#735c4a]">
                      <Clock className="size-5" />
                      <h3 className="text-[17px] font-semibold text-[#35291f]">
                        GESIMPLE Programado
                      </h3>
                    </div>
                    <p className="mt-2 text-[15px] leading-relaxed text-[#5c4a3d]">
                      Para solicitudes coordinadas con anticipación, con
                      procesamiento y entrega digital según el calendario
                      confirmado.
                    </p>
                  </article>
                </div>
                <p className="mt-4 text-sm text-[#5c4a3d]">
                  Cada cotización informa por separado nuestros honorarios y los
                  derechos notariales o gastos de terceros.
                </p>
              </Reveal>
            </div>
          </Section>
        </div>

        <Section className="py-12 sm:py-14">
          <Reveal className="mx-auto flex max-w-3xl gap-4 rounded-2xl border border-[#e3d7c9] bg-white/60 p-6">
            <Info className="mt-0.5 size-5 shrink-0 text-[#735c4a]" />
            <p className="text-[15px] leading-relaxed text-[#4a3b30]">
              <strong>Importante:</strong> GESIMPLE no es una notaría. La
              verificación de identidad, la autorización de firmas y la firma
              electrónica avanzada corresponden exclusivamente al notario. No
              gestionamos escrituras públicas.
            </p>
          </Reveal>
        </Section>
      </section>

      {/* ───────────── Contacto ───────────── */}
      <section
        id="contacto"
        className={`relative overflow-hidden bg-[#35291f] text-[#f4ece4] ${ANCLA}`}
      >
        <div className="mx-auto max-w-5xl px-5 py-16 text-center sm:py-24">
          <Reveal>
            <p className="text-sm font-semibold tracking-[0.14em] text-[#c9b49c] uppercase">
              Contacto
            </p>
            <h2 className="mt-3 font-serif text-[32px] leading-snug sm:text-[44px]">
              Tú nos cuentas qué necesitas.
              <br />
              <span className="text-[#d6c3ad]">
                Nosotros te ayudamos a gestionarlo.
              </span>
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-[16px] leading-relaxed text-[#d6c3ad]">
              Te orientamos sin compromiso. Si ya tienes un trámite con
              nosotros, indica tu código de seguimiento.
            </p>
            <div className="mt-8">
              <WhatsAppButton
                className="bg-[#f4ece4] text-[#35291f] hover:bg-white"
                label="Escríbenos por WhatsApp"
              />
            </div>
          </Reveal>

          <div className="mx-auto mt-12 grid max-w-3xl gap-4 text-left sm:grid-cols-2">
            {CANALES.map((c, i) => {
              const body = (
                <>
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#f4ece4]/10 text-[#e9dccb]">
                    {c.icon}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold tracking-wide text-[#c9b49c] uppercase">
                      {c.title}
                    </p>
                    <p className="mt-0.5 text-[15px] font-medium break-words text-[#f4ece4]">
                      {c.value}
                    </p>
                  </div>
                </>
              );
              const cls =
                "flex h-full items-center gap-3 rounded-2xl border border-[#f4ece4]/15 bg-[#f4ece4]/5 p-4 transition duration-300";
              return (
                <Reveal key={c.title} delay={i * 100}>
                  {c.href ? (
                    <a
                      href={c.href}
                      className={`${cls} hover:-translate-y-1 hover:border-[#f4ece4]/40 hover:bg-[#f4ece4]/10`}
                      {...(c.external
                        ? { target: "_blank", rel: "noopener noreferrer" }
                        : {})}
                    >
                      {body}
                    </a>
                  ) : (
                    <div className={cls}>{body}</div>
                  )}
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
