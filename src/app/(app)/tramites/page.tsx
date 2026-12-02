import { Suspense } from "react";
import type { Metadata } from "next";
import { LoadingRow } from "@/components/common";
import { TramitesView } from "@/components/tramites/tramites-view";

export const metadata: Metadata = { title: "Trámites" };

export default function TramitesPage() {
  return (
    <Suspense fallback={<LoadingRow />}>
      <TramitesView />
    </Suspense>
  );
}
