import { addressLine, phoneTel, type Store } from "@/content/site";
import { campaign, isCopyPlaceholder } from "@/content/campaign";
import { Wizard } from "@/components/booking/Wizard";
import { BookingViewContent } from "@/components/booking/BookingViewContent";

/** Texto de marketing; los pendientes del Copywriter se ven marcados para que no pasen por reales. Vacío = no se pinta. */
function Copy({ value, className = "" }: { value: string; className?: string }) {
  const text = value.trim();
  if (!text) return null;
  if (!isCopyPlaceholder(text)) return className ? <span className={className}>{text}</span> : <span>{text}</span>;
  return (
    <span className={`${className} italic text-acero underline decoration-cobre decoration-dotted underline-offset-4`}>
      {text}
    </span>
  );
}

/** Párrafo de copy. Si el texto está vacío no deja un <p> ni el margen que lo separaría. */
function CopyParagraph({ value, className }: { value: string; className: string }) {
  if (!value.trim()) return null;
  return (
    <p className={className}>
      <Copy value={value} />
    </p>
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
          <CopyParagraph value={campaign.copy.lead} className="mt-6 max-w-md text-acero" />
          <CopyParagraph value={campaign.copy.conditions} className="mt-4 max-w-md text-sm text-acero" />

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
          <CopyParagraph value={campaign.copy.trust} className="mt-8 max-w-md text-sm text-acero" />
        </div>

        <div id="reservar" className="min-w-0 scroll-mt-24">
          {store ? <BookingViewContent storeName={store.name} /> : null}
          <Wizard initialStoreId={store?.id} initialReason={campaign.presetReason ?? undefined} />
        </div>
      </div>
    </section>
  );
}
