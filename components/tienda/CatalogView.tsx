"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { site } from "@/content/site";
import { brandsMatch, resolveBrandFilter } from "@/lib/tienda/brand";
import {
  CATALOG_FILTERS,
  defaultCatalogFilter,
  filterCatalogProducts,
} from "@/lib/tienda/filters";
import type { CatalogFilter, StoreProduct } from "@/lib/tienda/types";
import { Button } from "@/components/ui/Button";
import { ProductCard } from "./ProductCard";

export function CatalogView({ products, brands }: { products: StoreProduct[]; brands: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const requestedBrand = searchParams.get("marca")?.trim() ?? "";
  const requestedCategory = searchParams.get("categoria");
  const brand = resolveBrandFilter(requestedBrand, [...brands, ...site.brands]);
  const urlDefault = defaultCatalogFilter({ marca: requestedBrand, categoria: requestedCategory });
  const searchKey = `${requestedBrand}|${requestedCategory ?? ""}`;
  const [picked, setPicked] = useState<{ key: string; filter: CatalogFilter } | null>(null);
  const filter = picked?.key === searchKey ? picked.filter : urlDefault;
  const [query, setQuery] = useState("");

  const brandOptions = useMemo(() => {
    const options = [...brands];
    if (brand && !options.some((item) => brandsMatch(item, brand))) options.push(brand);
    return options;
  }, [brand, brands]);

  const brandStock = useMemo(
    () => (brand ? products.filter((product) => brandsMatch(product.brand, brand)) : products),
    [products, brand],
  );

  const visible = useMemo(
    () => filterCatalogProducts(brandStock, { filter, query }),
    [brandStock, filter, query],
  );

  function setBrand(next: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (next) params.set("marca", next);
    else params.delete("marca");
    params.delete("categoria");
    const queryString = params.toString();
    router.replace(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false });
  }

  function setFilter(next: CatalogFilter) {
    setPicked({ key: searchKey, filter: next });
    const params = new URLSearchParams(searchParams.toString());
    if (next === urlDefault && !requestedCategory) params.delete("categoria");
    else params.set("categoria", next);
    const queryString = params.toString();
    router.replace(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false });
  }

  const brandHasNoStock = Boolean(brand) && brandStock.length === 0;

  return (
    <div>
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Tipo de producto">
          {CATALOG_FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={filter === item.id}
              onClick={() => setFilter(item.id)}
              className={`rounded-full border px-4 py-2 text-[0.75rem] font-medium uppercase tracking-[0.14em] ${
                filter === item.id ? "border-cobre bg-cobre text-papel" : "border-linea text-tinta hover:border-cobre"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="sr-only" htmlFor="tienda-marca">
            Marca
          </label>
          <select
            id="tienda-marca"
            value={brandOptions.find((item) => brandsMatch(item, brand)) ?? brand}
            onChange={(event) => setBrand(event.target.value)}
            className="rounded-full border border-linea bg-papel px-4 py-2 text-sm"
          >
            <option value="">Todas las marcas</option>
            {brandOptions.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="tienda-buscar">
            Buscar
          </label>
          <input
            id="tienda-buscar"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar marca o modelo"
            className="rounded-full border border-linea bg-papel px-4 py-2 text-sm"
          />
        </div>
      </div>

      {brand && (
        <p className="mt-6 flex flex-wrap items-center gap-3 text-sm">
          <span className="rounded-full border border-cobre px-4 py-1.5 text-cobre">Marca: {brand}</span>
          <button
            type="button"
            onClick={() => setBrand("")}
            className="text-xs font-medium uppercase tracking-[0.14em] text-acero hover:text-cobre"
          >
            Quitar filtro
          </button>
        </p>
      )}

      {brandHasNoStock ? (
        <div className="mt-14 rounded-foto bg-papel px-6 py-14 text-center">
          <p className="text-lg font-light">Ahora mismo no tenemos modelos online de {brand}</p>
          <p className="mx-auto mt-3 max-w-md text-acero">
            Puedes ver todas las gafas en stock o pedir cita para probarlas en tienda.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button href="/tienda">Ver todas las gafas en stock</Button>
            <Button href="/#reservar" variant="line">
              Pedir cita en tienda
            </Button>
          </div>
        </div>
      ) : visible.length === 0 ? (
        <p className="mt-14 rounded-foto bg-papel px-6 py-14 text-center text-acero">
          Ahora mismo no hay productos publicados con estos filtros.
        </p>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 md:mt-12 lg:grid-cols-4 xl:grid-cols-5 xl:gap-6">
          {visible.map((product, index) => (
            <ProductCard key={product.slug} product={product} priority={index < 5} />
          ))}
        </div>
      )}
    </div>
  );
}
