import type { Metadata } from "next";
import { ActividadView } from "@/components/actividad/actividad-view";

export const metadata: Metadata = { title: "Actividad" };

export default function ActividadPage() {
  return <ActividadView />;
}
