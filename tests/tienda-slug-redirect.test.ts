import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NextRequest } from "next/server";
import { proxy } from "../proxy";
import { sanitizeCopiedProductSlug, tiendaCopiedSlugRedirectPath } from "../lib/tienda/copied-slug";

const CLEAN = "ray-ban-0rw4015-601-8749";
const ADS_QUERY =
  "?utm_source=facebook&utm_medium=paid_social&utm_campaign=catalogo-navidad&fbclid=IwAR0testClickId";

describe("saneado de slugs copiados", () => {
  it("quita el backtick final del anuncio de Meta, también si llega como %60", () => {
    assert.equal(sanitizeCopiedProductSlug(`${CLEAN}\``), CLEAN);
    assert.equal(sanitizeCopiedProductSlug(`${CLEAN}%60`), CLEAN);
    assert.equal(sanitizeCopiedProductSlug("ray-ban-0rw4011-601s1m53%60"), "ray-ban-0rw4011-601s1m53");
    assert.equal(sanitizeCopiedProductSlug("oakley-0ow8002-800206%60"), "oakley-0ow8002-800206");
  });

  it("quita comillas, espacios y puntuación accidental", () => {
    assert.equal(sanitizeCopiedProductSlug(`"${CLEAN}"`), CLEAN);
    assert.equal(sanitizeCopiedProductSlug(`'${CLEAN}'`), CLEAN);
    assert.equal(sanitizeCopiedProductSlug(`  ${CLEAN}.  `), CLEAN);
    assert.equal(sanitizeCopiedProductSlug(`${CLEAN},`), CLEAN);
    assert.equal(sanitizeCopiedProductSlug(`${CLEAN};`), CLEAN);
    assert.equal(sanitizeCopiedProductSlug(`${CLEAN}:`), CLEAN);
    assert.equal(sanitizeCopiedProductSlug(`${CLEAN})`), CLEAN);
    assert.equal(sanitizeCopiedProductSlug(`${CLEAN}]`), CLEAN);
    assert.equal(sanitizeCopiedProductSlug(`${CLEAN}}`), CLEAN);
  });

  it("deja intacto un slug limpio", () => {
    assert.equal(sanitizeCopiedProductSlug(CLEAN), CLEAN);
  });
});

describe("redirección de /tienda/[slug]", () => {
  it("redirige el backtick final y conserva la query de Meta Ads", () => {
    assert.equal(
      tiendaCopiedSlugRedirectPath(`/tienda/${CLEAN}%60`, ADS_QUERY),
      `/tienda/${CLEAN}${ADS_QUERY}`,
    );
    assert.equal(
      tiendaCopiedSlugRedirectPath(`/tienda/${CLEAN}\``, ADS_QUERY),
      `/tienda/${CLEAN}${ADS_QUERY}`,
    );
  });

  it("no redirige un slug limpio ni una ruta de tienda que no es ficha", () => {
    assert.equal(tiendaCopiedSlugRedirectPath(`/tienda/${CLEAN}`, ADS_QUERY), null);
    assert.equal(tiendaCopiedSlugRedirectPath("/tienda/carrito", ""), null);
    assert.equal(tiendaCopiedSlugRedirectPath("/tienda/pedido/exito", "?session_id=abc"), null);
  });

  it("si el slug queda vacío tras limpiar, no redirige", () => {
    assert.equal(tiendaCopiedSlugRedirectPath("/tienda/%60", ADS_QUERY), null);
    assert.equal(tiendaCopiedSlugRedirectPath("/tienda/```", ""), null);
    assert.equal(tiendaCopiedSlugRedirectPath("/tienda/...", ""), null);
  });

  it("el destino limpio no vuelve a redirigir", () => {
    const destination = tiendaCopiedSlugRedirectPath(`/tienda/${CLEAN}%60`, ADS_QUERY);
    assert.ok(destination);
    const [pathname, search = ""] = destination.split("?");
    assert.equal(tiendaCopiedSlugRedirectPath(pathname, search ? `?${search}` : ""), null);
  });
});

describe("proxy de fichas de producto", () => {
  it("responde 308 con Location limpia y query intacta", () => {
    const request = new NextRequest(
      `https://www.goodview.es/tienda/${CLEAN}%60${ADS_QUERY}`,
    );
    const response = proxy(request);
    assert.equal(response.status, 308);
    assert.equal(response.headers.get("location"), `https://www.goodview.es/tienda/${CLEAN}${ADS_QUERY}`);
  });

  it("deja pasar un slug limpio sin redirigir", () => {
    const request = new NextRequest(`https://www.goodview.es/tienda/${CLEAN}${ADS_QUERY}`);
    const response = proxy(request);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("location"), null);
  });
});
