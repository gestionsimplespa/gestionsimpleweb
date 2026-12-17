/** Datos de contacto públicos de GESIMPLE (sitio web, pie de página y botones). */
export const CONTACTO = {
  telefono: "+56 9 2007 5810",
  telefonoHref: "tel:+56920075810",
  correo: "gestionsimple.spa@gmail.com",
  whatsapp:
    "https://wa.me/56920075810?text=Hola%2C%20quiero%20consultar%20por%20un%20tr%C3%A1mite%20con%20GESIMPLE",
  cobertura: "Lo Barnechea y Región Metropolitana",
} as const;

export const NAV = [
  { href: "/", label: "Inicio" },
  { href: "/servicios", label: "Servicios" },
  { href: "/como-funciona", label: "Cómo funciona" },
  { href: "/contacto", label: "Contacto" },
] as const;
