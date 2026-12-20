import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { COOKIE_BANNER_COPY } from "../lib/analytics/cookie-banner-copy";
import {
  clearMetaPixelCookies,
  cookieDomainVariants,
  metaCookieExpireAssignments,
} from "../lib/analytics/meta-cookies";
import { createPixelEventQueue } from "../lib/analytics/pixel-queue";

describe("texto del banner de cookies", () => {
  it("es texto final, con titular y cookies opcionales de Meta", () => {
    const blob = `${COOKIE_BANNER_COPY.body} ${COOKIE_BANNER_COPY.policyLink}`.toLowerCase();
    assert.equal(blob.includes("provisional"), false);
    assert.equal(blob.includes("por confirmar"), false);
    assert.match(COOKIE_BANNER_COPY.body, /Holding Of Business Goodviews S\.L\./);
    assert.match(COOKIE_BANNER_COPY.body, /almacenamiento técnico necesario/);
    assert.match(COOKIE_BANNER_COPY.body, /píxel de Meta/);
    assert.match(COOKIE_BANNER_COPY.body, /UTM/);
    assert.match(COOKIE_BANNER_COPY.body, /embudo de reserva/);
    assert.match(COOKIE_BANNER_COPY.body, /Solo se activan si las aceptas/);
    assert.match(COOKIE_BANNER_COPY.body, /revocarlas en cualquier momento/);
  });
});

describe("revocar cookies de Meta", () => {
  it("incluye host actual y dominio apex", () => {
    const domains = cookieDomainVariants("www.goodview.es");
    assert.ok(domains.includes(undefined));
    assert.ok(domains.includes("www.goodview.es"));
    assert.ok(domains.includes(".www.goodview.es"));
    assert.ok(domains.includes("goodview.es"));
    assert.ok(domains.includes(".goodview.es"));
  });

  it("caduca _fbp y _fbc con path=/ y max-age=0", () => {
    const assignments = metaCookieExpireAssignments("www.goodview.es");
    assert.ok(assignments.some((row) => row.startsWith("_fbp=; path=/; max-age=0")));
    assert.ok(assignments.some((row) => row.startsWith("_fbc=; path=/; max-age=0")));
    assert.ok(assignments.some((row) => row.includes("domain=.goodview.es")));
    assert.ok(assignments.every((row) => row.includes("path=/") && row.includes("max-age=0")));
  });

  it("escribe todas las variantes al limpiar", () => {
    const written: string[] = [];
    clearMetaPixelCookies("www.goodview.es", (value) => written.push(value));
    assert.deepEqual(written, metaCookieExpireAssignments("www.goodview.es"));
  });
});

describe("cola de ViewContent hasta que fbq está listo", () => {
  it("no pierde ni duplica un ViewContent temprano", () => {
    const sent: string[] = [];
    const queue = createPixelEventQueue((item) => {
      sent.push(`${item.event}:${item.onceId ?? ""}`);
      return true;
    });

    const first = queue.dispatch(
      { event: "ViewContent", onceId: "/cita/puerto-de-la-cruz", payload: { store: "Puerto de la Cruz" } },
      true,
    );
    assert.equal(first, "queued");
    assert.equal(queue.firedCount(), 0);
    assert.equal(sent.length, 0);

    const again = queue.dispatch(
      { event: "ViewContent", onceId: "/cita/puerto-de-la-cruz", payload: { store: "Puerto de la Cruz" } },
      true,
    );
    assert.equal(again, "duplicate");

    queue.markReady();
    assert.deepEqual(sent, ["ViewContent:/cita/puerto-de-la-cruz"]);
    assert.equal(queue.firedCount(), 1);

    const third = queue.dispatch(
      { event: "ViewContent", onceId: "/cita/puerto-de-la-cruz", payload: { store: "Puerto de la Cruz" } },
      true,
    );
    assert.equal(third, "duplicate");
    assert.equal(sent.length, 1);
  });

  it("si fbq aún no envía, el evento sigue en cola y no se marca como hecho", () => {
    let allowSend = false;
    const sent: string[] = [];
    const queue = createPixelEventQueue((item) => {
      if (!allowSend) return false;
      sent.push(item.event);
      return true;
    });
    queue.markReady();
    assert.equal(queue.dispatch({ event: "ViewContent", onceId: "/cita/puerto-de-la-cruz" }, true), "queued");
    assert.equal(queue.firedCount(), 0);
    allowSend = true;
    queue.markReady();
    assert.deepEqual(sent, ["ViewContent"]);
    assert.equal(queue.firedCount(), 1);
  });
});
