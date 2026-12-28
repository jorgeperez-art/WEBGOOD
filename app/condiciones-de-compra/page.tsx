import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { RayBanMetaReturnsClause } from "@/components/legal/RayBanMetaReturnsClause";

export const metadata: Metadata = {
  title: "Condiciones de compra",
  alternates: { canonical: "/condiciones-de-compra" },
};

export default function Page() {
  return (
    <LegalPage title="Condiciones de compra">
      <RayBanMetaReturnsClause />
    </LegalPage>
  );
}
