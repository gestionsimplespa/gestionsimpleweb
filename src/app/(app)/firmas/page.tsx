import { Suspense } from "react";
import type { Metadata } from "next";
import { LoadingRow } from "@/components/common";
import { FirmasView } from "@/components/firmas/firmas-view";

export const metadata: Metadata = { title: "Registro de firmas" };

export default function FirmasPage() {
  return (
    <Suspense fallback={<LoadingRow />}>
      <FirmasView />
    </Suspense>
  );
}
