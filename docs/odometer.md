# How GREG keeps the odometer

Owners are asked what they spend on fuel and how long they have used the car. GREG works out the rest (`src/lib/usage.ts`).

- Km a day = cedis a day ÷ price a litre × km a litre. Starting odometer = km a day × days owned. It then goes up by itself each day.
- **It is an estimate.** It leaves out anything driven before this owner had the car. Say so in the privacy policy or terms. Services are measured from the last service, so a missing total doesn't change what is due.
- Prices: the `fuel_prices` table in Supabase. Update it when pump prices move. It only affects answers given after that.
- Km a litre, typical city figures chosen for GREG, not measured: car 12, SUV, pickup and van 9. Diesel × 1.25, hybrid × 1.5. Two logged fill-ups replace these when the owner next changes their fuel answer.
- A dashboard reading replaces the estimate. The first one also moves the worked-out service readings by the same amount.
- `vehicles.odometer` online holds the reading on `app_settings.usage.from.date`, not today's. Add `usage.daily` × days since then.
