-- Structure of GREG's live Supabase database, exported read-only on 25 December 2026.
-- This is the ORIGINAL mobile backend. It is a record, not a migration: do not run it on the live project.
-- No user data is included.

create extension if not exists "uuid-ossp" with schema extensions;
set search_path = public, extensions;

-- Tables
create table public.profiles (
  id uuid not null,
  display_name text not null default ''::text,
  email text,
  subscription_status text not null default 'free'::text,
  notifications_opt_in boolean not null default true,
  active_vehicle_id uuid,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

create table public.vehicles (
  id uuid not null default uuid_generate_v4(),
  user_id uuid not null,
  year integer not null,
  make text not null,
  model text not null,
  "trim" text,
  engine text,
  fuel_type text not null default 'Petrol'::text,
  transmission text not null default 'Automatic'::text,
  nickname text,
  plate text,
  odometer integer not null default 0,
  image_url text,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

create table public.vehicle_vitals (
  id uuid not null default uuid_generate_v4(),
  vehicle_id uuid not null,
  user_id uuid not null,
  component text not null,
  last_checked_odometer integer not null default 0,
  last_checked_date text,
  extra_data jsonb default '{}'::jsonb,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

create table public.maintenance_history (
  id uuid not null default uuid_generate_v4(),
  vehicle_id uuid not null,
  user_id uuid not null,
  component text not null,
  service_description text,
  service_date date not null default CURRENT_DATE,
  odometer_at_service integer,
  cost numeric(10,2),
  service_provider text,
  notes text,
  receipt_url text,
  next_service_date date,
  next_service_odometer integer,
  created_at timestamp with time zone not null default now()
);

create table public.driving_habits (
  id uuid not null default uuid_generate_v4(),
  user_id uuid not null,
  vehicle_id uuid not null,
  avg_daily_km numeric(8,2) not null default 50,
  days_driven_per_week integer not null default 6,
  driving_type text not null default 'mixed'::text,
  heavy_traffic_freq text not null default 'sometimes'::text,
  rough_road_usage boolean not null default false,
  heavy_load_usage boolean not null default false,
  updated_at timestamp with time zone not null default now()
);

create table public.tasks (
  id uuid not null default uuid_generate_v4(),
  vehicle_id uuid not null,
  user_id uuid not null,
  title text not null,
  completed boolean not null default false,
  due_date date,
  created_at timestamp with time zone not null default now()
);

create table public.catalog_makes (
  id uuid not null default uuid_generate_v4(),
  name text not null,
  country_of_origin text,
  ghana_market boolean not null default false,
  created_at timestamp with time zone not null default now()
);

create table public.catalog_models (
  id uuid not null default uuid_generate_v4(),
  make_id uuid not null,
  model text not null,
  year_from integer,
  year_to integer,
  default_fuel_type text not null default 'Petrol'::text,
  default_transmission text not null default 'Automatic'::text,
  default_engine text,
  ghana_tier integer not null default 3,
  created_at timestamp with time zone not null default now()
);

create table public.emergency_guides (
  id uuid not null default uuid_generate_v4(),
  category text not null,
  title text not null,
  description text,
  steps jsonb default '[]'::jsonb,
  hotlines jsonb default '[]'::jsonb,
  region text default 'Ghana'::text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamp with time zone not null default now()
);

-- Constraints
alter table public.catalog_makes add constraint catalog_makes_pkey PRIMARY KEY (id);
alter table public.catalog_models add constraint catalog_models_pkey PRIMARY KEY (id);
alter table public.driving_habits add constraint driving_habits_pkey PRIMARY KEY (id);
alter table public.emergency_guides add constraint emergency_guides_pkey PRIMARY KEY (id);
alter table public.maintenance_history add constraint maintenance_history_pkey PRIMARY KEY (id);
alter table public.profiles add constraint profiles_pkey PRIMARY KEY (id);
alter table public.tasks add constraint tasks_pkey PRIMARY KEY (id);
alter table public.vehicle_vitals add constraint vehicle_vitals_pkey PRIMARY KEY (id);
alter table public.vehicles add constraint vehicles_pkey PRIMARY KEY (id);
alter table public.catalog_makes add constraint catalog_makes_name_key UNIQUE (name);
alter table public.catalog_models add constraint catalog_models_make_id_model_key UNIQUE (make_id, model);
alter table public.driving_habits add constraint driving_habits_user_id_vehicle_id_key UNIQUE (user_id, vehicle_id);
alter table public.vehicle_vitals add constraint vehicle_vitals_vehicle_id_component_key UNIQUE (vehicle_id, component);
alter table public.catalog_models add constraint catalog_models_ghana_tier_check CHECK ((ghana_tier = ANY (ARRAY[1, 2, 3])));
alter table public.driving_habits add constraint driving_habits_driving_type_check CHECK ((driving_type = ANY (ARRAY['city'::text, 'highway'::text, 'mixed'::text])));
alter table public.profiles add constraint profiles_subscription_status_check CHECK ((subscription_status = ANY (ARRAY['free'::text, 'premium'::text])));
alter table public.catalog_models add constraint catalog_models_make_id_fkey FOREIGN KEY (make_id) REFERENCES catalog_makes(id) ON DELETE CASCADE;
alter table public.driving_habits add constraint driving_habits_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.driving_habits add constraint driving_habits_vehicle_id_fkey FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE;
alter table public.maintenance_history add constraint maintenance_history_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.maintenance_history add constraint maintenance_history_vehicle_id_fkey FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE;
alter table public.profiles add constraint profiles_active_vehicle_fk FOREIGN KEY (active_vehicle_id) REFERENCES vehicles(id) ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED;
alter table public.profiles add constraint profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.tasks add constraint tasks_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.tasks add constraint tasks_vehicle_id_fkey FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE;
alter table public.vehicle_vitals add constraint vehicle_vitals_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.vehicle_vitals add constraint vehicle_vitals_vehicle_id_fkey FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE;
alter table public.vehicles add constraint vehicles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- Indexes
CREATE INDEX idx_catalog_models_make_id ON public.catalog_models USING btree (make_id);
CREATE INDEX idx_driving_habits_user_id ON public.driving_habits USING btree (user_id);
CREATE INDEX idx_maintenance_history_user_id ON public.maintenance_history USING btree (user_id);
CREATE INDEX idx_maintenance_history_vehicle_id ON public.maintenance_history USING btree (vehicle_id);
CREATE INDEX idx_tasks_user_id ON public.tasks USING btree (user_id);
CREATE INDEX idx_tasks_vehicle_id ON public.tasks USING btree (vehicle_id);
CREATE INDEX idx_vehicle_vitals_user_id ON public.vehicle_vitals USING btree (user_id);
CREATE INDEX idx_vehicle_vitals_vehicle_id ON public.vehicle_vitals USING btree (vehicle_id);
CREATE INDEX idx_vehicles_user_id ON public.vehicles USING btree (user_id);

-- Functions
CREATE OR REPLACE FUNCTION public.calculate_vital_status(p_last_odo integer, p_current_odo integer, p_interval_km integer, p_last_date text DEFAULT NULL::text, p_interval_days integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
DECLARE
  v_km_since      INTEGER;
  v_km_remaining  INTEGER;
  v_status        TEXT;
  v_days_since    INTEGER;
  v_days_left     INTEGER;
BEGIN
  v_km_since     := p_current_odo - p_last_odo;
  v_km_remaining := p_interval_km - v_km_since;
  IF p_last_date IS NOT NULL AND p_interval_days IS NOT NULL THEN
    v_days_since := (CURRENT_DATE - p_last_date::DATE);
    v_days_left  := p_interval_days - v_days_since;
  END IF;
  IF v_km_remaining < 0 THEN v_status := 'Overdue';
  ELSIF v_km_remaining < 500 THEN v_status := 'Due';
  ELSIF v_km_remaining < 1500 THEN v_status := 'Due Soon';
  ELSE v_status := 'Good'; END IF;
  IF p_interval_days IS NOT NULL AND v_days_left IS NOT NULL THEN
    IF v_days_left < 0 AND v_status = 'Good' THEN v_status := 'Overdue';
    ELSIF v_days_left < 7 AND v_status = 'Good' THEN v_status := 'Due Soon'; END IF;
  END IF;
  RETURN jsonb_build_object(
    'status', v_status,
    'km_since_last', v_km_since,
    'km_remaining', v_km_remaining,
    'days_since_last', v_days_since,
    'est_days_remaining', v_days_left
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  INSERT INTO public.profiles (id, display_name, email)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name',''), NEW.email)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$function$;

-- Triggers
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();
CREATE TRIGGER set_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_vehicle_vitals_updated_at BEFORE UPDATE ON public.vehicle_vitals FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_vehicles_updated_at BEFORE UPDATE ON public.vehicles FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Row-level security
alter table public.catalog_makes enable row level security;
alter table public.catalog_models enable row level security;
alter table public.driving_habits enable row level security;
alter table public.emergency_guides enable row level security;
alter table public.maintenance_history enable row level security;
alter table public.profiles enable row level security;
alter table public.tasks enable row level security;
alter table public.vehicle_vitals enable row level security;
alter table public.vehicles enable row level security;

-- Access policies
create policy "Public read catalog makes" on public.catalog_makes for select to public using (true);
create policy "Public read catalog models" on public.catalog_models for select to public using (true);
create policy "Public read emergency guides" on public.emergency_guides for select to public using (true);
create policy "Users delete own habits" on public.driving_habits for delete to public using ((auth.uid() = user_id));
create policy "Users delete own history" on public.maintenance_history for delete to public using ((auth.uid() = user_id));
create policy "Users delete own tasks" on public.tasks for delete to public using ((auth.uid() = user_id));
create policy "Users delete own vehicles" on public.vehicles for delete to public using ((auth.uid() = user_id));
create policy "Users delete own vitals" on public.vehicle_vitals for delete to public using ((auth.uid() = user_id));
create policy "Users insert own habits" on public.driving_habits for insert to public with check ((auth.uid() = user_id));
create policy "Users insert own history" on public.maintenance_history for insert to public with check ((auth.uid() = user_id));
create policy "Users insert own profile" on public.profiles for insert to public with check ((auth.uid() = id));
create policy "Users insert own tasks" on public.tasks for insert to public with check ((auth.uid() = user_id));
create policy "Users insert own vehicles" on public.vehicles for insert to public with check ((auth.uid() = user_id));
create policy "Users insert own vitals" on public.vehicle_vitals for insert to public with check ((auth.uid() = user_id));
create policy "Users read own habits" on public.driving_habits for select to public using ((auth.uid() = user_id));
create policy "Users read own history" on public.maintenance_history for select to public using ((auth.uid() = user_id));
create policy "Users read own profile" on public.profiles for select to public using ((auth.uid() = id));
create policy "Users read own tasks" on public.tasks for select to public using ((auth.uid() = user_id));
create policy "Users read own vehicles" on public.vehicles for select to public using ((auth.uid() = user_id));
create policy "Users read own vitals" on public.vehicle_vitals for select to public using ((auth.uid() = user_id));
create policy "Users update own habits" on public.driving_habits for update to public using ((auth.uid() = user_id));
create policy "Users update own history" on public.maintenance_history for update to public using ((auth.uid() = user_id));
create policy "Users update own profile" on public.profiles for update to public using ((auth.uid() = id));
create policy "Users update own tasks" on public.tasks for update to public using ((auth.uid() = user_id));
create policy "Users update own vehicles" on public.vehicles for update to public using ((auth.uid() = user_id));
create policy "Users update own vitals" on public.vehicle_vitals for update to public using ((auth.uid() = user_id));

-- Storage buckets
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('maintenance-receipts', 'maintenance-receipts', 'f', '10485760', '{image/jpeg,image/png,image/webp,application/pdf}');
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('vehicle-images', 'vehicle-images', 't', '5242880', '{image/jpeg,image/png,image/webp,image/heic}');

-- Storage policies
create policy "Public view vehicle images" on storage.objects for select to public using ((bucket_id = 'vehicle-images'::text));
create policy "Users delete receipts" on storage.objects for delete to authenticated using (((bucket_id = 'maintenance-receipts'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
create policy "Users delete vehicle images" on storage.objects for delete to authenticated using (((bucket_id = 'vehicle-images'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
create policy "Users upload receipts" on storage.objects for insert to authenticated with check (((bucket_id = 'maintenance-receipts'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
create policy "Users upload vehicle images" on storage.objects for insert to authenticated with check (((bucket_id = 'vehicle-images'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
create policy "Users view receipts" on storage.objects for select to authenticated using (((bucket_id = 'maintenance-receipts'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
