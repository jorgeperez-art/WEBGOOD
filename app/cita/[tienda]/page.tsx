import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CampaignLanding } from "@/components/campaign/CampaignLanding";
import { campaignReady, isLandingPublished, landingStoreBySlug, landingStores } from "@/content/campaign";

/**
 * Landing de campaña por tienda: /cita/arona y /cita/puerto-de-la-cruz.
 * Otro slug, o una tienda en pausa en producción, da 404 (notFound).
 * Con Cache Components no se puede usar dynamicParams = false: el 404 va aquí.
 */

export function generateStaticParams() {
  // Se prerenderizan las dos tiendas. En producción Arona llama a notFound() (está en pausa).
  // Sigue en esta lista para reactivarla añadiendo "arona" a productionLandingSlugs.
  return Object.keys(landingStores).map((tienda) => ({ tienda }));
}

export async function generateMetadata({ params }: PageProps<"/cita/[tienda]">): Promise<Metadata> {
  const { tienda } = await params;
  const store = landingStoreBySlug(tienda);
  if (!store || !isLandingPublished(tienda)) return {};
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
  // Tienda desconocida, tienda en pausa, o copy todavía con placeholders: 404 en producción.
  if (!store || !isLandingPublished(tienda)) notFound();
  if (!campaignReady && process.env.VERCEL_ENV === "production") notFound();
  return <CampaignLanding store={store} />;
}
