"use client";

import { useMemo, useState } from "react";
import type { CatalogFilter, StoreProduct } from "@/lib/tienda/types";
import { catalogKind } from "@/lib/tienda/visibility";
import { ProductCard } from "./ProductCard";

const FILTERS: { id: CatalogFilter; label: string }[] = [
  { id: "todo", label: "Todo" },
  { id: "sol", label: "Gafas de sol" },
  { id: "lentillas", label: "Lentillas y líquidos" },
];

export function CatalogView({ products, brands }: { products: StoreProduct[]; brands: string[] }) {
  const [filter, setFilter] = useState<CatalogFilter>("todo");
  const [brand, setBrand] = useState("");
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((product) => {
      if (filter !== "todo" && catalogKind(product) !== filter) return false;
      if (brand && product.brand !== brand) return false;
      if (!q) return true;
      return [product.title, product.brand, product.model, product.color, product.sku]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q));
    });
  }, [products, filter, brand, query]);

  return (
    <div>
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Tipo de producto">
          {FILTERS.map((item) => (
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
            value={brand}
            onChange={(event) => setBrand(event.target.value)}
            className="rounded-full border border-linea bg-papel px-4 py-2 text-sm"
          >
            <option value="">Todas las marcas</option>
            {brands.map((item) => (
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

      {visible.length === 0 ? (
        <p className="mt-14 rounded-foto bg-papel px-6 py-14 text-center text-acero">
          Ahora mismo no hay productos publicados con estos filtros.
        </p>
      ) : (
        <div className="mt-12 grid gap-12 md:grid-cols-2 md:gap-x-8 lg:grid-cols-3">
          {visible.map((product, index) => (
            <ProductCard key={product.slug} product={product} priority={index < 2} />
          ))}
        </div>
      )}
    </div>
  );
}
