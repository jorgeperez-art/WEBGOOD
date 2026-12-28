/**
 * Validación y cálculo de cupones de descuento.
 * Precios en euros (PVP final, 0 % IGIC/IVA en Canarias).
 *
 * Pedido mínimo: se compara con el subtotal completo del carrito.
 * Si hay `allowed_brands` o `allowed_product_ids`, hace falta al menos un
 * producto elegible y el descuento se aplica solo sobre ese subtotal.
 * Si ambos filtros tienen elementos, un producto es elegible si coincide
 * la marca (sin distinguir mayúsculas) O su id está en la lista.
 */

export type DiscountType = "percent" | "fixed";

export type CouponRecord = {
  id: string;
  code: string;
  description: string | null;
  discount_type: string;
  discount_value: number | string;
  starts_at: string | null;
  expires_at: string | null;
  max_uses: number | null;
  uses_count: number | string;
  min_order_amount: number | string;
  allowed_brands: string[] | null;
  allowed_product_ids: string[] | null;
  active: boolean;
};

export type CouponCartItem = {
  id: string;
  ids?: string[];
  brand: string | null;
  /** Precio unitario en euros, leído en servidor. */
  unitPrice: number;
  qty: number;
};

export type CouponPublic = {
  id: string;
  code: string;
  description: string | null;
  discountType: DiscountType;
  discountValue: number;
};

export type CouponFailureReason =
  | "not_found"
  | "inactive"
  | "not_started"
  | "expired"
  | "exhausted"
  | "min_order"
  | "not_applicable"
  | "invalid";

export type CouponValidationSuccess = {
  valid: true;
  coupon: CouponPublic;
  discountAmount: number;
  eligibleSubtotal: number;
  cartSubtotal: number;
  finalTotal: number;
};

export type CouponValidationFailure = {
  valid: false;
  reason: CouponFailureReason;
  status: 400 | 404;
  error: string;
};

export type CouponValidationResult = CouponValidationSuccess | CouponValidationFailure;

export const COUPON_ERRORS = {
  not_found: "No encontramos ese cupón.",
  inactive: "Este cupón no está activo.",
  not_started: "Este cupón aún no está vigente.",
  expired: "Este cupón ha caducado.",
  exhausted: "Este cupón ya se ha agotado.",
  min_order: "No alcanzas el pedido mínimo de este cupón.",
  not_applicable: "Este cupón no se aplica a los productos del carrito.",
  invalid: "El código del cupón no es válido.",
  empty_cart: "Añade productos al carrito para usar un cupón.",
} as const;

export function normalizeCouponCode(input: string): string {
  return input.trim().toUpperCase();
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function toMoney(value: number | string | null | undefined): number {
  const n = typeof value === "string" ? Number(value) : (value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function fail(reason: CouponFailureReason, status: 400 | 404, error: string = COUPON_ERRORS[reason]): CouponValidationFailure {
  return { valid: false, reason, status, error };
}

function hasFilter(values: string[] | null | undefined): values is string[] {
  return Array.isArray(values) && values.some((value) => value.trim() !== "");
}

function brandMatches(brand: string | null | undefined, allowed: string[]): boolean {
  const needle = (brand ?? "").trim().toLowerCase();
  if (!needle) return false;
  return allowed.some((entry) => entry.trim().toLowerCase() === needle);
}

function productIdsOf(item: CouponCartItem): string[] {
  const ids = [item.id, ...(item.ids ?? [])].map((id) => id.trim()).filter(Boolean);
  return [...new Set(ids)];
}

function idMatches(item: CouponCartItem, allowed: string[]): boolean {
  const allowedSet = new Set(allowed.map((id) => id.trim().toLowerCase()).filter(Boolean));
  return productIdsOf(item).some((id) => allowedSet.has(id.toLowerCase()));
}

/** Un producto es elegible si no hay filtros, o si cumple marca O id cuando ambos están puestos. */
export function isCouponEligibleItem(item: CouponCartItem, coupon: Pick<CouponRecord, "allowed_brands" | "allowed_product_ids">): boolean {
  const brands = hasFilter(coupon.allowed_brands) ? coupon.allowed_brands : null;
  const ids = hasFilter(coupon.allowed_product_ids) ? coupon.allowed_product_ids : null;
  if (!brands && !ids) return true;
  const brandOk = brands ? brandMatches(item.brand, brands) : false;
  const idOk = ids ? idMatches(item, ids) : false;
  if (brands && ids) return brandOk || idOk;
  return brands ? brandOk : idOk;
}

export function cartSubtotalEuros(items: CouponCartItem[]): number {
  return roundMoney(items.reduce((sum, item) => sum + toMoney(item.unitPrice) * item.qty, 0));
}

export function eligibleSubtotalEuros(items: CouponCartItem[], coupon: Pick<CouponRecord, "allowed_brands" | "allowed_product_ids">): number {
  return roundMoney(
    items.reduce((sum, item) => (isCouponEligibleItem(item, coupon) ? sum + toMoney(item.unitPrice) * item.qty : sum), 0),
  );
}

export function computeDiscountAmount(
  discountType: DiscountType,
  discountValue: number,
  eligibleSubtotal: number,
): number {
  const eligible = Math.max(0, roundMoney(eligibleSubtotal));
  if (eligible <= 0) return 0;
  const raw =
    discountType === "percent"
      ? roundMoney(eligible * (discountValue / 100))
      : roundMoney(Math.min(discountValue, eligible));
  return Math.min(eligible, Math.max(0, raw));
}

function parseDiscountType(value: string): DiscountType | null {
  if (value === "percent" || value === "fixed") return value;
  return null;
}

function parseDate(value: string | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function validateCouponAgainstCart(
  coupon: CouponRecord | null | undefined,
  items: CouponCartItem[],
  now: Date = new Date(),
): CouponValidationResult {
  if (!coupon) return fail("not_found", 404);
  if (coupon.active !== true) return fail("inactive", 400);

  const startsAt = parseDate(coupon.starts_at);
  if (startsAt && now < startsAt) return fail("not_started", 400);

  const expiresAt = parseDate(coupon.expires_at);
  if (expiresAt && now > expiresAt) return fail("expired", 400);

  const maxUses = coupon.max_uses;
  const usesCount = Math.max(0, Math.trunc(toMoney(coupon.uses_count)));
  if (maxUses != null && usesCount >= maxUses) return fail("exhausted", 400);

  if (items.length === 0) return fail("invalid", 400, COUPON_ERRORS.empty_cart);

  const cartSubtotal = cartSubtotalEuros(items);
  const minOrder = Math.max(0, roundMoney(toMoney(coupon.min_order_amount)));
  if (cartSubtotal < minOrder) {
    return fail(
      "min_order",
      400,
      `No alcanzas el pedido mínimo de este cupón (${minOrder.toFixed(2).replace(".", ",")} €).`,
    );
  }

  const filtered = hasFilter(coupon.allowed_brands) || hasFilter(coupon.allowed_product_ids);
  const eligibleItems = items.filter((item) => isCouponEligibleItem(item, coupon));
  if (filtered && eligibleItems.length === 0) return fail("not_applicable", 400);

  const discountType = parseDiscountType(coupon.discount_type);
  if (!discountType) return fail("invalid", 400);

  const eligibleSubtotal = eligibleSubtotalEuros(items, coupon);
  const discountAmount = computeDiscountAmount(discountType, toMoney(coupon.discount_value), eligibleSubtotal);
  const finalTotal = roundMoney(Math.max(0, cartSubtotal - discountAmount));

  return {
    valid: true,
    coupon: {
      id: coupon.id,
      code: normalizeCouponCode(coupon.code),
      description: coupon.description,
      discountType,
      discountValue: roundMoney(toMoney(coupon.discount_value)),
    },
    discountAmount,
    eligibleSubtotal,
    cartSubtotal,
    finalTotal,
  };
}
