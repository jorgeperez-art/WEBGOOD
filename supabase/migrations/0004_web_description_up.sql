-- Descripción SEO/GEO de cada ficha en goodview.es.
-- Aplicar en el Supabase del ERP (wtcpsfrhhhcwidnhebda), después de 0003.
-- Reversible con 0004_web_description_down.sql.
-- La web lee esta columna si existe; si aún no está, usa un fallback factual.
-- web_description va al final de la vista: CREATE OR REPLACE VIEW solo añade columnas al final.

alter table public.products
  add column if not exists web_description text;

comment on column public.products.web_description is
  'Descripción pública SEO/GEO de la ficha en goodview.es. Null = la web muestra marca, modelo y disponibilidad.';

create or replace view public.web_catalog_products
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
  p.lens_diameter,
  p.web_description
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

grant select (web_description) on public.products to anon;
grant select on public.web_catalog_products to anon, authenticated;
