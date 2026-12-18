import type { Metadata } from "next";
import Image from "next/image";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Clock,
  FileCheck2,
  Info,
  Mail,
  MapPin,
  MapPinOff,
  Phone,
  Video,
  Zap,
} from "lucide-react";
import { Monogram } from "@/components/brand/logo";
import { CONTACTO, whatsappSobre } from "@/components/sitio/contacto";
import { DOCUMENTOS, INCLUYE, SERVICIOS } from "@/components/sitio/contenido";
import { Parallax } from "@/components/sitio/parallax";
import { IntroEntrega } from "@/components/sitio/intro-entrega";
import { Reveal } from "@/components/sitio/reveal";
import { Eyebrow, Fingerprints, SecondaryLink, Section, SectionTitle, WhatsAppButton } from "@/components/sitio/ui";
import { WhatsAppIcon } from "@/components/sitio/whatsapp-icon";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: { absolute: "GESIMPLE | Gestionamos. Simplificamos." },
};

/** Compensa el encabezado fijo al saltar a una sección desde el menú. */
const ANCLA = "scroll-mt-16 sm:scroll-mt-[72px]";

const VENTAJAS = [
  { icon: MapPinOff, text: "Sin filas ni traslados" },
  { icon: Video, text: "Videollamada con el notario" },
  { icon: FileCheck2, text: "Entrega digital" },
];

/** Etapas del ejemplo de seguimiento que se muestra en la portada. */
const ETAPAS = [
  { label: "Solicitud recibida", done: true },
  { label: "Documento redactado", done: true },
  { label: "Videollamada con notario", done: true },
  { label: "Autorización en notaría", current: true },
  { label: "Entrega digital" },
];

const FRECUENTES = [
  "Declaraciones juradas",
  "Poderes simples y especiales",
  "Autorizaciones de viaje",
  "Finiquitos",
  "Contratos de trabajo",
  "Contratos de arriendo",
  "Promesas de compraventa",
  "Copias y certificaciones",
  "Gestiones ante el SII",
];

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

export default function InicioPage() {
  return (
    <>
      <IntroEntrega />

      {/* ═════════════ Inicio ═════════════ */}
      <section id="inicio" className={cn("relative overflow-hidden", ANCLA)}>
        {/* Manchas de color suaves que se mueven lentamente */}
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="blob absolute top-[-10%] right-[-5%] size-[520px] rounded-full bg-[#ece3d7] opacity-70 blur-3xl" />
          <div className="blob absolute bottom-[-15%] left-[-10%] size-[460px] rounded-full bg-[#efe8de] opacity-80 blur-3xl [animation-delay:-9s]" />
        </div>
        <Fingerprints />

        <div className="relative mx-auto grid min-h-[calc(100svh-64px)] max-w-6xl items-center gap-14 px-5 py-14 sm:min-h-[calc(100svh-72px)] lg:grid-cols-[1.1fr_1fr] lg:gap-10 lg:py-10">
          {/* Texto */}
          <div className="text-center lg:text-left">
            <p className="hero-in inline-flex items-center gap-2 rounded-full border border-[#e3d7c9] bg-white/60 px-4 py-1.5 text-[13px] font-medium text-[#735c4a] backdrop-blur">
              <span className="pulse-dot size-2 rounded-full bg-[#735c4a]" />
              <span>
                Trámites notariales<span className="hidden sm:inline"> · {CONTACTO.cobertura}</span>
              </span>
            </p>
            <h1 className="hero-in mt-6 font-serif text-[42px] leading-[1.04] font-semibold text-[#35291f] [animation-delay:120ms] sm:text-[60px] lg:text-[64px]">
              ¿No puedes asistir <em className="font-medium text-[#735c4a]">a la notaría</em> a realizar tu trámite?
            </h1>
            <p className="hero-in mt-5 font-serif text-[28px] text-[#735c4a] italic [animation-delay:240ms] sm:text-[34px]">
              GESIMPLE lo hace por ti.
            </p>
            <p className="hero-in mx-auto mt-5 max-w-xl text-[17px] leading-relaxed text-[#5c4a3d] [animation-delay:360ms] lg:mx-0">
              Gestionamos tus trámites notariales de principio a fin: declaraciones juradas, poderes, finiquitos,
              contratos y más.
            </p>
            <div className="hero-in mt-8 flex flex-col justify-center gap-3 [animation-delay:480ms] sm:flex-row lg:justify-start">
              <WhatsAppButton />
              <SecondaryLink href="/#servicios">Ver servicios</SecondaryLink>
            </div>
            <ul className="hero-in mt-9 flex flex-wrap justify-center gap-x-6 gap-y-3 [animation-delay:620ms] lg:justify-start">
              {VENTAJAS.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-2 text-[14px] font-medium text-[#5c4a3d]">
                  <span className="flex size-8 items-center justify-center rounded-full bg-[#ece3d7] text-[#735c4a]">
                    <Icon className="size-4" />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          </div>

          {/* Composición: arco con el logo + ejemplo de seguimiento */}
          <div className="relative mx-auto w-full max-w-[440px] pb-20 lg:pb-12">
            <div className="hero-in relative overflow-hidden rounded-t-[220px] rounded-b-[28px] border border-[#e3d7c9] bg-gradient-to-b from-[#efe8de] to-[#f7f4ef] px-10 pt-14 pb-[250px] text-center sm:pb-[240px] shadow-[0_40px_80px_-40px_rgba(53,41,31,0.35)] [animation-delay:200ms]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/huella-br.svg"
                alt=""
                aria-hidden
                className="spin-slow pointer-events-none absolute -right-16 -bottom-16 w-72 opacity-25"
              />
              <Image
                src="/brand/gesimple-logo.svg"
                alt="GESIMPLE · Gestionamos. Simplificamos."
                width={362}
                height={284}
                priority
                unoptimized
                className="relative mx-auto w-52 sm:w-60"
              />
            </div>

            {/* Tarjeta de seguimiento (ejemplo ilustrativo) */}
            <div className="hero-card absolute inset-x-3 bottom-0 [animation-delay:650ms] sm:inset-x-8 lg:right-10 lg:-left-14">
              <div className="float-soft rounded-2xl border border-[#e3d7c9] bg-white/95 p-5 text-left shadow-[0_30px_60px_-28px_rgba(53,41,31,0.55)] backdrop-blur">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.16em] text-[#9a8068] uppercase">
                      Seguimiento de trámite
                    </p>
                    <p className="mt-1 text-[15px] font-semibold text-[#35291f]">Declaración jurada</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#ece3d7] px-2.5 py-1 font-mono text-[11px] font-medium whitespace-nowrap text-[#735c4a]">
                    GS-2026-0142
                  </span>
                </div>
                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[#efe8de]">
                  <div className="bar-in h-full w-[72%] rounded-full bg-gradient-to-r from-[#b39a82] to-[#735c4a] [animation-delay:1s]" />
                </div>
                <ol className="mt-4 space-y-2.5">
                  {ETAPAS.map((e, i) => (
                    <li key={e.label} className="flex items-center gap-2.5 text-[13.5px]">
                      <span
                        className={cn(
                          "pop-in flex size-5 shrink-0 items-center justify-center rounded-full",
                          e.done && "bg-[#735c4a] text-white",
                          e.current && "pulse-dot border-2 border-[#735c4a] bg-white",
                          !e.done && !e.current && "border border-[#cdbba7] bg-white",
                        )}
                        style={{ animationDelay: `${1100 + i * 220}ms` }}
                      >
                        {e.done && <Check className="size-3" strokeWidth={3} />}
                      </span>
                      <span className={cn(e.done || e.current ? "text-[#35291f]" : "text-[#9a8068]", e.current && "font-semibold")}>
                        {e.label}
                      </span>
                      {e.current && (
                        <span className="ml-auto rounded-full bg-[#735c4a]/10 px-2 py-0.5 text-[11px] font-medium text-[#735c4a]">
                          En curso
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            {/* Aviso flotante */}
            <div className="hero-in absolute -top-3 -right-2 [animation-delay:1.6s] sm:-right-8">
              <div className="float-soft flex items-center gap-2.5 rounded-2xl border border-[#e3d7c9] bg-white/95 px-3.5 py-2.5 shadow-[0_20px_40px_-20px_rgba(53,41,31,0.5)] [animation-delay:-3s]">
                <span className="flex size-8 items-center justify-center rounded-full bg-[#35291f] text-[#f4ece4]">
                  <Mail className="size-4" />
                </span>
                <span className="text-[12.5px] leading-tight font-medium text-[#35291f]">
                  Te avisamos por correo
                  <br />
                  <span className="font-normal text-[#9a8068]">en cada etapa</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        <a
          href="#servicios"
          aria-label="Bajar a servicios"
          className="hero-in absolute bottom-5 left-1/2 hidden -translate-x-1/2 text-[#9a8068] [animation-delay:1.2s] hover:text-[#735c4a] lg:block"
        >
          <ChevronDown className="scroll-nudge size-7" />
        </a>
      </section>

      {/* ═════════════ Servicios ═════════════ */}
      <section id="servicios" className={ANCLA}>
        <Section>
          <Reveal>
            <SectionTitle
              eyebrow="Servicios"
              title="Lo que gestionamos"
              accent="por ti"
              intro="Documentos privados que requieren autorización notarial de firma, para personas y empresas."
            />
          </Reveal>

          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-6">
            {DOCUMENTOS.map(({ icon: Icon, title, text }, i) => {
              const destacado = i < 2;
              return (
                <Reveal
                  key={title}
                  delay={destacado ? i * 120 : (i - 2) * 120}
                  variant={destacado ? (i === 0 ? "left" : "right") : "up"}
                  className={cn(destacado ? "lg:col-span-3" : "lg:col-span-2", i === 4 && "sm:col-span-2 lg:col-span-2")}
                >
                  <a
                    href={whatsappSobre(title)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      "group relative flex h-full flex-col overflow-hidden rounded-[26px] border border-[#e3d7c9] bg-white/70 transition-all duration-500 hover:-translate-y-1.5 hover:border-[#35291f] hover:bg-[#35291f] hover:shadow-[0_30px_60px_-30px_rgba(53,41,31,0.7)]",
                      destacado ? "p-8 sm:p-9" : "p-7",
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/brand/huella-br.svg"
                      alt=""
                      aria-hidden
                      className="pointer-events-none absolute -right-12 -bottom-12 w-48 rotate-12 opacity-0 brightness-150 transition-all duration-700 group-hover:rotate-0 group-hover:opacity-20"
                    />
                    <div className="flex items-start justify-between">
                      <span className="flex size-12 items-center justify-center rounded-2xl bg-[#ece3d7] text-[#735c4a] transition-all duration-500 group-hover:rotate-[-6deg] group-hover:bg-white/10 group-hover:text-[#e9dccb]">
                        <Icon className="size-[22px]" />
                      </span>
                      <span
                        className={cn(
                          "font-serif leading-none text-[#d6c3ad] transition-colors duration-500 group-hover:text-[#735c4a]",
                          destacado ? "text-[44px] sm:text-[56px]" : "text-[44px]",
                        )}
                      >
                        {String(i + 1).padStart(2, "0")}
                      </span>
                    </div>
                    <h3
                      className={cn(
                        "mt-6 font-serif font-semibold text-[#35291f] transition-colors duration-500 group-hover:text-[#f4ece4]",
                        destacado ? "text-[30px]" : "text-[25px]",
                      )}
                    >
                      {title}
                    </h3>
                    <p className="mt-2 flex-1 text-[15px] leading-relaxed text-[#5c4a3d] transition-colors duration-500 group-hover:text-[#d6c3ad]">
                      {text}
                    </p>
                    <span className="mt-6 inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#735c4a] transition-colors duration-500 group-hover:text-[#f4ece4]">
                      Consultar
                      <ArrowUpRight className="size-4 transition-transform duration-500 group-hover:translate-x-1 group-hover:-translate-y-1" />
                    </span>
                  </a>
                </Reveal>
              );
            })}
          </div>

          {/* Trámites frecuentes */}
          <Reveal className="mt-14 text-center">
            <p className="font-serif text-[22px] text-[#735c4a] italic sm:text-[24px]">Algunos trámites frecuentes</p>
          </Reveal>
          <ul className="mx-auto mt-5 flex max-w-4xl flex-wrap justify-center gap-2.5">
            {FRECUENTES.map((t, i) => (
              <Reveal as="li" key={t} variant="scale" delay={i * 60}>
                <a
                  href={whatsappSobre(t)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex items-center gap-2 rounded-full border border-[#e3d7c9] bg-white/70 py-2 pr-4 pl-3 text-[14.5px] font-medium text-[#4a3b30] transition duration-300 hover:-translate-y-0.5 hover:border-[#35291f] hover:bg-[#35291f] hover:text-[#f4ece4]"
                >
                  <span className="text-[11px] text-[#b39a82] transition-transform duration-500 group-hover:rotate-180 group-hover:text-[#d6c3ad]">
                    ✦
                  </span>
                  {t}
                </a>
              </Reveal>
            ))}
          </ul>
        </Section>

        {/* Cómo te ayudamos */}
        <div className="relative overflow-hidden bg-gradient-to-b from-[#f7f4ef] to-[#efe8de]">
          <Section className="pt-4 sm:pt-6">
            <Reveal>
              <SectionTitle eyebrow="Acompañamiento" title="¿Cómo te" accent="ayudamos?" />
            </Reveal>
            <div className="relative mt-16 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
              {/* Línea que une los pasos */}
              <Reveal
                variant="fade"
                className="absolute top-8 right-[12%] left-[12%] hidden border-t-2 border-dashed border-[#cdbba7] lg:block"
              >
                <span />
              </Reveal>
              {SERVICIOS.map(({ icon: Icon, title, text }, i) => (
                <Reveal key={title} delay={i * 150} className="group relative text-center">
                  <span className="relative mx-auto flex size-16 items-center justify-center rounded-full border border-[#e3d7c9] bg-[#f7f4ef] text-[#735c4a] shadow-[0_12px_30px_-16px_rgba(53,41,31,0.5)] transition-all duration-500 group-hover:scale-110 group-hover:bg-[#735c4a] group-hover:text-white">
                    <Icon className="size-6" />
                  </span>
                  <h3 className="mt-5 font-serif text-[24px] font-semibold text-[#35291f]">{title}</h3>
                  <p className="mx-auto mt-2 max-w-[250px] text-[15px] leading-relaxed text-[#5c4a3d]">{text}</p>
                </Reveal>
              ))}
            </div>
          </Section>
        </div>

        {/* Qué incluye + Modalidades */}
        <div className="relative overflow-hidden bg-[#efe8de]">
          <Fingerprints />
          <Section className="relative">
            <div className="grid gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
              <Reveal variant="left">
                <Eyebrow className="lg:[&>span:first-child]:hidden">Qué incluye</Eyebrow>
                <h2 className="mt-3 font-serif text-[36px] leading-[1.08] font-semibold text-[#35291f] sm:text-[46px]">
                  Todo tu trámite, <em className="font-medium text-[#735c4a]">en un solo lugar</em>
                </h2>
                <ul className="mt-8 space-y-4">
                  {INCLUYE.map((item, i) => (
                    <Reveal
                      as="li"
                      key={item}
                      delay={150 + i * 80}
                      variant="left"
                      className="flex gap-3.5 text-[16px] leading-relaxed text-[#4a3b30]"
                    >
                      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-[#735c4a] text-white">
                        <Check className="size-3.5" strokeWidth={3} />
                      </span>
                      {item}
                    </Reveal>
                  ))}
                </ul>
                <p className="mt-8 inline-flex items-center gap-2 rounded-full border border-[#d6c3ad] bg-white/60 px-4 py-2 text-[14px] text-[#5c4a3d]">
                  <MapPin className="size-4 text-[#735c4a]" /> Cobertura: {CONTACTO.cobertura}
                </p>
              </Reveal>

              <div>
                <Reveal variant="right">
                  <Eyebrow className="lg:[&>span:first-child]:hidden">Modalidades</Eyebrow>
                  <h2 className="mt-3 font-serif text-[36px] leading-[1.08] font-semibold text-[#35291f] sm:text-[46px]">
                    A tu <em className="font-medium text-[#735c4a]">ritmo</em>
                  </h2>
                </Reveal>
                <div className="mt-8 grid gap-5">
                  <Reveal variant="right" delay={150}>
                    <article className="group relative overflow-hidden rounded-[26px] bg-[#35291f] p-7 text-[#f4ece4] shadow-[0_30px_60px_-30px_rgba(53,41,31,0.8)] transition-transform duration-500 hover:-translate-y-1">
                      <Monogram className="pointer-events-none absolute -right-6 -bottom-8 size-40 opacity-[0.07] transition-transform duration-700 group-hover:scale-110" />
                      <div className="flex items-center justify-between">
                        <span className="flex size-11 items-center justify-center rounded-2xl bg-white/10 text-[#e9dccb]">
                          <Zap className="size-5" />
                        </span>
                        <span className="rounded-full border border-white/20 px-3 py-1 text-[12px] font-medium text-[#e9dccb]">
                          Mismo día
                        </span>
                      </div>
                      <h3 className="mt-5 font-serif text-[28px] font-semibold">GESIMPLE Prioritario</h3>
                      <p className="mt-2 text-[15px] leading-relaxed text-[#d6c3ad]">
                        Para solicitudes que requieren procesamiento y entrega digital durante el mismo día, sujeto a
                        la disponibilidad de la notaría y de la mensajería.
                      </p>
                    </article>
                  </Reveal>
                  <Reveal variant="right" delay={300}>
                    <article className="group relative overflow-hidden rounded-[26px] border border-[#e3d7c9] bg-[#f7f4ef] p-7 transition-transform duration-500 hover:-translate-y-1">
                      <Monogram className="pointer-events-none absolute -right-6 -bottom-8 size-40 opacity-[0.05] transition-transform duration-700 group-hover:scale-110" />
                      <div className="flex items-center justify-between">
                        <span className="flex size-11 items-center justify-center rounded-2xl bg-[#ece3d7] text-[#735c4a]">
                          <Clock className="size-5" />
                        </span>
                        <span className="rounded-full border border-[#d6c3ad] px-3 py-1 text-[12px] font-medium text-[#735c4a]">
                          Con agenda
                        </span>
                      </div>
                      <h3 className="mt-5 font-serif text-[28px] font-semibold text-[#35291f]">GESIMPLE Programado</h3>
                      <p className="mt-2 text-[15px] leading-relaxed text-[#5c4a3d]">
                        Para solicitudes coordinadas con anticipación, con procesamiento y entrega digital según el
                        calendario confirmado.
                      </p>
                    </article>
                  </Reveal>
                  <Reveal delay={400}>
                    <p className="text-[13.5px] text-[#5c4a3d]">
                      Cada cotización informa por separado nuestros honorarios y los derechos notariales o gastos de
                      terceros.
                    </p>
                  </Reveal>
                </div>
              </div>
            </div>
          </Section>
        </div>

        <Section className="py-14 sm:py-16">
          <Reveal
            variant="scale"
            className="mx-auto flex max-w-3xl gap-4 rounded-2xl border border-[#e3d7c9] bg-white/70 p-6 sm:p-7"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#ece3d7] text-[#735c4a]">
              <Info className="size-5" />
            </span>
            <p className="text-[15px] leading-relaxed text-[#4a3b30]">
              <strong className="text-[#35291f]">Importante:</strong> GESIMPLE no es una notaría. La verificación de
              identidad, la autorización de firmas y la firma electrónica avanzada corresponden exclusivamente al
              notario. No gestionamos escrituras públicas.
            </p>
          </Reveal>
        </Section>
      </section>

      {/* ═════════════ Contacto ═════════════ */}
      <section id="contacto" className={cn("relative overflow-hidden bg-[#35291f] text-[#f4ece4]", ANCLA)}>
        <Fingerprints light />
        <Parallax speed={0.08} className="pointer-events-none absolute top-1/2 left-1/2">
          <Monogram className="size-[520px] -translate-x-1/2 -translate-y-1/2 text-white opacity-[0.035]" />
        </Parallax>
        <div className="relative mx-auto max-w-5xl px-5 py-20 text-center sm:py-28">
          <Reveal>
            <Eyebrow light>Contacto</Eyebrow>
            <h2 className="mt-4 font-serif text-[36px] leading-[1.1] sm:text-[54px]">
              Tú nos cuentas qué necesitas.
              <br />
              <em className="text-[#d6c3ad]">Nosotros te ayudamos a gestionarlo.</em>
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-[16px] leading-relaxed text-[#d6c3ad]">
              Te orientamos sin compromiso. Si ya tienes un trámite con nosotros, indica tu código de seguimiento.
            </p>
            <div className="mt-9">
              <WhatsAppButton className="bg-[#f4ece4] text-[#35291f] hover:bg-white" label="Escríbenos por WhatsApp" />
            </div>
          </Reveal>

          <div className="mx-auto mt-14 grid max-w-3xl gap-4 text-left sm:grid-cols-2">
            {CANALES.map((c, i) => {
              const body = (
                <>
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#f4ece4]/10 text-[#e9dccb] transition-colors duration-300 group-hover:bg-[#f4ece4] group-hover:text-[#35291f]">
                    {c.icon}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold tracking-wide text-[#c9b49c] uppercase">{c.title}</p>
                    <p className="mt-0.5 text-[15px] font-medium break-words text-[#f4ece4]">{c.value}</p>
                  </div>
                </>
              );
              const cls =
                "group flex h-full items-center gap-3.5 rounded-2xl border border-[#f4ece4]/15 bg-[#f4ece4]/5 p-4 backdrop-blur transition duration-300";
              return (
                <Reveal key={c.title} delay={i * 100} variant="scale">
                  {c.href ? (
                    <a
                      href={c.href}
                      className={`${cls} hover:-translate-y-1 hover:border-[#f4ece4]/40 hover:bg-[#f4ece4]/10`}
                      {...(c.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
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
