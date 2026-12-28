import {
  ArrowRightLeft, BadgeCheck, Calculator, ClipboardList, CloudDownload, CloudOff, Download, Eye, FilePlus2, FileSpreadsheet, Pencil, RefreshCw, Trash2, type LucideIcon,
} from "lucide-react";
import type { ActivityItem } from "@/lib/data/types";

const ACTIONS: Record<string, { label: string; icon: LucideIcon }> = {
  registrar: { label: "Finiquito registrado", icon: FilePlus2 },
  actualizar: { label: "Registro actualizado", icon: Pencil },
  eliminar: { label: "Registro eliminado", icon: Trash2 },
  importar: { label: "Excel importado", icon: FileSpreadsheet },
  sincronizar: { label: "Registro sincronizado desde Drive", icon: RefreshCw },
  conectar: { label: "Archivo de Drive conectado", icon: CloudDownload },
  desconectar: { label: "Archivo de Drive desconectado", icon: CloudOff },
  visualizar: { label: "Documento visualizado", icon: Eye },
  descargar: { label: "Documento descargado", icon: Download },
  tramite_creado: { label: "Solicitud de trámite recibida", icon: ClipboardList },
  tramite_estado: { label: "Estado de trámite actualizado", icon: ArrowRightLeft },
  cotizacion: { label: "Cotización generada", icon: Calculator },
  aceptacion: { label: "Cotización aceptada por el cliente", icon: BadgeCheck },
};

export function describeActivity(a: ActivityItem): { label: string; icon: LucideIcon } {
  const base = ACTIONS[a.action] ?? { label: a.action, icon: FilePlus2 };
  if (a.action === "eliminar" && a.entity === "registro_firmas") return { ...base, label: "Importación eliminada" };
  if (a.action === "descargar" && a.entity === "registro_firmas") return { ...base, label: "Excel original descargado" };
  return base;
}
