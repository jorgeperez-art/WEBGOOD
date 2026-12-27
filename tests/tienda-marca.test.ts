import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { brandsMatch, normalizeBrandKey, resolveBrandFilter, storeBrandHref } from "../lib/tienda/brand";

describe("filtro de marca de la tienda", () => {
  it("iguala Ray-Ban, Ray Ban y rayban", () => {
    assert.equal(normalizeBrandKey("Ray-Ban"), "rayban");
    assert.equal(brandsMatch("Ray-Ban", "Ray Ban"), true);
    assert.equal(brandsMatch("Ray-Ban", "rayban"), true);
    assert.equal(brandsMatch("Ray-Ban", "Oakley"), false);
  });

  it("resuelve el nombre del catálogo aunque cambien espacios o guiones", () => {
    assert.equal(resolveBrandFilter("ray ban", ["Ray-Ban", "Oakley"]), "Ray-Ban");
    assert.equal(resolveBrandFilter("rayban", ["Ray-Ban"]), "Ray-Ban");
    assert.equal(resolveBrandFilter("Etnia Barcelona", ["Ray-Ban"]), "Etnia Barcelona");
  });

  it("el enlace de marca apunta a la tienda filtrada", () => {
    assert.equal(storeBrandHref("Ray-Ban"), "/tienda?marca=Ray-Ban");
  });
});
