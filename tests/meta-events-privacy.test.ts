import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  bookingEventId,
  initiateCheckoutPayload,
  sanitizeMetaPayload,
  schedulePayload,
  viewContentPayload,
} from "../lib/analytics/events";

describe("payloads de Meta y privacidad", () => {
  it("ViewContent usa la categoría genérica y la tienda", () => {
    assert.deepEqual(viewContentPayload("Puerto de la Cruz"), {
      content_name: "Reserva cita",
      content_category: "appointment",
      store: "Puerto de la Cruz",
    });
  });

  it("InitiateCheckout y Schedule no llevan motivo ni PII", () => {
    assert.deepEqual(initiateCheckoutPayload("Arona"), {
      content_category: "appointment",
      store: "Arona",
    });
    assert.deepEqual(schedulePayload("Arona"), {
      content_category: "appointment",
      store: "Arona",
    });
  });

  it("sanitizeMetaPayload elimina email, teléfono, nombre y motivo", () => {
    const clean = sanitizeMetaPayload({
      content_category: "appointment",
      store: "Puerto de la Cruz",
      email: "ana@example.com",
      phone: "649271744",
      name: "Ana Pérez",
      reason: "Examen visual y salud visual",
      notes: "me duele la vista",
    });
    assert.deepEqual(clean, { content_category: "appointment", store: "Puerto de la Cruz" });
    assert.equal(JSON.stringify(clean).includes("ana@"), false);
    assert.equal(JSON.stringify(clean).includes("Examen"), false);
  });

  it("el event_id de la reserva es el id del servidor", () => {
    assert.equal(bookingEventId("  abc-123  "), "abc-123");
  });
});
