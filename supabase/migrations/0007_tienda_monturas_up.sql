-- Auto-publica monturas en la tienda web, con la misma regla estricta de foto.
-- Aplicar en el Supabase del ERP (wtcpsfrhhhcwidnhebda), después de 0006.
-- Reversible con 0007_tienda_monturas_down.sql.
-- Idempotente: CREATE OR REPLACE VIEW y DROP POLICY IF EXISTS.
-- Conserva web_description al final de la vista.
-- Nunca publica category = cristal.
-- Exige al menos una foto válida en image_url o image_urls (URL no vacía).
-- Una fila sin foto sigue visible si otra sucursal del mismo grupo sí tiene foto,
-- para no perder el stock combinado.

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
  )
  and (
    nullif(btrim(coalesce(p.image_url, '')), '') is not null
    or exists (
      select 1
      from unnest(coalesce(p.image_urls, '{}'::text[])) as foto(url)
      where nullif(btrim(foto.url), '') is not null
    )
    or exists (
      select 1
      from public.products s
      where s.id is distinct from p.id
        and s.active is true
        and coalesce(s.stock_qty, 0) > 0
        and coalesce(s.sale_price, 0) > 0
        and s.category is distinct from 'cristal'
        and s.web_visible is distinct from false
        and (
          s.web_visible is true
          or s.category in ('sol', 'montura', 'lentilla', 'liquido', 'lentilla_color', 'solucion')
          or s.is_contact_lens is true
        )
        and (
          nullif(btrim(coalesce(s.image_url, '')), '') is not null
          or exists (
            select 1
            from unnest(coalesce(s.image_urls, '{}'::text[])) as foto(url)
            where nullif(btrim(foto.url), '') is not null
          )
        )
        and (
          (
            nullif(btrim(coalesce(p.barcode, '')), '') is not null
            and btrim(s.barcode) = btrim(p.barcode)
          )
          or (
            nullif(btrim(coalesce(p.barcode, '')), '') is null
            and nullif(btrim(coalesce(p.sku, '')), '') is not null
            and nullif(btrim(coalesce(s.barcode, '')), '') is null
            and btrim(s.sku) = btrim(p.sku)
          )
          or (
            nullif(btrim(coalesce(p.barcode, '')), '') is null
            and nullif(btrim(coalesce(p.sku, '')), '') is null
            and nullif(btrim(coalesce(s.barcode, '')), '') is null
            and nullif(btrim(coalesce(s.sku, '')), '') is null
            and lower(trim(coalesce(s.brand, ''))) = lower(trim(coalesce(p.brand, '')))
            and lower(trim(coalesce(s.model, ''))) = lower(trim(coalesce(p.model, '')))
            and lower(trim(coalesce(s.color, ''))) = lower(trim(coalesce(p.color, '')))
            and lower(trim(coalesce(s.size, ''))) = lower(trim(coalesce(p.size, '')))
          )
        )
    )
  );

comment on view public.web_catalog_products is
  'Productos publicables en goodview.es. Sin coste ni datos internos. Exige foto y excluye cristal.';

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
