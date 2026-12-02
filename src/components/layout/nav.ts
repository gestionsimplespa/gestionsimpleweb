import { ClipboardList, FileText, LayoutGrid, PenLine, Settings, type LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

export const MAIN_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutGrid },
  { href: "/tramites", label: "Trámites", icon: ClipboardList },
  { href: "/finiquitos", label: "Finiquitos", icon: FileText },
  { href: "/firmas", label: "Registro de firmas", icon: PenLine },
];

export const SECONDARY_NAV: NavItem[] = [{ href: "/cuenta", label: "Configuración", icon: Settings }];

export function pageTitle(pathname: string): string {
  if (pathname.startsWith("/tramites")) return "Trámites";
  if (pathname.startsWith("/finiquitos")) return "Finiquitos";
  if (pathname.startsWith("/firmas")) return "Registro de firmas";
  if (pathname.startsWith("/cuenta")) return "Mi cuenta";
  return "Dashboard";
}
