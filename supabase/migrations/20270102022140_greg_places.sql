-- Fuel stations and garages in Ghana, kept in our own database and refreshed from OpenStreetMap every week.
-- Before, each phone asked free public servers, which block addresses that ask too often. Phones on one mobile
-- network share an address, so a few people could block everyone.
-- Data (c) OpenStreetMap contributors, ODbL. The map shows the credit.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table public.places (
  id text primary key,                 -- OpenStreetMap's own, such as node/123. Our own additions start with greg/
  kind text not null check (kind in ('mechanic', 'fuel')),
  name text not null check (char_length(name) between 1 and 120),
  street text check (char_length(street) <= 120),
  town text check (char_length(town) <= 80),
  phone text check (char_length(phone) <= 60),
  hours text check (char_length(hours) <= 200),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  hidden boolean not null default false, -- set true to take a wrong or closed place off the map for good
  updated_at timestamptz not null default now()
);
create index idx_places_kind on public.places (kind);
alter table public.places enable row level security;
create policy "Public read places" on public.places for select to anon, authenticated using (not hidden);
revoke all on public.places from anon, authenticated;
grant select on public.places to anon, authenticated;

-- The nearest of each kind, so garages are never crowded out by the many fuel stations.
create function public.places_near(p_lat double precision, p_lng double precision, p_km double precision default 50, p_each integer default 60)
returns table (id text, kind text, name text, street text, town text, phone text, hours text, lat double precision, lng double precision, km double precision)
language sql stable security invoker set search_path = '' as $$
  select r.id, r.kind, r.name, r.street, r.town, r.phone, r.hours, r.lat, r.lng, r.km from (
    select p.*, d.km, row_number() over (partition by p.kind order by d.km) as n
    from public.places p
    cross join lateral (select 12742 * asin(least(1, sqrt(power(sin(radians(p.lat - p_lat) / 2), 2) + cos(radians(p_lat)) * cos(radians(p.lat)) * power(sin(radians(p.lng - p_lng) / 2), 2)))) as km) d
    where d.km <= least(p_km, 200)
  ) r where r.n <= least(greatest(p_each, 1), 100) order by r.km
$$;
revoke execute on function public.places_near(double precision, double precision, double precision, integer) from public;
grant execute on function public.places_near(double precision, double precision, double precision, integer) to anon, authenticated;

-- The weekly refresh. In its own schema, which the API doesn't serve.
create schema if not exists greg_private;
revoke all on schema greg_private from public, anon, authenticated;
create table greg_private.places_requests (id bigint primary key, asked_at timestamptz not null default now(), result text);

create function greg_private.ask_for_places() returns bigint language plpgsql set search_path = '' as $$
declare r bigint;
begin
  select net.http_get(
    url := 'https://ovp.dresel.systems/api-af/interpreter',
    params := jsonb_build_object('data', '[out:json][timeout:90];area["ISO3166-1"="GH"][admin_level=2]->.g;(nwr[amenity=fuel](area.g);nwr[shop~"^(car_repair|tyres)$"](area.g);nwr["service:vehicle:car_repair"=yes](area.g););out center tags;'),
    headers := jsonb_build_object('User-Agent', 'GREG/1.0 (car-care app; weekly refresh; +https://github.com/marr-vin/greg)', 'Accept', 'application/json'),
    timeout_milliseconds := 120000) into r;
  insert into greg_private.places_requests (id) values (r);
  return r;
end $$;

-- Reads the answer. Anything that looks wrong leaves the old list as it is.
create function greg_private.save_places() returns text language plpgsql set search_path = '' as $$
declare r record; body jsonb; total integer; said text;
begin
  select q.id, h.status_code, h.content, h.error_msg into r
  from greg_private.places_requests q join net._http_response h on h.id = q.id
  where q.result is null order by q.asked_at desc limit 1;
  if not found then return 'no answer yet'; end if;
  begin
    body := r.content::jsonb;
  exception when others then body := null; end;
  if r.status_code is distinct from 200 or body is null or jsonb_typeof(body -> 'elements') is distinct from 'array' then
    said := 'refused: ' || coalesce(r.status_code::text, left(r.error_msg, 200), 'not readable');
  else
    create temp table new_places on commit drop as
    select distinct on (x.id) x.* from (
      select (e ->> 'type') || '/' || (e ->> 'id') as id,
        case when t ->> 'amenity' = 'fuel' then 'fuel' else 'mechanic' end as kind,
        left(coalesce(nullif(trim(t ->> 'name'), ''), nullif(trim(t ->> 'brand'), ''), nullif(trim(t ->> 'operator'), ''),
          case when t ->> 'amenity' = 'fuel' then 'Fuel station' when t ->> 'shop' = 'tyres' then 'Tyre shop' else 'Car repair' end), 120) as name,
        left(nullif(trim(t ->> 'addr:street'), ''), 120) as street,
        left(nullif(trim(coalesce(t ->> 'addr:city', t ->> 'addr:suburb')), ''), 80) as town,
        left(nullif(trim(split_part(coalesce(t ->> 'phone', t ->> 'contact:phone', t ->> 'contact:mobile'), ';', 1)), ''), 60) as phone,
        left(nullif(trim(t ->> 'opening_hours'), ''), 200) as hours,
        coalesce(e ->> 'lat', e -> 'center' ->> 'lat')::double precision as lat,
        coalesce(e ->> 'lon', e -> 'center' ->> 'lon')::double precision as lng
      from jsonb_array_elements(body -> 'elements') e cross join lateral (select coalesce(e -> 'tags', '{}'::jsonb) as t) g
    ) x where x.lat is not null and x.lng is not null;
    select count(*) into total from new_places;
    -- Half of what we have, or fewer, means their server had a problem, not that Ghana lost its fuel stations.
    if total < greatest(500, (select count(*) / 2 from public.places where id not like 'greg/%')) then
      said := 'refused: only ' || total || ' places';
    else
      insert into public.places (id, kind, name, street, town, phone, hours, lat, lng)
      select n.id, n.kind, n.name, n.street, n.town, n.phone, n.hours, n.lat, n.lng from new_places n
      on conflict (id) do update set kind = excluded.kind, name = excluded.name, street = excluded.street, town = excluded.town, phone = excluded.phone,
        hours = excluded.hours, lat = excluded.lat, lng = excluded.lng, updated_at = now();
      delete from public.places p where p.id not like 'greg/%' and not p.hidden and not exists (select 1 from new_places n where n.id = p.id);
      said := 'saved ' || total || ' places';
    end if;
    drop table new_places;
  end if;
  update greg_private.places_requests set result = said where id = r.id;
  return said;
end $$;
revoke execute on all functions in schema greg_private from public, anon, authenticated;

-- Sundays, 03:10 UTC, and the answer a little later. Twice, in case it is slow.
select cron.schedule('greg-places-ask', '10 3 * * 0', 'select greg_private.ask_for_places()');
select cron.schedule('greg-places-save', '20,50 3 * * 0', 'select greg_private.save_places()');
