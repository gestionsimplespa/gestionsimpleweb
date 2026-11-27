import { Suspense } from "react";
import type { Metadata } from "next";
import { LoadingRow } from "@/components/common";
import { FiniquitosView } from "@/components/finiquitos/finiquitos-view";

export const metadata: Metadata = { title: "Finiquitos" };

export default function FiniquitosPage() {
  return (
    <Suspense fallback={<LoadingRow />}>
      <FiniquitosView />
    </Suspense>
  );
}
