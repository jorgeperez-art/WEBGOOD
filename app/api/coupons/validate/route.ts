import { connection } from "next/server";
import { z } from "zod";
import { normalizeCouponCode } from "@/lib/coupons";
import { validateCouponForCart } from "@/lib/tienda/coupon-server";
import { erpAdmin } from "@/lib/tienda/erp";

const validateSchema = z.object({
  code: z.string().trim().min(1).max(64),
  items: z
    .array(
      z
        .object({
          id: z.string().trim().min(1).max(80).optional(),
          slug: z.string().trim().min(1).max(120).optional(),
          qty: z.number().int().min(1).max(20),
        })
        .refine((item) => Boolean(item.id || item.slug), { message: "Falta el producto." }),
    )
    .min(1)
    .max(30),
});

export async function POST(request: Request) {
  await connection();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ valid: false, error: "Petición no válida." }, { status: 400 });
  }

  const parsed = validateSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ valid: false, error: "Revisa el código y el carrito." }, { status: 400 });
  }

  if (!erpAdmin()) {
    return Response.json({ valid: false, error: "La tienda no está conectada al inventario." }, { status: 503 });
  }

  try {
    const result = await validateCouponForCart(normalizeCouponCode(parsed.data.code), parsed.data.items);
    if (!result.valid) {
      return Response.json({ valid: false, error: result.error, reason: result.reason }, { status: result.status });
    }
    return Response.json({
      valid: true,
      coupon: result.coupon,
      discountAmount: result.discountAmount,
      eligibleSubtotal: result.eligibleSubtotal,
      finalTotal: result.finalTotal,
    });
  } catch (error) {
    console.error("[cupones] validate", error);
    return Response.json({ valid: false, error: "No se ha podido validar el cupón." }, { status: 500 });
  }
}
