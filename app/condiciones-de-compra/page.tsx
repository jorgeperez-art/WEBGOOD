import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { MetaSmartGlassesReturnsClause } from "@/components/legal/MetaSmartGlassesReturnsClause";

export const metadata: Metadata = {
  title: "Condiciones de compra",
  alternates: { canonical: "/condiciones-de-compra" },
};

export default function Page() {
  return (
    <LegalPage title="Condiciones de compra">
      <MetaSmartGlassesReturnsClause />
    </LegalPage>
  );
}
