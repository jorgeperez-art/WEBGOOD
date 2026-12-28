import "server-only";
import {
  normalizeCouponCode,
  roundMoney,
  toMoney,
  validateCouponAgainstCart,
  type CouponCartItem,
  type CouponRecord,
  type CouponValidationResult,
} from "@/lib/coupons";
import { getCatalogFresh } from "./catalog";
import { consolidateCartLines } from "./checkout-rules";
import { erpAdmin } from "./erp";
import type { StoreProduct } from "./types";

export type CouponCartInput = {
  id?: string;
  slug?: string;
  qty: number;
};

const COUPON_COLUMNS =
  "id, code, description, discount_type, discount_value, starts_at, expires_at, max_uses, uses_count, min_order_amount, allowed_brands, allowed_product_ids, active";

function asCouponRecord(row: Record<string, unknown>): CouponRecord {
  return {
    id: String(row.id),
    code: String(row.code ?? ""),
    description: row.description == null ? null : String(row.description),
    discount_type: String(row.discount_type ?? ""),
    discount_value: toMoney(row.discount_value as number | string | null),
    starts_at: row.starts_at == null ? null : String(row.starts_at),
    expires_at: row.expires_at == null ? null : String(row.expires_at),
    max_uses: row.max_uses == null ? null : Math.trunc(toMoney(row.max_uses as number | string)),
    uses_count: Math.trunc(toMoney(row.uses_count as number | string | null)),
    min_order_amount: toMoney(row.min_order_amount as number | string | null),
    allowed_brands: Array.isArray(row.allowed_brands) ? (row.allowed_brands as string[]) : null,
    allowed_product_ids: Array.isArray(row.allowed_product_ids) ? (row.allowed_product_ids as string[]) : null,
    active: row.active === true,
  };
}

function productToCouponItem(product: StoreProduct, qty: number): CouponCartItem {
  return {
    id: product.id,
    ids: product.ids,
    brand: product.brand,
    unitPrice: roundMoney(product.priceCents / 100),
    qty,
  };
}

function findProduct(catalog: StoreProduct[], item: CouponCartInput): StoreProduct | undefined {
  if (item.slug) {
    const bySlug = catalog.find((product) => product.slug === item.slug);
    if (bySlug) return bySlug;
  }
  if (item.id) {
    const needle = item.id.trim().toLowerCase();
    return catalog.find(
      (product) => product.id.toLowerCase() === needle || product.ids.some((id) => id.toLowerCase() === needle),
    );
  }
  return undefined;
}

export async function resolveCouponCartItems(
  items: CouponCartInput[],
): Promise<{ items: CouponCartItem[] } | { error: string; status: 400 }> {
  const catalog = await getCatalogFresh();
  const resolved: CouponCartItem[] = [];

  const slugLines = consolidateCartLines(
    items.filter((item) => item.slug).map((item) => ({ slug: item.slug!.trim(), qty: item.qty })),
  );
  const slugSet = new Set(slugLines.map((line) => line.slug));

  for (const line of slugLines) {
    const product = catalog.find((entry) => entry.slug === line.slug);
    if (!product) return { error: "Algún producto ya no está disponible.", status: 400 };
    resolved.push(productToCouponItem(product, line.qty));
  }

  const idOnly = items.filter((item) => item.id && !item.slug);
  const idQty = new Map<string, number>();
  for (const item of idOnly) {
    const id = item.id!.trim();
    if (!id) continue;
    idQty.set(id, (idQty.get(id) ?? 0) + item.qty);
  }

  for (const [id, qty] of idQty) {
    const product = findProduct(catalog, { id, qty });
    if (!product) return { error: "Algún producto ya no está disponible.", status: 400 };
    if (slugSet.has(product.slug)) continue;
    resolved.push(productToCouponItem(product, qty));
  }

  if (resolved.length === 0) return { error: "Añade productos al carrito para usar un cupón.", status: 400 };
  return { items: resolved };
}

export async function lookupCouponByCode(code: string): Promise<CouponRecord | null> {
  const db = erpAdmin();
  if (!db) return null;
  const normalized = normalizeCouponCode(code);
  if (!normalized) return null;

  const exact = await db.from("discount_coupons").select(COUPON_COLUMNS).eq("code", normalized).maybeSingle();
  if (exact.error) {
    console.error("[cupones]", exact.error.message);
    throw exact.error;
  }
  if (exact.data) return asCouponRecord(exact.data as Record<string, unknown>);

  const fallback = await db.from("discount_coupons").select(COUPON_COLUMNS).ilike("code", normalized).maybeSingle();
  if (fallback.error) {
    console.error("[cupones]", fallback.error.message);
    throw fallback.error;
  }
  return fallback.data ? asCouponRecord(fallback.data as Record<string, unknown>) : null;
}

export async function validateCouponForCart(code: string, items: CouponCartInput[]): Promise<CouponValidationResult> {
  const resolved = await resolveCouponCartItems(items);
  if ("error" in resolved) {
    return { valid: false, reason: "invalid", status: 400, error: resolved.error };
  }
  const coupon = await lookupCouponByCode(code);
  return validateCouponAgainstCart(coupon, resolved.items);
}

export function eurosToDiscountCents(amount: number): number {
  return Math.max(0, Math.round(roundMoney(amount) * 100));
}
