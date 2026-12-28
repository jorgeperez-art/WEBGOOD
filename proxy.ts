import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { tiendaCopiedSlugRedirectPath } from "@/lib/tienda/copied-slug";

export function proxy(request: NextRequest) {
  const destination = tiendaCopiedSlugRedirectPath(request.nextUrl.pathname, request.nextUrl.search);
  if (!destination) return NextResponse.next();

  // 308 permanente: el slug sucio no debe indexarse y la query (UTM, fbclid) se conserva.
  return NextResponse.redirect(new URL(destination, request.url), 308);
}

export const config = {
  matcher: "/tienda/:slug",
};
