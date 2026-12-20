import Image from "next/image";
import { addressLine, phoneTel, sanitaryRegistryLine, site, stores, tbc, type Store } from "@/content/site";
import { images } from "@/content/images";
import { Button } from "@/components/ui/Button";
import { Tbc } from "@/components/ui/Tbc";
import { whatsappUrl } from "@/components/ui/WhatsApp";

function storeRows(store: Store): [string, string][] {
  return [
    ["Dirección", addressLine(store)],
    ["Horario de la tienda", store.hoursLabel],
    ["Teléfono", store.phone],
    ["WhatsApp", store.whatsapp],
    ["Email", store.email],
  ];
}

export function Visit() {
  return (
    <section id="visitanos" aria-labelledby="visitanos-titulo" className="border-t border-linea bg-papel">
      <div className="mx-auto max-w-7xl px-5 pt-5 md:px-8 md:pt-8">
        <div className="relative h-[18rem] overflow-hidden rounded-foto md:h-[30rem]">
          <Image
            src={images.visit.src}
            alt={images.visit.alt}
            placeholder="blur"
            sizes="(min-width: 1280px) 1216px, 100vw"
            className="h-full w-full object-cover"
          />
        </div>
        {images.areRenders && (
          <p className="mt-3 text-xs uppercase tracking-[0.16em] text-acero">Imagen del proyecto de interiorismo</p>
        )}
      </div>
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-20 md:grid-cols-[1fr_1.4fr] md:px-8 md:py-24">
        <div>
          <p className="mb-4 text-xs font-medium tracking-[0.2em] text-cobre">04</p>
          <h2 id="visitanos-titulo" className="text-3xl font-extralight tracking-tight md:text-4xl">
            Visítanos
          </h2>
          <p className="mt-6 max-w-sm text-acero">Dos tiendas en Tenerife.</p>
          <p className="mt-6 max-w-sm text-sm text-acero">
            Consulta del óptico-optometrista: {site.bookingLabel}
          </p>
        </div>
        <div className="space-y-14">
          {stores.map((store) => {
            const wa = whatsappUrl(
              `Hola, os escribo desde la web de ${site.brand.name}. Me interesa la tienda de ${store.name}.`,
              store.whatsapp,
            );
            const tel = phoneTel(store.phone);
            return (
              <div key={store.id}>
                <h3 className="text-2xl font-extralight tracking-tight">{store.name}</h3>
                <p className="mt-2 text-sm text-acero">
                  {store.offer}
                  {store.opensLabel ? ` · ${store.opensLabel}` : ""}
                </p>
                <dl className="mt-4 border-t border-linea">
                  {storeRows(store).map(([label, value]) => (
                    <div key={label} className="grid gap-1 border-b border-linea py-5 sm:grid-cols-[9rem_1fr]">
                      <dt className="text-xs font-medium uppercase tracking-[0.16em]">{label}</dt>
                      <dd className="text-sm">
                        {label === "Teléfono" && tel ? (
                          <a href={tel} className="underline underline-offset-4">
                            {value}
                          </a>
                        ) : label === "WhatsApp" && wa ? (
                          <>
                            <a href={wa} target="_blank" rel="noopener" className="underline underline-offset-4">
                              {value}
                            </a>
                            <span className="mt-1 block text-acero">{store.whatsappLabel}</span>
                          </>
                        ) : label === "Dirección" ? (
                          <>
                            <Tbc value={value} />
                            <span className="mt-1 block">{sanitaryRegistryLine(store)}</span>
                          </>
                        ) : (
                          <Tbc value={value} />
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-6 flex flex-wrap gap-3">
                  {tel && (
                    <a
                      href={tel}
                      className="inline-flex items-center justify-center gap-2 rounded-full border border-cobre px-7 py-3 text-[0.8125rem] font-medium uppercase tracking-[0.14em] text-cobre transition-colors duration-300 ease-suave hover:bg-cobre hover:text-papel"
                    >
                      Llamar
                    </a>
                  )}
                  {(store.mapsUrl as string | null) ? (
                    <Button href={store.mapsUrl as string} variant="line" target="_blank" rel="noopener">
                      Cómo llegar
                    </Button>
                  ) : (
                    <p className="self-center text-sm">
                      <Tbc value={tbc(`Enlace de Google Maps de ${store.name}`)} />
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
