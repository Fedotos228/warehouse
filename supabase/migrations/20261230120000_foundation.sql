-- Foundation: accounts, roles, audit, units, meter readings, import runs.
--
-- Access model: one account can hold several roles. Everything goes through
-- private.has_role(), which also requires the account to be active, so
-- switching an account off takes effect on its next query, not when its
-- session expires.

create schema if not exists private;
grant usage on schema private to authenticated, service_role;

-- ---------------------------------------------------------------- accounts

create type public.app_role as enum (
  'admin', 'manager', 'parts', 'warehouse', 'maintenance', 'viewer'
);

create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid not null references public.users (id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

-- Every login gets a profile. It starts with no role, so it can see nothing.
create function private.handle_new_auth_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.users (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_auth_user();

-- True when the caller is active and holds one of the roles.
create function private.has_role(variadic wanted public.app_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.users u
    join public.user_roles r on r.user_id = u.id
    where u.id = (select auth.uid()) and u.is_active and r.role = any (wanted)
  );
$$;

-- True when the caller is active and holds any role at all.
create function private.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_role(variadic enum_range(null::public.app_role));
$$;

revoke all on function private.has_role(public.app_role[]) from public;
revoke all on function private.is_member() from public;
revoke all on function private.handle_new_auth_user() from public;
grant execute on function private.has_role(public.app_role[]) to authenticated;
grant execute on function private.is_member() to authenticated;

-- Replaces a user's roles in one transaction.
create function public.set_user_roles(target uuid, new_roles public.app_role[]) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if not private.has_role('admin') then
    raise exception 'Only an admin can change roles' using errcode = '42501';
  end if;
  if target = (select auth.uid()) then
    raise exception 'You cannot change your own roles' using errcode = '42501';
  end if;
  delete from public.user_roles where user_id = target and role <> all (new_roles);
  insert into public.user_roles (user_id, role)
  select target, r from unnest(new_roles) as r
  on conflict do nothing;
end;
$$;

revoke all on function public.set_user_roles(uuid, public.app_role[]) from public, anon;
grant execute on function public.set_user_roles(uuid, public.app_role[]) to authenticated;

-- ------------------------------------------------------------------- units

create type public.unit_kind as enum ('truck', 'trailer', 'other');
create type public.unit_status as enum ('active', 'inactive');

create table public.units (
  id uuid primary key default gen_random_uuid(),
  -- Kept so the import can be repeated without duplicating units.
  fleetrock_id text unique,
  unit_number text not null,
  -- Shared key with ShopOS. Not unique: the source may hold the same VIN twice,
  -- and the import reports that instead of dropping a unit.
  vin text check (vin = upper(vin) and vin <> ''),
  kind public.unit_kind not null default 'other',
  source_type text,
  status public.unit_status not null default 'active',
  year smallint,
  make text,
  model text,
  license_number text,
  fleet_group text,
  tag text,
  search_text text generated always as (
    lower(unit_number || ' ' || coalesce(vin, '') || ' ' || coalesce(license_number, ''))
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index units_vin_idx on public.units (vin);
create index units_unit_number_idx on public.units (unit_number);

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger units_touch before update on public.units
  for each row execute function private.touch_updated_at();

create type public.meter_kind as enum ('miles', 'engine_hours');
create type public.meter_source as enum ('fleetrock', 'samsara', 'shopos', 'manual');

create table public.meter_readings (
  id bigint generated always as identity primary key,
  unit_id uuid not null references public.units (id) on delete cascade,
  kind public.meter_kind not null,
  value numeric(12, 2) not null check (value >= 0),
  source public.meter_source not null,
  read_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index meter_readings_latest_idx
  on public.meter_readings (unit_id, kind, read_at desc, id desc);

create view public.latest_meter_readings with (security_invoker = true) as
  select distinct on (unit_id, kind) unit_id, kind, value, source, read_at
  from public.meter_readings
  order by unit_id, kind, read_at desc, id desc;

-- ------------------------------------------------------------- import runs

create type public.import_status as enum ('running', 'succeeded', 'failed');

create table public.import_runs (
  id uuid primary key default gen_random_uuid(),
  entity text not null,
  status public.import_status not null default 'running',
  summary jsonb not null default '{}',
  error text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

-- ------------------------------------------------------------------- audit

create table public.audit_log (
  id bigint generated always as identity primary key,
  -- Null when a script made the change. No foreign key: the entry outlives the account.
  actor_id uuid,
  table_name text not null,
  record_id text not null,
  action text not null,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

create index audit_log_record_idx on public.audit_log (table_name, record_id, created_at desc);

-- The trigger argument names the column that identifies the record.
create function private.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  old_row jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  new_row jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
begin
  insert into public.audit_log (actor_id, table_name, record_id, action, old_data, new_data)
  values (
    (select auth.uid()), tg_table_name,
    coalesce(new_row, old_row) ->> tg_argv[0],
    lower(tg_op), old_row, new_row
  );
  return null;
end;
$$;

revoke all on function private.audit() from public;

create trigger users_audit after insert or update or delete on public.users
  for each row execute function private.audit('id');
create trigger user_roles_audit after insert or update or delete on public.user_roles
  for each row execute function private.audit('user_id');
-- Inserts are left out: the first import would only copy the whole table here.
create trigger units_audit after update or delete on public.units
  for each row execute function private.audit('id');

-- --------------------------------------------------------------------- RLS

alter table public.users enable row level security;
alter table public.user_roles enable row level security;
alter table public.units enable row level security;
alter table public.meter_readings enable row level security;
alter table public.import_runs enable row level security;
alter table public.audit_log enable row level security;

create policy "own profile or admin" on public.users for select to authenticated
  using (id = (select auth.uid()) or (select private.has_role('admin')));
-- An admin cannot switch off or demote themselves, so one always remains.
create policy "admin edits others" on public.users for update to authenticated
  using ((select private.has_role('admin')) and id <> (select auth.uid()))
  with check ((select private.has_role('admin')) and id <> (select auth.uid()));

create policy "own roles or admin" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select private.has_role('admin')));
create policy "admin grants to others" on public.user_roles for insert to authenticated
  with check ((select private.has_role('admin')) and user_id <> (select auth.uid()));
create policy "admin revokes from others" on public.user_roles for delete to authenticated
  using ((select private.has_role('admin')) and user_id <> (select auth.uid()));

-- Units are read-only in the app while Fleetrock is still the source.
create policy "members read" on public.units for select to authenticated
  using ((select private.is_member()));
create policy "members read" on public.meter_readings for select to authenticated
  using ((select private.is_member()));

create policy "admin reads" on public.import_runs for select to authenticated
  using ((select private.has_role('admin')));
create policy "admin reads" on public.audit_log for select to authenticated
  using ((select private.has_role('admin')));

-- ------------------------------------------------------------------ grants

-- Start from nothing, whatever the project's default privileges are.
revoke all on all tables in schema public from anon, authenticated, service_role;

grant select on public.users, public.user_roles, public.units, public.meter_readings,
  public.latest_meter_readings, public.import_runs, public.audit_log to authenticated;
grant update (full_name, is_active) on public.users to authenticated;
grant insert, delete on public.user_roles to authenticated;

grant select on public.users, public.user_roles, public.audit_log,
  public.latest_meter_readings to service_role;
grant insert on public.user_roles to service_role;
grant select, insert, update on public.units, public.import_runs to service_role;
grant select, insert on public.meter_readings to service_role;
