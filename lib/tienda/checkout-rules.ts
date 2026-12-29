import type { Fulfillment } from "./types";

export const CANARIAS_POSTAL_CODE = /^(35|38)\d{3}$/;

/**
 * Métodos de pago de Stripe Checkout.
 * `card` incluye Apple Pay y Google Pay. El resto de métodos dinámicos
 * (Amazon Pay, Link, etc.) queda fuera.
 * En stripe-node 23 / API Endive el parámetro de creación es
 * `allowed_payment_method_types`; `payment_method_types` ya no se acepta.
 */
export const CHECKOUT_ALLOWED_PAYMENT_METHOD_TYPES = ["card", "revolut_pay", "klarna"] as const;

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

export type BranchStockQty = {
  slug: string;
  qty: number;
};

export type FulfillmentStockLine = {
  qty: number;
  branches: readonly BranchStockQty[];
};

const PICKUP_BRANCH_SLUG = {
  pickup_puerto: "puerto-de-la-cruz",
  pickup_arona: "arona",
} as const;

const PICKUP_BRANCH_NAME = {
  pickup_puerto: "Puerto de la Cruz",
  pickup_arona: "Arona",
} as const;

export function branchStockQty(branches: readonly BranchStockQty[], slug: string): number {
  return branches.find((branch) => branch.slug === slug)?.qty ?? 0;
}

/** Recogida solo si cada línea cabe en el stock de esa tienda. El almacén central no cuenta. */
export function cartFitsPickupBranch(lines: readonly FulfillmentStockLine[], branchSlug: string): boolean {
  if (lines.length === 0) return false;
  return lines.every((line) => line.qty > 0 && branchStockQty(line.branches, branchSlug) >= line.qty);
}

/**
 * Opciones de entrega del carrito o de la ficha.
 * El envío a domicilio (Canarias) siempre está disponible.
 * La recogida en Puerto o en Arona solo aparece si esa tienda tiene stock suficiente.
 */
export function availableFulfillments(lines: readonly FulfillmentStockLine[]): Fulfillment[] {
  const options: Fulfillment[] = [];
  if (cartFitsPickupBranch(lines, PICKUP_BRANCH_SLUG.pickup_puerto)) options.push("pickup_puerto");
  if (cartFitsPickupBranch(lines, PICKUP_BRANCH_SLUG.pickup_arona)) options.push("pickup_arona");
  options.push("shipping_canarias");
  return options;
}

export function preferredFulfillment(current: Fulfillment, available: readonly Fulfillment[]): Fulfillment {
  if (available.includes(current)) return current;
  return available[0] ?? "shipping_canarias";
}

export function pickupBranchName(fulfillment: string): string | null {
  if (fulfillment === "pickup_puerto" || fulfillment === "pickup_arona") {
    return PICKUP_BRANCH_NAME[fulfillment];
  }
  return null;
}

/** Rechaza una recogida si la tienda elegida no tiene stock de cada línea. */
export function pickupFulfillmentError(
  fulfillment: string,
  lines: readonly FulfillmentStockLine[],
): string | null {
  if (fulfillment === "shipping_canarias") return null;
  if (availableFulfillments(lines).includes(fulfillment as Fulfillment)) return null;
  if (fulfillment === "pickup_puerto") {
    return "No hay stock suficiente en Puerto de la Cruz para recoger este pedido.";
  }
  if (fulfillment === "pickup_arona") {
    return "No hay stock suficiente en Arona para recoger este pedido.";
  }
  return "Esa forma de entrega no está disponible.";
}

/** Metadatos de Stripe: la forma de entrega y, si hay recogida, la tienda elegida. */
export function checkoutStripeMetadata(input: {
  orderId: string;
  fulfillment: Fulfillment;
  postalCode?: string | null;
}): Record<string, string> {
  const metadata: Record<string, string> = {
    order_id: input.orderId,
    fulfillment: input.fulfillment,
  };
  const branch = pickupBranchName(input.fulfillment);
  if (branch) metadata.pickup_branch = branch;
  if (input.fulfillment === "shipping_canarias") {
    metadata.postal_code = input.postalCode?.trim() ?? "";
  }
  return metadata;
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
