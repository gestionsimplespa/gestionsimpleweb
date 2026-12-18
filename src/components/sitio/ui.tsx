import Link from "next/link";
import { cn } from "@/lib/utils";
import { CONTACTO } from "./contacto";
import { WhatsAppIcon } from "./whatsapp-icon";

/** Piezas visuales compartidas por las páginas públicas. */

export function Section({
  id,
  className,
  children,
}: {
  id?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className={cn("mx-auto max-w-6xl px-5 py-14 sm:py-20", className)}
    >
      {children}
    </section>
  );
}

export function SectionTitle({
  eyebrow,
  title,
  intro,
  as: Heading = "h2",
}: {
  eyebrow?: string;
  title: string;
  intro?: string;
  as?: "h1" | "h2";
}) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      {eyebrow && (
        <p className="text-sm font-semibold tracking-[0.14em] text-[#9a8068] uppercase">
          {eyebrow}
        </p>
      )}
      <Heading className="mt-2 font-serif text-[34px] leading-tight font-semibold text-[#35291f] sm:text-[42px]">
        {title}
      </Heading>
      <div className="mx-auto mt-4 h-px w-16 bg-[#cdbba7]" />
      {intro && (
        <p className="mt-4 text-[16px] leading-relaxed text-[#5c4a3d]">
          {intro}
        </p>
      )}
    </div>
  );
}

export function WhatsAppButton({
  className,
  label = "Hablemos por WhatsApp",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <a
      href={CONTACTO.whatsapp}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex h-12 items-center justify-center gap-2.5 rounded-full bg-[#735c4a] px-7 text-[15px] font-semibold tracking-wide text-white shadow-[0_10px_24px_-10px_rgb(53_41_31/0.6)] transition hover:bg-[#5f4b3c]",
        className,
      )}
    >
      <WhatsAppIcon className="size-5" /> {label}
    </a>
  );
}

export function SecondaryLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="inline-flex h-12 items-center justify-center rounded-full border border-[#cdbba7] bg-white/60 px-7 text-[15px] font-medium text-[#35291f] transition hover:border-[#735c4a]"
    >
      {children}
    </Link>
  );
}

/** Huellas decorativas de la marca, en esquinas opuestas. */
export function Fingerprints() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/huella-tl.svg"
        alt=""
        className="huella-float absolute -top-6 -left-8 w-40 opacity-60 sm:w-64"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/huella-br.svg"
        alt=""
        className="huella-float absolute -right-8 -bottom-6 w-44 opacity-60 [animation-delay:-4.5s] sm:w-72"
      />
    </div>
  );
}
