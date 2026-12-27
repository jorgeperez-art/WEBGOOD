import { connection } from "next/server";
import { getCatalog } from "@/lib/tienda/catalog";

/** Catálogo público agrupado, para el carrito en el cliente. Sin costes. */
export async function GET() {
  await connection();
  const products = await getCatalog();
  return Response.json({ products });
}
