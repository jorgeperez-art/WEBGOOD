import { addressLine, isTbc, phoneInternational, site, stores } from "@/content/site";
import { whatsappProfile } from "@/components/ui/WhatsApp";
import { articles } from "@/content/articles";

/** Resumen en texto plano para asistentes de IA (https://llmstxt.org). Solo datos confirmados. */
export function GET() {
  const link = (path: string) => new URL(path, site.url).toString();
  const storeLines = stores.flatMap((store) => {
    const lines = [
      `### ${store.name}`,
      `- ${store.offer}`,
      ...(store.opensLabel ? [`- ${store.opensLabel}`] : []),
    ];
    if (!isTbc(store.address.street)) lines.push(`- Dirección: ${addressLine(store)}, ${store.address.region}`);
    else lines.push(`- Localidad: ${store.address.city}, ${store.address.region}. Dirección exacta aún no publicada.`);
    if (!isTbc(store.hoursLabel)) lines.push(`- Horario de la tienda: ${store.hoursLabel}`);
    else lines.push("- Horario de la tienda: aún no publicado.");
    if (!isTbc(store.phone)) lines.push(`- Teléfono: ${store.phone} (${phoneInternational(store.phone)})`);
    if (!isTbc(store.whatsapp)) {
      const profile = whatsappProfile(store.whatsapp);
      lines.push(
        `- WhatsApp: ${store.whatsapp} (${phoneInternational(store.whatsapp)}${profile ? `, ${profile}` : ""})`,
      );
    }
    if (!isTbc(store.email)) lines.push(`- Email: ${store.email}`);
    if (store.mapsUrl) lines.push(`- Mapa: ${store.mapsUrl}`);
    return lines;
  });
  const lines = [
    `# ${site.brand.name} · ${site.brand.descriptor}`,
    "",
    `> ${site.about.short}`,
    "",
    `Claim: ${site.brand.claim}`,
    "",
    "## Tiendas",
    ...storeLines,
    `- Consulta del óptico-optometrista: ${site.bookingLabel}`,
    `- Reservar cita: ${link("/#reservar")}`,
    "",
    "## Tienda online",
    `- Catálogo: ${link("/tienda")}`,
    "- Gafas de sol, monturas y material de lentillas con stock real.",
    "- Stock real disponible en Tenerife: Puerto de la Cruz y Arona.",
    "- Recogida en tienda o envío en Canarias.",
    "- Precio final, sin IGIC añadido.",
    "",
    "## Servicios",
    ...site.services.map(
      (g) => `- [${g.title}](${link(`/servicios/${g.slug}`)}): ${g.items.join(", ")}.`,
    ),
    "",
    "## Consejos",
    ...articles.map((a) => `- [${a.title}](${link(`/consejos/${a.slug}`)}): ${a.excerpt}`),
    `- [Test de fatiga visual digital](${link("/test-fatiga-visual")})`,
    "",
  ];
  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
