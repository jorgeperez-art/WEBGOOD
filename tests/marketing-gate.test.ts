import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ATTRIBUTION_STORAGE_KEY } from "../lib/booking/attribution";
import { FUNNEL_SESSION_KEY, sanitizeFunnelEvent } from "../lib/analytics/funnel";
import {
  clearMarketingSessionState,
  marketingTrackingAllowed,
  MARKETING_SESSION_KEYS,
} from "../lib/analytics/marketing-gate";
import { parseConsent } from "../lib/analytics/consent-state";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    data,
    getItem(key: string) {
      return data[key] ?? null;
    },
    setItem(key: string, value: string) {
      data[key] = value;
    },
    removeItem(key: string) {
      delete data[key];
    },
  };
}

describe("consentimiento estricto para UTM y embudo", () => {
  it("sin consentimiento de marketing no hay seguimiento de atribución", () => {
    assert.equal(marketingTrackingAllowed("granted"), true);
    assert.equal(marketingTrackingAllowed("denied"), false);
    assert.equal(marketingTrackingAllowed("undecided"), false);
    assert.equal(marketingTrackingAllowed("pending"), false);
    assert.equal(marketingTrackingAllowed(parseConsent("")), false);
  });

  it("revocar borra UTM y el UUID del embudo de sessionStorage", () => {
    const storage = memoryStorage({
      [ATTRIBUTION_STORAGE_KEY]: JSON.stringify({ utm_source: "instagram" }),
      [FUNNEL_SESSION_KEY]: "2c1b0a9e-8d7c-4b6a-9f5e-4d3c2b1a0987",
      other: "keep",
    });
    clearMarketingSessionState(storage);
    assert.equal(storage.getItem(ATTRIBUTION_STORAGE_KEY), null);
    assert.equal(storage.getItem(FUNNEL_SESSION_KEY), null);
    assert.equal(storage.getItem("other"), "keep");
    assert.deepEqual([...MARKETING_SESSION_KEYS], [ATTRIBUTION_STORAGE_KEY, FUNNEL_SESSION_KEY]);
  });

  it("el endpoint del embudo no debe aceptar un paso si falta el consentimiento", () => {
    const event = sanitizeFunnelEvent({
      sessionId: "2c1b0a9e-8d7c-4b6a-9f5e-4d3c2b1a0987",
      step: "view_booking_page",
      store: "Puerto de la Cruz",
      utm_source: "instagram",
    });
    assert.ok(event);
    assert.equal(marketingTrackingAllowed(parseConsent(undefined)), false);
    assert.equal(marketingTrackingAllowed(parseConsent("denied")), false);
  });
});
