import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CAPI_TIMEOUT_MS,
  META_GRAPH_VERSION,
  capiEventsUrl,
  postScheduleConversion,
  startScheduleConversionInBackground,
} from "../lib/analytics/capi-request";

const input = {
  appointmentId: "appt-1",
  storeName: "Puerto de la Cruz",
  marketingConsent: "granted",
  email: "ana@example.com",
  phone: "649271744",
};

describe("Conversions API: versión, timeout y no bloqueo", () => {
  it("usa Graph API v25.0, activa en diciembre de 2026", () => {
    assert.equal(META_GRAPH_VERSION, "v25.0");
    assert.equal(capiEventsUrl("1943505056814682"), "https://graph.facebook.com/v25.0/1943505056814682/events");
    assert.equal(CAPI_TIMEOUT_MS, 4000);
  });

  it("corta la petición si Meta no responde a tiempo", async () => {
    const fetchImpl: typeof fetch = (_url, init) =>
      new Promise((_, reject) => {
        const signal = init?.signal;
        if (!signal) return;
        const abort = () => {
          const error = new Error("timeout");
          error.name = "TimeoutError";
          reject(error);
        };
        if (signal.aborted) abort();
        else signal.addEventListener("abort", abort, { once: true });
      });

    const started = Date.now();
    const result = await postScheduleConversion(input, {
      fetchImpl,
      timeoutMs: 30,
      token: "test-token",
      pixelId: "1943505056814682",
    });
    assert.equal(result.sent, false);
    assert.equal(result.skipped, "timeout");
    assert.ok(Date.now() - started < 1000);
  });

  it("arranca CAPI en segundo plano sin esperar la respuesta de Meta", async () => {
    let release: ((value: Response) => void) | undefined;
    const fetchImpl: typeof fetch = () =>
      new Promise((resolve) => {
        release = resolve;
      });

    const started = Date.now();
    const pending = startScheduleConversionInBackground(input, (payload) =>
      postScheduleConversion(payload, {
        fetchImpl,
        timeoutMs: 4000,
        token: "test-token",
        pixelId: "1943505056814682",
      }),
    );
    assert.ok(Date.now() - started < 50);
    release?.(new Response("{}", { status: 200 }));
    const result = await pending;
    assert.equal(result.sent, true);
  });
});
