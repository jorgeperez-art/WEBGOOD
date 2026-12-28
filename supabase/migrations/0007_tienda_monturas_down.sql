-- Revierte 0007_tienda_monturas_up.sql: las monturas vuelven a publicarse solo con web_visible = true.
-- Restaura la vista y la política de 0005_tienda_categorias_up.sql.

comment on column public.products.web_visible is
  'Tienda web: NULL sigue la regla automática (sol/lentilla/lentilla_color/liquido/solucion sí; cristal/montura/accesorio no). true fuerza publicar. false oculta.';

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
    or p.category in ('sol', 'lentilla', 'liquido', 'lentilla_color', 'solucion')
    or p.is_contact_lens is true
  );

comment on view public.web_catalog_products is
  'Productos publicables en goodview.es. Sin coste ni datos internos.';

drop policy if exists products_web_catalog_select on public.products;
create policy products_web_catalog_select
  on public.products
  for select
  to anon
  using (
    active is true
    and coalesce(stock_qty, 0) > 0
    and coalesce(sale_price, 0) > 0
    and category is distinct from 'cristal'
    and web_visible is distinct from false
    and (
      web_visible is true
      or category in ('sol', 'lentilla', 'liquido', 'lentilla_color', 'solucion')
      or is_contact_lens is true
    )
  );
