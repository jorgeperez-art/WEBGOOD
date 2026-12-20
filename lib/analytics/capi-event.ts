import { ADS_PIXEL_ID } from "./pixel";
import { hashEmail, hashPhone } from "./hash";
import { APPOINTMENT_CATEGORY, bookingEventId, schedulePayload } from "./events";
import { marketingAllowed, parseConsent } from "./consent-state";

export type CapiScheduleInput = {
  appointmentId: string;
  storeName: string;
  eventSourceUrl?: string | null;
  marketingConsent: string | null | undefined;
  email?: string | null;
  phone?: string | null;
  fbp?: string | null;
  fbc?: string | null;
  clientIp?: string | null;
  userAgent?: string | null;
};

export type CapiUserData = {
  client_ip_address?: string;
  client_user_agent?: string;
  fbp?: string;
  fbc?: string;
  em?: string[];
  ph?: string[];
};

export type CapiScheduleEvent = {
  event_name: "Schedule";
  event_time: number;
  event_id: string;
  event_source_url?: string;
  action_source: "website";
  user_data: CapiUserData;
  custom_data: { content_category: string; store: string };
};

export function capiAccessToken(): string {
  return process.env.META_CAPI_ACCESS_TOKEN?.trim() ?? "";
}

export function capiPixelId(): string {
  return process.env.META_PIXEL_ID?.trim() || ADS_PIXEL_ID;
}

/** Construye el evento Schedule. Email/teléfono solo con hash y solo con consentimiento. */
export function buildScheduleEvent(input: CapiScheduleInput, now = new Date()): CapiScheduleEvent {
  const consented = marketingAllowed(parseConsent(input.marketingConsent));
  const user_data: CapiUserData = {};
  if (input.clientIp) user_data.client_ip_address = input.clientIp;
  if (input.userAgent) user_data.client_user_agent = input.userAgent;
  if (consented) {
    if (input.fbp) user_data.fbp = input.fbp;
    if (input.fbc) user_data.fbc = input.fbc;
    const em = hashEmail(input.email);
    const ph = hashPhone(input.phone);
    if (em) user_data.em = [em];
    if (ph) user_data.ph = [ph];
  }
  const custom = schedulePayload(input.storeName);
  return {
    event_name: "Schedule",
    event_time: Math.floor(now.getTime() / 1000),
    event_id: bookingEventId(input.appointmentId),
    ...(input.eventSourceUrl ? { event_source_url: input.eventSourceUrl } : {}),
    action_source: "website",
    user_data,
    custom_data: {
      content_category: custom.content_category ?? APPOINTMENT_CATEGORY,
      store: custom.store ?? input.storeName,
    },
  };
}

/** El payload de CAPI no puede llevar PII en claro ni el motivo de la cita. */
export function capiPayloadIsPrivate(event: CapiScheduleEvent, secrets: string[]): boolean {
  const blob = JSON.stringify(event).toLowerCase();
  return secrets.every((secret) => !secret || !blob.includes(secret.toLowerCase()));
}
