-- Revierte 0006_cupones_web_up.sql en el Supabase del ERP.

drop function if exists public.increment_coupon_usage(uuid);

alter table public.web_orders
  drop column if exists coupon_usage_incremented_at,
  drop column if exists discount_amount,
  drop column if exists coupon_code,
  drop column if exists coupon_id;

drop table if exists public.discount_coupons;
