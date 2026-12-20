-- UTM en las citas y embudo anónimo de reserva.
-- Idempotente: se puede ejecutar más de una vez.
-- Aplicar en el Supabase donde vive public.appointments
-- (en producción: la agenda de goodview-erp). Este archivo NO se ejecuta solo.
-- No incluye datos personales ni el motivo de la cita en el embudo.

alter table if exists public.appointments
  add column if not exists utm_source text,
  add column if not exists utm_medium text,
  add column if not exists utm_campaign text,
  add column if not exists utm_content text,
  add column if not exists utm_term text,
  add column if not exists landing_path text,
  add column if not exists referrer_host text;

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'appointments'
  ) then
    comment on column public.appointments.utm_source is 'utm_source de la URL de llegada';
    comment on column public.appointments.utm_medium is 'utm_medium de la URL de llegada';
    comment on column public.appointments.utm_campaign is 'utm_campaign de la URL de llegada';
    comment on column public.appointments.utm_content is 'utm_content de la URL de llegada (p. ej. vídeo del anuncio)';
    comment on column public.appointments.utm_term is 'utm_term de la URL de llegada';
    comment on column public.appointments.landing_path is 'Ruta de entrada de la visita';
    comment on column public.appointments.referrer_host is 'Dominio de procedencia, si no es goodview.es';
  end if;
end $$;

create table if not exists public.booking_funnel_events (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  session_id uuid not null,
  step text not null check (
    step in (
      'view_booking_page',
      'choose_reason',
      'view_days',
      'choose_day_time',
      'view_contact_form',
      'confirm_booking'
    )
  ),
  store text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  utm_term text,
  landing_path text,
  referrer_host text
);

comment on table public.booking_funnel_events is
  'Pasos anónimos del embudo de reserva. Sin PII ni motivo sanitario. Solo inserción desde el servidor.';

create index if not exists booking_funnel_events_created_at_idx
  on public.booking_funnel_events (created_at desc);

create index if not exists booking_funnel_events_session_id_idx
  on public.booking_funnel_events (session_id);

create index if not exists booking_funnel_events_step_created_idx
  on public.booking_funnel_events (step, created_at desc);

alter table public.booking_funnel_events enable row level security;

-- Sin políticas para anon/authenticated: el público no lee ni escribe.
-- El servidor inserta con la service role, que salta RLS.
revoke all on table public.booking_funnel_events from anon, authenticated;
grant insert, select on table public.booking_funnel_events to service_role;
