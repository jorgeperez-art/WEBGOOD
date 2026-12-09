import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CampaignLanding } from "@/components/campaign/CampaignLanding";
import { campaignReady, isCampaignIndexPublished } from "@/content/campaign";

/**
 * Versión sin tienda (para el enlace de la bio si hay una sola cuenta): la persona elige tienda.
 * En producción responde 404. No redirige a /cita/puerto-de-la-cruz: ese salto abriría la reserva
 * de Puerto a quien llegue por un enlace genérico, y el selector incluye Arona, que está en pausa.
 */
export const metadata: Metadata = {
  title: "Reserva tu cita",
  robots: { index: false, follow: false },
  alternates: { canonical: "/cita" },
};

export default function Page() {
  if (!isCampaignIndexPublished()) notFound();
  if (!campaignReady && process.env.VERCEL_ENV === "production") notFound();
  return <CampaignLanding />;
}
