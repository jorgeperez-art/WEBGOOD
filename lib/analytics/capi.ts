import "server-only";
import { postScheduleConversion, type CapiSendResult } from "./capi-request";
import type { CapiScheduleInput } from "./capi-event";

export type { CapiScheduleInput };
export { CAPI_TIMEOUT_MS, META_GRAPH_VERSION } from "./capi-request";

/**
 * Envía Schedule a la Conversions API. Sin token, no hace nada.
 * Nunca lanza: un fallo de Meta no puede tumbar la reserva.
 */
export async function sendScheduleConversion(input: CapiScheduleInput): Promise<CapiSendResult> {
  return postScheduleConversion(input);
}
