-- DO NOT RUN on GREG's existing Supabase project: it already has its own tables.
-- See docs/live-supabase.md. This draft must be adapted first.
-- GREG backend for Supabase. New code, based on the July 2026 schema and the
-- rules recovered from the web build. Distances are km, fuel is litres.
-- Uses plain CREATE statements on purpose: if a table already exists the whole
-- migration stops and changes nothing.
begin;

-- Profiles ------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Driver' check (char_length(display_name) between 2 and 40),
  notifications_opt_in boolean not null default false,
  created_at timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  wanted text := left(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 40);
begin
  insert into public.profiles (id, display_name)
  values (new.id, case when char_length(wanted) >= 2 then wanted else 'Driver' end);
  return new;
end $$;
revoke execute on function public.handle_new_user() from public;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
insert into public.profiles (id) select id from auth.users on conflict do nothing;

-- Service rules -------------------------------------------------------------
create table public.maintenance_components (
  key text primary key,
  label text not null,
  interval_months integer not null check (interval_months > 0),
  interval_km integer not null check (interval_km > 0),
  priority integer not null unique,
  tier text not null check (tier in ('critical', 'high', 'routine')),
  why text not null,
  excluded_fuel_types text[] not null default '{}',
  required_transmission text,
  -- ASSUMPTION: the original "due soon" limits are lost. Adjust these per component.
  due_soon_days integer not null default 30 check (due_soon_days >= 0),
  due_soon_km integer not null default 1000 check (due_soon_km >= 0)
);

insert into public.maintenance_components
  (key, label, interval_months, interval_km, priority, tier, why, excluded_fuel_types, required_transmission)
values
  ('engine_oil', 'Engine Oil', 6, 10000, 1, 'critical', 'Lubricates the engine; overdue oil risks serious engine damage.', '{electric}', null),
  ('brake_fluid', 'Brake Fluid', 24, 40000, 2, 'critical', 'Stopping safety — moisture and wear reduce brake performance.', '{}', null),
  ('brake_pads', 'Brake Pads', 12, 20000, 3, 'critical', 'Essential stopping power. Worn pads compromise safety.', '{}', null),
  ('brake_rotors', 'Brake Rotors', 24, 50000, 4, 'critical', 'Worn rotors extend stopping distance and stress brake pads.', '{}', null),
  ('coolant', 'Coolant / Radiator Fluid', 24, 50000, 5, 'critical', 'Prevents overheating and protects the engine from heat damage.', '{}', null),
  ('battery', 'Battery', 36, 60000, 6, 'critical', 'Reliable starts and stable electrical systems.', '{}', null),
  ('timing_belt', 'Timing Belt', 60, 100000, 7, 'high', 'Failure can destroy the engine on interference engines.', '{electric}', null),
  ('transmission_fluid', 'Transmission Fluid', 36, 60000, 8, 'high', 'Protects gears and clutch packs in automatic/manual transmissions.', '{}', null),
  ('air_filter', 'Air Filter', 12, 20000, 9, 'high', 'Clean air improves performance, fuel economy, and engine life.', '{electric}', null),
  ('cabin_air_filter', 'Cabin Air Filter', 12, 15000, 10, 'routine', 'Filters dust, pollen, and pollutants from entering the cabin HVAC system.', '{}', null),
  ('tires', 'Tires (Tread & Rotation)', 24, 20000, 11, 'high', 'Ensures proper traction, road grip, and even tread wear.', '{}', null),
  ('fuel_filter', 'Fuel Filter', 18, 30000, 12, 'high', 'Blocks contaminants that can clog injectors and hurt performance.', '{electric}', null),
  ('spark_plugs', 'Spark Plugs', 36, 60000, 13, 'high', 'Worn plugs cause misfires, poor economy, and hard starts.', '{electric,diesel}', null),
  ('power_steering_fluid', 'Power Steering Fluid', 24, 50000, 14, 'routine', 'Maintains smooth, predictable steering assist.', '{}', null),
  ('clutch_fluid', 'Clutch Fluid', 24, 50000, 15, 'routine', 'Important on manual cars for clutch feel and wear (if equipped).', '{}', 'manual'),
  ('windshield_washer_fluid', 'Windshield Washer Fluid', 3, 5000, 16, 'routine', 'Visibility in rain and dust — refill often, low mechanical risk.', '{}', null),
  ('wiper_blades', 'Wiper Blades', 12, 15000, 17, 'routine', 'Clear windshield in rain; replace when streaking.', '{}', null);

-- Vehicles ------------------------------------------------------------------
create table public.cars (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  make text not null check (char_length(trim(make)) between 1 and 60),
  model text not null check (char_length(trim(model)) between 1 and 60),
  year integer check (year between 1886 and 2100),
  nickname text check (char_length(nickname) <= 80),
  plate text check (char_length(plate) <= 20),
  odometer numeric not null default 0 check (odometer >= 0 and odometer < 10000000),
  fuel_type text not null default 'petrol' check (fuel_type in ('petrol', 'diesel', 'hybrid', 'electric')),
  engine_type text not null default '',
  transmission_type text not null default 'automatic' check (transmission_type in ('automatic', 'manual')),
  avg_daily_distance numeric not null default 0 check (avg_daily_distance >= 0),
  drive_environment text not null default 'mixed' check (drive_environment in ('city', 'highway', 'mixed')),
  days_driven_per_week integer not null default 7 check (days_driven_per_week between 1 and 7),
  heavy_traffic boolean not null default false,
  heavy_loads boolean not null default false,
  rough_dusty_roads boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index cars_user_idx on public.cars (user_id);

create function public.check_odometer() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.odometer < old.odometer then
    raise exception 'Odometer cannot go below the current reading (% km).', old.odometer using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger cars_odometer before update of odometer on public.cars
  for each row execute function public.check_odometer();

-- Records. The two-column foreign keys stop anyone attaching data to another user's car.
create table public.fuel_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  car_id uuid not null,
  distance numeric not null check (distance > 0 and distance < 1000000),
  fuel_used numeric not null check (fuel_used > 0 and fuel_used < 100000),
  notes text not null default '' check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  foreign key (car_id, user_id) references public.cars (id, user_id) on delete cascade
);
create index fuel_records_car_idx on public.fuel_records (car_id, created_at desc);
create index fuel_records_user_idx on public.fuel_records (user_id, created_at desc);

create table public.maintenance_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  car_id uuid not null,
  title text not null check (char_length(trim(title)) between 1 and 200),
  due_date date,
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (car_id, user_id) references public.cars (id, user_id) on delete cascade
);
create index maintenance_tasks_car_idx on public.maintenance_tasks (car_id, created_at desc);
create index maintenance_tasks_user_idx on public.maintenance_tasks (user_id);

create table public.vehicle_vitals (
  user_id uuid not null default auth.uid(),
  car_id uuid not null,
  vital_key text not null references public.maintenance_components (key),
  last_checked_date date not null,
  last_odometer_km numeric not null check (last_odometer_km >= 0),
  updated_at timestamptz not null default now(),
  primary key (car_id, vital_key),
  foreign key (car_id, user_id) references public.cars (id, user_id) on delete cascade
);

create function public.check_vital() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- One day of slack, because the server runs on UTC.
  if new.last_checked_date > current_date + 1 then
    raise exception 'Service date cannot be in the future.' using errcode = 'check_violation';
  end if;
  if new.last_odometer_km > (select c.odometer from public.cars c where c.id = new.car_id) then
    raise exception 'Service mileage cannot be above the current odometer. Update the odometer first.' using errcode = 'check_violation';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger vehicle_vitals_check before insert or update on public.vehicle_vitals
  for each row execute function public.check_vital();

-- Due calculation: whichever limit comes first. Always computed, never stored.
-- Driving habits do NOT change the result: the intended adjustments are unknown.
create view public.vehicle_vitals_status with (security_invoker = true) as
select d.*,
  case
    when d.remaining_km <= 0 or d.days_remaining <= 0 then 'overdue'
    when d.remaining_km <= d.due_soon_km or d.days_remaining <= d.due_soon_days then 'due_soon'
    else 'ok'
  end as status
from (
  select v.user_id, v.car_id, v.vital_key, c.label, c.tier, c.priority, c.why,
    c.interval_months, c.interval_km, c.due_soon_days, c.due_soon_km,
    v.last_checked_date, v.last_odometer_km,
    (v.last_checked_date + make_interval(months => c.interval_months))::date as next_due_date,
    v.last_odometer_km + c.interval_km as next_due_odometer_km,
    v.last_odometer_km + c.interval_km - car.odometer as remaining_km,
    (v.last_checked_date + make_interval(months => c.interval_months))::date - current_date as days_remaining
  from public.vehicle_vitals v
  join public.maintenance_components c on c.key = v.vital_key
  join public.cars car on car.id = v.car_id
  where not (car.fuel_type = any (c.excluded_fuel_types))
    and (c.required_transmission is null or c.required_transmission = car.transmission_type)
) d;

create view public.car_fuel_stats with (security_invoker = true) as
select car_id, count(*)::int as record_count, sum(distance) as total_distance, sum(fuel_used) as total_fuel,
  round(avg(distance), 1) as avg_distance_per_log
from public.fuel_records group by car_id;

-- Creates a vehicle and all its service records together, or neither.
-- p_history: {"engine_oil": {"lastCheckedDate": "2026-01-31", "lastOdometerKm": 42000}, ...}
create function public.create_vehicle(p_car jsonb, p_history jsonb default '{}') returns public.cars
language plpgsql security invoker set search_path = '' as $$
declare
  new_car public.cars;
begin
  insert into public.cars (make, model, year, nickname, plate, odometer, fuel_type, engine_type, transmission_type,
    avg_daily_distance, drive_environment, days_driven_per_week, heavy_traffic, heavy_loads, rough_dusty_roads)
  values (
    trim(p_car ->> 'make'), trim(p_car ->> 'model'), (p_car ->> 'year')::int,
    coalesce(nullif(trim(p_car ->> 'nickname'), ''), trim(p_car ->> 'make') || ' ' || trim(p_car ->> 'model')),
    p_car ->> 'plate', coalesce((p_car ->> 'odometer')::numeric, 0),
    coalesce(p_car ->> 'fuel_type', 'petrol'), coalesce(p_car ->> 'engine_type', ''),
    coalesce(p_car ->> 'transmission_type', 'automatic'), coalesce((p_car ->> 'avg_daily_distance')::numeric, 0),
    coalesce(p_car ->> 'drive_environment', 'mixed'), coalesce((p_car ->> 'days_driven_per_week')::int, 7),
    coalesce((p_car ->> 'heavy_traffic')::boolean, false), coalesce((p_car ->> 'heavy_loads')::boolean, false),
    coalesce((p_car ->> 'rough_dusty_roads')::boolean, false))
  returning * into new_car;

  insert into public.vehicle_vitals (car_id, vital_key, last_checked_date, last_odometer_km)
  select new_car.id, c.key,
    coalesce((h.entry ->> 'lastCheckedDate')::date, current_date),
    case when h.entry ->> 'lastCheckedDate' is null then new_car.odometer
      else coalesce((h.entry ->> 'lastOdometerKm')::numeric, new_car.odometer) end
  from public.maintenance_components c
  cross join lateral (select p_history -> c.key as entry) h;
  return new_car;
end $$;

-- Access --------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.maintenance_components enable row level security;
alter table public.cars enable row level security;
alter table public.fuel_records enable row level security;
alter table public.maintenance_tasks enable row level security;
alter table public.vehicle_vitals enable row level security;

create policy "read own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "read service rules" on public.maintenance_components for select to authenticated using (true);
create policy "own cars" on public.cars for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own fuel records" on public.fuel_records for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own tasks" on public.maintenance_tasks for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own vitals" on public.vehicle_vitals for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.profiles, public.maintenance_components, public.cars, public.fuel_records,
  public.maintenance_tasks, public.vehicle_vitals, public.vehicle_vitals_status, public.car_fuel_stats from anon, authenticated;
grant select on public.profiles, public.maintenance_components, public.vehicle_vitals_status, public.car_fuel_stats to authenticated;
grant update (display_name, notifications_opt_in) on public.profiles to authenticated;
grant select, insert, update, delete on public.cars, public.fuel_records, public.maintenance_tasks, public.vehicle_vitals to authenticated;
revoke execute on function public.create_vehicle(jsonb, jsonb) from public, anon;
grant execute on function public.create_vehicle(jsonb, jsonb) to authenticated;

commit;
