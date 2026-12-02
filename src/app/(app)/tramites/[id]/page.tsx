import type { Metadata } from "next";
import { TramiteDetail } from "@/components/tramites/tramite-detail";

export const metadata: Metadata = { title: "Trámite" };

export default async function TramitePage({ params }: PageProps<"/tramites/[id]">) {
  const { id } = await params;
  return <TramiteDetail id={id} />;
}
