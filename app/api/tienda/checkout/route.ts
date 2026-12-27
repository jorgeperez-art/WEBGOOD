import { connection } from "next/server";
import { checkoutSchema, createCheckoutSession } from "@/lib/tienda/checkout";
import { stripeConfigured } from "@/lib/tienda/money";

export async function GET() {
  await connection();
  return Response.json({
    stripe: stripeConfigured(),
    shippingCents: Number(process.env.CANARIAS_SHIPPING_CENTS ?? "0") || 0,
  });
}

export async function POST(request: Request) {
  await connection();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Petición no válida." }, { status: 400 });
  }
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Revisa el carrito y la forma de entrega." }, { status: 400 });
  }
  const result = await createCheckoutSession(parsed.data);
  if (!result.ok) {
    return Response.json({ error: result.error, code: result.code }, { status: result.status });
  }
  return Response.json({ url: result.url });
}
