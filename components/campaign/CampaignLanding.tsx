import { addressLine, phoneTel, type Store } from "@/content/site";
import { campaign, isCopyPlaceholder } from "@/content/campaign";
import { Wizard } from "@/components/booking/Wizard";

/** Texto de marketing; los pendientes del Copywriter se ven marcados para que no pasen por reales. */
function Copy({ value, className = "" }: { value: string; className?: string }) {
  if (!isCopyPlaceholder(value)) return <span className={className}>{value}</span>;
  return (
    <span className={`${className} italic text-acero underline decoration-cobre decoration-dotted underline-offset-4`}>
      {value}
    </span>
  );
}

/** Página de campaña: mensaje, datos de la tienda y el formulario de reserva con la tienda ya elegida. */
export function CampaignLanding({ store }: { store?: Store }) {
  const tel = store ? phoneTel(store.phone) : null;
  return (
    <section aria-labelledby="cita-titulo">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-14 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-20 md:px-8 md:py-24">
        <div className="min-w-0">
          <p className="mb-4 text-xs font-medium tracking-[0.2em] text-cobre">
            {store ? `goodview ${store.name}` : "goodview Tenerife"}
          </p>
          <h1 id="cita-titulo" className="text-3xl font-extralight tracking-tight md:text-5xl">
            <Copy value={campaign.copy.title} />
          </h1>
          <p className="mt-6 max-w-md text-acero">
            <Copy value={campaign.copy.lead} />
          </p>
          {campaign.copy.conditions && (
            <p className="mt-4 max-w-md text-sm text-acero">
              <Copy value={campaign.copy.conditions} />
            </p>
          )}

          {store && (
            <dl className="mt-10 space-y-3 text-sm">
              <div className="flex gap-3">
                <dt className="w-20 shrink-0 text-acero">Dirección</dt>
                <dd>{addressLine(store)}</dd>
              </div>
              <div className="flex gap-3">
                <dt className="w-20 shrink-0 text-acero">Horario</dt>
                <dd>{store.hoursLabel}</dd>
              </div>
              {tel && (
                <div className="flex gap-3">
                  <dt className="w-20 shrink-0 text-acero">Teléfono</dt>
                  <dd>
                    <a href={tel} className="underline decoration-arena underline-offset-4">
                      {store.phone}
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          )}
          <p className="mt-8 max-w-md text-sm text-acero">
            <Copy value={campaign.copy.trust} />
          </p>
        </div>

        <div id="reservar" className="min-w-0 scroll-mt-24">
          <Wizard initialStoreId={store?.id} initialReason={campaign.presetReason ?? undefined} />
        </div>
      </div>
    </section>
  );
}
