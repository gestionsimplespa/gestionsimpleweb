"use client";

import { useEffect, useState } from "react";
import { CONTACTO } from "./contacto";
import { WhatsAppIcon } from "./whatsapp-icon";

/** Botón flotante de WhatsApp: aparece al bajar por la página. */
export function WhatsAppFloat() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 480);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <a
      href={CONTACTO.whatsapp}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escríbenos por WhatsApp"
      tabIndex={show ? 0 : -1}
      className={`fixed right-5 bottom-5 z-40 flex size-14 items-center justify-center rounded-full bg-[#735c4a] text-white shadow-[0_10px_30px_-8px_rgba(53,41,31,0.6)] transition-all duration-300 hover:scale-105 hover:bg-[#5f4b3c] ${
        show
          ? "translate-y-0 opacity-100"
          : "pointer-events-none translate-y-4 opacity-0"
      }`}
    >
      <WhatsAppIcon className="size-7" />
    </a>
  );
}
