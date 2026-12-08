import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CampaignLanding } from "@/components/campaign/CampaignLanding";
import { campaignReady, landingStoreBySlug, landingStores } from "@/content/campaign";

/** Landing de campaña por tienda: /cita/arona y /cita/puerto-de-la-cruz. Otro slug da 404 (notFound). */

export function generateStaticParams() {
  return Object.keys(landingStores).map((tienda) => ({ tienda }));
}

export async function generateMetadata({ params }: PageProps<"/cita/[tienda]">): Promise<Metadata> {
  const { tienda } = await params;
  const store = landingStoreBySlug(tienda);
  if (!store) return {};
  return {
    title: `Reserva tu cita en ${store.name}`,
    // Página solo para anuncios y enlaces de campaña: no debe competir con la home en Google.
    robots: { index: false, follow: false },
    alternates: { canonical: `/cita/${tienda}` },
  };
}

export default async function Page({ params }: PageProps<"/cita/[tienda]">) {
  const { tienda } = await params;
  const store = landingStoreBySlug(tienda);
  // Sin los textos del Copywriter no sale en producción.
  if (!store || (!campaignReady && process.env.VERCEL_ENV === "production")) notFound();
  return <CampaignLanding store={store} />;
}
