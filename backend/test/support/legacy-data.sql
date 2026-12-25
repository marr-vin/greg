-- Invented data in the same shapes as the live project, including its three date formats.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000a', 'alice@example.test', '{"display_name":"Alice"}'),
  ('00000000-0000-4000-8000-00000000000b', 'bob@example.test', null);
insert into public.vehicles (id, user_id, year, make, model, odometer) values
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 2015, 'Toyota', 'Corolla', 90000);
update public.profiles set active_vehicle_id = '10000000-0000-4000-8000-000000000001' where display_name = 'Alice';
insert into public.vehicle_vitals (user_id, vehicle_id, component, last_checked_odometer, last_checked_date, extra_data) values
  ('00000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000001', 'engine_oil', 90000, '25/09/2026', '{"engineOilColorIndex":2}'),
  ('00000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000001', 'safety_airbags', 90000, '2026-09-06', '{}'),
  ('00000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000001', 'tires', 90000, 'July 2026', '{}'),
  ('00000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000001', 'coolant', 90000, 'unknown', '{}');
insert into public.tasks (user_id, vehicle_id, title) values
  ('00000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000001', 'Clean Battery Terminals');
insert into public.catalog_makes (name, ghana_market) values (convert_from('\x436974726fc383c2ab6e', 'UTF8'), true), ('Ford', false);
insert into public.catalog_models (make_id, model) select id, 'C3' from public.catalog_makes where ghana_market;
insert into public.emergency_guides (category, title, steps, hotlines) values
  ('hotlines', 'Hotlines', '[]', '[{"label":"Police","number":"191"},{"label":"Towing","number":"+233 50 123 4567"}]'),
  ('breakdown_protocol', 'Breakdown', '[{"step":4,"detail":"Call emergency assistance (+233 50 123 4567)."}]', '[]');
