import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CampaignLanding } from "@/components/campaign/CampaignLanding";
import { campaignReady } from "@/content/campaign";

/** Versión sin tienda (para el enlace de la bio si hay una sola cuenta): la persona elige tienda en el formulario. */
export const metadata: Metadata = {
  title: "Reserva tu cita",
  robots: { index: false, follow: false },
  alternates: { canonical: "/cita" },
};

export default function Page() {
  if (!campaignReady && process.env.VERCEL_ENV === "production") notFound();
  return <CampaignLanding />;
}
