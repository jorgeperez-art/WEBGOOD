"use client";

import { useActionState, useEffect, useState, useSyncExternalStore, useTransition } from "react";
import {
  createAppointmentAction,
  getOpenDatesAction,
  getOpenWeekdaysAction,
  getSlotsAction,
  getStoreAvailabilityAction,
  type BookingState,
} from "@/app/actions/booking";
import { isTbc, phoneInternational, reasonsForStore, site, storeBooksOnline, stores } from "@/content/site";
import { trackBookingConversion, trackBookingInitiateCheckout } from "@/lib/analytics/ads";
import { getConsent, useConsent } from "@/lib/analytics/consent";
import { marketingTrackingAllowed } from "@/lib/analytics/marketing-gate";
import { getFunnelSessionId, trackFunnelStep } from "@/lib/analytics/funnel-client";
import { appendAttribution, persistAttributionFromLocation } from "@/components/booking/attribution-client";
import { whatsappUrl } from "@/components/ui/WhatsApp";
import { setFloatingWhatsAppStore } from "@/components/ui/WhatsAppButton";
import { bookingNotesFromSearch, bookingReasonFromSearch } from "@/lib/booking/query";
import { TIME_ZONE, canaryDate, weekdayOf } from "@/lib/booking/time";
import type { Slot } from "@/lib/booking/types";

const STEPS = ["Tienda", "Motivo", "Día y hora", "Tus datos", "Confirmación"] as const;
const dayIndex: Record<string, number> = { Mo: 0, Tu: 1, We: 2, Th: 3, Fr: 4, Sa: 5, Su: 6 };
const siteWeekdays = new Set(site.openingHours.flatMap((h) => h.days.map((d) => dayIndex[d])));

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-ES", { timeZone: TIME_ZONE, ...opts });
const dayLabel = fmt({ weekday: "short", day: "numeric", month: "short" });
const timeLabel = fmt({ hour: "2-digit", minute: "2-digit" });
const longLabel = fmt({ weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const noon = (ymd: string) => new Date(`${ymd}T12:00:00Z`);

const chip =
  "rounded-full border px-4 py-2.5 text-sm transition-colors duration-200 aria-pressed:border-cobre aria-pressed:bg-cobre aria-pressed:text-papel";
const input =
  "mt-2 w-full rounded-2xl border border-linea bg-papel px-4 py-3 text-base text-tinta outline-none transition-colors focus:border-cobre";

type WizardProps = {
  /** Landing de campaña: tienda ya elegida (id de content/stores.ts). */
  initialStoreId?: string;
  /** Motivo ya elegido (opcional, lo decide la campaña); solo se aplica si la tienda lo ofrece. */
  initialReason?: string;
};

export function Wizard({ initialStoreId, initialReason }: WizardProps = {}) {
  const preset = stores.find((item) => item.id === initialStoreId);
  const presetReason = preset && initialReason && reasonsForStore(preset).includes(initialReason) ? initialReason : "";
  // Con tienda y motivo ya elegidos se salta directo a "Día y hora".
  const [step, setStep] = useState(preset ? (presetReason ? 2 : 1) : 0);
  const [storeId, setStoreId] = useState(preset?.id ?? "");
  const [reason, setReason] = useState(presetReason);
  const [date, setDate] = useState("");
  const [slot, setSlot] = useState<Slot | null>(null);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slotsError, setSlotsError] = useState("");
  const [loadingSlots, startLoading] = useTransition();
  const [agendaNote, setAgendaNote] = useState<null | "no-hours">(null);
  const search = useSyncExternalStore(
    (onStoreChange) => {
      window.addEventListener("popstate", onStoreChange);
      return () => window.removeEventListener("popstate", onStoreChange);
    },
    () => window.location.search,
    () => "",
  );
  const urlReason = bookingReasonFromSearch(search, site.bookingReasons);
  const urlNotes = bookingNotesFromSearch(search);

  const store = stores.find((item) => item.id === storeId) ?? null;
  const reasons = store ? reasonsForStore(store) : [];
  const consent = useConsent();
  const marketingOn = marketingTrackingAllowed(consent);

  // Días abiertos dentro del margen de reserva, en hora de Canarias. Se calculan al pasar
  // al paso del calendario (no al renderizar), para no fijar "hoy" en la página prerenderizada.
  const [days, setDays] = useState<string[]>([]);
  const [loadingDays, startLoadingDays] = useTransition();
  const goToDays = () => {
    setStep(2);
    if (!store || !storeBooksOnline(store)) {
      setAgendaNote("no-hours");
      setDays([]);
      setDate("");
      setSlot(null);
      return;
    }
    setAgendaNote(null);
    loadDays(store.id);
  };

  /** Busca los días con cita de esa tienda. */
  function loadDays(chosen: string) {
    startLoadingDays(async () => {
      const availability = await getStoreAvailabilityAction(chosen);
      if (availability === "no-hours") {
        setAgendaNote("no-hours");
        setDays([]);
        return;
      }
      // Si la agenda va por turnos, solo los días con algún óptico de turno.
      const [dates, fromAgenda] = await Promise.all([getOpenDatesAction(chosen), getOpenWeekdaysAction(chosen)]);
      const now = new Date();
      const ahead = Array.from({ length: site.booking.daysAhead + 1 }, (_, i) => canaryDate(now, i));
      if (dates) {
        const withShift = new Set(dates);
        setDays(ahead.filter((d) => withShift.has(d)));
        return;
      }
      // Si no, los días con horario salen de la agenda; si no responde, los de site.ts (Puerto).
      const open = fromAgenda ? new Set(fromAgenda) : siteWeekdays;
      setDays(ahead.filter((d) => open.has(weekdayOf(d))));
    });
  }

  // Landing de campaña: carga los días de la tienda elegida y apunta el WhatsApp flotante a ella.
  useEffect(() => {
    persistAttributionFromLocation();
    if (!preset) return;
    setFloatingWhatsAppStore(preset.id);
    if (presetReason && storeBooksOnline(preset)) loadDays(preset.id);
    // Solo al montar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!marketingOn) return;
    persistAttributionFromLocation();
    trackFunnelStep("view_booking_page", store?.name ?? preset?.name ?? null);
    if (reason) trackFunnelStep("choose_reason", store?.name ?? preset?.name ?? null);
    if (step === 2) trackFunnelStep("view_days", store?.name ?? null);
    if (slot) trackFunnelStep("choose_day_time", store?.name ?? null);
    if (step === 3) trackFunnelStep("view_contact_form", store?.name ?? null);
  }, [marketingOn, preset?.name, reason, slot, step, store?.name]);

  const loadSlots = (d: string) => {
    if (!store || !storeBooksOnline(store)) return;
    setDate(d);
    setSlot(null);
    setSlotsError("");
    startLoading(async () => {
      const res = await getSlotsAction(d, store.id);
      setSlots(res.ok ? res.slots : []);
      if (!res.ok) setSlotsError(res.error);
    });
  };

  const chooseStore = (id: string) => {
    const next = stores.find((item) => item.id === id);
    setStoreId(id);
    setFloatingWhatsAppStore(id);
    setDate("");
    setSlot(null);
    setSlots(null);
    if (next && urlReason && reasonsForStore(next).includes(urlReason)) setReason(urlReason);
    else if (next && !next.hasWorkshop && reason.startsWith("Taller")) setReason("");
  };

  const [state, formAction, sending] = useActionState<BookingState, FormData>(
    async (prev, formData) => {
      appendAttribution(formData);
      formData.set("marketing_consent", getConsent());
      const funnelSessionId = getFunnelSessionId();
      if (funnelSessionId) formData.set("funnel_session_id", funnelSessionId);
      const result = await createAppointmentAction(prev, formData);
      // Schedule solo cuando el servidor confirma la cita. El aviso falso de los bots (sin nombre) no cuenta.
      if (result.status === "ok" && result.name && result.eventId) {
        trackBookingConversion(result.storeName, result.eventId);
      }
      // Si la hora se ha ocupado mientras tanto, volvemos a elegirla con las franjas al día.
      if (result.status === "error" && result.errors.startsAt) {
        setStep(2);
        if (store) loadSlots(date);
      }
      return result;
    },
    { status: "idle" },
  );

  const errors = state.status === "error" ? state.errors : {};
  // Lo que escribió la persona, para no vaciar el formulario si hay un error.
  const values = state.status === "error" ? (state.values ?? {}) : {};
  const hasFieldErrors = Object.keys(errors).some((k) => k !== "form");
  const current = state.status === "ok" ? 4 : step;
  const confirmedStore = state.status === "ok" ? state.storeName : store?.name;

  return (
    <div className="rounded-foto border border-linea bg-papel p-6 md:p-8">
      <ol className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Pasos de la reserva">
        {STEPS.map((label, i) => (
          <li
            key={label}
            aria-current={i === current ? "step" : undefined}
            className={`flex items-center gap-2 text-xs uppercase tracking-[0.14em] ${i === current ? "text-tinta" : "text-acero"}`}
          >
            <span className={`tabular-nums ${i <= current ? "text-cobre" : ""}`}>{i + 1}</span>
            {label}
          </li>
        ))}
      </ol>
      <div className="mt-6 h-px bg-linea" aria-hidden="true">
        <div
          className="h-px bg-cobre transition-all duration-500 ease-suave"
          style={{ width: `${(current / 4) * 100}%` }}
        />
      </div>

      {store && current < 4 && (
        <p className="mt-6 text-sm">
          Tienda: <span className="font-medium">{store.name}</span>
          <span className="text-acero"> · {store.offer}</span>
        </p>
      )}

      {current === 0 && (
        <fieldset className="mt-8 min-w-0">
          <legend className="text-lg font-normal">¿En qué tienda quieres la cita?</legend>
          <div className="mt-5 flex flex-wrap gap-2">
            {stores.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={storeId === item.id}
                onClick={() => chooseStore(item.id)}
                className={`${chip} border-linea text-left`}
              >
                <span className="block">{item.name}</span>
                <span className={`mt-1 block text-xs ${storeId === item.id ? "" : "text-acero"}`}>{item.offer}</span>
                {item.opensLabel && (
                  <span className={`mt-1 block text-xs ${storeId === item.id ? "" : "text-acero"}`}>{item.opensLabel}</span>
                )}
              </button>
            ))}
          </div>
          {store && !storeBooksOnline(store) && (
            <p className="mt-5 max-w-md text-sm text-acero">
              La reserva online de {store.name} se abrirá cuando su horario esté en la agenda. Hasta entonces esta
              tienda no tiene horas para elegir. Los datos que ya tenemos están en Visítanos.
            </p>
          )}
          <Nav next={() => setStep(1)} canNext={!!store} />
        </fieldset>
      )}

      {current === 1 && store && (
        <fieldset className="mt-8 min-w-0">
          <legend className="text-lg font-normal">¿Para qué quieres la cita en {store.name}?</legend>
          <div className="mt-5 flex flex-wrap gap-2">
            {reasons.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={reason === r}
                onClick={() => {
                  setReason(r);
                  trackFunnelStep("choose_reason", store.name);
                }}
                className={`${chip} border-linea ${isTbc(r) ? "italic text-acero" : ""}`}
              >
                {r}
              </button>
            ))}
          </div>
          <Nav back={() => setStep(0)} next={goToDays} canNext={!!reason} />
        </fieldset>
      )}

      {current === 2 && (
        <fieldset className="mt-8 min-w-0">
          <legend className="text-lg font-normal">Elige día y hora{store ? ` en ${store.name}` : ""}</legend>
          {agendaNote === "no-hours" ? (
            <NoHours storeName={store?.name ?? "Esta tienda"} whatsapp={store?.whatsapp} />
          ) : (
            <>
              <div className="-mx-6 mt-5 flex gap-2 overflow-x-auto px-6 pb-2 [scrollbar-width:thin] md:-mx-8 md:px-8">
                {days.map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={date === d}
                    onClick={() => loadSlots(d)}
                    className={`${chip} shrink-0 border-linea capitalize`}
                  >
                    {dayLabel.format(noon(d))}
                  </button>
                ))}
              </div>

              <div className="mt-6 min-h-24" aria-live="polite">
                {!date && loadingDays && <p className="text-sm text-acero">Buscando días disponibles…</p>}
                {!date && !loadingDays && days.length === 0 && (
                  <p className="text-sm text-acero">Ahora mismo no hay días con cita online. Llámanos y te buscamos hueco.</p>
                )}
                {!date && !loadingDays && days.length > 0 && (
                  <p className="text-sm text-acero">Elige un día para ver las horas libres.</p>
                )}
                {date && loadingSlots && <p className="text-sm text-acero">Buscando horas libres…</p>}
                {date && !loadingSlots && slotsError && <p className="text-sm text-cobre">{slotsError}</p>}
                {date && !loadingSlots && slots?.length === 0 && !slotsError && (
                  <p className="text-sm text-acero">No quedan horas libres ese día. Prueba con otro.</p>
                )}
                {date && !loadingSlots && !!slots?.length && (
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                    {slots.map((s) => (
                      <button
                        key={s.startsAt}
                        type="button"
                        aria-pressed={slot?.startsAt === s.startsAt}
                        onClick={() => setSlot(s)}
                        className={`${chip} border-linea tabular-nums`}
                      >
                        {timeLabel.format(new Date(s.startsAt))}
                      </button>
                    ))}
                  </div>
                )}
                {errors.startsAt && <p className="mt-3 text-sm text-cobre">{errors.startsAt}</p>}
              </div>
            </>
          )}
          <Nav
            back={() => setStep(1)}
            next={() => {
              if (slot && store) {
                trackFunnelStep("choose_day_time", store.name);
                trackBookingInitiateCheckout(store.name, slot.startsAt);
              }
              setStep(3);
            }}
            canNext={!!slot && agendaNote !== "no-hours"}
          />
        </fieldset>
      )}

      {current === 3 && slot && store && (
        <form action={formAction} className="mt-8" noValidate>
          <p className="text-lg font-normal">Tus datos</p>
          <p className="mt-1 text-sm text-acero first-letter:uppercase">
            {store.name} · {longLabel.format(new Date(slot.startsAt))} · {reason}
          </p>

          <input type="hidden" name="storeId" value={store.id} />
          <input type="hidden" name="reason" value={reason} />
          <input type="hidden" name="startsAt" value={slot.startsAt} />
          <input type="hidden" name="endsAt" value={slot.endsAt} />
          {/* Honeypot: invisible para personas, los bots lo rellenan. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label>
              Web
              <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
            </label>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <Field id="cita-nombre" label="Nombre" error={errors.name}>
              <input id="cita-nombre" name="name" autoComplete="name" required defaultValue={values.name} className={input} />
            </Field>
            <p className="text-sm text-acero sm:col-span-2">
              Déjanos tu teléfono o tu email (con uno basta) para confirmarte la cita.
            </p>
            <Field id="cita-telefono" label="Teléfono" error={errors.phone}>
              <input id="cita-telefono" name="phone" type="tel" autoComplete="tel" defaultValue={values.phone} className={input} />
            </Field>
            <Field id="cita-email" label="Email" error={errors.email}>
              <input id="cita-email" name="email" type="email" autoComplete="email" defaultValue={values.email} className={input} />
            </Field>
            <Field id="cita-comentario" label="Comentario (opcional)" error={errors.notes} className="sm:col-span-2">
              <textarea
                id="cita-comentario"
                name="notes"
                rows={3}
                maxLength={1000}
                defaultValue={values.notes || urlNotes}
                className={input}
              />
            </Field>
          </div>

          <label className="mt-6 flex items-start gap-3 text-sm text-acero">
            <input type="checkbox" name="consent" required className="mt-1 h-4 w-4 accent-cobre" />
            <span>
              He leído la{" "}
              <a href="/privacidad" className="text-tinta underline decoration-arena underline-offset-4">
                política de privacidad
              </a>{" "}
              y acepto que {site.legal.name} use mis datos para gestionar la cita en {store.name}.
            </span>
          </label>
          {errors.consent && <p className="mt-2 text-sm text-cobre">{errors.consent}</p>}
          {(errors.form || hasFieldErrors) && (
            <p role="alert" className="mt-4 text-sm text-cobre">
              {errors.form ?? "No se ha enviado: revisa los datos marcados arriba."}
            </p>
          )}

          <Nav back={() => setStep(2)} submit sending={sending} />
        </form>
      )}

      {state.status === "ok" && (
        <div className="mt-8" role="status">
          <p className="text-2xl font-extralight">Solicitud recibida{state.name ? `, ${state.name}` : ""}.</p>
          <p className="mt-3 text-lg font-normal">Tienda: {confirmedStore}</p>
          <p className="mt-3 text-acero first-letter:uppercase">
            {longLabel.format(new Date(state.startsAt))}
            {state.reason ? ` · ${state.reason}` : ""}
          </p>
          <p className="mt-6 max-w-md text-sm text-acero">
            {state.emailed && "Te hemos enviado un email con los detalles. "}
            La cita está solicitada y todavía no está confirmada.
            {confirmedStore ? ` ${confirmedStore}` : " La tienda"} te la confirmará por WhatsApp
            {store && !isTbc(store.whatsapp) ? (
              <>
                :{" "}
                <a
                  href={whatsappUrl(
                    `Hola, he pedido cita en la tienda de ${store.name} y quería confirmarla.`,
                    store.whatsapp,
                  )!}
                  target="_blank"
                  rel="noopener"
                  className="text-tinta underline underline-offset-4"
                >
                  {store.whatsapp} ({phoneInternational(store.whatsapp)})
                </a>
                .
              </>
            ) : (
              "."
            )}
          </p>
        </div>
      )}
    </div>
  );
}

function NoHours({ storeName, whatsapp }: { storeName: string; whatsapp?: string }) {
  const href = whatsapp && !isTbc(whatsapp) ? whatsappUrl(`Hola, quiero pedir cita en la tienda de ${storeName}.`, whatsapp) : null;
  return (
    <p className="mt-5 max-w-md text-sm text-acero">
      {storeName} aún no tiene horas para reservar por aquí. Escríbenos por WhatsApp y te buscamos un hueco.
      {href && whatsapp ? (
        <>
          {" "}
          <a href={href} target="_blank" rel="noopener" className="text-tinta underline underline-offset-4">
            {whatsapp} ({phoneInternational(whatsapp)})
          </a>
        </>
      ) : null}
    </p>
  );
}

function Nav({
  back,
  next,
  canNext = true,
  submit,
  sending,
}: {
  back?: () => void;
  next?: () => void;
  canNext?: boolean;
  submit?: boolean;
  sending?: boolean;
}) {
  const primary =
    "rounded-full bg-cobre px-7 py-3 text-[0.8125rem] font-medium uppercase tracking-[0.14em] text-papel transition-colors hover:bg-tinta disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <div className="mt-8 flex items-center justify-between gap-4">
      {back ? (
        <button type="button" onClick={back} className="text-sm uppercase tracking-[0.14em] text-acero hover:text-tinta">
          Atrás
        </button>
      ) : (
        <span />
      )}
      {submit ? (
        <button type="submit" disabled={sending} className={primary}>
          {sending ? "Enviando…" : "Reservar cita"}
        </button>
      ) : (
        <button type="button" onClick={next} disabled={!canNext} className={primary}>
          Siguiente
        </button>
      )}
    </div>
  );
}

function Field({
  id,
  label,
  error,
  className = "",
  children,
}: {
  id: string;
  label: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="text-xs font-medium uppercase tracking-[0.14em]">
        {label}
      </label>
      {children}
      {error && <p className="mt-2 text-sm text-cobre">{error}</p>}
    </div>
  );
}
