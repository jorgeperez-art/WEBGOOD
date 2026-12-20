import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  attributionFromSearch,
  cleanAttribution,
  mergeAttribution,
} from "../lib/booking/attribution";
import { funnelRow, sanitizeFunnelEvent } from "../lib/analytics/funnel";

describe("persistencia de UTM", () => {
  it("lee los UTM de la URL de campaña", () => {
    const attribution = attributionFromSearch(
      "?utm_source=instagram&utm_medium=paid_social&utm_campaign=citas-2026-12&utm_content=video-1",
      "/cita/puerto-de-la-cruz",
      "instagram.com",
    );
    assert.equal(attribution.utm_source, "instagram");
    assert.equal(attribution.utm_medium, "paid_social");
    assert.equal(attribution.utm_campaign, "citas-2026-12");
    assert.equal(attribution.utm_content, "video-1");
    assert.equal(attribution.landing_path, "/cita/puerto-de-la-cruz");
    assert.equal(attribution.referrer_host, "instagram.com");
  });

  it("conserva los UTM de llegada aunque la URL posterior no los lleve", () => {
    const landing = attributionFromSearch(
      "?utm_source=instagram&utm_medium=paid_social&utm_campaign=citas-2026-12&utm_content=video-2",
      "/cita/puerto-de-la-cruz",
      "",
    );
    const later = attributionFromSearch("", "/cita/puerto-de-la-cruz", "");
    const merged = mergeAttribution(landing, later);
    assert.equal(merged.utm_source, "instagram");
    assert.equal(merged.utm_content, "video-2");
    assert.equal(merged.landing_path, "/cita/puerto-de-la-cruz");
  });

  it("un clic nuevo con otros UTM pisa la campaña anterior", () => {
    const first = cleanAttribution({ utm_source: "instagram", utm_content: "video-1" });
    const second = cleanAttribution({ utm_source: "facebook", utm_content: "video-9" });
    const merged = mergeAttribution(first, second);
    assert.equal(merged.utm_source, "facebook");
    assert.equal(merged.utm_content, "video-9");
  });
});

describe("embudo anónimo", () => {
  it("acepta un paso válido y descarta PII o motivo", () => {
    const ok = sanitizeFunnelEvent({
      sessionId: "2c1b0a9e-8d7c-4b6a-9f5e-4d3c2b1a0987",
      step: "view_days",
      store: "Puerto de la Cruz",
      utm_source: "instagram",
      utm_campaign: "citas-2026-12",
    });
    assert.ok(ok);
    assert.equal(ok?.step, "view_days");
    const row = funnelRow(ok!);
    assert.equal(row.session_id, "2c1b0a9e-8d7c-4b6a-9f5e-4d3c2b1a0987");
    assert.equal("reason" in row, false);
    assert.equal("email" in row, false);

    assert.equal(
      sanitizeFunnelEvent({
        sessionId: "2c1b0a9e-8d7c-4b6a-9f5e-4d3c2b1a0987",
        step: "choose_reason",
        reason: "Examen visual y salud visual",
      }),
      null,
    );
    assert.equal(
      sanitizeFunnelEvent({
        sessionId: "2c1b0a9e-8d7c-4b6a-9f5e-4d3c2b1a0987",
        step: "view_contact_form",
        email: "ana@example.com",
      }),
      null,
    );
  });
});
