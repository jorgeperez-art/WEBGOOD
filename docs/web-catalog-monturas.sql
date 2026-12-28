-- Actualiza public.web_catalog_products para auto-publicar monturas.
-- Idempotente. Aplicar en el Supabase del ERP (wtcpsfrhhhcwidnhebda).
-- NO ejecutar desde este PR: el SQL queda documentado para aplicarlo a mano.
--
-- Conserva:
--   * category IS DISTINCT FROM 'cristal' (nunca lentes oftálmicas)
--   * active, stock_qty > 0, sale_price > 0, web_visible IS DISTINCT FROM false
--
-- Foto obligatoria: la vista sigue devolviendo filas de almacén para poder sumar
-- stock. La web no publica un grupo si ninguna fila visible tiene URL no vacía
-- en image_url o image_urls (lib/tienda/group.ts → hasCatalogPhoto / groupCatalog).
-- No filtrar la foto por fila aquí: una sucursal sin foto propia debe seguir
-- sumando stock cuando otra sucursal del mismo grupo sí tiene foto.

comment on column public.products.web_visible is
  'Tienda web: NULL sigue la regla automática (sol/montura/lentilla/lentilla_color/liquido/solucion sí; cristal/accesorio no). true fuerza publicar. false oculta.';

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
    or p.category in ('sol', 'montura', 'lentilla', 'liquido', 'lentilla_color', 'solucion')
    or p.is_contact_lens is true
  );

comment on view public.web_catalog_products is
  'Productos publicables en goodview.es. Sin coste ni datos internos. La web exige foto al agrupar.';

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
      or category in ('sol', 'montura', 'lentilla', 'liquido', 'lentilla_color', 'solucion')
      or is_contact_lens is true
    )
  );
