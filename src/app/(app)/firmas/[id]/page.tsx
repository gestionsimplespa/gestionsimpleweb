import type { Metadata } from "next";
import { RecordsView } from "@/components/firmas/records-view";

export const metadata: Metadata = { title: "Registros importados" };

export default async function ImportRecordsPage({ params }: PageProps<"/firmas/[id]">) {
  const { id } = await params;
  return <RecordsView importId={id} />;
}
