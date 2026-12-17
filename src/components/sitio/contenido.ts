import {
  Briefcase,
  CalendarCheck,
  Compass,
  Copy,
  FilePenLine,
  Handshake,
  Route,
  ScrollText,
  Stamp,
  type LucideIcon,
} from "lucide-react";

/** Textos del sitio público. Fuente: página de servicios y Manual de Protocolos v1.2. */

export const SERVICIOS: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: CalendarCheck,
    title: "Coordinamos tu trámite",
    text: "Organizamos las gestiones necesarias con la entidad correspondiente.",
  },
  { icon: Compass, title: "Te orientamos", text: "Te explicamos qué necesitas y cuáles son los pasos a seguir." },
  { icon: FilePenLine, title: "Redactamos documentos", text: "Preparamos documentos y contratos cuando lo necesites." },
  { icon: Route, title: "Seguimiento continuo", text: "Te mantenemos informado sobre el estado de tu trámite." },
];

/** Documentos que gestionamos (pestaña Servicios). */
export const DOCUMENTOS: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: ScrollText,
    title: "Declaraciones juradas",
    text: "Residencia, soltería, fe de vida, Ley de Alcoholes y otras declaraciones.",
  },
  {
    icon: Stamp,
    title: "Autorizaciones y poderes",
    text: "Autorizaciones de viaje, poderes simples, especiales y gestiones ante el SII.",
  },
  {
    icon: Briefcase,
    title: "Documentación laboral",
    text: "Finiquitos, contratos de trabajo y certificados de vigencia laboral.",
  },
  {
    icon: Copy,
    title: "Copias y certificaciones",
    text: "Cédulas de identidad, títulos universitarios y otros documentos.",
  },
  {
    icon: Handshake,
    title: "Contratos y documentos civiles",
    text: "Contratos de arriendo, promesas de compraventa privadas y otros instrumentos.",
  },
];

export const PASOS: { title: string; text: string }[] = [
  {
    title: "Cuéntanos qué necesitas",
    text: "Recibimos tu solicitud y te asignamos un código de seguimiento para que sepas siempre en qué etapa está tu trámite.",
  },
  {
    title: "Recibe tu cotización",
    text: "Te informamos el precio, los plazos estimados y las condiciones. Los gastos notariales y de terceros se informan por separado.",
  },
  {
    title: "Preparamos el documento",
    text: "Redactamos tu documento con los antecedentes que nos entregues, o revisamos el tuyo. Lo apruebas antes de firmar.",
  },
  {
    title: "Videollamada con el notario",
    text: "El notario verifica tu identidad y voluntad por videollamada. Firmas el documento y estampas tu huella.",
  },
  {
    title: "Retiro y notaría",
    text: "Retiramos el documento original y lo llevamos a la notaría colaboradora para su autorización.",
  },
  {
    title: "Recibe tu documento",
    text: "Te enviamos el documento final en formato digital, con firma electrónica avanzada del notario cuando corresponda.",
  },
];

export const INCLUYE = [
  "Recepción y revisión administrativa de tu solicitud y antecedentes.",
  "Redacción y preparación de documentos privados.",
  "Coordinación de la videollamada ante notario, cuando la notaría la admita.",
  "Retiro y traslado de documentos originales con empresas de mensajería.",
  "Coordinación con notarías colaboradoras.",
  "Gestión del documento electrónico con firma electrónica avanzada del notario, cuando corresponda.",
  "Seguimiento del trámite y entrega digital del documento final.",
];
