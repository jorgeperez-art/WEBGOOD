import {
  buildScheduleEvent,
  capiAccessToken,
  capiPixelId,
  type CapiScheduleInput,
} from "./capi-event";
import { marketingAllowed, parseConsent } from "./consent-state";

/**
 * Graph API v25.0 (18/02/2026). Sigue activa en diciembre de 2026.
 * v21.0 caduca el 21/01/2027. Marketing API v24.0 caducó el 06/10/2026,
 * así que CAPI no debe usar v22–v24.
 */
export const META_GRAPH_VERSION = "v25.0";
export const CAPI_TIMEOUT_MS = 4000;

export type CapiSendResult = { sent: boolean; skipped?: string };

export function capiEventsUrl(pixelId: string, version = META_GRAPH_VERSION): string {
  return `https://graph.facebook.com/${version}/${pixelId}/events`;
}

type FetchLike = typeof fetch;

/**
 * POST a CAPI con timeout. Nunca lanza: un fallo de Meta no tumba la reserva.
 */
export async function postScheduleConversion(
  input: CapiScheduleInput,
  options?: { fetchImpl?: FetchLike; timeoutMs?: number; token?: string; pixelId?: string },
): Promise<CapiSendResult> {
  try {
    if (!marketingAllowed(parseConsent(input.marketingConsent))) {
      return { sent: false, skipped: "no-consent" };
    }
    const token = options?.token ?? capiAccessToken();
    const pixelId = options?.pixelId ?? capiPixelId();
    if (!token || !pixelId) return { sent: false, skipped: "not-configured" };

    const event = buildScheduleEvent(input);
    const body: Record<string, unknown> = { data: [event] };
    const testCode = process.env.META_CAPI_TEST_EVENT_CODE?.trim();
    if (testCode) body.test_event_code = testCode;

    const timeoutMs = options?.timeoutMs ?? CAPI_TIMEOUT_MS;
    const fetchImpl = options?.fetchImpl ?? fetch;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response: Response;
    try {
      response = await fetchImpl(capiEventsUrl(pixelId), {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error("[meta] CAPI Schedule", response.status, detail.slice(0, 300));
      return { sent: false, skipped: "http-error" };
    }
    return { sent: true };
  } catch (error) {
    const aborted = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    console.error("[meta] CAPI Schedule", error);
    return { sent: false, skipped: aborted ? "timeout" : "exception" };
  }
}

/** Lanza CAPI sin esperar el resultado. El llamador puede seguir con la respuesta. */
export function startScheduleConversionInBackground(
  input: CapiScheduleInput,
  send: (input: CapiScheduleInput) => Promise<CapiSendResult> = postScheduleConversion,
): Promise<CapiSendResult> {
  const pending = send(input).catch((error) => {
    console.error("[meta] CAPI Schedule", error);
    return { sent: false, skipped: "exception" } satisfies CapiSendResult;
  });
  void pending;
  return pending;
}
