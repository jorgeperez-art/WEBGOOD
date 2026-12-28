-- Revierte 0004_web_description_up.sql en el Supabase del ERP.
-- Hay que borrar la vista: CREATE OR REPLACE no puede quitar columnas.

drop view if exists public.web_catalog_products;

create view public.web_catalog_products
with (security_invoker = true) as
select
  p.id,
  p.sku,
  p.barcode,
  p.name,
  p.brand,
  p.model,
  p.color,
  p.material,
  p.size,
  p.category,
  p.is_contact_lens,
  p.sale_price,
  p.stock_qty,
  p.image_url,
  p.image_urls,
  p.branch_id,
  p.web_visible,
  p.active,
  p.lens_sphere,
  p.lens_cylinder,
  p.lens_axis,
  p.lens_addition,
  p.lens_bc,
  p.lens_diameter
from public.products p
where p.active is true
  and coalesce(p.stock_qty, 0) > 0
  and coalesce(p.sale_price, 0) > 0
  and p.category is distinct from 'cristal'
  and p.web_visible is distinct from false
  and (
    p.web_visible is true
    or p.category in ('sol', 'lentilla', 'liquido')
    or p.is_contact_lens is true
  );

grant select on public.web_catalog_products to anon, authenticated;

revoke select (web_description) on public.products from anon;

alter table public.products drop column if exists web_description;
