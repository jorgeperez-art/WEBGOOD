import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hashEmail, hashPhone, normalizePhone, sha256Hex } from "../lib/analytics/hash";
import { buildScheduleEvent, capiPayloadIsPrivate } from "../lib/analytics/capi-event";

describe("SHA-256 y deduplicación CAPI", () => {
  it("hashea el email de ejemplo de Meta", () => {
    assert.equal(hashEmail(" John_Smith@gmail.com "), "62a14e44f765419d10fea99367361a727c12365e2520f32218d505ed9aa0f62f");
  });

  it("normaliza teléfonos españoles con prefijo 34", () => {
    assert.equal(normalizePhone("649 27 17 44"), "34649271744");
    assert.equal(hashPhone("649271744"), sha256Hex("34649271744"));
  });

  it("Schedule usa el mismo event_id y no incluye PII en claro", () => {
    const event = buildScheduleEvent(
      {
        appointmentId: "appt-99",
        storeName: "Puerto de la Cruz",
        marketingConsent: "granted",
        email: "ana@example.com",
        phone: "649271744",
        fbp: "fb.1.123.456",
        fbc: "fb.1.123.click",
        clientIp: "1.2.3.4",
        userAgent: "TestAgent",
      },
      new Date("2026-12-20T12:00:00Z"),
    );
    assert.equal(event.event_name, "Schedule");
    assert.equal(event.event_id, "appt-99");
    assert.equal(event.custom_data.content_category, "appointment");
    assert.equal(event.custom_data.store, "Puerto de la Cruz");
    assert.deepEqual(event.user_data.em, [hashEmail("ana@example.com")]);
    assert.deepEqual(event.user_data.ph, [hashPhone("649271744")]);
    assert.equal(event.user_data.fbp, "fb.1.123.456");
    assert.equal(
      capiPayloadIsPrivate(event, ["ana@example.com", "649271744", "Examen visual", "Ana"]),
      true,
    );
  });

  it("sin consentimiento no envía hash de email ni teléfono ni cookies de Meta", () => {
    const event = buildScheduleEvent({
      appointmentId: "appt-99",
      storeName: "Puerto de la Cruz",
      marketingConsent: "denied",
      email: "ana@example.com",
      phone: "649271744",
      fbp: "fb.1.123.456",
      fbc: "fb.1.123.click",
      clientIp: "1.2.3.4",
      userAgent: "TestAgent",
    });
    assert.equal(event.user_data.em, undefined);
    assert.equal(event.user_data.ph, undefined);
    assert.equal(event.user_data.fbp, undefined);
    assert.equal(event.user_data.fbc, undefined);
    assert.equal(event.user_data.client_ip_address, "1.2.3.4");
  });
});
