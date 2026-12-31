-- Upgrades GREG's existing Supabase database (structure: supabase/live/schema.sql).
-- Runs as one transaction: if any step fails, nothing changes.
-- Keeps every existing table, column and row. See docs/backend-setup.md.
begin;

-- 1. Security ----------------------------------------------------------------
-- Users could set their own subscription_status to 'premium'. Now only the server can.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, notifications_opt_in, active_vehicle_id) on public.profiles to authenticated;

-- Signed-out visitors need the shared catalogue and guides only.
revoke all on public.vehicles, public.vehicle_vitals, public.maintenance_history, public.driving_habits, public.tasks from anon, authenticated;
grant select, insert, update, delete on public.vehicles, public.vehicle_vitals, public.maintenance_history, public.driving_habits, public.tasks to authenticated;
revoke all on public.catalog_makes, public.catalog_models, public.emergency_guides from anon, authenticated;
grant select on public.catalog_makes, public.catalog_models, public.emergency_guides to anon, authenticated;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, email)
  values (new.id, left(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 40), new.email)
  on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
alter function public.set_updated_at() set search_path = '';
alter function public.calculate_vital_status(integer, integer, integer, text, integer) set search_path = '';

-- Records must belong to the same user as their vehicle.
alter table public.vehicles add constraint vehicles_id_user_key unique (id, user_id);
alter table public.vehicle_vitals drop constraint vehicle_vitals_vehicle_id_fkey,
  add constraint vehicle_vitals_vehicle_owner_fkey foreign key (vehicle_id, user_id) references public.vehicles (id, user_id) on delete cascade;
alter table public.maintenance_history drop constraint maintenance_history_vehicle_id_fkey,
  add constraint maintenance_history_vehicle_owner_fkey foreign key (vehicle_id, user_id) references public.vehicles (id, user_id) on delete cascade;
alter table public.driving_habits drop constraint driving_habits_vehicle_id_fkey,
  add constraint driving_habits_vehicle_owner_fkey foreign key (vehicle_id, user_id) references public.vehicles (id, user_id) on delete cascade;
alter table public.tasks drop constraint tasks_vehicle_id_fkey,
  add constraint tasks_vehicle_owner_fkey foreign key (vehicle_id, user_id) references public.vehicles (id, user_id) on delete cascade;
alter table public.profiles drop constraint profiles_active_vehicle_fk,
  add constraint profiles_active_vehicle_owner_fkey foreign key (active_vehicle_id, id) references public.vehicles (id, user_id)
    on delete set null (active_vehicle_id) deferrable initially deferred;

-- The app no longer has to send user_id.
alter table public.vehicles alter column user_id set default auth.uid();
alter table public.vehicle_vitals alter column user_id set default auth.uid();
alter table public.maintenance_history alter column user_id set default auth.uid();
alter table public.driving_habits alter column user_id set default auth.uid();
alter table public.tasks alter column user_id set default auth.uid();

-- 2. Validation --------------------------------------------------------------
alter table public.profiles add constraint profiles_name_length check (char_length(display_name) <= 40);
alter table public.vehicles
  add constraint vehicles_year_check check (year between 1886 and 2100),
  add constraint vehicles_odometer_check check (odometer between 0 and 10000000),
  add constraint vehicles_name_check check (trim(make) <> '' and trim(model) <> ''),
  add constraint vehicles_fuel_check check (fuel_type in ('Petrol', 'Diesel', 'Hybrid', 'Electric')),
  add constraint vehicles_transmission_check check (transmission in ('Automatic', 'Manual'));
alter table public.driving_habits
  add constraint driving_habits_km_check check (avg_daily_km >= 0),
  add constraint driving_habits_days_check check (days_driven_per_week between 1 and 7);
alter table public.tasks add constraint tasks_title_check check (char_length(trim(title)) between 1 and 200);
alter table public.maintenance_history
  add constraint maintenance_history_values_check check (coalesce(cost, 0) >= 0 and coalesce(odometer_at_service, 0) >= 0);

create function public.check_odometer() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.odometer < old.odometer then
    raise exception 'Odometer cannot go below the current reading (% km).', old.odometer using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger check_vehicle_odometer before update of odometer on public.vehicles
  for each row execute function public.check_odometer();

-- 3. Service dates -----------------------------------------------------------
-- last_checked_date is text in mixed formats. last_checked_on is a real date.
-- The old column is kept untouched, but the new app should not use it.
alter table public.vehicle_vitals add column last_checked_on date;
comment on column public.vehicle_vitals.last_checked_date is 'Old free-text date. Use last_checked_on.';

update public.vehicle_vitals set last_checked_on = case
  when last_checked_date ~ '^\d{4}-\d{2}-\d{2}$' then to_date(last_checked_date, 'YYYY-MM-DD')
  when last_checked_date ~ '^\d{2}/\d{2}/\d{4}$' then to_date(last_checked_date, 'DD/MM/YYYY') -- confirmed against created_at
  when last_checked_date ~* '^(january|february|march|april|may|june|july|august|september|october|november|december) \d{4}$'
    then to_date('01 ' || last_checked_date, 'DD FMMonth YYYY')
end;

create function public.check_vital() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.last_checked_on > current_date + 1 then -- one day of slack: the server runs on UTC
    raise exception 'Service date cannot be in the future.' using errcode = 'check_violation';
  end if;
  if new.last_checked_odometer > (select v.odometer from public.vehicles v where v.id = new.vehicle_id) then
    raise exception 'Service mileage cannot be above the current odometer. Update the odometer first.' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger check_vehicle_vital before insert or update on public.vehicle_vitals
  for each row execute function public.check_vital();

-- 4. Components and due status -------------------------------------------------
create table public.maintenance_components (
  key text primary key,
  label text not null,
  interval_months integer check (interval_months > 0),
  interval_km integer check (interval_km > 0),
  priority integer not null unique,
  tier text check (tier in ('critical', 'high', 'routine')),
  why text,
  web_key text,             -- where the interval came from; null = the mobile interval is lost
  in_mobile_app boolean not null,
  excluded_fuel_types text[] not null default '{}',
  required_transmission text
);
alter table public.maintenance_components enable row level security;
create policy "Public read components" on public.maintenance_components for select using (true);
revoke all on public.maintenance_components from anon, authenticated;
grant select on public.maintenance_components to anon, authenticated;

insert into public.maintenance_components
  (key, label, interval_months, interval_km, priority, tier, why, web_key, in_mobile_app, excluded_fuel_types, required_transmission)
values
  ('engine_oil', 'Engine Oil', 6, 10000, 1, 'critical', 'Lubricates the engine; overdue oil risks serious engine damage.', 'engine_oil', true, '{Electric}', null),
  ('brake_fluid', 'Brake Fluid', 24, 40000, 2, 'critical', 'Stopping safety — moisture and wear reduce brake performance.', 'brake_fluid', true, '{}', null),
  ('brake_pads', 'Brake Pads', 12, 20000, 3, 'critical', 'Essential stopping power. Worn pads compromise safety.', 'brake_pads', false, '{}', null),
  ('brake_rotors', 'Brake Rotors', 24, 50000, 4, 'critical', 'Worn rotors extend stopping distance and stress brake pads.', 'brake_rotors', false, '{}', null),
  ('coolant', 'Coolant / Radiator Fluid', 24, 50000, 5, 'critical', 'Prevents overheating and protects the engine from heat damage.', 'coolant', true, '{}', null),
  ('battery', 'Battery', 36, 60000, 6, 'critical', 'Reliable starts and stable electrical systems.', 'battery', true, '{}', null),
  ('safety_airbags', 'Safety & Airbags', null, null, 7, null, null, null, true, '{}', null),
  ('steering_suspension', 'Steering & Suspension', null, null, 8, null, null, null, true, '{}', null),
  ('timing_system', 'Timing Belt / Chain', 60, 100000, 9, 'high', 'Failure can destroy the engine on interference engines.', 'timing_belt', true, '{Electric}', null),
  ('transmission_fluid', 'Transmission Fluid', 36, 60000, 10, 'high', 'Protects gears and clutch packs in automatic/manual transmissions.', 'transmission_fluid', true, '{}', null),
  ('air_filter', 'Air Filter', 12, 20000, 11, 'high', 'Clean air improves performance, fuel economy, and engine life.', 'air_filter', true, '{Electric}', null),
  ('tires', 'Tires', 24, 20000, 12, 'high', 'Ensures proper traction, road grip, and even tread wear.', 'tires', true, '{}', null),
  ('fuel_system', 'Fuel System', 18, 30000, 13, 'high', 'Blocks contaminants that can clog injectors and hurt performance.', 'fuel_filter', true, '{Electric}', null),
  ('spark_plugs', 'Spark Plugs', 36, 60000, 14, 'high', 'Worn plugs cause misfires, poor economy, and hard starts.', 'spark_plugs', true, '{Electric,Diesel}', null),
  ('lights_bulbs', 'Lights & Bulbs', null, null, 15, null, null, null, true, '{}', null),
  ('wheel_alignment', 'Wheel Alignment', null, null, 16, null, null, null, true, '{}', null),
  ('alternator_starter', 'Alternator & Starter', null, null, 17, null, null, null, true, '{Electric}', null),
  ('exhaust_emissions', 'Exhaust & Emissions', null, null, 18, null, null, null, true, '{Electric}', null),
  ('cabin_air_filter', 'Cabin Air Filter', 12, 15000, 19, 'routine', 'Filters dust, pollen, and pollutants from entering the cabin HVAC system.', 'cabin_air_filter', false, '{}', null),
  ('power_steering_fluid', 'Power Steering Fluid', 24, 50000, 20, 'routine', 'Maintains smooth, predictable steering assist.', 'power_steering_fluid', false, '{}', null),
  ('clutch_fluid', 'Clutch Fluid', 24, 50000, 21, 'routine', 'Important on manual cars for clutch feel and wear (if equipped).', 'clutch_fluid', false, '{}', 'Manual'),
  ('windshield_washer_fluid', 'Windshield Washer Fluid', 3, 5000, 22, 'routine', 'Visibility in rain and dust — refill often, low mechanical risk.', 'windshield_washer_fluid', false, '{}', null),
  ('windshield_wipers', 'Windshield Wipers', 12, 15000, 23, 'routine', 'Clear windshield in rain; replace when streaking.', 'wiper_blades', true, '{}', null),
  ('ac_system', 'AC System', null, null, 24, null, null, null, true, '{}', null);

alter table public.vehicle_vitals add constraint vehicle_vitals_component_fkey
  foreign key (component) references public.maintenance_components (key);

-- Thresholds are the original ones from calculate_vital_status (500 km, 1,500 km, 7 days).
-- Fixed: the worse of the distance and date results wins, so an overdue date is never hidden.
create view public.vehicle_vitals_status with (security_invoker = true) as
select d.*,
  case
    when d.km_remaining < 0 or d.days_remaining < 0 then 'Overdue'
    when d.km_remaining < 500 then 'Due'
    when d.km_remaining < 1500 or d.days_remaining < 7 then 'Due Soon'
    when d.km_remaining is null and d.days_remaining is null then 'No Schedule'
    else 'Good'
  end as status
from (
  select vv.id, vv.user_id, vv.vehicle_id, vv.component, c.label, c.tier, c.priority, c.why,
    c.interval_months, c.interval_km, vv.last_checked_on, vv.last_checked_odometer, vv.extra_data, vv.updated_at,
    (vv.last_checked_on + make_interval(months => c.interval_months))::date as next_due_date,
    vv.last_checked_odometer + c.interval_km as next_due_odometer,
    vv.last_checked_odometer + c.interval_km - v.odometer as km_remaining,
    (vv.last_checked_on + make_interval(months => c.interval_months))::date - current_date as days_remaining
  from public.vehicle_vitals vv
  join public.maintenance_components c on c.key = vv.component
  join public.vehicles v on v.id = vv.vehicle_id
  where not (v.fuel_type = any (c.excluded_fuel_types))
    and (c.required_transmission is null or c.required_transmission = v.transmission)
) d;
revoke all on public.vehicle_vitals_status from anon, authenticated;
grant select on public.vehicle_vitals_status to authenticated;

-- 5. Fuel (the original database had no fuel table) ----------------------------
create table public.fuel_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  vehicle_id uuid not null,
  distance_km numeric(10,2) not null check (distance_km > 0),
  fuel_litres numeric(10,2) not null check (fuel_litres > 0),
  notes text not null default '' check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  constraint fuel_records_vehicle_owner_fkey foreign key (vehicle_id, user_id) references public.vehicles (id, user_id) on delete cascade
);
create index idx_fuel_records_vehicle on public.fuel_records (vehicle_id, created_at desc);
create index idx_fuel_records_user on public.fuel_records (user_id, created_at desc);
alter table public.fuel_records enable row level security;
create policy "Users manage own fuel records" on public.fuel_records for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.fuel_records from anon, authenticated;
grant select, insert, update, delete on public.fuel_records to authenticated;

create view public.vehicle_fuel_stats with (security_invoker = true) as
select vehicle_id, count(*)::int as record_count, sum(distance_km) as total_distance, sum(fuel_litres) as total_fuel,
  round(avg(distance_km), 1) as avg_distance_per_log
from public.fuel_records group by vehicle_id;
revoke all on public.vehicle_fuel_stats from anon, authenticated;
grant select on public.vehicle_fuel_stats to authenticated;

-- 6. Multi-step actions that must fully succeed or fully fail -------------------
-- p_history: {"engine_oil": {"date": "2026-01-31", "odometer": 42000, "extra_data": {}}, ...}
create function public.create_vehicle(p_vehicle jsonb, p_habits jsonb default '{}', p_history jsonb default '{}')
returns public.vehicles language plpgsql security invoker set search_path = '' as $$
declare
  new_vehicle public.vehicles;
begin
  insert into public.vehicles (year, make, model, "trim", engine, fuel_type, transmission, nickname, plate, odometer, image_url)
  values ((p_vehicle ->> 'year')::int, trim(p_vehicle ->> 'make'), trim(p_vehicle ->> 'model'), p_vehicle ->> 'trim', p_vehicle ->> 'engine',
    coalesce(p_vehicle ->> 'fuel_type', 'Petrol'), coalesce(p_vehicle ->> 'transmission', 'Automatic'),
    coalesce(nullif(trim(p_vehicle ->> 'nickname'), ''), trim(p_vehicle ->> 'make') || ' ' || trim(p_vehicle ->> 'model')),
    p_vehicle ->> 'plate', coalesce((p_vehicle ->> 'odometer')::int, 0), p_vehicle ->> 'image_url')
  returning * into new_vehicle;

  insert into public.driving_habits (vehicle_id, avg_daily_km, days_driven_per_week, driving_type, heavy_traffic_freq, rough_road_usage, heavy_load_usage)
  values (new_vehicle.id, coalesce((p_habits ->> 'avg_daily_km')::numeric, 50), coalesce((p_habits ->> 'days_driven_per_week')::int, 6),
    coalesce(p_habits ->> 'driving_type', 'mixed'), coalesce(p_habits ->> 'heavy_traffic_freq', 'sometimes'),
    coalesce((p_habits ->> 'rough_road_usage')::boolean, false), coalesce((p_habits ->> 'heavy_load_usage')::boolean, false));

  insert into public.vehicle_vitals (vehicle_id, component, last_checked_on, last_checked_odometer, extra_data)
  select new_vehicle.id, c.key, coalesce((h.entry ->> 'date')::date, current_date),
    case when h.entry ->> 'date' is null then new_vehicle.odometer else coalesce((h.entry ->> 'odometer')::int, new_vehicle.odometer) end,
    coalesce(h.entry -> 'extra_data', '{}'::jsonb)
  from public.maintenance_components c cross join lateral (select p_history -> c.key as entry) h;

  update public.profiles set active_vehicle_id = new_vehicle.id where id = auth.uid();
  return new_vehicle;
end $$;

-- Adds a service to the history and, if it is the latest one, resets that component's countdown.
create function public.log_service(p_vehicle_id uuid, p_component text, p_service_date date, p_odometer integer, p_details jsonb default '{}')
returns public.maintenance_history language plpgsql security invoker set search_path = '' as $$
declare
  entry public.maintenance_history;
  rule public.maintenance_components;
begin
  if p_service_date is null or p_odometer is null then
    raise exception 'Enter the service date and odometer reading.' using errcode = 'check_violation';
  end if;
  if p_service_date > current_date + 1 then
    raise exception 'Service date cannot be in the future.' using errcode = 'check_violation';
  end if;
  if p_odometer > (select v.odometer from public.vehicles v where v.id = p_vehicle_id) then
    raise exception 'Service mileage cannot be above the current odometer. Update the odometer first.' using errcode = 'check_violation';
  end if;
  select * into rule from public.maintenance_components where key = p_component;
  if not found then
    raise exception 'Unknown component: %', p_component using errcode = 'check_violation';
  end if;

  insert into public.maintenance_history (vehicle_id, component, service_date, odometer_at_service, service_description, cost,
    service_provider, notes, receipt_url, next_service_date, next_service_odometer)
  values (p_vehicle_id, p_component, p_service_date, p_odometer, p_details ->> 'service_description', (p_details ->> 'cost')::numeric,
    p_details ->> 'service_provider', p_details ->> 'notes', p_details ->> 'receipt_url',
    (p_service_date + make_interval(months => rule.interval_months))::date, p_odometer + rule.interval_km)
  returning * into entry;

  insert into public.vehicle_vitals as vv (vehicle_id, component, last_checked_on, last_checked_odometer)
  values (p_vehicle_id, p_component, p_service_date, p_odometer)
  on conflict (vehicle_id, component) do update
    set last_checked_on = excluded.last_checked_on, last_checked_odometer = excluded.last_checked_odometer
    where vv.last_checked_on is null or excluded.last_checked_on >= vv.last_checked_on;
  return entry;
end $$;
revoke execute on function public.create_vehicle(jsonb, jsonb, jsonb), public.log_service(uuid, text, date, integer, jsonb) from public, anon;
grant execute on function public.create_vehicle(jsonb, jsonb, jsonb), public.log_service(uuid, text, date, integer, jsonb) to authenticated;

-- Existing vehicles also get rows for the components added from the web app.
-- They start from today at the current odometer, as the web app did.
insert into public.vehicle_vitals (user_id, vehicle_id, component, last_checked_on, last_checked_odometer)
select v.user_id, v.id, c.key, current_date, v.odometer
from public.vehicles v cross join public.maintenance_components c
on conflict (vehicle_id, component) do nothing;

-- 7. Content fixes -------------------------------------------------------------
update public.catalog_makes set name = 'Citroën' where convert_to(name, 'UTF8') = '\x436974726fc383c2ab6e';
-- +233 50 123 4567 is a placeholder. Removed until there is a real, verified number.
update public.emergency_guides set
  hotlines = (select coalesce(jsonb_agg(h), '[]') from jsonb_array_elements(hotlines) h where h ->> 'number' <> '+233 50 123 4567'),
  steps = replace(steps::text, ' (+233 50 123 4567)', '')::jsonb
where hotlines::text like '%+233 50 123 4567%' or steps::text like '%+233 50 123 4567%';

commit;
