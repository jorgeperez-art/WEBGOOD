import "server-only";
import {
  buildScheduleEvent,
  capiAccessToken,
  capiPixelId,
  type CapiScheduleInput,
} from "./capi-event";
import { marketingAllowed, parseConsent } from "./consent-state";

export type { CapiScheduleInput };

const GRAPH_VERSION = "v21.0";

/**
 * Envía Schedule a la Conversions API. Sin token, no hace nada.
 * Nunca lanza: un fallo de Meta no puede tumbar la reserva.
 */
export async function sendScheduleConversion(input: CapiScheduleInput): Promise<{ sent: boolean; skipped?: string }> {
  try {
    if (!marketingAllowed(parseConsent(input.marketingConsent))) {
      return { sent: false, skipped: "no-consent" };
    }
    const token = capiAccessToken();
    const pixelId = capiPixelId();
    if (!token || !pixelId) return { sent: false, skipped: "not-configured" };

    const event = buildScheduleEvent(input);
    const body: Record<string, unknown> = { data: [event] };
    const testCode = process.env.META_CAPI_TEST_EVENT_CODE?.trim();
    if (testCode) body.test_event_code = testCode;

    const response = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${pixelId}/events`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error("[meta] CAPI Schedule", response.status, detail.slice(0, 300));
      return { sent: false, skipped: "http-error" };
    }
    return { sent: true };
  } catch (error) {
    console.error("[meta] CAPI Schedule", error);
    return { sent: false, skipped: "exception" };
  }
}
