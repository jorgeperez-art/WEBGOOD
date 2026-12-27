import type { MetadataRoute } from "next";
import { site } from "@/content/site";
import { articles } from "@/content/articles";
import { getCatalog } from "@/lib/tienda/catalog";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await getCatalog();
  const paths = [
    "/",
    ...site.services.map((g) => `/servicios/${g.slug}`),
    "/tienda",
    ...products.map((product) => `/tienda/${product.slug}`),
    "/novedades",
    "/test-fatiga-visual",
    "/consejos",
    ...articles.map((a) => `/consejos/${a.slug}`),
    ...site.legalPages.map((p) => p.href),
  ];
  return paths.map((path) => ({ url: new URL(path, site.url).toString() }));
}
