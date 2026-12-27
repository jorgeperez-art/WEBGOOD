export const CANARIAS_POSTAL_CODE = /^(35|38)\d{3}$/;

export const CANARIAS_SHIPPING_ONLY =
  "Los envíos online son solo a Canarias. Indica un código postal de Las Palmas (35xxx) o Santa Cruz de Tenerife (38xxx).";

export type CartLineInput = { slug: string; qty: number };

/** Junta líneas del mismo producto sumando cantidades, antes de mirar el stock. */
export function consolidateCartLines(items: CartLineInput[]): CartLineInput[] {
  const totals = new Map<string, number>();
  for (const item of items) {
    const slug = item.slug.trim();
    if (!slug) continue;
    totals.set(slug, (totals.get(slug) ?? 0) + item.qty);
  }
  return [...totals.entries()].map(([slug, qty]) => ({ slug, qty }));
}

export function isCanariasPostalCode(value: string | null | undefined): boolean {
  return CANARIAS_POSTAL_CODE.test((value ?? "").trim());
}

export function shippingPostalError(
  fulfillment: string,
  postalCode: string | null | undefined,
): string | null {
  if (fulfillment !== "shipping_canarias") return null;
  if (isCanariasPostalCode(postalCode)) return null;
  return CANARIAS_SHIPPING_ONLY;
}

export type WebhookAction = "fulfill" | "hold" | "cancel" | "ignore";

/**
 * Qué hacer con un evento de Checkout.
 * Un completed unpaid (pago diferido) no descuenta stock hasta async_payment_succeeded.
 */
export function checkoutWebhookAction(
  eventType: string,
  paymentStatus: string | null | undefined,
): WebhookAction {
  if (eventType === "checkout.session.completed") {
    return paymentStatus === "paid" ? "fulfill" : "hold";
  }
  if (eventType === "checkout.session.async_payment_succeeded") return "fulfill";
  if (eventType === "checkout.session.async_payment_failed") return "cancel";
  if (eventType === "checkout.session.expired") return "cancel";
  return "ignore";
}

export type OrderViewStatus = "paid" | "pending" | "paid_stock_issue" | "invalid";

export function orderViewStatus(input: {
  sessionFound: boolean;
  paymentStatus?: string | null;
  orderStatus?: string | null;
}): OrderViewStatus {
  if (!input.sessionFound) return "invalid";
  if (input.orderStatus === "paid_stock_issue") return "paid_stock_issue";
  if (input.orderStatus === "paid" || input.paymentStatus === "paid") return "paid";
  if (input.orderStatus === "cancelled") return "invalid";
  if (input.paymentStatus === "unpaid" || input.orderStatus === "pending") return "pending";
  return "invalid";
}
