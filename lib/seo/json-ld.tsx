import { isTbc, phoneInternational, site, stores, type Store } from "@/content/site";
import { whatsappProfile } from "@/components/ui/WhatsApp";

const dayNames: Record<string, string> = {
  Mo: "Monday",
  Tu: "Tuesday",
  We: "Wednesday",
  Th: "Thursday",
  Fr: "Friday",
  Sa: "Saturday",
  Su: "Sunday",
};

const organizationId = () => `${site.url}/#empresa`;

/** Una ficha schema.org/Optician por tienda. Solo incluye datos confirmados. */
function opticianNode(store: Store) {
  const { address, phone, whatsapp, email, geo, mapsUrl, openingHours, hoursLabel } = store;
  const whatsappNumber = phoneInternational(whatsapp);
  const whatsappUrlBare = whatsappProfile(whatsapp);
  const parts = [store.offer.replace(/\.$/, "")];
  if (store.opensLabel) parts.push(store.opensLabel.replace(/\.$/, ""));
  const description = `${parts.join(". ")}.`;
  return {
    "@type": "Optician",
    "@id": `${site.url}/#tienda-${store.id}`,
    name: `${site.brand.name} ${store.name}`,
    description,
    url: site.url,
    image: new URL("/opengraph-image.jpg", site.url).toString(),
    parentOrganization: { "@id": organizationId() },
    ...(phoneInternational(phone) ? { telephone: phoneInternational(phone) } : {}),
    ...(whatsappNumber
      ? {
          contactPoint: {
            "@type": "ContactPoint",
            telephone: whatsappNumber,
            contactType: "customer service",
            ...(whatsappUrlBare ? { url: whatsappUrlBare } : {}),
          },
        }
      : {}),
    ...(isTbc(email) ? {} : { email }),
    address: {
      "@type": "PostalAddress",
      ...(isTbc(address.street) ? {} : { streetAddress: address.street }),
      ...(isTbc(address.postalCode) ? {} : { postalCode: address.postalCode }),
      addressLocality: address.city,
      addressRegion: address.region,
      addressCountry: address.country,
    },
    identifier: {
      "@type": "PropertyValue",
      name: "Número de registro sanitario",
      value: store.sanitaryRegistry,
    },
    ...(geo ? { geo: { "@type": "GeoCoordinates", latitude: geo.lat, longitude: geo.lng } } : {}),
    ...(openingHours.length > 0 && !isTbc(hoursLabel)
      ? {
          openingHoursSpecification: openingHours.map((row) => ({
            "@type": "OpeningHoursSpecification",
            dayOfWeek: row.days.map((d) => dayNames[d]),
            opens: row.opens,
            closes: row.closes,
          })),
        }
      : {}),
    ...(mapsUrl ? { hasMap: mapsUrl } : {}),
  };
}

/** Empresa y una óptica por tienda (schema.org). */
export function OpticianJsonLd() {
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": organizationId(),
        name: site.brand.name,
        legalName: site.legal.name,
        slogan: site.brand.claim,
        url: site.url,
        taxID: site.legal.cif,
      },
      ...stores.map((store) => opticianNode(store)),
    ],
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
