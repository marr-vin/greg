-- Security review, 2 January 2027. Tightens access and limits. No row is changed or deleted.

-- 1. Photos: only the owner can see or list their own. The bucket was public, so anyone could list every user's files.
-- The app doesn't upload photos yet, and there are none stored.
update storage.buckets set public = false where id = 'vehicle-images';
drop policy "Public view vehicle images" on storage.objects;
create policy "Users view vehicle images" on storage.objects for select to authenticated
  using (bucket_id = 'vehicle-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 2. Text limits. The app has its own, but anyone can call the API without the app.
alter table public.vehicles add constraint vehicles_text_check check (
  char_length(make) <= 80 and char_length(model) <= 80 and char_length("trim") <= 80 and char_length(engine) <= 80
  and char_length(nickname) <= 200 and char_length(plate) <= 40 and char_length(image_url) <= 1000) not valid;
alter table public.maintenance_history add constraint maintenance_history_text_check check (
  char_length(component) <= 60 and char_length(notes) <= 1000 and char_length(service_description) <= 1000
  and char_length(service_provider) <= 200 and char_length(receipt_url) <= 1000) not valid;
alter table public.vehicle_vitals add constraint vehicle_vitals_size_check check (
  char_length(last_checked_date) <= 100 and pg_column_size(extra_data) < 20000) not valid;
alter table public.driving_habits add constraint driving_habits_text_check check (char_length(heavy_traffic_freq) <= 40) not valid;
alter table public.tasks add constraint tasks_length_check check (char_length(title) <= 200) not valid;
alter table public.part_reports add constraint part_reports_size_check check (pg_column_size(signs) < 4000) not valid;
alter table public.vehicles validate constraint vehicles_text_check;
alter table public.maintenance_history validate constraint maintenance_history_text_check;
alter table public.vehicle_vitals validate constraint vehicle_vitals_size_check;
alter table public.driving_habits validate constraint driving_habits_text_check;
alter table public.tasks validate constraint tasks_length_check;
alter table public.part_reports validate constraint part_reports_size_check;

-- 3. Helper functions are for the database itself, not for visitors.
revoke execute on function public.check_vital(), public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.calculate_vital_status(integer, integer, integer, text, integer) from public, anon;
grant execute on function public.calculate_vital_status(integer, integer, integer, text, integer) to authenticated;

-- 4. Anything added later starts closed. Before, a new table was open to everyone until someone remembered to lock it.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges revoke execute on functions from public;
