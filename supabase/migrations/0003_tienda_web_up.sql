-- Tienda online de goodview.es sobre el inventario de goodview-erp.
-- Aplicar en el Supabase del ERP (wtcpsfrhhhcwidnhebda), no en el de las citas de la web.
-- Reversible con 0003_tienda_web_down.sql.

-- Visibilidad manual. NULL = regla automática; true = forzar; false = ocultar.
alter table public.products
  add column if not exists web_visible boolean default null;

comment on column public.products.web_visible is
  'Tienda web: NULL sigue la regla automática (sol/lentilla/liquido sí; cristal/montura/accesorio no). true fuerza publicar. false oculta.';

create index if not exists products_web_visible_idx
  on public.products (web_visible)
  where web_visible is not null;

create index if not exists products_web_catalog_idx
  on public.products (category, brand)
  where active is true and coalesce(stock_qty, 0) > 0 and coalesce(sale_price, 0) > 0;

-- Catálogo público: solo columnas no sensibles. Nunca cost_price ni supplier_id.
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

comment on view public.web_catalog_products is
  'Productos publicables en goodview.es. Sin coste ni datos internos.';

-- Lectura anónima solo de esas columnas. El coste sigue inaccesible.
grant select (
  id, sku, barcode, name, brand, model, color, material, size, category,
  is_contact_lens, sale_price, stock_qty, image_url, image_urls, branch_id,
  web_visible, active, lens_sphere, lens_cylinder, lens_axis, lens_addition,
  lens_bc, lens_diameter
) on public.products to anon;

grant select on public.web_catalog_products to anon, authenticated;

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
      or category in ('sol', 'lentilla', 'liquido')
      or is_contact_lens is true
    )
  );

-- Pedidos de la web. El público no lee ni escribe: solo la service role en el servidor.
create table if not exists public.web_orders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'cancelled', 'paid_stock_issue')),
  stripe_checkout_session_id text unique,
  stripe_payment_intent_id text,
  fulfillment text not null
    check (fulfillment in ('pickup_puerto', 'pickup_arona', 'shipping_canarias')),
  shipping_cents integer not null default 0 check (shipping_cents >= 0),
  subtotal_cents integer not null check (subtotal_cents >= 0),
  total_cents integer not null check (total_cents >= 0),
  currency text not null default 'eur',
  customer_email text,
  customer_name text,
  customer_phone text,
  shipping_address jsonb,
  paid_at timestamptz,
  stock_decremented_at timestamptz
);

create index if not exists web_orders_status_created_idx
  on public.web_orders (status, created_at desc);

create table if not exists public.web_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.web_orders (id) on delete cascade,
  slug text not null,
  group_key text not null,
  title text not null,
  brand text,
  model text,
  color text,
  size text,
  quantity integer not null check (quantity > 0),
  unit_price_cents integer not null check (unit_price_cents >= 0),
  image_url text,
  allocations jsonb
);

create index if not exists web_order_items_order_id_idx
  on public.web_order_items (order_id);

alter table public.web_orders enable row level security;
alter table public.web_order_items enable row level security;

revoke all on public.web_orders from public, anon, authenticated;
revoke all on public.web_order_items from public, anon, authenticated;
grant all on public.web_orders to service_role;
grant all on public.web_order_items to service_role;

-- Descuenta stock de un pedido pagado. Idempotente: si ya se descontó, no repite.
create or replace function public.fulfill_web_order(p_order_id uuid)
returns text
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_order public.web_orders%rowtype;
  v_item public.web_order_items%rowtype;
  v_need integer;
  v_take integer;
  v_row record;
  v_alloc jsonb;
  v_issue boolean := false;
  v_priority text[];
begin
  select * into v_order from public.web_orders where id = p_order_id for update;
  if not found then
    raise exception 'pedido no encontrado';
  end if;
  if v_order.stock_decremented_at is not null then
    return v_order.status;
  end if;

  if v_order.fulfillment = 'pickup_puerto' then
    v_priority := array['puerto-de-la-cruz', 'almacen-central', 'arona'];
  elsif v_order.fulfillment = 'pickup_arona' then
    v_priority := array['arona', 'almacen-central', 'puerto-de-la-cruz'];
  else
    v_priority := array['almacen-central', 'puerto-de-la-cruz', 'arona'];
  end if;

  for v_item in
    select * from public.web_order_items where order_id = p_order_id
  loop
    v_need := v_item.quantity;
    v_alloc := '[]'::jsonb;

    for v_row in
      select p.id, p.stock_qty, p.branch_id, b.slug as branch_slug
      from public.products p
      join public.branches b on b.id = p.branch_id
      where p.active is true
        and coalesce(p.stock_qty, 0) > 0
        and (
          (v_item.group_key like 'barcode:%' and p.barcode = substr(v_item.group_key, 9))
          or (v_item.group_key like 'sku:%' and p.sku = substr(v_item.group_key, 5))
          or (
            v_item.group_key like 'attrs:%'
            and lower(trim(coalesce(p.brand, ''))) = split_part(substr(v_item.group_key, 7), '|', 1)
            and lower(trim(coalesce(p.model, ''))) = split_part(substr(v_item.group_key, 7), '|', 2)
            and lower(trim(coalesce(p.color, ''))) = split_part(substr(v_item.group_key, 7), '|', 3)
            and lower(trim(coalesce(p.size, ''))) = split_part(substr(v_item.group_key, 7), '|', 4)
          )
        )
      order by array_position(v_priority, b.slug) nulls last, p.stock_qty desc
      for update of p
    loop
      exit when v_need <= 0;
      v_take := least(v_need, v_row.stock_qty);
      if v_take <= 0 then
        continue;
      end if;
      update public.products
        set stock_qty = stock_qty - v_take,
            updated_at = now()
        where id = v_row.id
          and stock_qty >= v_take;
      if not found then
        continue;
      end if;
      insert into public.stock_movements (
        product_id, type, quantity, reference_type, reference_id, notes, branch_id
      ) values (
        v_row.id, 'salida', v_take, 'web_order', p_order_id,
        'Venta web goodview.es', v_row.branch_id
      );
      v_alloc := v_alloc || jsonb_build_array(jsonb_build_object(
        'product_id', v_row.id,
        'branch', v_row.branch_slug,
        'quantity', v_take
      ));
      v_need := v_need - v_take;
    end loop;

    update public.web_order_items
      set allocations = v_alloc
      where id = v_item.id;

    if v_need > 0 then
      v_issue := true;
    end if;
  end loop;

  update public.web_orders
    set status = case when v_issue then 'paid_stock_issue' else 'paid' end,
        paid_at = coalesce(paid_at, now()),
        stock_decremented_at = now(),
        updated_at = now()
    where id = p_order_id;

  return case when v_issue then 'paid_stock_issue' else 'paid' end;
end;
$$;

revoke all on function public.fulfill_web_order(uuid) from public, anon, authenticated;
grant execute on function public.fulfill_web_order(uuid) to service_role;
