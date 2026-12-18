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

export const INCLUYE = [
  "Recepción y revisión administrativa de tu solicitud y antecedentes.",
  "Redacción y preparación de documentos privados.",
  "Coordinación de la videollamada ante notario, cuando la notaría la admita.",
  "Retiro y traslado de documentos originales con empresas de mensajería.",
  "Coordinación con notarías colaboradoras.",
  "Gestión del documento electrónico con firma electrónica avanzada del notario, cuando corresponda.",
  "Seguimiento del trámite y entrega digital del documento final.",
];
