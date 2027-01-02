-- Fuel prices in Ghana, in cedis a litre. The app turns what someone spends on fuel into a distance with these.
-- To change a price: Table Editor, fuel_prices. Phones pick it up within a day.
create table public.fuel_prices (
  fuel text primary key check (fuel in ('Petrol', 'Diesel')),
  cedis_per_litre numeric(6,2) not null check (cedis_per_litre between 1 and 500),
  updated_on date not null default current_date
);
alter table public.fuel_prices enable row level security;
create policy "Public read fuel prices" on public.fuel_prices for select to anon, authenticated using (true);
revoke all on public.fuel_prices from anon, authenticated;
grant select on public.fuel_prices to anon, authenticated;
-- Between Star Oil (12.24 and 16.57) and GOIL (13.80 and 17.28), early January 2027.
insert into public.fuel_prices (fuel, cedis_per_litre, updated_on) values ('Petrol', 13.00, '2027-01-02'), ('Diesel', 17.00, '2027-01-02');
