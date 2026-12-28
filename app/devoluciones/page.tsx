import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { MetaSmartGlassesReturnsClause } from "@/components/legal/MetaSmartGlassesReturnsClause";

export const metadata: Metadata = {
  title: "Política de devoluciones",
  alternates: { canonical: "/devoluciones" },
};

export default function Page() {
  return (
    <LegalPage title="Política de devoluciones">
      <MetaSmartGlassesReturnsClause />
    </LegalPage>
  );
}
