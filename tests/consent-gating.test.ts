import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { marketingAllowed, parseConsent } from "../lib/analytics/consent-state";
import { canSendMetaEvent } from "../lib/analytics/events";
import { DEFAULT_META_PIXEL_ID, resolvePixelId } from "../lib/analytics/pixel";

describe("consentimiento de marketing", () => {
  it("solo granted permite el píxel", () => {
    assert.equal(marketingAllowed("granted"), true);
    assert.equal(marketingAllowed("denied"), false);
    assert.equal(marketingAllowed("undecided"), false);
    assert.equal(marketingAllowed("pending"), false);
    assert.equal(marketingAllowed(null), false);
  });

  it("parseConsent ignora valores raros", () => {
    assert.equal(parseConsent("granted"), "granted");
    assert.equal(parseConsent("denied"), "denied");
    assert.equal(parseConsent("yes"), "undecided");
    assert.equal(parseConsent(null), "undecided");
  });

  it("no dispara eventos sin consentimiento aunque haya píxel", () => {
    assert.equal(canSendMetaEvent("granted", DEFAULT_META_PIXEL_ID), true);
    assert.equal(canSendMetaEvent("denied", DEFAULT_META_PIXEL_ID), false);
    assert.equal(canSendMetaEvent("undecided", DEFAULT_META_PIXEL_ID), false);
    assert.equal(canSendMetaEvent("granted", ""), false);
  });

  it("resuelve el ID del píxel de la cuenta", () => {
    assert.equal(resolvePixelId("", ""), DEFAULT_META_PIXEL_ID);
    assert.equal(resolvePixelId("111", "222"), "111");
    assert.equal(resolvePixelId("", "1943505056814682"), "1943505056814682");
  });
});
