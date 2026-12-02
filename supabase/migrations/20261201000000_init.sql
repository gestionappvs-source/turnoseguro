-- Turno Seguro · esquema inicial
-- Proyecto Supabase propio, región UE. Todas las tablas con RLS.

create extension if not exists pgcrypto;

-- ───────────────────────── Referencia (solo lectura para usuarios) ─────────────────────────

create table public.collective_agreements (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  boe_code text,
  valid_from date not null,
  valid_to date,
  created_at timestamptz not null default now()
);

create table public.salary_tables (
  id uuid primary key default gen_random_uuid(),
  agreement_id uuid not null references public.collective_agreements(id) on delete cascade,
  year int not null,
  category text not null,
  base_monthly numeric(10,2) not null,
  plus_peligrosidad numeric(10,2) not null default 0,
  plus_peligrosidad_armado numeric(10,2) not null default 0,
  plus_transporte numeric(10,2) not null default 0,
  plus_vestuario numeric(10,2) not null default 0,
  extra_hour numeric(10,2) not null default 0,
  night_hour numeric(10,2) not null default 0,
  weekend_holiday_hour numeric(10,2) not null default 0,
  quinquenio numeric(10,2) not null default 0,
  extra_pay_amount numeric(10,2) not null default 0,
  extra_pay_months int[] not null default '{3,7,12}',
  reference_monthly_hours numeric(6,2) not null default 162,
  source text,
  unique (agreement_id, year, category)
);

create table public.holidays (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  scope text not null check (scope in ('nacional','autonomico','local')),
  region text,        -- código ISO 3166-2 de la comunidad (ES-MD, ES-CT…)
  province text,      -- código INE de 2 dígitos
  municipality text,
  name text not null
);
create index holidays_date_idx on public.holidays (date);

-- ───────────────────────── Datos del usuario ─────────────────────────

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  first_name text,
  last_name text,
  province text,
  region text,
  notify_shift_minutes int not null default 120 check (notify_shift_minutes between 0 and 1440),
  notify_shifts boolean not null default true,
  notify_issues boolean not null default true,
  push_token text,
  keep_uploads boolean not null default false,
  irpf_pct numeric(5,2) not null default 10,
  ss_pct numeric(5,2) not null default 6.5,
  terms_version text,
  terms_accepted_at timestamptz,
  onboarded boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.employers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  color text not null default '#1A9E96',
  agreement_id uuid references public.collective_agreements(id),
  category text not null default 'vigilante',
  contract_type text not null default 'indefinido',
  jornada_pct numeric(5,2) not null default 100 check (jornada_pct > 0 and jornada_pct <= 100),
  seniority_date date,
  armed boolean not null default false,
  fixed_extras jsonb not null default '[]'::jsonb,
  overrides jsonb not null default '{}'::jsonb,
  -- Leyenda de códigos de turno: {"M":{"start":"06:00","end":"14:00","kind":"trabajo"}, "L":{"kind":"libre"}}
  shift_codes jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index employers_user_idx on public.employers (user_id);

-- Máximo 2 empresas activas en el MVP.
create function public.enforce_max_employers() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.active and (
    select count(*) from public.employers
    where user_id = new.user_id and active and id <> new.id
  ) >= 2 then
    raise exception 'MAX_EMPLOYERS' using hint = 'El MVP admite hasta 2 empresas activas';
  end if;
  return new;
end $$;
create trigger employers_max before insert or update on public.employers
  for each row execute function public.enforce_max_employers();

create table public.schedule_uploads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  employer_id uuid not null references public.employers(id) on delete cascade,
  month text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  file_path text,
  file_type text not null check (file_type in ('imagen','pdf')),
  status text not null default 'subido'
    check (status in ('subido','procesando','revision','confirmado','error')),
  ai_result jsonb,
  ai_usage jsonb,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index uploads_user_idx on public.schedule_uploads (user_id, month);

create table public.shifts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  employer_id uuid not null references public.employers(id) on delete cascade,
  upload_id uuid references public.schedule_uploads(id) on delete set null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  kind text not null default 'trabajo'
    check (kind in ('trabajo','libre','vacaciones','baja','formacion')),
  location text,
  source text not null default 'manual' check (source in ('ia','manual')),
  confidence numeric(3,2),
  raw_code text,
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  check (end_at > start_at),
  check (end_at - start_at <= interval '25 hours') -- 25 h: día del cambio de hora de octubre
);
create index shifts_user_start_idx on public.shifts (user_id, start_at);
create index shifts_notify_idx on public.shifts (start_at) where notified_at is null and kind = 'trabajo';

create table public.payroll_estimates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  employer_id uuid references public.employers(id) on delete cascade, -- null = total
  month text not null,
  hours jsonb not null,
  lines jsonb not null,
  gross numeric(10,2) not null,
  social_security numeric(10,2) not null,
  irpf numeric(10,2) not null,
  net numeric(10,2) not null,
  engine_version text not null,
  updated_at timestamptz not null default now(),
  unique nulls not distinct (user_id, employer_id, month)
);

create table public.issues (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  month text not null,
  key text not null,
  rule text not null,
  severity text not null check (severity in ('info','aviso')),
  shift_ids text[] not null default '{}',
  title text not null,
  message text not null,
  date date not null,
  status text not null default 'abierta' check (status in ('abierta','revisada','descartada')),
  created_at timestamptz not null default now(),
  unique (user_id, key)
);
create index issues_user_month_idx on public.issues (user_id, month);

-- Perfil automático al registrarse.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, first_name, last_name)
  values (new.id, new.raw_user_meta_data->>'first_name', new.raw_user_meta_data->>'last_name')
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────────────────── RLS ─────────────────────────

alter table public.collective_agreements enable row level security;
alter table public.salary_tables enable row level security;
alter table public.holidays enable row level security;
alter table public.profiles enable row level security;
alter table public.employers enable row level security;
alter table public.schedule_uploads enable row level security;
alter table public.shifts enable row level security;
alter table public.payroll_estimates enable row level security;
alter table public.issues enable row level security;

create policy "ref read" on public.collective_agreements for select to authenticated using (true);
create policy "ref read" on public.salary_tables for select to authenticated using (true);
create policy "ref read" on public.holidays for select to authenticated using (true);

create policy "own profile" on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "own rows" on public.employers for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on public.schedule_uploads for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on public.shifts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- Estimaciones: las escribe el servidor; el usuario solo las lee.
create policy "own read" on public.payroll_estimates for select to authenticated
  using (user_id = (select auth.uid()));
-- Incidencias: el usuario solo puede cambiar el estado.
create policy "own read" on public.issues for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own status" on public.issues for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke update on public.issues from authenticated;
grant update (status) on public.issues to authenticated;

-- ───────────────────────── Storage: cuadrantes (privado) ─────────────────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('schedules', 'schedules', false, 15728640,
        array['image/jpeg','image/png','application/pdf'])
on conflict (id) do nothing;

-- Ruta obligatoria: {user_id}/{upload_id}.{ext}
create policy "own schedules read" on storage.objects for select to authenticated
  using (bucket_id = 'schedules' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own schedules write" on storage.objects for insert to authenticated
  with check (bucket_id = 'schedules' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own schedules update" on storage.objects for update to authenticated
  using (bucket_id = 'schedules' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own schedules delete" on storage.objects for delete to authenticated
  using (bucket_id = 'schedules' and (storage.foldername(name))[1] = (select auth.uid())::text);
