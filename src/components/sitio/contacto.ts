/** Datos de contacto públicos de GESIMPLE (sitio web, pie de página y botones). */
export const CONTACTO = {
  telefono: "+56 9 2007 5810",
  telefonoHref: "tel:+56920075810",
  correo: "gestionsimple.spa@gmail.com",
  whatsapp:
    "https://wa.me/56920075810?text=Hola%2C%20quiero%20consultar%20por%20un%20tr%C3%A1mite%20con%20GESIMPLE",
  cobertura: "Lo Barnechea y Región Metropolitana",
} as const;

/** Secciones de la página de inicio (sitio de una sola página). */
export const NAV = [
  { id: "inicio", href: "/#inicio", label: "Inicio" },
  { id: "servicios", href: "/#servicios", label: "Servicios" },
  { id: "contacto", href: "/#contacto", label: "Contacto" },
] as const;
