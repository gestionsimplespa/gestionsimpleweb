import Link from "next/link";
import { cn } from "@/lib/utils";
import { CONTACTO } from "./contacto";
import { Parallax } from "./parallax";
import { WhatsAppIcon } from "./whatsapp-icon";

/** Piezas visuales compartidas por las páginas públicas. */

export function Section({ id, className, children }: { id?: string; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} className={cn("mx-auto max-w-6xl px-5 py-16 sm:py-24", className)}>
      {children}
    </section>
  );
}

/** Etiqueta pequeña sobre los títulos, con líneas a los lados. */
export function Eyebrow({ children, light, className }: { children: React.ReactNode; light?: boolean; className?: string }) {
  return (
    <p
      className={cn(
        "inline-flex items-center gap-3 text-xs font-semibold tracking-[0.22em] uppercase sm:text-[13px]",
        light ? "text-[#c9b49c]" : "text-[#9a8068]",
        className,
      )}
    >
      <span className={cn("h-px w-6", light ? "bg-[#c9b49c]/60" : "bg-[#cdbba7]")} />
      {children}
      <span className={cn("h-px w-6", light ? "bg-[#c9b49c]/60" : "bg-[#cdbba7]")} />
    </p>
  );
}

export function SectionTitle({
  eyebrow,
  title,
  accent,
  intro,
  as: Heading = "h2",
}: {
  eyebrow?: string;
  title: string;
  /** Parte final del título, en cursiva y color de marca. */
  accent?: string;
  intro?: string;
  as?: "h1" | "h2";
}) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <Heading className="mt-3 font-serif text-[36px] leading-[1.08] font-semibold text-[#35291f] sm:text-[50px]">
        {title} {accent && <em className="font-medium text-[#735c4a]">{accent}</em>}
      </Heading>
      <div className="grow-line mx-auto mt-5 h-px w-20 bg-[#b39a82]" />
      {intro && <p className="mt-5 text-[16px] leading-relaxed text-[#5c4a3d] sm:text-[17px]">{intro}</p>}
    </div>
  );
}

export function WhatsAppButton({
  className,
  label = "Hablemos por WhatsApp",
  href = CONTACTO.whatsapp,
}: {
  className?: string;
  label?: string;
  href?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "btn-shine inline-flex h-[52px] items-center justify-center gap-2.5 rounded-full bg-[#735c4a] px-7 text-[15px] font-semibold tracking-wide text-white shadow-[0_14px_30px_-12px_rgb(53_41_31/0.7)] transition duration-300 hover:-translate-y-0.5 hover:bg-[#5f4b3c] hover:shadow-[0_18px_36px_-12px_rgb(53_41_31/0.75)]",
        className,
      )}
    >
      <WhatsAppIcon className="size-5" /> {label}
    </a>
  );
}

export function SecondaryLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex h-[52px] items-center justify-center rounded-full border border-[#cdbba7] bg-white/50 px-7 text-[15px] font-medium text-[#35291f] backdrop-blur transition duration-300 hover:-translate-y-0.5 hover:border-[#735c4a] hover:bg-white"
    >
      {children}
    </Link>
  );
}

/** Huellas decorativas de la marca, en esquinas opuestas, con profundidad al bajar. */
export function Fingerprints({ className, light }: { className?: string; light?: boolean }) {
  const tone = light ? "opacity-[0.13] brightness-[1.6]" : "opacity-60";
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <Parallax speed={0.12} className="absolute -top-8 -left-10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/huella-tl.svg" alt="" className={cn("w-40 sm:w-72", tone)} />
      </Parallax>
      <Parallax speed={-0.1} className="absolute -right-10 -bottom-8">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/huella-br.svg" alt="" className={cn("w-44 sm:w-80", tone)} />
      </Parallax>
    </div>
  );
}
