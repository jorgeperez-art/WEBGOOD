-- Cupones de descuento para goodview.es.
-- Aplicar en el Supabase del ERP (wtcpsfrhhhcwidnhebda), después de 0005.
-- Contrato compartido con goodview-erp. Reversible con 0006_cupones_web_down.sql.
-- El público no lee ni escribe estas tablas: solo la service role en el servidor.

create table if not exists public.discount_coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  description text,
  discount_type text not null check (discount_type in ('percent', 'fixed')),
  discount_value numeric(10, 2) not null check (discount_value >= 0),
  starts_at timestamptz,
  expires_at timestamptz,
  max_uses integer check (max_uses is null or max_uses >= 0),
  uses_count integer not null default 0 check (uses_count >= 0),
  min_order_amount numeric(10, 2) not null default 0 check (min_order_amount >= 0),
  allowed_brands text[],
  allowed_product_ids uuid[],
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint discount_coupons_code_normalized check (code = upper(btrim(code)) and code <> '')
);

create unique index if not exists discount_coupons_code_uidx
  on public.discount_coupons (code);

comment on table public.discount_coupons is
  'Cupones de la tienda web. El código se guarda en MAYÚSCULAS y sin espacios laterales.';

alter table public.web_orders
  add column if not exists coupon_id uuid references public.discount_coupons (id),
  add column if not exists coupon_code text,
  add column if not exists discount_amount numeric(10, 2) not null default 0,
  add column if not exists coupon_usage_incremented_at timestamptz;

comment on column public.web_orders.coupon_id is 'Cupón aplicado al pedido, si hay.';
comment on column public.web_orders.coupon_code is 'Código del cupón en el momento del checkout.';
comment on column public.web_orders.discount_amount is 'Descuento en euros (PVP final, 0 % IGIC).';
comment on column public.web_orders.coupon_usage_incremented_at is
  'Marca idempotente: el webhook incrementa uses_count una sola vez.';

alter table public.discount_coupons enable row level security;

revoke all on public.discount_coupons from public, anon, authenticated;
grant all on public.discount_coupons to service_role;

create or replace function public.increment_coupon_usage(p_coupon_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_updated integer;
begin
  update public.discount_coupons
    set uses_count = uses_count + 1,
        updated_at = now()
    where id = p_coupon_id
      and active is true
      and (max_uses is null or uses_count < max_uses);
  get diagnostics v_updated = row_count;
  return v_updated > 0;
end;
$$;

revoke all on function public.increment_coupon_usage(uuid) from public, anon, authenticated;
grant execute on function public.increment_coupon_usage(uuid) to service_role;
