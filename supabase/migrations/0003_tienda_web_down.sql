-- Revierte 0003_tienda_web_up.sql en el Supabase del ERP.

drop function if exists public.fulfill_web_order(uuid);

drop table if exists public.web_order_items;
drop table if exists public.web_orders;

drop policy if exists products_web_catalog_select on public.products;

revoke select on public.web_catalog_products from anon, authenticated;
drop view if exists public.web_catalog_products;

revoke select (
  id, sku, barcode, name, brand, model, color, material, size, category,
  is_contact_lens, sale_price, stock_qty, image_url, image_urls, branch_id,
  web_visible, active, lens_sphere, lens_cylinder, lens_axis, lens_addition,
  lens_bc, lens_diameter
) on public.products from anon;

drop index if exists public.products_web_catalog_idx;
drop index if exists public.products_web_visible_idx;

alter table public.products drop column if exists web_visible;
