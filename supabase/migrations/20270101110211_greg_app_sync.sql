-- Lets the mobile app keep its data in Supabase. Run after the greg_upgrade migration.
-- Adds tables and columns only. No existing row is deleted.

-- 1. Vehicles -----------------------------------------------------------------
-- Choices that only the app reads: driving habits, own intervals, shown parts, paint and shape.
alter table public.vehicles add column app_settings jsonb not null default '{}' check (jsonb_typeof(app_settings) = 'object' and pg_column_size(app_settings) < 20000);
-- Owners can correct a mistyped odometer when they edit a vehicle. The app's quick update still only goes up.
drop trigger check_vehicle_odometer on public.vehicles;
drop function public.check_odometer();

-- 2. Fuel ---------------------------------------------------------------------
alter table public.fuel_records add column filled_on date not null default current_date;

-- 3. Trips --------------------------------------------------------------------
create table public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  vehicle_id uuid not null,
  trip_date date not null,
  place text not null default '' check (char_length(place) <= 100),
  distance_km numeric(10,2) check (distance_km > 0),
  remind text not null default 'none' check (remind in ('day', 'before', 'none')),
  created_at timestamptz not null default now(),
  constraint trips_vehicle_owner_fkey foreign key (vehicle_id, user_id) references public.vehicles (id, user_id) on delete cascade
);

-- 4. What the owner reports about a part: the picture they picked and the signs they ticked --------
create table public.part_reports (
  vehicle_id uuid not null,
  component text not null references public.maintenance_components (key) on update cascade,
  user_id uuid not null default auth.uid(),
  picture text check (char_length(picture) <= 40),
  picture_date date,
  signs text[] not null default '{}' check (cardinality(signs) <= 30),
  signs_date date,
  updated_at timestamptz not null default now(),
  primary key (vehicle_id, component),
  constraint part_reports_vehicle_owner_fkey foreign key (vehicle_id, user_id) references public.vehicles (id, user_id) on delete cascade
);
create trigger set_part_reports_updated_at before update on public.part_reports for each row execute function public.set_updated_at();

create index idx_trips_vehicle on public.trips (vehicle_id, user_id);
create index idx_trips_user on public.trips (user_id);
create index idx_part_reports_user on public.part_reports (user_id);
create index idx_part_reports_component on public.part_reports (component);

-- 5. Access: signed-in users, own rows only --------------------------------------
alter table public.trips enable row level security;
alter table public.part_reports enable row level security;
create policy "Users manage own trips" on public.trips for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users manage own part reports" on public.part_reports for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.trips, public.part_reports from anon, authenticated;
grant select, insert, update, delete on public.trips, public.part_reports to authenticated;

-- Ticked items in the emergency checklists.
alter table public.profiles add column checklist jsonb not null default '{}' check (jsonb_typeof(checklist) = 'object' and pg_column_size(checklist) < 10000);
grant update (checklist) on public.profiles to authenticated;

-- 6. Parts, in step with the app ----------------------------------------------------
-- Intervals from the owners' research of 31 December 2026, counted from the earlier end of each range.
-- Still to be reviewed by a mechanic.
insert into public.maintenance_components (key, label, interval_months, interval_km, priority, tier, why, in_mobile_app)
values ('windshield', 'Windshield', 1, null, 25, null, 'A small chip can spread into a crack that blocks your view.', true);
update public.maintenance_components c set interval_months = n.months, interval_km = n.km
from (values ('engine_oil', 6, 5000), ('coolant', 36, 48000), ('battery', 36, null), ('timing_system', 60, 80000), ('air_filter', 12, 19000),
  ('tires', 60, null), ('fuel_system', null, 30000), ('spark_plugs', null, 48000), ('brake_pads', null, 40000), ('steering_suspension', 12, 19000),
  ('lights_bulbs', 1, null), ('wheel_alignment', 12, 10000), ('exhaust_emissions', 12, null), ('ac_system', 12, null)) as n (key, months, km)
where c.key = n.key;
update public.maintenance_components set in_mobile_app = true where key = 'brake_pads';
